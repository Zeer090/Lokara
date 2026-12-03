# Dokumentasi UML — Sistem Informasi Peminjaman Gedung & Ruangan (SMARTSPACE POLINELA)

Dokumen ini berisi rancangan diagram UML yang disusun sesuai implementasi sistem **SMARTSPACE** untuk kebutuhan **Seminar Hasil**. Seluruh diagram menggunakan sintaks **Mermaid** dan dapat langsung dirender melalui [Mermaid Live Editor](https://mermaid.live), ekstensi VS Code, atau diekspor ke PNG/SVG untuk slide presentasi dan naskah laporan.

---

## 1. Use Case Diagram

Diagram ini menggambarkan hak akses dan interaksi antara lima kelompok pengguna (**Publik**, **Mahasiswa/Pengguna**, **Pengelola Gedung**, **Bagian Akademik**, dan **Admin Sistem**) terhadap fitur utama aplikasi.

```mermaid
flowchart LR
    Publik(["Publik / Tamu"])
    Mhs(["Mahasiswa / Pengguna"])
    Pengelola(["Pengelola Gedung"])
    Akademik(["Bagian Akademik"])
    Admin(["Pengelola Sistem"])

    subgraph Sistem ["Sistem SMARTSPACE POLINELA"]
        UC1["Melihat Beranda & Ketersediaan Ruang"]
        UC2["Melihat Kalender Jadwal Publik"]
        UC3["Bertanya ke Asisten Informasi"]
        UC4["Login & Registrasi Akun"]

        UC5["Ajukan Peminjaman Gedung (Wajib Surat PDF)"]
        UC6["Ajukan Peminjaman Ruangan (Rutin / Event)"]
        UC7["Pindai Surat ke PDF (Kamera/Galeri)"]
        UC8["Lihat Riwayat, Status & Memo Persetujuan"]
        UC9["Konsultasi Jadwal Pengganti (Tergusur / Ditolak)"]
        UC10["Lapor Kerusakan Fasilitas"]

        UC11["Periksa Berkas & Setujui/Tolak Peminjaman"]
        UC12["Daftarkan Acara Resmi Kampus"]
        UC13["Pantau Kasus Penggusuran & Hubungi Pemohon"]
        UC14["Tindak Lanjut Laporan Kerusakan"]
        UC15["Lihat Rekap Laporan Penggunaan"]

        UC16["Unduh Template & Upload Jadwal Kuliah"]
        UC17["Integrasikan Jadwal Kuliah ke Kalender"]
        UC18["Kelola Daftar Jadwal Kuliah Aktif"]

        UC19["Kelola Akun & Peran Pengguna"]
        UC20["Kelola Data Gedung & Ruangan"]
        UC21["Penugasan Pengelola Gedung"]
        UC22["Pengaturan Sistem & Log Aktivitas"]
    end

    Publik --> UC1
    Publik --> UC2
    Publik --> UC3
    Publik --> UC4

    Mhs --> UC1
    Mhs --> UC2
    Mhs --> UC3
    Mhs --> UC5
    Mhs --> UC6
    UC5 -.->|include| UC7
    UC6 -.->|extend| UC7
    Mhs --> UC8
    Mhs --> UC9
    Mhs --> UC10

    Pengelola --> UC11
    Pengelola --> UC12
    Pengelola --> UC13
    Pengelola --> UC14
    Pengelola --> UC15

    Akademik --> UC16
    Akademik --> UC17
    Akademik --> UC18

    Admin --> UC19
    Admin --> UC20
    Admin --> UC21
    Admin --> UC22
```

---

## 2. Activity Diagram

### 2.1 Alur Pengajuan Peminjaman Gedung & Ruangan

Menjelaskan perbedaan alur antara peminjaman **Ruangan Rutin** (disetujui otomatis), **Ruangan Event Kegiatan** (wajib surat), dan **Gedung** (wajib surat & verifikasi pengelola).

```mermaid
flowchart TD
    A(["Mulai"]) --> B["Pengguna membuka halaman Ajukan Peminjaman"]
    B --> C{"Pilih Kategori"}

    C -->|Gedung| D["Pilih Gedung, Tanggal, dan Sesi"]
    D --> E["Unggah atau Pindai Surat Permohonan (PDF)"]
    E --> F["Kirim Pengajuan"]
    F --> G["Validasi Jadwal & Berkas PDF"]
    G -->|Tidak Valid| H["Tampilkan Pesan Kesalahan"]
    H --> D
    G -->|Valid| I["Simpan Status: Menunggu Verifikasi"]
    I --> J["Kirim Notifikasi ke Pengelola Gedung"]
    J --> K(["Selesai"])

    C -->|Ruangan| L["Pilih Ruangan, Tanggal, Jam, dan Jenis Penggunaan"]
    L --> M{"Jenis Penggunaan?"}
    M -->|Rutin| N["Cek Bentrok Jadwal Akademik & Slot Terkunci"]
    N -->|Bentrok| O["Tampilkan Pesan Bentrok (409)"]
    O --> L
    N -->|Kosong| P["Status Langsung Disetujui & Kunci Jadwal"]
    P --> K

    M -->|Event Kegiatan| Q["Wajib Unggah / Pindai Surat Permohonan (PDF)"]
    Q --> R["Cek Bentrok & Validasi PDF"]
    R -->|Valid| I
    R -->|Tidak Valid| H
```

### 2.2 Alur Acara Kampus, Penggusuran & Konsultasi Jadwal Pengganti

Menjelaskan proses ketika pengelola mendaftarkan acara resmi kampus yang berbenturan dengan jadwal mahasiswa, serta alur konsultasi pencarian jadwal pengganti (termasuk untuk pengajuan yang ditolak).

```mermaid
flowchart TD
    A(["Mulai"]) --> B["Pengelola Daftarkan Acara Kampus"]
    B --> C{"Ada Reservasi Mahasiswa yang Bentrok?"}
    C -->|Tidak| D["Simpan Acara & Kunci Jadwal"]
    D --> Z(["Selesai"])

    C -->|Ya| E["Ubah Status Reservasi Terdampak Menjadi Tergusur"]
    E --> F["Buka Kasus Penyesuaian Jadwal & Kirim Notifikasi"]
    F --> G["Mahasiswa Membuka Ruang Konsultasi"]
    G --> H["Mahasiswa Meminta Opsi Jadwal / Ruangan Pengganti"]
    H --> I["Sistem Mencari Ruangan & Jam Kosong"]
    I --> J["Tampilkan Kartu Opsi Pengganti ke Mahasiswa"]
    J --> K{"Mahasiswa Memilih Opsi?"}
    K -->|Minta Opsi Lain| H
    K -->|Pilih Opsi| L["Ajukan Ulang Jadwal Pengganti"]
    L --> M{"Kategori Lokasi Pengganti?"}
    M -->|Ruangan Rutin| N["Disetujui Otomatis & Kasus Selesai"]
    M -->|Gedung / Event| O["Menunggu Persetujuan Pengelola"]
    N --> Z
    O --> Z
```

### 2.3 Alur Upload & Integrasi Jadwal Kuliah (Bagian Akademik)

```mermaid
flowchart TD
    A(["Mulai"]) --> B["Staf Akademik Buka Menu Upload Jadwal"]
    B --> C["Unggah Berkas Excel (.xlsx) atau CSV"]
    C --> D["Klik Pindai Jadwal"]
    D --> E["Sistem Membaca Baris, Mencocokkan Prodi, Ruangan, & Jam"]
    E --> F["Tampilkan Pratinjau Status (Siap / Bentrok / Perlu Perbaikan)"]
    F --> G{"Ada Baris Siap Integrasi?"}
    G -->|Tidak| H["Perbaiki Berkas & Unggah Ulang"]
    H --> C
    G -->|Ya| I["Klik Integrasikan Jadwal ke Ruangan"]
    I --> J["Simpan ke Tabel Jadwal Akademik & Nonaktifkan Versi Lama"]
    J --> K["Jadwal Kuliah Aktif di Kalender Ruangan"]
    K --> Z(["Selesai"])
```

### 2.4 Alur Laporan Kerusakan Fasilitas

```mermaid
flowchart TD
    A(["Mulai"]) --> B["Mahasiswa Buka Halaman Lapor Fasilitas / Asisten"]
    B --> C["Pilih Lokasi, Isi Keluhan, & Lampirkan Foto (Opsional)"]
    C --> D["Kirim Laporan"]
    D --> E["Sistem Analisis Keluhan & Tandai Status Fasilitas Lokasi"]
    E --> F["Laporan Masuk ke Daftar Kerusakan Pengelola"]
    F --> G["Pengelola Memproses & Memperbaiki Fasilitas"]
    G --> H["Pengelola Ubah Status Laporan Menjadi Selesai"]
    H --> I["Status Fasilitas pada Lokasi Otomatis Pulih"]
    I --> Z(["Selesai"])
```

---

## 3. Sequence Diagram

### 3.1 Sequence Diagram: Pengajuan Reservasi (`POST /api/reservasi`)

```mermaid
sequenceDiagram
    actor M as Mahasiswa
    participant UI as Halaman Ajukan
    participant Ctrl as ReservasiController
    participant Svc as ReservationService
    participant Doc as DocumentService
    participant DB as PostgreSQL

    M->>UI: Isi form peminjaman & klik kirim
    UI->>Ctrl: POST /api/reservasi (FormData)
    Ctrl->>Svc: ajukanReservasi(user, data, fileSurat)
    Svc->>DB: Cek lokasi aktif & kapasitas
    alt Lokasi = Ruangan (Rutin)
        Svc->>DB: Cek bentrok academic_schedules
        Svc->>DB: Simpan reservasi (status = disetujui)
        Svc->>DB: INSERT slot_terkunci (GiST check)
        DB-->>Svc: Berhasil / Error 409 jika bentrok
        Svc-->>Ctrl: Data reservasi disetujui
    else Lokasi = Gedung atau Ruangan (Event Kegiatan)
        Svc->>Doc: validatePdfUpload(fileSurat)
        Svc->>DB: Simpan berkas surat & data surat
        Svc->>DB: Simpan reservasi (status = menunggu)
        Svc->>DB: Buat notifikasi ke Pengelola Gedung
        Svc-->>Ctrl: Data reservasi menunggu verifikasi
    end
    Ctrl-->>UI: HTTP 201 + pesan & detail booking
    UI-->>M: Tampilkan kode booking & status
```

### 3.2 Sequence Diagram: Konsultasi Jadwal Pengganti (`POST /api/kasus/{id}/pesan`)

```mermaid
sequenceDiagram
    actor M as Mahasiswa
    participant UI as Halaman Negosiasi
    participant Ctrl as KasusController
    participant Agent as AgenPenjadwalService
    participant LLM as LayananLlmService
    participant DB as PostgreSQL

    M->>UI: Ketik pesan permintaan jadwal pengganti
    UI->>Ctrl: POST /api/kasus/{id}/pesan
    Ctrl->>DB: Simpan pesan pengguna (pesan_negosiasi)
    Ctrl->>Agent: prosesGiliran(kasus, pesan)
    Agent->>DB: Cari lokasi & slot_terkunci yang kosong
    Agent->>LLM: Kirim konteks jadwal & pesan pengguna
    LLM-->>Agent: Rekomendasi jawaban & opsi jadwal
    Agent->>DB: Simpan usulan_agent, pesan_negosiasi, & log_agent
    Agent-->>Ctrl: Balasan & daftar kartu usulan
    Ctrl-->>UI: JSON pesan terbaru & opsi pengganti
    UI-->>M: Tampilkan balasan & tombol "Pilih ini"
```

### 3.3 Sequence Diagram: Verifikasi Pengajuan oleh Pengelola (`POST /api/pengelola/reservasi/{id}/setuju`)

```mermaid
sequenceDiagram
    actor P as Pengelola Gedung
    participant UI as Halaman Periksa Pengajuan
    participant Ctrl as PengelolaGedungController
    participant App as ApprovalService
    participant DB as PostgreSQL

    P->>UI: Periksa surat PDF & klik Setujui
    UI->>Ctrl: POST /api/pengelola/reservasi/{id}/setuju
    Ctrl->>App: setujui(pengelola, reservasiId)
    App->>DB: Cek hak akses pengelola_lokasi
    App->>DB: INSERT slot_terkunci (cek bentrok GiST)
    App->>DB: Update status reservasi = disetujui
    App->>DB: Buat record Memo resmi & Notifikasi mahasiswa
    App-->>Ctrl: Data reservasi & memo
    Ctrl-->>UI: HTTP 200 (Berhasil disetujui)
    UI-->>P: Tampilkan notifikasi sukses
```

---

## 4. Class Diagram (Model & Relasi Database)

Menggambarkan entitas utama pada lapisan model (`backend/app/Models`) beserta relasi antar tabel di PostgreSQL.

```mermaid
classDiagram
    class Pengguna {
        +UUID id
        +String nama
        +String email
        +String peran
        +String organisasi
        +String no_hp
        +Boolean aktif
    }

    class Lokasi {
        +UUID id
        +String nama
        +String jenis
        +Int kapasitas
        +JSONB fasilitas
        +Boolean aktif
    }

    class PengelolaLokasi {
        +UUID id
        +UUID pengguna_id
        +UUID lokasi_id
    }

    class Reservasi {
        +UUID id
        +String kode
        +UUID pengguna_id
        +UUID lokasi_id
        +UUID surat_id
        +String keperluan
        +DateTime mulai
        +DateTime selesai
        +String status
        +String jenis_penggunaan
        +String alur_persetujuan
        +String alasan_tolak
    }

    class Surat {
        +UUID id
        +UUID pengguna_id
        +String nama_asli
        +String path_berkas
        +Int ukuran_byte
    }

    class Memo {
        +UUID id
        +UUID reservasi_id
        +String nomor_memo
        +String path_berkas
        +String status
    }

    class SlotTerkunci {
        +UUID id
        +UUID lokasi_id
        +TSTZRANGE rentang
        +String sumber
        +UUID reservasi_id
        +UUID acara_id
    }

    class AcaraKampus {
        +UUID id
        +String nama
        +UUID lokasi_id
        +DateTime mulai
        +DateTime selesai
        +UUID dibuat_oleh
    }

    class KasusPenggusuran {
        +UUID id
        +UUID reservasi_id
        +UUID acara_id
        +String alasan
        +String status
        +UUID reservasi_pengganti_id
    }

    class PesanNegosiasi {
        +UUID id
        +UUID kasus_id
        +String pengirim
        +String isi
    }

    class UsulanAgent {
        +UUID id
        +UUID kasus_id
        +UUID lokasi_id
        +DateTime mulai
        +DateTime selesai
        +Boolean dipilih
    }

    class AcademicPeriod {
        +UUID id
        +String tahun_ajaran
        +String semester
        +Date tanggal_mulai
        +Date tanggal_selesai
    }

    class AcademicSchedule {
        +UUID id
        +UUID academic_period_id
        +UUID lokasi_id
        +String nama_mata_kuliah
        +String nama_dosen
        +String hari
        +Time jam_mulai
        +Time jam_selesai
        +Boolean aktif
    }

    class LaporanFasilitas {
        +UUID id
        +UUID lokasi_id
        +UUID pelapor_id
        +String ringkasan
        +String isi
        +String foto_path
        +String status
    }

    Pengguna "1" --> "0..*" PengelolaLokasi : ditugaskan
    Lokasi "1" --> "0..*" PengelolaLokasi : dikelola
    Pengguna "1" --> "0..*" Reservasi : mengajukan
    Lokasi "1" --> "0..*" Reservasi : dipinjam
    Surat "0..1" <-- "1" Reservasi : melampirkan
    Reservasi "1" --> "0..1" Memo : menerbitkan
    Reservasi "1" --> "0..1" SlotTerkunci : mengunci
    Lokasi "1" --> "0..*" SlotTerkunci : memiliki
    AcaraKampus "1" --> "0..*" SlotTerkunci : mengunci
    Reservasi "1" --> "0..1" KasusPenggusuran : memicu
    AcaraKampus "0..1" --> "0..*" KasusPenggusuran : menyebabkan
    KasusPenggusuran "1" --> "0..*" PesanNegosiasi : memuat
    KasusPenggusuran "1" --> "0..*" UsulanAgent : menghasilkan
    AcademicPeriod "1" --> "0..*" AcademicSchedule : menaungi
    Lokasi "1" --> "0..*" AcademicSchedule : digunakan
    Lokasi "1" --> "0..*" LaporanFasilitas : dilaporkan
    Pengguna "0..1" --> "0..*" LaporanFasilitas : melapor
```

---

## 5. Deployment & Architecture Diagram

Menggambarkan arsitektur infrastruktur aplikasi yang berjalan pada server produksi (`smartspace-polinela.my.id`).

```mermaid
flowchart LR
    subgraph Client ["Perangkat Pengguna"]
        Browser["Browser (Desktop / Mobile)\nReact + Vite + Tailwind CSS + FullCalendar"]
    end

    subgraph VPS ["Server Produksi (Ubuntu VPS)"]
        Nginx["Nginx Web Server\nHTTPS / Reverse Proxy"]
        Laravel["Backend API (Laravel / PHP-FPM)\nAuth Sanctum, Reservasi, Akademik, DomPDF"]
        Storage["Local Storage\nSurat PDF, Memo, Foto Laporan"]
        PG[("PostgreSQL Database\nGiST Exclusion Constraint Anti-Bentrok")]
    end

    subgraph External ["Layanan Eksternal"]
        LLM["Provider LLM API\n(Gemini / Groq / OpenRouter)"]
        WA["WhatsApp Deep Link\n(wa.me)"]
    end

    Browser <-->|"HTTPS (REST API / JSON)"| Nginx
    Nginx <-->|"Static Assets (dist/)"| Browser
    Nginx <-->|"FastCGI (/api/*)"| Laravel
    Laravel <-->|"SQL / Eloquent"| PG
    Laravel <-->|"Baca / Tulis Berkas"| Storage
    Laravel <-->|"HTTPS API"| LLM
    Browser -.->|"Buka Tautan Koordinasi"| WA
```
