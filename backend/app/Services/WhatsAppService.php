<?php

namespace App\Services;

use App\Models\Pengaturan;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/**
 * WhatsAppService
 *
 * Mengirim notifikasi WhatsApp secara real-time ke nomor pemohon/pengguna
 * saat terjadi ACC, penolakan, penggusuran jadwal, atau verifikasi akun.
 * Mendukung Fonnte (default) atau custom HTTP Gateway melalui Pengaturan / .env.
 */
class WhatsAppService
{
    public function kirimPesan(?string $nomorTujuan, string $pesan): bool
    {
        $target = $this->normalisasiNomor($nomorTujuan);
        if (! $target) {
            return false;
        }

        $token = Pengaturan::where('kunci', 'wa_gateway_token')->value('nilai')
            ?: config('services.whatsapp.token')
            ?: env('WA_GATEWAY_TOKEN')
            ?: env('FONNTE_TOKEN');

        $gatewayUrl = Pengaturan::where('kunci', 'wa_gateway_url')->value('nilai')
            ?: env('WA_GATEWAY_URL')
            ?: 'https://api.fonnte.com/send';

        if (empty($token)) {
            Log::info('[WhatsAppService] Token gateway belum diisi; pesan tidak terkirim ke WA.', [
                'target'  => $target,
                'preview' => mb_substr($pesan, 0, 120),
            ]);
            return false;
        }

        try {
            $response = Http::timeout(6)
                ->withHeaders([
                    'Authorization' => $token,
                ])
                ->asForm()
                ->post($gatewayUrl, [
                    'target'      => $target,
                    'message'     => $pesan,
                    'countryCode' => '62',
                ]);

            if ($response->successful()) {
                Log::info('[WhatsAppService] Notifikasi WA terkirim.', ['target' => $target]);
                return true;
            }

            Log::warning('[WhatsAppService] Gateway WA mengembalikan status gagal.', [
                'target' => $target,
                'status' => $response->status(),
                'body'   => $response->body(),
            ]);
            return false;
        } catch (\Throwable $e) {
            Log::warning('[WhatsAppService] Gagal mengirim WA: ' . $e->getMessage(), [
                'target' => $target,
            ]);
            return false;
        }
    }

    public function normalisasiNomor(?string $nomor): ?string
    {
        if (! $nomor) {
            return null;
        }
        $clean = preg_replace('/[^0-9]/', '', $nomor);
        if (strlen($clean) < 9) {
            return null;
        }
        if (str_starts_with($clean, '0')) {
            return '62' . substr($clean, 1);
        }
        if (str_starts_with($clean, '8')) {
            return '62' . $clean;
        }
        return $clean;
    }
}
