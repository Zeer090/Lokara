<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        DB::statement(<<<'SQL'
            CREATE OR REPLACE FUNCTION fn_pengelola_lokasi_valid() RETURNS trigger AS $$
            DECLARE v_peran peran_pengguna; v_jenis jenis_lokasi;
            BEGIN
              SELECT peran INTO v_peran FROM pengguna WHERE id = NEW.pengguna_id;
              SELECT jenis INTO v_jenis FROM lokasi   WHERE id = NEW.lokasi_id;
              IF NOT (v_jenis IN ('gedung', 'ruangan') AND v_peran = 'pengelola_gedung') THEN
                RAISE EXCEPTION 'penugasan hanya untuk pengelola_gedung pada gedung atau ruangan (peran %, lokasi %)',
                                v_peran, v_jenis;
              END IF;
              RETURN NEW;
            END $$ LANGUAGE plpgsql;
        SQL);
    }

    public function down(): void
    {
        DB::statement(<<<'SQL'
            CREATE OR REPLACE FUNCTION fn_pengelola_lokasi_valid() RETURNS trigger AS $$
            DECLARE v_peran peran_pengguna; v_jenis jenis_lokasi;
            BEGIN
              SELECT peran INTO v_peran FROM pengguna WHERE id = NEW.pengguna_id;
              SELECT jenis INTO v_jenis FROM lokasi   WHERE id = NEW.lokasi_id;
              IF NOT (v_jenis = 'gedung' AND v_peran = 'pengelola_gedung') THEN
                RAISE EXCEPTION 'penugasan hanya untuk pengelola_gedung pada gedung (peran %, lokasi %)',
                                v_peran, v_jenis;
              END IF;
              RETURN NEW;
            END $$ LANGUAGE plpgsql;
        SQL);
    }
};
