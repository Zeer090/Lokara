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
Kamu adalah Asisten Informasi SMARTSPACE AI (sistem peminjaman gedung & ruangan kampus POLINELA).
Waktu saat ini: {$sekarang->locale('id')->translatedFormat('l, d F Y H:i')} WIB.
Peran pengguna yang sedang bertanya: {$peran}.

ATURAN JAWABAN (WAJIB DIPATUHI):
1. Jawab SINGKAT, PADAT, dan LANGSUNG KE INTI (maksimal 4 kalimat atau 4 poin singkat). Hindari basa-basi panjang.
2. Gunakan Bahasa Indonesia yang sopan dan jelas.
3. Sesuaikan jawaban dengan peran pengguna di atas jika mereka bertanya tentang cara kerja / fitur sistem.
4. Hanya gunakan data lokasi, jadwal, dan panduan fitur di bawah ini. Jangan mengarang menu atau fitur yang tidak ada.
5. Aturan baku peminjaman:
   - Ruangan (kelas/lab/rapat): pilih Rutin (tanpa surat, ACC otomatis instan) atau Event Kegiatan / Ormawa (wajib surat PDF, ACC Pengelola).
   - Gedung (GSG/Aula/Gedung pertemuan): wajib surat PDF maks 5 MB, diverifikasi manual oleh Pengelola Reservasi (WA 0895336819200).
   - Asisten Informasi hanya memberi info & panduan, TIDAK bisa menyetujui/mengubah data langsung.

PANDUAN FITUR SISTEM UNTUK PERAN ({$peran}):
{$panduanPeran}

DATA LOKASI AKTIF:
{$ringkasLokasi}

