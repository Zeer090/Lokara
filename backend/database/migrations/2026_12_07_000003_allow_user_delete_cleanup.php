<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        DB::statement(<<<'SQL'
            CREATE OR REPLACE FUNCTION fn_hanya_tambah() RETURNS trigger AS $$
            BEGIN
              IF current_setting('smartspace.allow_user_delete', true) = '1' THEN
                IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
                IF TG_OP = 'UPDATE' THEN RETURN NEW; END IF;
              END IF;
              RAISE EXCEPTION 'tabel % hanya boleh INSERT', TG_TABLE_NAME;
            END $$ LANGUAGE plpgsql;
        SQL);

        DB::statement(<<<'SQL'
            CREATE OR REPLACE FUNCTION cegah_ubah_log_agent()
            RETURNS TRIGGER AS $$
            BEGIN
              IF current_setting('smartspace.allow_user_delete', true) = '1' THEN
                IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
                IF TG_OP = 'UPDATE' THEN RETURN NEW; END IF;
              END IF;
              RAISE EXCEPTION 'log_agent bersifat hanya-tambah: % tidak diizinkan', TG_OP;
            END;
            $$ LANGUAGE plpgsql;
        SQL);
    }

    public function down(): void
    {
        DB::statement(<<<'SQL'
            CREATE OR REPLACE FUNCTION fn_hanya_tambah() RETURNS trigger AS $$
            BEGIN
              RAISE EXCEPTION 'tabel % hanya boleh INSERT', TG_TABLE_NAME;
            END $$ LANGUAGE plpgsql;
        SQL);

        DB::statement(<<<'SQL'
            CREATE OR REPLACE FUNCTION cegah_ubah_log_agent()
            RETURNS TRIGGER AS $$
            BEGIN
              RAISE EXCEPTION 'log_agent bersifat hanya-tambah: % tidak diizinkan', TG_OP;
            END;
            $$ LANGUAGE plpgsql;
        SQL);
    }
};
