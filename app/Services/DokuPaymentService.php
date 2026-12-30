<?php

namespace App\Services;

use App\Events\OrderPaid;
use App\Models\Order;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

class DokuPaymentService
{
    protected string $clientId;

    protected string $secretKey;

    protected string $baseUrl;

    public function __construct()
    {
        $this->clientId = (string) config('services.doku.client_id', '');
        $this->secretKey = (string) config('services.doku.secret_key', '');
        $isProduction = filter_var(config('services.doku.is_production', false), FILTER_VALIDATE_BOOLEAN);
        $this->baseUrl = $isProduction
            ? 'https://api.doku.com'
            : 'https://api-sandbox.doku.com';
    }

    /**
     * Return supported DOKU Direct API payment methods for admin sync.
     *
     * @return array<string, mixed>
     */
    public function getPaymentMethods(): array
    {
        return [
            'success' => true,
            'data' => [
                ['payment_type' => 'va', 'bank_code' => 'BCA', 'display_name' => 'BCA Virtual Account', 'logo_url' => null],
                ['payment_type' => 'va', 'bank_code' => 'MANDIRI', 'display_name' => 'Mandiri Virtual Account', 'logo_url' => null],
                ['payment_type' => 'va', 'bank_code' => 'BNI', 'display_name' => 'BNI Virtual Account', 'logo_url' => null],
                ['payment_type' => 'va', 'bank_code' => 'BRI', 'display_name' => 'BRI Virtual Account', 'logo_url' => null],
                ['payment_type' => 'va', 'bank_code' => 'BSI', 'display_name' => 'BSI Virtual Account', 'logo_url' => null],
                ['payment_type' => 'va', 'bank_code' => 'PERMATA', 'display_name' => 'Permata Virtual Account', 'logo_url' => null],
                ['payment_type' => 'va', 'bank_code' => 'DANAMON', 'display_name' => 'Danamon Virtual Account', 'logo_url' => null],
                ['payment_type' => 'va', 'bank_code' => 'CIMB', 'display_name' => 'CIMB Niaga Virtual Account', 'logo_url' => null],
                ['payment_type' => 'va', 'bank_code' => 'DOKU', 'display_name' => 'DOKU Virtual Account', 'logo_url' => null],
                ['payment_type' => 'qris', 'bank_code' => '', 'display_name' => 'QRIS (DOKU)', 'logo_url' => null],
                ['payment_type' => 'cstore', 'bank_code' => 'ALFAMART', 'display_name' => 'Alfamart', 'logo_url' => null],
                ['payment_type' => 'cstore', 'bank_code' => 'INDOMARET', 'display_name' => 'Indomaret', 'logo_url' => null],
                ['payment_type' => 'cc', 'bank_code' => 'CREDIT_CARD', 'display_name' => 'Kartu Kredit / Debit (Visa / Mastercard / JCB)', 'logo_url' => null],
                ['payment_type' => 'ewallet', 'bank_code' => 'OVO', 'display_name' => 'OVO (DOKU)', 'logo_url' => null],
                ['payment_type' => 'ewallet', 'bank_code' => 'DANA', 'display_name' => 'DANA (DOKU)', 'logo_url' => null],
                ['payment_type' => 'ewallet', 'bank_code' => 'SHOPEEPAY', 'display_name' => 'ShopeePay (DOKU)', 'logo_url' => null],
                ['payment_type' => 'ewallet', 'bank_code' => 'LINKAJA', 'display_name' => 'LinkAja (DOKU)', 'logo_url' => null],
            ],
        ];
    }

    /**
     * Generate DOKU HMAC-SHA256 signature.
     */
    protected function generateSignature(
        string $requestId,
        string $timestamp,
        string $requestTarget,
        ?string $digest = null
    ): string {
        $component = "Client-Id:{$this->clientId}\n"
            ."Request-Id:{$requestId}\n"
            ."Request-Timestamp:{$timestamp}\n"
            ."Request-Target:{$requestTarget}";

        if ($digest !== null) {
            $component .= "\nDigest:{$digest}";
        }

        $hmac = hash_hmac('sha256', $component, $this->secretKey, true);

        return 'HMACSHA256='.base64_encode($hmac);
    }

