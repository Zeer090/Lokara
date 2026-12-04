<?php

namespace App\Http\Controllers;

use App\Models\Lokasi;
use App\Models\PercakapanInfo;
use App\Models\SlotTerkunci;
use App\Services\LayananLlmService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class AsistenInfoController extends Controller
{
    public function __construct(
        protected LayananLlmService $llm
    ) {}

    /**
     * POST /api/asisten-info/pesan
     * Asisten Informasi Publik kampus POLINELA (tanpa hak tulis ke reservasi).
     * Mendukung model AI gratis (Gemini / Groq / OpenRouter) + fallback lokal cerdas.
     */
    public function pesan(Request $request): JsonResponse
    {
        $request->validate([
            'pesan' => 'required|string|max:1000',
            'sesi'  => 'nullable|string|max:64',
        ]);

        $pesan = trim($request->input('pesan'));
        $sesi  = $request->input('sesi') ?: (string) Str::uuid();
        $user  = $request->user('sanctum');
        $peran = $user?->peran ?? 'publik';

        // 1. Ambil riwayat singkat sesi ini (maks 6 pesan terakhir) sebelum simpan pesan baru
        $riwayat = PercakapanInfo::where('sesi', $sesi)
            ->orderBy('dibuat_pada', 'desc')
            ->limit(6)
            ->get()
            ->reverse()
            ->values();

        // 2. Simpan pesan pengguna ke percakapan_info
        PercakapanInfo::create([
            'pengguna_id' => $user?->id,
            'sesi'        => $sesi,
            'peran'       => 'pengguna',
            'isi'         => $pesan,
            'layanan'     => 'asisten_info',
        ]);

        // 3. Deteksi laporan kerusakan fasilitas (selalu butuh konfirmasi pengguna, tidak langsung tulis)
        $lowerPesan = mb_strtolower($pesan);
        $lokasiSemua = Lokasi::where('aktif', true)->orderBy('jenis')->orderBy('nama')->get();

        $usulanLaporan = $this->deteksiLaporanKerusakan($lowerPesan, $pesan, $lokasiSemua);
        $jawaban = null;

        if ($usulanLaporan !== null) {
            $jawaban = "Laporan terdeteksi untuk **{$usulanLaporan['lokasi_nama']}** ({$usulanLaporan['kategori']}).\n"
                . "Klik **Konfirmasi Kirim Laporan** di kartu bawah agar diteruskan ke pengelola.";
        } else {
            // 4. Coba jawab via LLM Gratis dengan konteks DB real-time & peran pengguna
            if ($this->llm->tersedia()) {
                $jawaban = $this->jawabDenganLlm($pesan, $riwayat, $lokasiSemua, $peran);
            }

            // 5. Fallback lokal cerdas & ringkas jika API key belum diisi atau gagal
            if (!$jawaban) {
                $jawaban = $this->jawabLokalCerdas($lowerPesan, $lokasiSemua, $peran);
            }
        }

        // 6. Simpan jawaban asisten ke percakapan_info
        PercakapanInfo::create([
            'pengguna_id' => $user?->id,
            'sesi'        => $sesi,
            'peran'       => 'asisten',
            'isi'         => $jawaban,
            'layanan'     => 'asisten_info',
        ]);

        return response()->json([
            'sesi'           => $sesi,
            'jawaban'        => $jawaban,
            'usulan_laporan' => $usulanLaporan,
            'mode_ai'        => $this->llm->tentukanProvider() ?? 'lokal',
        ]);
    }

    /**
     * Deteksi keluhan / laporan kerusakan fasilitas.
     */
    protected function deteksiLaporanKerusakan(string $lowerPesan, string $pesanAsli, $lokasiSemua): ?array
    {
        $kataKerusakan = ['rusak', 'mati', 'tidak menyala', 'bocor', 'pecah', 'kotor', 'macet', 'kursi patah', 'lapor kerusakan'];
        $isLaporan = false;
        foreach ($kataKerusakan as $kata) {
            if (str_contains($lowerPesan, $kata)) {
                $isLaporan = true;
                break;
            }
        }

        if (!$isLaporan) {
            return null;
        }

        $lokasiDitemukan = null;
        foreach ($lokasiSemua as $lok) {
            if (str_contains($lowerPesan, mb_strtolower($lok->nama))) {
                $lokasiDitemukan = $lok;
                break;
            }
        }

        $kategori = 'fasilitas_rusak';
        if (str_contains($lowerPesan, 'ac') || str_contains($lowerPesan, 'proyektor') || str_contains($lowerPesan, 'sound') || str_contains($lowerPesan, 'alat')) {
            $kategori = 'kerusakan_alat';
        } elseif (str_contains($lowerPesan, 'kotor') || str_contains($lowerPesan, 'sampah') || str_contains($lowerPesan, 'bau')) {
            $kategori = 'kebersihan';
        }

        return [
            'lokasi_id'           => $lokasiDitemukan?->id,
            'lokasi_nama'         => $lokasiDitemukan?->nama ?? 'Lokasi belum spesifik',
            'kategori'            => $kategori,
            'deskripsi_kerusakan' => $pesanAsli,
        ];
    }

    /**
     * Memanggil model AI gratis (Gemini/Groq/OpenRouter) dengan konteks lokasi, jadwal real-time, & peran aktif.
     */
    protected function jawabDenganLlm(string $pesan, $riwayat, $lokasiSemua, string $peran = 'publik'): ?string
    {
        $sekarang = Carbon::now('Asia/Jakarta');
        $batas    = $sekarang->copy()->addDays(7);

        // Ringkas daftar lokasi
        $ringkasLokasi = $lokasiSemua->map(function ($l) {
            $fas = $this->formatFasilitasRingkas($l->fasilitas);
            return "- {$l->nama} ({$l->jenis}, kap: {$l->kapasitas}" . ($fas ? ", {$fas}" : '') . ")";
        })->implode("\n");

        // Ringkas slot terkunci 7 hari ke depan (maks 25 slot agar hemat token)
        $slotTerisi = SlotTerkunci::with('lokasi:id,nama')
            ->selectRaw('lokasi_id, sumber, lower(rentang) as mulai, upper(rentang) as selesai')
            ->whereRaw('rentang && tstzrange(?, ?, \'[)\')', [$sekarang->toIso8601String(), $batas->toIso8601String()])
            ->orderByRaw('lower(rentang) asc')
            ->limit(25)
            ->get();

        $ringkasJadwal = $slotTerisi->isEmpty()
            ? 'Belum ada jadwal terisi dalam 7 hari ke depan.'
            : $slotTerisi->map(function ($s) {
                $nama = $s->lokasi?->nama ?? 'Lokasi';
                $m = Carbon::parse($s->mulai)->timezone('Asia/Jakarta')->format('d/m H:i');
                $e = Carbon::parse($s->selesai)->timezone('Asia/Jakarta')->format('H:i');
                return "- {$nama}: {$m}-{$e} ({$s->sumber})";
            })->implode("\n");

        $panduanPeran = $this->panduanSistemPeran($peran);

        $systemPrompt = <<<PROMPT
Kamu adalah Asisten SMARTSPACE (bantuan peminjaman gedung & ruangan kampus POLINELA).
Waktu sekarang: {$sekarang->locale('id')->translatedFormat('l, d F Y H:i')} WIB.
Peran pengguna: {$peran}.

ATURAN JAWABAN (WAJIB):
1. Gunakan bahasa sehari-hari yang MUDAH DIPAHAMI siapa saja (mahasiswa, dosen, staf). Hindari istilah teknis seperti "slot", "memo digital", "integrasi", "validasi", "URL", atau bahasa kaku.
2. Jawab SINGKAT dan JELAS: maksimal 2-3 kalimat atau 3 langkah pendek.
3. Hanya pakai data gedung/ruangan, jadwal, dan panduan di bawah ini. Jangan mengarang data.
4. Aturan peminjaman:
   - Ruangan (kuliah pengganti / kegiatan rutin): tanpa surat, langsung disetujui otomatis.
   - Ruangan (acara Ormawa / acara khusus) dan Gedung (GSG/Aula): wajib lampirkan surat PDF, lalu diperiksa Pengelola (WA 0895336819200). Setelah disetujui, memo resmi wajib diambil secara manual di Ruangan Pengelola Gedung (Bu Eci) minimal H-3 sebelum tanggal awal kegiatan.
   - Asisten hanya membantu menjawab info & panduan, tidak bisa langsung menyetujui peminjaman.

PANDUAN MENU UNTUK PERAN ({$peran}):
{$panduanPeran}

DAFTAR GEDUNG & RUANGAN:
{$ringkasLokasi}

JADWAL TERPAKAI (7 HARI KE DEPAN):
{$ringkasJadwal}
PROMPT;

        $messages = [];
        foreach ($riwayat as $r) {
            $messages[] = [
                'role'    => $r->peran === 'asisten' ? 'assistant' : 'user',
                'content' => $r->isi,
            ];
        }
        $messages[] = ['role' => 'user', 'content' => $pesan];

        return $this->llm->chat($systemPrompt, $messages, [
            'temperature' => 0.3,
            'max_tokens'  => 380,
        ]);
    }

    /**
     * Panduan alur kerja sistem spesifik per peran dengan bahasa sederhana.
     */
    protected function panduanSistemPeran(string $peran): string
    {
        return match ($peran) {
            'pengelola_gedung' => implode("\n", [
                '- Menu Pengajuan: klik "Periksa Berkas" untuk cek surat PDF pemohon, lalu klik Setujui atau Tolak.',
                '- Menu Atur Jadwal: lihat kalender gedung, daftarkan acara resmi kampus, dan cek peminjam yang jadwalnya bentrok.',
                '- Menu Kasus: pantau mahasiswa yang sedang memilih jadwal pengganti.',
                '- Menu Kerusakan: cek laporan fasilitas rusak dari mahasiswa dan ubah statusnya kalau sudah diperbaiki.',
                '- Menu Laporan: lihat ringkasan pemakaian gedung.',
            ]),
            'akademik' => implode("\n", [
                '- Menu Upload Jadwal: klik "Unduh Template Excel" jika butuh contoh, pilih file Excel/CSV, klik "Pindai Jadwal dengan AI", lalu klik "Integrasikan Jadwal" agar masuk ke kalender.',
                '- Menu Jadwal Kuliah: lihat daftar jadwal kuliah yang sudah aktif.',
                '- Menu Kalender: cek jadwal semua ruangan dan gedung.',
            ]),
            'pengelola_sistem' => implode("\n", [
                '- Menu Akun: tambah, ubah, atau nonaktifkan akun mahasiswa, pengelola, dan akademik.',
                '- Menu Lokasi: tambah atau ubah data gedung dan ruangan beserta fasilitasnya.',
                '- Menu Penugasan: atur pengelola mana yang mengurus gedung tertentu.',
                '- Menu Pengaturan & Log: atur nomor WhatsApp admin dan lihat catatan aktivitas.',
            ]),
            'pengguna' => implode("\n", [
                '- Menu Pinjam Gedung: pilih gedung, tanggal, dan jam, lalu unggah/foto surat PDF dan tunggu persetujuan Pengelola. Setelah disetujui, ambil memo resmi secara manual di Ruangan Pengelola Gedung (Bu Eci) minimal H-3 sebelum kegiatan.',
                '- Menu Pinjam Ruangan: pilih "Rutin" (tanpa surat, langsung disetujui) atau "Event Kegiatan" (wajib surat PDF; setelah disetujui, ambil memo manual di Ruangan Pengelola Gedung minimal H-3).',
                '- Menu Riwayat Saya: cek status peminjaman atau batalkan jika batal dipakai.',
                '- Menu Lapor Fasilitas: laporkan AC/proyektor/alat yang rusak beserta fotonya.',
                '- Menu Negosiasi: jika jadwal digeser acara kampus, pilih jadwal pengganti di menu ini.',
            ]),
            default => implode("\n", [
                '- Halaman Beranda & Jadwal Publik: cek gedung dan ruangan yang kosong.',
                '- Masuk / Daftar: silakan login terlebih dahulu untuk meminjam gedung atau ruangan.',
            ]),
        };
    }

    /**
     * Fallback lokal yang ringkas dan mudah dipahami jika API key LLM belum diisi.
     */
    protected function jawabLokalCerdas(string $lowerPesan, $lokasiSemua, string $peran = 'publik'): string
    {
        // 0. Pertanyaan alur/cara kerja sistem berdasarkan peran
        if (
            str_contains($lowerPesan, 'acc') ||
            str_contains($lowerPesan, 'setuju') ||
            str_contains($lowerPesan, 'tolak') ||
            str_contains($lowerPesan, 'periksa') ||
            str_contains($lowerPesan, 'pengajuan') ||
            str_contains($lowerPesan, 'acara kampus') ||
            str_contains($lowerPesan, 'gusur')
        ) {
            if ($peran === 'pengelola_gedung') {
                return "**Cara Menyetujui Peminjaman:**\n"
                    . "1. Buka menu **Pengajuan**, lalu klik **Periksa Berkas**.\n"
                    . "2. Cek surat PDF dan jadwalnya agar tidak bentrok.\n"
                    . "3. Klik **Setujui** atau **Tolak**.\n\n"
                    . "Untuk mendaftarkan acara kampus, buka menu **Atur Jadwal** → pilih tab **Daftarkan Acara Kampus**.";
            }
        }

        if (
            str_contains($lowerPesan, 'upload') ||
            str_contains($lowerPesan, 'input jadwal') ||
            str_contains($lowerPesan, 'excel') ||
            str_contains($lowerPesan, 'xlsx') ||
            str_contains($lowerPesan, 'csv') ||
            str_contains($lowerPesan, 'integrasi') ||
            str_contains($lowerPesan, 'pindai')
        ) {
            if ($peran === 'akademik') {
                return "**Cara Upload Jadwal Kuliah:**\n"
                    . "1. Buka menu **Upload Jadwal** (bisa unduh contoh Excel-nya dulu di kanan atas).\n"
                    . "2. Pilih file Excel (`.xlsx`) atau CSV, lalu klik **Pindai Jadwal dengan AI**.\n"
                    . "3. Jika statusnya sudah **Siap Integrasi**, klik tombol **Integrasikan Jadwal** agar masuk ke kalender.";
            }
        }

        if (
            str_contains($lowerPesan, 'tugaskan') ||
            str_contains($lowerPesan, 'penugasan') ||
            str_contains($lowerPesan, 'kelola akun') ||
            str_contains($lowerPesan, 'tambah gedung') ||
            str_contains($lowerPesan, 'lokasi') ||
            str_contains($lowerPesan, 'pengaturan')
        ) {
            if ($peran === 'pengelola_sistem') {
                return "**Panduan Singkat Admin:**\n"
                    . "• **Akun**: tambah atau atur akun pengguna.\n"
                    . "• **Lokasi**: tambah gedung atau ruangan baru.\n"
                    . "• **Penugasan**: tentukan pengelola untuk setiap gedung.";
            }
        }

        if (str_contains($lowerPesan, 'rutin') || str_contains($lowerPesan, 'event') || str_contains($lowerPesan, 'ormawa') || str_contains($lowerPesan, 'lapor fasilitas')) {
            return "**Info Singkat Ruangan & Laporan:**\n"
                . "• **Rutin** (kuliah pengganti): tanpa surat, langsung disetujui otomatis.\n"
                . "• **Event Kegiatan** (acara Ormawa): wajib unggah atau foto surat PDF. Setelah disetujui, memo resmi diambil secara manual di Ruangan Pengelola Gedung (Bu Eci) minimal H-3 sebelum tanggal kegiatan.\n"
                . "• **Lapor Fasilitas**: buka menu **Lapor Fasilitas** untuk kirim keluhan beserta foto.";
        }

        // 1. Cek apakah user menyebut nama lokasi spesifik
        $lokasiCocok = $lokasiSemua->filter(function ($l) use ($lowerPesan) {
            $nama = mb_strtolower($l->nama);
            return str_contains($lowerPesan, $nama)
                || ($nama === 'gedung serba guna (gsg)' && str_contains($lowerPesan, 'gsg'));
        });

        if ($lokasiCocok->isNotEmpty()) {
            $baris = $lokasiCocok->take(3)->map(function ($l) {
                $fas = $this->formatFasilitasRingkas($l->fasilitas);
                $izin = $l->jenis === 'gedung' ? 'Wajib surat PDF (diperiksa Pengelola)' : 'Rutin tanpa surat / Acara pakai surat';
                return "• **{$l->nama}**: muat {$l->kapasitas} orang | {$izin}" . ($fas ? " | Fasilitas: {$fas}" : '');
            })->implode("\n");

            return $baris;
        }

        // 2. Pertanyaan jadwal / kosong hari ini atau besok
        if (str_contains($lowerPesan, 'kosong') || str_contains($lowerPesan, 'jadwal') || str_contains($lowerPesan, 'tersedia') || str_contains($lowerPesan, 'besok') || str_contains($lowerPesan, 'hari ini')) {
            $target = str_contains($lowerPesan, 'besok')
                ? Carbon::tomorrow('Asia/Jakarta')
                : Carbon::today('Asia/Jakarta');

            $terisiIds = SlotTerkunci::whereRaw(
                'rentang && tstzrange(?, ?, \'[)\')',
                [$target->copy()->startOfDay()->toIso8601String(), $target->copy()->endOfDay()->toIso8601String()]
            )->pluck('lokasi_id')->unique()->toArray();

            $kosong = $lokasiSemua->whereNotIn('id', $terisiIds)->take(6);
            $labelTgl = $target->locale('id')->translatedFormat('d M Y');

            if ($kosong->isEmpty()) {
                return "Semua tempat sedang terpakai pada {$labelTgl}. Silakan cek jam kosongnya di menu **Jadwal Publik**.";
            }

            $list = $kosong->map(fn ($l) => "• {$l->nama} (muat {$l->kapasitas} orang)")->implode("\n");
            return "Tempat yang masih kosong pada **{$labelTgl}**:\n{$list}";
        }

        // 3. Pertanyaan aturan / cara / syarat / surat
        if (str_contains($lowerPesan, 'aturan') || str_contains($lowerPesan, 'cara') || str_contains($lowerPesan, 'syarat') || str_contains($lowerPesan, 'surat')) {
            if ($peran === 'pengelola_gedung' || $peran === 'akademik' || $peran === 'pengelola_sistem') {
                return "**Panduan Singkat:**\n" . $this->panduanSistemPeran($peran);
            }
            return "**Cara Meminjam:**\n"
                . "• **Ruangan (Rutin):** Tanpa surat, langsung disetujui otomatis.\n"
                . "• **Ruangan (Acara) & Gedung:** Wajib unggah surat PDF, lalu tunggu persetujuan Pengelola.";
        }

        // 4. Pertanyaan daftar gedung / ruangan / kapasitas umum
        if (str_contains($lowerPesan, 'gedung') || str_contains($lowerPesan, 'ruangan') || str_contains($lowerPesan, 'fasilitas') || str_contains($lowerPesan, 'kapasitas')) {
            $gedung = $lokasiSemua->where('jenis', 'gedung')->take(4)->map(fn ($g) => "• {$g->nama} ({$g->kapasitas} org)")->implode("\n");
            $ruang  = $lokasiSemua->where('jenis', 'ruangan')->take(4)->map(fn ($r) => "• {$r->nama} ({$r->kapasitas} org)")->implode("\n");
            return "**Gedung:**\n{$gedung}\n**Ruangan:**\n{$ruang}\nKetik nama tempatnya jika ingin cek detailnya.";
        }

        // 5. Pertanyaan kontak / WA
        if (str_contains($lowerPesan, 'wa') || str_contains($lowerPesan, 'whatsapp') || str_contains($lowerPesan, 'admin') || str_contains($lowerPesan, 'kontak')) {
            return "Pengelola bisa dihubungi lewat WhatsApp di nomor **0895336819200**.";
        }

        // 6. Default ringkas sesuai peran
        if ($peran === 'pengelola_gedung') {
            return "Halo! Tanya saja soal **cara setujui pengajuan**, **daftarkan acara kampus**, atau **cek jadwal ruangan**.\nContoh: _\"Bagaimana cara ACC pengajuan?\"_";
        }
        if ($peran === 'akademik') {
            return "Halo! Tanya saja soal **cara upload jadwal Excel**, **jika jadwal bentrok**, atau **cek jadwal ruangan**.\nContoh: _\"Bagaimana cara upload jadwal Excel?\"_";
        }
        if ($peran === 'pengelola_sistem') {
            return "Halo! Tanya saja soal **kelola akun**, **tambah gedung/ruangan**, atau **penugasan pengelola**.\nContoh: _\"Bagaimana cara menugaskan pengelola?\"_";
        }

        return "Halo! Saya bisa bantu cek **kapasitas tempat**, **jadwal yang kosong**, **syarat peminjaman**, atau **lapor fasilitas rusak**.\n"
            . "Contoh: _\"Kapasitas GSG berapa?\"_ atau _\"Besok ruangan apa yang kosong?\"_";
    }

    protected function formatFasilitasRingkas($fasilitas): string
    {
        if (empty($fasilitas)) {
            return '';
        }
        if (is_string($fasilitas)) {
            return $fasilitas;
        }
        if (is_array($fasilitas)) {
            $items = [];
            foreach ($fasilitas as $k => $v) {
                if (is_int($k)) {
                    if ($v) {
                        $items[] = $v;
                    }
                } elseif ($v) {
                    $items[] = is_bool($v) ? strtoupper($k) : strtoupper($k) . " ({$v})";
                }
            }
            return implode(', ', $items);
        }
        return '';
    }
}
