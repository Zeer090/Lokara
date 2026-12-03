<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class DaftarRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true; // tamu boleh mendaftar
    }

    public function rules(): array
    {
        return [
            'nama'            => ['required', 'string', 'max:120'],
            'email'           => ['required', 'email', 'max:160', 'unique:pengguna,email'],
            'password'        => ['required', 'string', 'min:8', 'max:128'],
            'peran'           => ['required', 'in:pengguna,akademik,pengelola_gedung,pengelola_sistem'],
            'organisasi'      => ['nullable', 'string', 'max:160'],
            'no_hp'           => ['required', 'string', 'min:9', 'max:20', 'regex:/^[0-9+\-\s]{9,20}$/'],
            'kartu_identitas' => ['required', 'file', 'mimes:jpg,jpeg,png,pdf', 'max:5120'],
        ];
    }

    public function messages(): array
    {
        return [
            'nama.required'            => 'Nama wajib diisi.',
            'nama.max'                 => 'Nama maksimal 120 karakter.',
            'email.required'           => 'Email wajib diisi.',
            'email.email'              => 'Format email tidak valid.',
            'email.unique'             => 'Email sudah terdaftar.',
            'email.max'                => 'Email maksimal 160 karakter.',
            'password.required'        => 'Password wajib diisi.',
            'password.min'             => 'Password minimal 8 karakter.',
            'password.max'             => 'Password maksimal 128 karakter.',
            'peran.required'           => 'Peran akun wajib dipilih.',
            'peran.in'                 => 'Peran yang dipilih tidak valid.',
            'organisasi.max'           => 'Nama organisasi/unit maksimal 160 karakter.',
            'no_hp.required'           => 'Nomor HP / WhatsApp wajib diisi.',
            'no_hp.min'                => 'Nomor HP minimal 9 digit.',
            'no_hp.max'                => 'Nomor HP maksimal 20 karakter.',
            'no_hp.regex'              => 'Format nomor HP / WhatsApp tidak valid.',
            'kartu_identitas.required' => 'Kartu identitas (KTM / Kartu Identitas Pengajar) wajib diunggah.',
            'kartu_identitas.mimes'    => 'Kartu identitas harus berformat JPG, PNG, atau PDF.',
            'kartu_identitas.max'      => 'Ukuran kartu identitas maksimal 5 MB.',
        ];
    }
}