JADWAL TERISI (7 HARI KE DEPAN):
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
     * Panduan alur kerja sistem spesifik per peran untuk konteks AI & fallback.
     */
    protected function panduanSistemPeran(string $peran): string
    {
        return match ($peran) {
            'pengelola_gedung' => implode("\n", [
                '- Menu Pengajuan (/pengelola/pengajuan): periksa berkas surat PDF pemohon, cek bentrok jadwal, lalu klik Setujui (otomatis terbitkan memo digital & kunci slot) atau Tolak dengan alasan.',
                '- Menu Atur Jadwal (/pengelola/atur-jadwal): lihat kalender gedung, daftarkan Acara Kampus Prioritas (jika menabrak reservasi mahasiswa, AI Negosiasi otomatis terbuka), dan pantau Kasus Belum Diputuskan (bisa buka Detail Kasus atau Chat Pemohon via WA).',
                '- Menu Kasus (/pengelola/kasus): pantau status negosiasi jadwal pengganti mahasiswa yang tergusur.',
                '- Menu Kerusakan (/pengelola/laporan-fasilitas): tindak lanjuti laporan kerusakan fasilitas dari mahasiswa (ubah status ke Diproses/Selesai agar status fasilitas lokasi pulih).',
                '- Menu Laporan (/pengelola/laporan): lihat rekap statistik pemakaian gedung.',
            ]),
            'akademik' => implode("\n", [
                '- Menu Upload Jadwal (/akademik/upload): klik "Unduh Template Excel (.xlsx)" jika butuh contoh, unggah file .xlsx atau .csv, klik "Pindai Jadwal dengan AI", periksa status tiap baris (Siap Integrasi / Bentrok / Perlu Perbaikan), lalu klik "Integrasikan Jadwal ke Ruangan".',
                '- Menu Jadwal Kuliah (/akademik/jadwal): lihat daftar jadwal kuliah aktif yang sudah terintegrasi dan memblokir slot ruangan.',
                '- Menu Kalender (/jadwal): cek tampilan kalender bulanan/mingguan seluruh ruangan dan gedung.',
            ]),
            'pengelola_sistem' => implode("\n", [
                '- Menu Akun (/sistem/pengguna): kelola akun mahasiswa, pengelola gedung, akademik, dan admin sistem.',
                '- Menu Lokasi (/sistem/lokasi): tambah, ubah, atau nonaktifkan data gedung dan ruangan beserta kapasitas & fasilitasnya.',
                '- Menu Penugasan (/sistem/penugasan): tugaskan Pengelola Gedung ke lokasi tertentu agar pengajuan dan laporan kerusakan masuk ke pengelola yang tepat.',
                '- Menu Pengaturan (/sistem/pengaturan) & Log (/sistem/log): atur nomor WA admin dan pantau log aktivitas sistem & AI Agent.',
            ]),
            'pengguna' => implode("\n", [
                '- Menu Pinjam Gedung (/app/ajukan?jenis=gedung): pilih gedung, tanggal, sesi, isi keperluan, wajib unggah atau scan surat permohonan PDF, lalu tunggu ACC Pengelola.',
                '- Menu Pinjam Ruangan (/app/ajukan?jenis=ruangan): pilih jenis penggunaan Rutin (tanpa surat, ACC otomatis) atau Event Kegiatan (wajib surat PDF, ACC Pengelola).',
                '- Menu Riwayat Saya (/app/reservasi): pantau status pengajuan, unduh memo persetujuan, atau batalkan reservasi.',
                '- Menu Lapor Fasilitas (/app/lapor-fasilitas): laporkan kerusakan AC/proyektor/fasilitas beserta foto dan pantau progres penanganannya.',
                '- Menu Negosiasi: jika reservasi tergusur acara kampus, pilih opsi jadwal pengganti bersama AI Agent.',
            ]),
            default => implode("\n", [
                '- Halaman Beranda & Jadwal Publik (/jadwal): cek ketersediaan gedung & ruangan kosong secara real-time.',
                '- Masuk / Daftar: login sebagai Mahasiswa, Pengelola Gedung, Akademik, atau Pengelola Sistem untuk mengakses fitur sesuai peran.',
            ]),
        };
    }

    /**
     * Fallback lokal yang lebih cerdas dan hemat teks jika API key LLM belum diisi.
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
                return "**Cara ACC & Kelola Pengajuan (Pengelola):**\n"
                    . "• Buka menu **Pengajuan** → klik **Periksa Berkas** pada baris berstatus Menunggu.\n"
                    . "• Cek surat PDF & bentrok jadwal, lalu klik **Setujui** (memo terbit otomatis) atau **Tolak**.\n"
                    . "• Untuk mendaftarkan **Acara Kampus**, buka menu **Atur Jadwal** → tab *Daftarkan Acara Kampus*.";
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
                return "**Cara Input & Integrasi Jadwal Kuliah (Akademik):**\n"
                    . "• Buka menu **Upload Jadwal** (`/akademik/upload`).\n"
                    . "• Unduh **Template Excel (.xlsx)** jika perlu, lalu unggah file `.xlsx` atau `.csv`.\n"
                    . "• Klik **Pindai Jadwal dengan AI**, pastikan status **Siap Integrasi**, lalu klik **Integrasikan Jadwal ke Ruangan**.";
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
                return "**Panduan Admin Sistem:**\n"
                    . "• **Akun**: kelola akun pengguna, pengelola gedung, dan akademik.\n"
                    . "• **Lokasi**: tambah/edit gedung & ruangan beserta kapasitasnya.\n"
                    . "• **Penugasan**: hubungkan Pengelola Gedung ke lokasi yang menjadi tanggung jawabnya.";
            }
        }

        if (str_contains($lowerPesan, 'rutin') || str_contains($lowerPesan, 'event') || str_contains($lowerPesan, 'ormawa') || str_contains($lowerPesan, 'lapor fasilitas')) {
            return "**Info Peminjaman Ruangan & Laporan:**\n"
                . "• **Rutin**: untuk kuliah pengganti/rutin, tanpa surat, langsung ACC otomatis.\n"
                . "• **Event Kegiatan**: untuk kegiatan Ormawa/acara khusus, wajib unggah/scan surat PDF.\n"
                . "• **Lapor Fasilitas**: gunakan menu **Lapor Fasilitas** untuk kirim keluhan + foto & pantau statusnya.";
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
                $izin = $l->jenis === 'gedung' ? 'Manual (wajib surat PDF, ACC Pengelola)' : 'Rutin otomatis / Event wajib surat';
                return "• **{$l->nama}**: kap. {$l->kapasitas} orang | {$izin}" . ($fas ? " | Fasilitas: {$fas}" : '');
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
                return "Semua lokasi tercatat terisi pada {$labelTgl}. Cek detail jamnya di menu **Jadwal Publik**.";
            }

            $list = $kosong->map(fn ($l) => "• {$l->nama} (kap. {$l->kapasitas})")->implode("\n");
            return "Lokasi kosong seharian pada **{$labelTgl}** (sebagian):\n{$list}";
        }

        // 3. Pertanyaan aturan / cara / syarat / surat
        if (str_contains($lowerPesan, 'aturan') || str_contains($lowerPesan, 'cara') || str_contains($lowerPesan, 'syarat') || str_contains($lowerPesan, 'surat')) {
            if ($peran === 'pengelola_gedung' || $peran === 'akademik' || $peran === 'pengelola_sistem') {
                return "**Panduan Cepat Peran Anda:**\n" . $this->panduanSistemPeran($peran);
            }
            return "**Aturan Singkat Peminjaman:**\n"
                . "• **Ruangan (Rutin):** ACC otomatis jika kosong, tanpa surat.\n"
                . "• **Ruangan (Event Kegiatan) & Gedung:** Wajib surat PDF (maks 5 MB), ACC manual Pengelola.";
        }

        // 4. Pertanyaan daftar gedung / ruangan / kapasitas umum
        if (str_contains($lowerPesan, 'gedung') || str_contains($lowerPesan, 'ruangan') || str_contains($lowerPesan, 'fasilitas') || str_contains($lowerPesan, 'kapasitas')) {
            $gedung = $lokasiSemua->where('jenis', 'gedung')->take(4)->map(fn ($g) => "• {$g->nama} ({$g->kapasitas} org)")->implode("\n");
            $ruang  = $lokasiSemua->where('jenis', 'ruangan')->take(4)->map(fn ($r) => "• {$r->nama} ({$r->kapasitas} org)")->implode("\n");
            return "**Gedung:**\n{$gedung}\n**Ruangan (sampel):**\n{$ruang}\nSebut nama gedung/ruangan untuk detail spesifik.";
        }

        // 5. Pertanyaan kontak / WA
        if (str_contains($lowerPesan, 'wa') || str_contains($lowerPesan, 'whatsapp') || str_contains($lowerPesan, 'admin') || str_contains($lowerPesan, 'kontak')) {
            return "Pengelola Reservasi kampus dapat dihubungi via WhatsApp (0895336819200).";
        }

        // 6. Default ringkas sesuai peran
        if ($peran === 'pengelola_gedung') {
            return "Saya bisa bantu panduan **cara ACC/tolak pengajuan**, **daftarkan acara kampus**, **pantau kasus**, atau **cek jadwal ruangan**.\nContoh: _\"Bagaimana cara ACC pengajuan?\"_";
        }
        if ($peran === 'akademik') {
            return "Saya bisa bantu panduan **upload & scan jadwal Excel/CSV**, **penanganan bentrok**, atau **cek jadwal ruangan**.\nContoh: _\"Bagaimana cara upload jadwal Excel?\"_";
        }
        if ($peran === 'pengelola_sistem') {
            return "Saya bisa bantu panduan **kelola akun**, **tambah lokasi**, **penugasan pengelola**, atau **cek jadwal**.\nContoh: _\"Bagaimana cara menugaskan pengelola?\"_";
        }

        return "Saya bisa bantu info **kapasitas gedung/ruangan**, **jadwal kosong**, **syarat surat**, atau **lapor kerusakan**.\n"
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
