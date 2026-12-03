<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        DB::statement("ALTER TABLE pengguna ADD COLUMN IF NOT EXISTS jenis_identitas VARCHAR(30) NULL");
        DB::statement("ALTER TABLE pengguna ADD COLUMN IF NOT EXISTS path_identitas TEXT NULL");
        DB::statement("ALTER TABLE pengguna ADD COLUMN IF NOT EXISTS status_verifikasi VARCHAR(30) NOT NULL DEFAULT 'terverifikasi'");
        DB::statement("ALTER TABLE pengguna ADD COLUMN IF NOT EXISTS catatan_verifikasi TEXT NULL");
        DB::statement("ALTER TABLE pengguna ADD COLUMN IF NOT EXISTS diverifikasi_oleh UUID NULL REFERENCES pengguna(id) ON DELETE SET NULL");
        DB::statement("ALTER TABLE pengguna ADD COLUMN IF NOT EXISTS diverifikasi_pada TIMESTAMPTZ NULL");

        DB::statement("ALTER TABLE reservasi ADD COLUMN IF NOT EXISTS no_hp_pemohon VARCHAR(20) NULL");
    }

    public function down(): void
    {
        DB::statement("ALTER TABLE reservasi DROP COLUMN IF EXISTS no_hp_pemohon");
        DB::statement("ALTER TABLE pengguna DROP COLUMN IF EXISTS diverifikasi_pada");
        DB::statement("ALTER TABLE pengguna DROP COLUMN IF EXISTS diverifikasi_oleh");
        DB::statement("ALTER TABLE pengguna DROP COLUMN IF EXISTS catatan_verifikasi");
        DB::statement("ALTER TABLE pengguna DROP COLUMN IF EXISTS status_verifikasi");
        DB::statement("ALTER TABLE pengguna DROP COLUMN IF EXISTS path_identitas");
        DB::statement("ALTER TABLE pengguna DROP COLUMN IF EXISTS jenis_identitas");
    }
};
