<?php

namespace App\Services;

use App\Events\OrderPaid;
use App\Models\Order;
use App\Models\Setting;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class MidtransPaymentService
{
    protected string $serverKey;

    protected string $clientKey;

    protected bool $isProduction;

    protected string $baseUrl;

    protected string $snapUrl;

    public function __construct()
    {
        $dbServerKey = '';
        $dbClientKey = '';
        $dbMode = '';

        try {
            $dbServerKey = (string) (Setting::where('key', 'rajaongkir_payment_key')->value('value') ?? '');
            $dbClientKey = (string) (Setting::where('key', 'midtrans_client_key')->value('value') ?? '');
            $dbMode = (string) (Setting::where('key', 'rajaongkir_payment_mode')->value('value') ?? '');
        } catch (\Throwable) {
            // Fallback to config if settings table is unavailable (e.g. during migrations)
        }

        $this->serverKey = trim($dbServerKey !== ''
            ? $dbServerKey
            : (string) config('services.midtrans.server_key', ''));

        $this->clientKey = trim($dbClientKey !== ''
            ? $dbClientKey
            : (string) config('services.midtrans.client_key', ''));

        $this->isProduction = $dbMode !== ''
            ? $dbMode === 'production'
            : filter_var(config('services.midtrans.is_production', false), FILTER_VALIDATE_BOOLEAN);

        \Midtrans\Config::$serverKey = $this->serverKey;
        \Midtrans\Config::$isProduction = $this->isProduction;
        \Midtrans\Config::$isSanitized = true;
        \Midtrans\Config::$is3ds = true;

        $this->baseUrl = $this->isProduction
            ? 'https://api.midtrans.com'
            : 'https://api.sandbox.midtrans.com';
        $this->snapUrl = $this->isProduction
            ? 'https://app.midtrans.com'
            : 'https://app.sandbox.midtrans.com';
    }

    /**
     * Return supported Midtrans payment methods for admin sync.
     *
     * @return array<string, mixed>
     */
    public function getPaymentMethods(): array
    {
        return [
            'success' => true,
            'data' => [
                ['payment_type' => 'va', 'bank_code' => 'BCA', 'display_name' => 'BCA Virtual Account', 'logo_url' => '/images/payment/bca.svg'],
                ['payment_type' => 'va', 'bank_code' => 'MANDIRI', 'display_name' => 'Mandiri Virtual Account', 'logo_url' => '/images/payment/mandiri.svg'],
                ['payment_type' => 'va', 'bank_code' => 'BNI', 'display_name' => 'BNI Virtual Account', 'logo_url' => '/images/payment/bni.svg'],
                ['payment_type' => 'va', 'bank_code' => 'BRI', 'display_name' => 'BRI Virtual Account', 'logo_url' => '/images/payment/bri.svg'],
                ['payment_type' => 'va', 'bank_code' => 'PERMATA', 'display_name' => 'Permata Virtual Account', 'logo_url' => '/images/payment/permata.svg'],
                ['payment_type' => 'va', 'bank_code' => 'CIMB', 'display_name' => 'CIMB Niaga Virtual Account', 'logo_url' => '/images/payment/cimb.svg'],
                ['payment_type' => 'va', 'bank_code' => 'BSI', 'display_name' => 'BSI Virtual Account', 'logo_url' => '/images/payment/bsi.svg'],
                ['payment_type' => 'va', 'bank_code' => 'DANAMON', 'display_name' => 'Danamon Virtual Account', 'logo_url' => '/images/payment/danamon.svg'],
                ['payment_type' => 'qris', 'bank_code' => '', 'display_name' => 'QRIS (Midtrans)', 'logo_url' => '/images/payment/qris.svg'],
                ['payment_type' => 'ewallet', 'bank_code' => 'GOPAY', 'display_name' => 'GoPay (Midtrans)', 'logo_url' => '/images/payment/gopay.svg'],
                ['payment_type' => 'ewallet', 'bank_code' => 'SHOPEEPAY', 'display_name' => 'ShopeePay (Midtrans)', 'logo_url' => '/images/payment/shopeepay.svg'],
                ['payment_type' => 'cstore', 'bank_code' => 'ALFAMART', 'display_name' => 'Alfamart', 'logo_url' => '/images/payment/alfamart.svg'],
                ['payment_type' => 'cstore', 'bank_code' => 'INDOMARET', 'display_name' => 'Indomaret', 'logo_url' => '/images/payment/indomaret.svg'],
                ['payment_type' => 'cc', 'bank_code' => 'CREDIT_CARD', 'display_name' => 'Kartu Kredit / Debit (Visa / Mastercard / JCB)', 'logo_url' => '/images/payment/cc.svg'],
            ],
        ];
    }

    /**
     * Create a Midtrans transaction (Core API non-redirect for VA/QRIS/eWallet/CStore, Snap for Credit Card).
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
        if ($this->serverKey === '') {
            return [
                'success' => false,
                'message' => 'Kredensial Midtrans (MIDTRANS_SERVER_KEY) belum dikonfigurasi.',
            ];
        }

        $grossAmount = (int) round($amount);
        $expiryMinutes = max(15, $expiryDuration > 1440 ? (int) ceil($expiryDuration / 60) : $expiryDuration);
        $upperType = strtoupper($paymentType);
        $upperChannel = strtoupper((string) $channelCode);

        $basePayload = [
            'transaction_details' => [
                'order_id' => $orderNumber,
                'gross_amount' => $grossAmount,
            ],
            'customer_details' => [
                'first_name' => $customerName ?: 'Customer',
                'email' => $customerEmail ?: 'customer@aromapalace.id',
                'phone' => $customerPhone ?: '08000000000',
            ],
            'custom_expiry' => [
                'expiry_duration' => $expiryMinutes,
                'unit' => 'minute',
            ],
        ];

        $isCc = $upperType === 'CC' || $upperChannel === 'CREDIT_CARD';

        if ($isCc) {
            return [
                'success' => true,
                'data' => [
                    'payment_id' => $orderNumber,
                    'va_number' => null,
                    'qr_string' => null,
                    'payment_url' => null,
                    'payment_link' => null,
                    'expired_at' => null,
                ],
            ];
        }

        $payload = $basePayload;

        if ($upperType === 'QRIS') {
            $payload['payment_type'] = 'qris';
            $payload['qris'] = ['acquirer' => 'gopay'];
        } elseif ($upperType === 'EWALLET') {
            $ewalletType = match ($upperChannel) {
                'SHOPEEPAY' => 'shopeepay',
                default => 'gopay',
            };
            $payload['payment_type'] = $ewalletType;
        } elseif ($upperType === 'CSTORE' || in_array($upperChannel, ['ALFAMART', 'INDOMARET'], true)) {
            $payload['payment_type'] = 'cstore';
            $payload['cstore'] = [
                'store' => $upperChannel === 'INDOMARET' ? 'indomaret' : 'alfamart',
                'message' => 'Pembayaran Aroma Palace',
            ];
        } elseif ($upperChannel === 'MANDIRI') {
            $payload['payment_type'] = 'echannel';
            $payload['echannel'] = [
                'bill_info1' => 'Payment:',
                'bill_info2' => 'Aroma Palace',
            ];
        } elseif ($upperChannel === 'PERMATA') {
            $payload['payment_type'] = 'permata';
        } else {
            $bank = match ($upperChannel) {
                'BNI' => 'bni',
                'BRI' => 'bri',
                'CIMB' => 'cimb',
                'BSI' => 'bsi',
                'DANAMON' => 'danamon',
                default => 'bca',
            };
            $payload['payment_type'] = 'bank_transfer';
            $payload['bank_transfer'] = ['bank' => $bank];
        }

        try {
            $response = Http::timeout(20)
                ->withBasicAuth($this->serverKey, '')
                ->acceptJson()
                ->post($this->baseUrl.'/v2/charge', $payload);

            $data = $response->json() ?? [];
            $statusCode = (string) ($data['status_code'] ?? $response->status());

            if (! $response->successful() || ! in_array($statusCode, ['200', '201'], true)) {
                Log::error('MidtransPaymentService createPayment failed', [
                    'status' => $response->status(),
                    'order' => $orderNumber,
                    'response' => $data,
                ]);

                $rawError = $data['status_message']
                    ?? ($data['validation_messages'][0] ?? null)
                    ?? 'Gagal membuat transaksi pembayaran Midtrans.';
                $errorMsg = is_string($rawError) ? $rawError : (string) json_encode($rawError);

                return [
                    'success' => false,
                    'message' => $errorMsg,
                    'raw' => $data,
                ];
            }

            $vaNumber = $data['va_numbers'][0]['va_number']
                ?? ($data['permata_va_number']
                ?? ($data['payment_code'] ?? null));

            if (! $vaNumber && ! empty($data['bill_key'])) {
                $billerCode = (string) ($data['biller_code'] ?? '');
                $vaNumber = $billerCode !== ''
                    ? $billerCode.' - '.$data['bill_key']
                    : (string) $data['bill_key'];
            }

            $qrString = $data['qr_string'] ?? null;
            $paymentUrl = null;
            if (! empty($data['actions']) && is_array($data['actions'])) {
                foreach ($data['actions'] as $action) {
                    if (in_array($action['name'] ?? '', ['deeplink-redirect', 'generate-qr-code'], true)) {
                        $paymentUrl = $action['url'] ?? $paymentUrl;
                        if (($action['name'] ?? '') === 'deeplink-redirect') {
                            break;
                        }
                    }
                }
            }

            $expiredAt = null;
            if (! empty($data['expiry_time']) && is_scalar($data['expiry_time'])) {
                $expiredAt = (string) $data['expiry_time'];
            }

            return [
                'success' => true,
                'data' => [
                    'payment_id' => $data['transaction_id'] ?? $orderNumber,
                    'va_number' => $vaNumber,
                    'qr_string' => $qrString,
                    'payment_url' => $paymentUrl,
                    'payment_link' => $paymentUrl,
                    'expired_at' => $expiredAt,
                    'raw' => $data,
                ],
            ];
        } catch (\Throwable $e) {
            Log::error('MidtransPaymentService createPayment exception', [
                'order' => $orderNumber,
                'message' => $e->getMessage(),
            ]);

            return [
                'success' => false,
                'message' => 'Terjadi kesalahan koneksi ke Midtrans: '.$e->getMessage(),
            ];
        }
    }

    /**
     * Create a Midtrans Snap transaction (used for Credit Card).
     *
     * @param  array<string, mixed>  $payload
     * @return array<string, mixed>
     */
    protected function createSnapTransaction(string $orderNumber, array $payload): array
    {
        try {
            $response = Http::timeout(20)
                ->withBasicAuth($this->serverKey, '')
                ->acceptJson()
                ->post($this->snapUrl.'/snap/v1/transactions', $payload);

            $data = $response->json() ?? [];

            if (! $response->successful() || empty($data['redirect_url'])) {
                Log::error('MidtransPaymentService createSnapTransaction failed', [
                    'status' => $response->status(),
                    'order' => $orderNumber,
                    'response' => $data,
                ]);

                $rawError = $data['error_messages'][0]
                    ?? $data['status_message']
                    ?? 'Gagal membuat transaksi Snap Midtrans.';
                $errorMsg = is_string($rawError) ? $rawError : (string) json_encode($rawError);

                return [
                    'success' => false,
                    'message' => $errorMsg,
                    'raw' => $data,
                ];
            }

            return [
                'success' => true,
                'data' => [
                    'payment_id' => $data['token'] ?? $orderNumber,
                    'va_number' => null,
                    'qr_string' => null,
                    'payment_url' => $data['redirect_url'],
                    'payment_link' => $data['redirect_url'],
                    'expired_at' => null,
                    'raw' => $data,
                ],
            ];
        } catch (\Throwable $e) {
            Log::error('MidtransPaymentService createSnapTransaction exception', [
                'order' => $orderNumber,
                'message' => $e->getMessage(),
            ]);

            return [
                'success' => false,
                'message' => 'Terjadi kesalahan koneksi ke Midtrans Snap: '.$e->getMessage(),
            ];
        }
    }

    /**
     * Query transaction status from Midtrans.
     *
     * @return array<string, mixed>
     */
    public function getPaymentStatus(string $orderNumber): array
    {
        if ($this->serverKey === '') {
            return [
                'success' => false,
                'message' => 'Kredensial Midtrans belum dikonfigurasi.',
            ];
        }

        try {
            $response = Http::timeout(15)
                ->withBasicAuth($this->serverKey, '')
                ->acceptJson()
                ->get($this->baseUrl.'/v2/'.urlencode($orderNumber).'/status');

            $data = $response->json() ?? [];

            if (! $response->successful()) {
                return [
                    'success' => false,
                    'message' => $data['status_message'] ?? 'Gagal mengecek status Midtrans.',
                    'raw' => $data,
                ];
            }

            $txStatus = strtolower((string) ($data['transaction_status'] ?? ''));
            $fraudStatus = strtolower((string) ($data['fraud_status'] ?? ''));

            $normalized = match (true) {
                $txStatus === 'settlement' => 'paid',
                $txStatus === 'capture' && ($fraudStatus === '' || $fraudStatus === 'accept') => 'paid',
                in_array($txStatus, ['expire', 'cancel', 'deny'], true) => 'expired',
                default => $txStatus,
            };

            return [
                'success' => true,
                'data' => [
                    'status' => $normalized,
                    'raw' => $data,
                ],
            ];
        } catch (\Throwable $e) {
            Log::error('MidtransPaymentService getPaymentStatus exception', [
                'order' => $orderNumber,
                'message' => $e->getMessage(),
            ]);

            return [
                'success' => false,
                'message' => $e->getMessage(),
            ];
        }
    }

    public function getClientKey(): string
    {
        return $this->clientKey;
    }

    public function isProduction(): bool
    {
        return $this->isProduction;
    }

    /**
     * Charge Credit Card directly via Midtrans Core API (/v2/charge) with 3DS.
     *
     * @return array<string, mixed>
     */
    public function chargeCreditCard(Order $order, string $tokenId): array
    {
        if ($this->serverKey === '') {
            return [
                'success' => false,
                'message' => 'Kredensial Midtrans (MIDTRANS_SERVER_KEY) belum dikonfigurasi.',
            ];
        }

        $payload = [
            'payment_type' => 'credit_card',
            'transaction_details' => [
                'order_id' => $order->order_number,
                'gross_amount' => (int) round((float) $order->total_amount),
            ],
            'credit_card' => [
                'token_id' => $tokenId,
                'authentication' => true,
            ],
            'customer_details' => [
                'first_name' => $order->recipient_name ?: 'Customer',
                'email' => $order->user?->email ?: 'customer@aromapalace.id',
                'phone' => $order->recipient_phone ?: '08000000000',
            ],
        ];

        try {
            $response = Http::timeout(20)
                ->withBasicAuth($this->serverKey, '')
                ->acceptJson()
                ->post($this->baseUrl.'/v2/charge', $payload);

            $data = $response->json() ?? [];
            $statusCode = (string) ($data['status_code'] ?? $response->status());

            if (! $response->successful() || ! in_array($statusCode, ['200', '201'], true)) {
                $rawError = $data['status_message']
                    ?? ($data['validation_messages'][0] ?? null)
                    ?? 'Gagal memproses kartu kredit.';

                return [
                    'success' => false,
                    'message' => is_string($rawError) ? $rawError : (string) json_encode($rawError),
                    'raw' => $data,
                ];
            }

            $txStatus = strtolower((string) ($data['transaction_status'] ?? ''));
            $fraudStatus = strtolower((string) ($data['fraud_status'] ?? ''));
            $redirectUrl = $data['redirect_url'] ?? null;

            $isPaid = $txStatus === 'settlement'
                || ($txStatus === 'capture' && ($fraudStatus === '' || $fraudStatus === 'accept'));

            if ($isPaid && $order->payment_status !== 'paid') {
                DB::transaction(function () use ($order): void {
                    $order->update([
                        'payment_status' => 'paid',
                        'status' => 'diproses',
                        'paid_at' => now(),
                    ]);
                });

                try {
                    event(new OrderPaid($order));
                } catch (\Throwable $e) {
                    Log::warning('Broadcast OrderPaid failed: '.$e->getMessage());
                }
            }

            return [
                'success' => true,
                'paid' => $isPaid,
                'redirect_url' => $redirectUrl,
                'transaction_status' => $txStatus,
            ];
        } catch (\Throwable $e) {
            Log::error('MidtransPaymentService chargeCreditCard exception', [
                'order' => $order->order_number,
                'message' => $e->getMessage(),
            ]);

            return [
                'success' => false,
                'message' => 'Terjadi kesalahan koneksi ke Midtrans: '.$e->getMessage(),
            ];
        }
    }

    /**
     * Expire a pending transaction in Midtrans.
     */
    public function expireTransaction(string $orderNumber): void
    {
        if ($this->serverKey === '' || $orderNumber === '') {
            return;
        }

        try {
            Http::timeout(10)
                ->withBasicAuth($this->serverKey, '')
                ->acceptJson()
                ->post($this->baseUrl.'/v2/'.urlencode($orderNumber).'/expire');
        } catch (\Throwable $e) {
            Log::warning('Midtrans expireTransaction failed', [
                'order' => $orderNumber,
                'message' => $e->getMessage(),
            ]);
        }
    }

    /**
     * Parse and verify incoming Midtrans notification using official Midtrans SDK.
     *
     * @return array<string, mixed>
     */
    public function parseNotification(): array
    {
        $notification = new \Midtrans\Notification;

        return [
            'order_id' => (string) ($notification->order_id ?? ''),
            'transaction_status' => (string) ($notification->transaction_status ?? ''),
            'fraud_status' => (string) ($notification->fraud_status ?? ''),
        ];
    }

    /**
     * Verify incoming Midtrans webhook signature_key.
     *
     * @param  array<string, mixed>  $payload
     */
    public function verifyWebhookSignature(array $payload): bool
    {
        $orderId = (string) ($payload['order_id'] ?? '');
        $statusCode = (string) ($payload['status_code'] ?? '');
        $grossAmount = (string) ($payload['gross_amount'] ?? '');
        $signatureKey = strtolower((string) ($payload['signature_key'] ?? ''));

        if ($orderId === '' || $statusCode === '' || $grossAmount === '' || $signatureKey === '') {
            return false;
        }

        $expected = hash('sha512', $orderId.$statusCode.$grossAmount.$this->serverKey);
        if (hash_equals($expected, $signatureKey)) {
            return true;
        }

        $formattedAmount = number_format((float) $grossAmount, 2, '.', '');
        $expectedFormatted = hash('sha512', $orderId.$statusCode.$formattedAmount.$this->serverKey);

        return hash_equals($expectedFormatted, $signatureKey);
    }

    /**
     * Process Midtrans HTTP notification webhook.
     *
     * @param  array<string, mixed>  $payload
     * @return array<string, mixed>
     */
    public function handleCallback(array $payload): array
    {
        $orderNumber = (string) ($payload['order_id'] ?? '');
        $txStatus = strtolower((string) ($payload['transaction_status'] ?? ''));
        $fraudStatus = strtolower((string) ($payload['fraud_status'] ?? ''));

        if ($orderNumber === '') {
            return [
                'success' => false,
                'message' => 'Order ID tidak ditemukan.',
            ];
        }

        $order = Order::where('order_number', $orderNumber)->first();
        if (! $order) {
            return [
                'success' => false,
                'message' => 'Order tidak ditemukan.',
            ];
        }

        $isPaid = $txStatus === 'settlement'
            || ($txStatus === 'capture' && ($fraudStatus === '' || $fraudStatus === 'accept'));

        if ($isPaid && $order->payment_status !== 'paid') {
            DB::transaction(function () use ($order): void {
                $order->update([
                    'payment_status' => 'paid',
                    'status' => 'diproses',
                    'paid_at' => now(),
                ]);
            });

            event(new OrderPaid($order));
        } elseif (in_array($txStatus, ['expire', 'cancel', 'deny'], true) && $order->payment_status !== 'paid') {
            app(OrderService::class)->cancelOrder($order, "Pembayaran Midtrans {$txStatus}.");
        }

        return [
            'success' => true,
            'order_number' => $order->order_number,
            'payment_status' => $order->payment_status,
        ];
    }
}