    /**
     * Resolve DOKU Direct API endpoint for a given payment type and channel.
     */
    protected function resolveEndpoint(string $paymentType, ?string $channelCode): string
    {
        if (
            strtoupper($paymentType) === 'CC'
            || strtoupper((string) $channelCode) === 'CREDIT_CARD'
            || strtoupper($paymentType) === 'QRIS'
            || strtoupper($paymentType) === 'EWALLET'
        ) {
            return '/checkout/v1/payment';
        }

        $bank = strtoupper((string) $channelCode);

        return match ($bank) {
            'ALFAMART' => '/alfa-online-to-offline/v2/payment-code',
            'INDOMARET' => '/indomaret-online-to-offline/v2/payment-code',
            'BCA' => '/bca-virtual-account/v2/payment-code',
            'MANDIRI' => '/mandiri-virtual-account/v2/payment-code',
            'BNI' => '/bni-virtual-account/v2/payment-code',
            'BRI' => '/bri-virtual-account/v2/payment-code',
            'BSI' => '/bsi-virtual-account/v2/payment-code',
            'PERMATA' => '/permata-virtual-account/v2/payment-code',
            'DANAMON' => '/danamon-virtual-account/v2/payment-code',
            'CIMB' => '/cimb-virtual-account/v2/payment-code',
            default => '/doku-virtual-account/v2/payment-code',
        };
    }

