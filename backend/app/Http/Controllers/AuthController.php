<?php

namespace App\Http\Controllers;

use App\Http\Requests\DaftarRequest;
use App\Http\Requests\MasukRequest;
use App\Models\Notifikasi;
use App\Models\Pengguna;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class AuthController extends Controller
{
    /**
     * POST /api/auth/daftar — Daftar akun baru untuk semua peran (wajib verifikasi admin).
     */
    public function daftar(DaftarRequest $request): JsonResponse
    {
        $data = $request->validated();
        $peran = $data['peran'];
        $jenisIdentitas = $peran === 'pengguna' ? 'ktm' : 'kartu_pengajar';

        $file = $request->file('kartu_identitas');
        $ext = strtolower($file->getClientOriginalExtension() ?: 'jpg');
        $filename = 'identitas_' . Str::uuid() . '.' . $ext;
        $relPath = 'identitas/' . date('Y') . '/' . $filename;
        $file->storeAs('private/identitas/' . date('Y'), $filename, 'local');

        $pengguna = Pengguna::create([
            'nama'              => $data['nama'],
            'email'             => $data['email'],
            'password_hash'     => Hash::make($data['password']),
            'peran'             => $peran,
            'organisasi'        => $data['organisasi'] ?? null,
            'no_hp'             => $data['no_hp'],
            'aktif'             => false,
            'jenis_identitas'   => $jenisIdentitas,
            'path_identitas'    => $relPath,
            'status_verifikasi' => 'menunggu',
        ]);

        // Beri notifikasi ke semua Pengelola Sistem aktif agar segera memverifikasi
        $adminIds = Pengguna::where('peran', 'pengelola_sistem')->where('aktif', true)->pluck('id');
        $labelPeran = match ($peran) {
            'akademik'         => 'Bagian Akademik',
            'pengelola_gedung' => 'Pengelola Gedung',
            'pengelola_sistem' => 'Pengelola Sistem',
            default            => 'Mahasiswa',
        };
        foreach ($adminIds as $adminId) {
            Notifikasi::create([
                'pengguna_id' => $adminId,
                'judul'       => 'Pendaftaran Akun Baru Menunggu Verifikasi',
                'isi'         => "{$pengguna->nama} ({$labelPeran}) mendaftar dan mengunggah " . ($jenisIdentitas === 'ktm' ? 'KTM' : 'Kartu Identitas Pengajar') . '.',
                'tautan'      => '/sistem/pengguna',
            ]);
        }

        return response()->json([
            'menunggu_verifikasi' => true,
            'pesan'               => 'Pendaftaran berhasil dikirim. Akun Anda menunggu verifikasi dari Admin Sistem sebelum dapat digunakan untuk masuk.',
            'pengguna'            => $this->profilData($pengguna),
        ], 201);
    }

    /**
     * POST /api/auth/masuk — Login, mengembalikan token Bearer.
     */
    public function masuk(MasukRequest $request): JsonResponse
    {
        $data = $request->validated();

        $pengguna = Pengguna::where('email', $data['email'])->first();

        if (! $pengguna || ! Hash::check($data['password'], $pengguna->password_hash)) {
            return response()->json(['galat' => 'Email atau password salah.'], 401);
        }

        if ($pengguna->status_verifikasi === 'menunggu') {
            return response()->json([
                'galat' => 'Akun Anda sedang menunggu verifikasi berkas identitas oleh Admin Sistem.',
            ], 403);
        }

        if ($pengguna->status_verifikasi === 'ditolak') {
            return response()->json([
                'galat' => 'Pendaftaran akun Anda ditolak: ' . ($pengguna->catatan_verifikasi ?: 'Silakan hubungi Admin Sistem.'),
            ], 403);
        }

        if (! $pengguna->aktif) {
            return response()->json(['galat' => 'Akun Anda tidak aktif. Hubungi admin.'], 403);
        }

        $token = $pengguna->createToken('auth', ['*'], now()->addMinutes(
            (int) config('sanctum.expiration', 480)
        ))->plainTextToken;

        return response()->json([
            'token'    => $token,
            'pengguna' => $this->profilData($pengguna),
        ]);
    }

    /**
     * GET /api/auth/saya — Profil pengguna yang sedang login.
     */
    public function saya(Request $request): JsonResponse
    {
        return response()->json([
            'pengguna' => $this->profilData($request->user()),
        ]);
    }

    /**
     * POST /api/auth/keluar — Hapus token saat ini.
     */
    public function keluar(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()->delete();
        auth()->forgetGuards();

        return response()->json(['pesan' => 'Berhasil keluar.']);
    }

    /**
     * Format data profil yang dikembalikan ke klien.
     */
    private function profilData(Pengguna $p): array
    {
        return [
            'id'             => $p->id,
            'nama'           => $p->nama,
            'email'          => $p->email,
            'peran'          => $p->peran,
            'organisasi'     => $p->organisasi,
            'no_hp'          => $p->no_hp,
            'aktif'          => $p->aktif,
            'perlu_pemetaan' => in_array($p->peran, ['admin', 'pimpinan'], true),
        ];
    }
}