    /**
     * Create a non-redirect Direct API payment (Virtual Account or QRIS) in DOKU.
     *
     * @param  array<int, array<string, mixed>>  $items
     * @return array<string, mixed>
     */
    public function createPayment(
        string $orderNumber,
        string $paymentType,
        ?string $channelCode,
        float $amount,
        string $customerName,
        string $customerEmail,
        string $customerPhone,
        array $items = [],
        int $expiryDuration = 1440
    ): array {
        if ($this->clientId === '' || $this->secretKey === '') {
            return [
                'success' => false,
                'message' => 'Kredensial DOKU (Client-Id / Secret-Key) belum dikonfigurasi.',
            ];
        }

        $requestTarget = $this->resolveEndpoint($paymentType, $channelCode);
        $requestId = (string) Str::uuid();
        $timestamp = gmdate('Y-m-d\TH:i:s\Z');
        $expiryMinutes = max(15, $expiryDuration > 1440 ? (int) ceil($expiryDuration / 60) : $expiryDuration);

        $isCc = strtoupper($paymentType) === 'CC' || strtoupper((string) $channelCode) === 'CREDIT_CARD';
        $isQris = strtoupper($paymentType) === 'QRIS';
        $isEwallet = strtoupper($paymentType) === 'EWALLET';
        $isCstore = strtoupper($paymentType) === 'CSTORE' || in_array(strtoupper((string) $channelCode), ['ALFAMART', 'INDOMARET'], true);

        if ($isCc || $isQris || $isEwallet) {
            $methodType = match (true) {
                $isQris => 'QRIS',
                $isEwallet => match (strtoupper((string) $channelCode)) {
                    'OVO' => 'EMONEY_OVO',
                    'DANA' => 'EMONEY_DANA',
                    'SHOPEEPAY' => 'EMONEY_SHOPEE_PAY',
                    'LINKAJA' => 'EMONEY_LINKAJA',
                    default => 'EMONEY_OVO',
                },
                default => 'CREDIT_CARD',
            };

            $payload = [
                'order' => [
                    'invoice_number' => $orderNumber,
                    'amount' => (int) round($amount),
                ],
                'payment' => [
                    'payment_due_date' => $expiryMinutes,
                    'payment_method_types' => [$methodType],
                ],
                'customer' => [
                    'name' => $customerName ?: 'Customer',
                    'email' => $customerEmail ?: 'customer@aromapalace.id',
                ],
            ];
        } elseif ($isCstore) {
            $payload = [
                'order' => [
                    'invoice_number' => $orderNumber,
                    'amount' => (int) round($amount),
                ],
                'online_to_offline_info' => [
                    'expired_time' => $expiryMinutes,
                    'reusable_status' => false,
                    'info1' => 'Aroma Palace',
                ],
                'customer' => [
                    'name' => $customerName ?: 'Customer',
                    'email' => $customerEmail ?: 'customer@aromapalace.id',
                ],
            ];
        } else {
            $payload = [
                'order' => [
                    'invoice_number' => $orderNumber,
                    'amount' => (int) round($amount),
                ],
                'virtual_account_info' => [
                    'billing_type' => 'FIX_BILL',
                    'expired_time' => $expiryMinutes,
                    'reusable_status' => false,
                    'merchant_unique_reference' => substr((string) preg_replace('/[^A-Za-z0-9]/', '', $orderNumber), -12),
                    'info1' => 'Aroma Palace',
                ],
                'customer' => [
                    'name' => $customerName ?: 'Customer',
                    'email' => $customerEmail ?: 'customer@aromapalace.id',
                ],
            ];
        }

        $jsonBody = (string) json_encode($payload, JSON_UNESCAPED_SLASHES);
        $digest = base64_encode(hash('sha256', $jsonBody, true));
        $signature = $this->generateSignature($requestId, $timestamp, $requestTarget, $digest);

        try {
            $response = Http::timeout(20)
                ->withHeaders([
                    'Client-Id' => $this->clientId,
                    'Request-Id' => $requestId,
                    'Request-Timestamp' => $timestamp,
                    'Signature' => $signature,
                    'Content-Type' => 'application/json',
                ])
                ->withBody($jsonBody, 'application/json')
                ->post($this->baseUrl.$requestTarget);

            $data = $response->json() ?? [];

            if (! $response->successful()) {
                Log::error('DokuPaymentService createPayment failed', [
                    'status' => $response->status(),
                    'endpoint' => $requestTarget,
                    'order' => $orderNumber,
                    'response' => $data,
                ]);

                $rawError = $data['error']['message']
                    ?? $data['message']
                    ?? ($data['error_messages'][0] ?? null)
                    ?? 'Gagal membuat transaksi pembayaran DOKU.';
                $errorMsg = is_string($rawError) ? $rawError : (string) json_encode($rawError);

                return [
                    'success' => false,
                    'message' => $errorMsg,
                    'raw' => $data,
                ];
            }

            $paymentUrl = $data['response']['payment']['url'] ?? ($data['payment']['url'] ?? null);
            $vaNumber = $data['virtual_account_info']['virtual_account_number']
                ?? ($data['online_to_offline_info']['payment_code'] ?? null);
            $qrString = $data['qris_info']['qr_string'] ?? ($data['qr_code']['qr_string'] ?? ($data['payment']['qr_string'] ?? null));
            $rawExpiredAt = $data['virtual_account_info']['expired_date']
                ?? ($data['online_to_offline_info']['expired_date']
                ?? ($data['qris_info']['expired_date']
                ?? ($data['response']['payment']['expired_date'] ?? ($data['virtual_account_info']['expired_date_utc'] ?? null))));

            $expiredAt = null;
            if (! empty($rawExpiredAt) && is_scalar($rawExpiredAt)) {
                $rawStr = (string) $rawExpiredAt;
                if (preg_match('/^\d{14}$/', $rawStr) === 1) {
                    $expiredAt = \Carbon\Carbon::createFromFormat('YmdHis', $rawStr, 'Asia/Jakarta')?->toIso8601String();
                } else {
                    $expiredAt = $rawStr;
                }
            }

            return [
                'success' => true,
                'data' => [
                    'payment_id' => $requestId,
                    'va_number' => $vaNumber,
                    'qr_string' => $qrString,
                    'payment_url' => $paymentUrl,
                    'payment_link' => $paymentUrl,
                    'expired_at' => $expiredAt,
                    'raw' => $data,
                ],
            ];
        } catch (\Throwable $e) {
            Log::error('DokuPaymentService createPayment exception', [
                'order' => $orderNumber,
                'message' => $e->getMessage(),
            ]);

            return [
                'success' => false,
                'message' => 'Terjadi kesalahan koneksi ke DOKU: '.$e->getMessage(),
            ];
        }
    }

    /**
     * Query transaction status from DOKU.
     *
     * @return array<string, mixed>
     */
    public function getPaymentStatus(string $orderNumber): array
    {
        if ($this->clientId === '' || $this->secretKey === '') {
            return [
                'success' => false,
                'message' => 'Kredensial DOKU belum dikonfigurasi.',
            ];
        }

        $requestTarget = '/orders/v1/status/'.urlencode($orderNumber);
        $requestId = (string) Str::uuid();
        $timestamp = gmdate('Y-m-d\TH:i:s\Z');
        $signature = $this->generateSignature($requestId, $timestamp, $requestTarget);

        try {
            $response = Http::timeout(15)
                ->withHeaders([
                    'Client-Id' => $this->clientId,
                    'Request-Id' => $requestId,
                    'Request-Timestamp' => $timestamp,
                    'Signature' => $signature,
                ])
                ->get($this->baseUrl.$requestTarget);

            $data = $response->json() ?? [];

            if (! $response->successful()) {
                return [
                    'success' => false,
                    'message' => $data['error']['message'] ?? $data['message'] ?? 'Gagal mengecek status DOKU.',
                    'raw' => $data,
                ];
            }

            $txStatus = strtoupper((string) ($data['transaction']['status'] ?? ''));

            return [
                'success' => true,
                'data' => [
                    'status' => $txStatus,
                    'raw' => $data,
                ],
            ];
        } catch (\Throwable $e) {
            Log::error('DokuPaymentService getPaymentStatus exception', [
                'order' => $orderNumber,
                'message' => $e->getMessage(),
            ]);

            return [
                'success' => false,
                'message' => $e->getMessage(),
            ];
        }
    }

    /**
     * Verify incoming DOKU webhook signature.
     */
    public function verifyWebhookSignature(
        string $rawBody,
        ?string $signatureHeader,
        ?string $clientIdHeader,
        ?string $requestIdHeader,
        ?string $timestampHeader,
        string $requestTarget
    ): bool {
        if (! $signatureHeader || ! $clientIdHeader || ! $requestIdHeader || ! $timestampHeader) {
            return false;
        }

        if ($clientIdHeader !== $this->clientId) {
            return false;
        }

        $digest = base64_encode(hash('sha256', $rawBody, true));
        $expected = $this->generateSignature($requestIdHeader, $timestampHeader, $requestTarget, $digest);

        return hash_equals($expected, $signatureHeader);
    }

    /**
     * Process DOKU HTTP notification webhook.
     *
     * @param  array<string, mixed>  $payload
     * @return array<string, mixed>
     */
    public function handleCallback(array $payload): array
    {
        $invoiceNumber = (string) ($payload['order']['invoice_number'] ?? '');
        $txStatus = strtoupper((string) ($payload['transaction']['status'] ?? ''));

        if ($invoiceNumber === '') {
            return [
                'success' => false,
                'message' => 'Invoice number tidak ditemukan.',
            ];
        }

        $order = Order::where('order_number', $invoiceNumber)->first();
        if (! $order) {
            return [
                'success' => false,
                'message' => 'Order tidak ditemukan.',
            ];
        }

        if ($txStatus === 'SUCCESS' && $order->payment_status !== 'paid') {
            DB::transaction(function () use ($order): void {
                $order->update([
                    'payment_status' => 'paid',
                    'status' => 'diproses',
                    'paid_at' => now(),
                ]);
            });

            event(new OrderPaid($order));
        } elseif (in_array($txStatus, ['FAILED', 'EXPIRED'], true) && $order->payment_status !== 'paid') {
            app(OrderService::class)->cancelOrder($order, "Pembayaran DOKU {$txStatus}.");
        }

        return [
            'success' => true,
            'order_number' => $order->order_number,
            'payment_status' => $order->payment_status,
        ];
    }
}
