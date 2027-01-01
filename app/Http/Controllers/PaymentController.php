<?php

namespace App\Http\Controllers;

use App\Events\OrderPaid;
use App\Models\Order;
use App\Models\PaymentMethod;
use App\Services\FirebaseNotificationService;
use App\Services\OrderService;
use App\Services\MidtransPaymentService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;

class PaymentController extends Controller
{
    public function __construct(
        protected MidtransPaymentService $midtransPaymentService
    ) {}

    /**
     * Display the payment page with countdown and instructions.
     */
    public function show(Request $request, int|string $order): Response|RedirectResponse
    {
        $user = $request->user();

        if (is_numeric($order)) {
            $orderModel = $user->orders()->with(['items.product'])->find($order);
            if ($orderModel) {
                return redirect()->route('payment.show', ['order' => $orderModel->order_number]);
            }
        } else {
            $orderModel = $user->orders()->with(['items.product'])->where('order_number', $order)->first();
        }

        if (! $orderModel) {
            return redirect()->route('home')->with('error', 'Pesanan tidak ditemukan.');
        }

        $expiryTime = $orderModel->expired_at ?: ($orderModel->created_at ? $orderModel->created_at->copy()->addHours(24) : null);

        // Auto-cancel if unpaid (and NOT awaiting admin confirmation) after expired_at / 24 hours
        if (
            $orderModel->payment_status !== 'paid'
            && $orderModel->status !== 'menunggu_konfirmasi'
            && $expiryTime
            && $expiryTime->isPast()
        ) {
            app(OrderService::class)->cancelOrder($orderModel, 'Batas waktu pembayaran telah berakhir.');
            $orderModel->refresh();
        }

        $pm = PaymentMethod::where('code', $orderModel->payment_method)->first();
        if (! $pm && $orderModel->payment_channel) {
            $pm = PaymentMethod::where('name', $orderModel->payment_channel)->first();
        }
        $isManual = $orderModel->is_manual || ($pm && $pm->is_manual);

        $bankName = $pm?->name ?: ($orderModel->payment_channel ?: 'Transfer Bank Manual');
        $accountNumber = $pm?->account_number ?: $orderModel->payment_code;
        $accountName = $pm?->account_name ?: 'PT Aroma Palace Indonesia';

        return Inertia::render('payment', [
            'order' => [
                'id' => $orderModel->id,
                'order_number' => $orderModel->order_number,
                'recipient_name' => $orderModel->recipient_name,
                'created_at' => $orderModel->created_at?->toIso8601String(),
                'expired_at' => $expiryTime?->toIso8601String(),
                'pay_before' => $expiryTime?->format('d M Y, H:i').' WIB',
                'pay_before_formatted' => $expiryTime?->format('d M Y, H:i').' WIB',
                'payment_method' => $orderModel->payment_method,
                'payment_channel' => $orderModel->payment_channel ? trim((string) preg_replace('/\s*\(?RajaOngkir\)?/i', '', (string) $orderModel->payment_channel)) : null,
                'payment_code' => $orderModel->payment_code,
                'payment_status' => $orderModel->payment_status,
                'status' => $orderModel->status,
                'is_manual' => $isManual,
                'payment_proof' => $orderModel->payment_proof ? asset('storage/'.$orderModel->payment_proof) : null,
                'payment_proof_uploaded_at' => $orderModel->payment_proof_uploaded_at?->toIso8601String(),
                'payment_proof_uploaded_at_formatted' => $orderModel->payment_proof_uploaded_at?->format('d M Y, H:i').' WIB',
                'payment_sender_name' => $orderModel->payment_sender_name,
                'payment_notes' => $orderModel->payment_notes,
                'bank_details' => $isManual ? [
                    'bank_name' => $bankName,
                    'account_number' => $accountNumber,
                    'account_name' => $accountName,
                ] : null,
                'subtotal' => (int) $orderModel->subtotal,
                'subtotal_formatted' => 'Rp '.number_format($orderModel->subtotal, 0, ',', '.'),
                'shipping_cost' => (int) $orderModel->shipping_cost,
                'shipping_cost_formatted' => $orderModel->shipping_cost > 0 ? 'Rp '.number_format($orderModel->shipping_cost, 0, ',', '.') : 'Rp 0',
                'discount_amount' => (int) $orderModel->discount_amount,
                'discount_amount_formatted' => 'Rp '.number_format($orderModel->discount_amount, 0, ',', '.'),
                'bogo_discount' => (int) ($orderModel->bogo_discount ?? 0),
                'bogo_discount_formatted' => 'Rp '.number_format((int) ($orderModel->bogo_discount ?? 0), 0, ',', '.'),
                'voucher_discount' => max(0, (int) $orderModel->discount_amount - (int) ($orderModel->bogo_discount ?? 0)),
                'voucher_discount_formatted' => 'Rp '.number_format(max(0, (int) $orderModel->discount_amount - (int) ($orderModel->bogo_discount ?? 0)), 0, ',', '.'),
                'voucher_code' => $orderModel->voucher_code,
                'is_shipping_voucher' => (bool) ($orderModel->voucher?->isShippingVoucher() ?? false),
                'unique_code' => $orderModel->unique_code ? (int) $orderModel->unique_code : null,
                'unique_code_formatted' => $orderModel->unique_code ? 'Rp '.number_format($orderModel->unique_code, 0, ',', '.') : null,
                'total_amount' => $orderModel->total_amount,
                'total_amount_formatted' => 'Rp '.number_format($orderModel->total_amount, 0, ',', '.'),
            ],
            'midtrans' => [
                'client_key' => $this->midtransPaymentService->getClientKey(),
                'is_production' => $this->midtransPaymentService->isProduction(),
            ],
            'available_payment_methods' => ($orderModel->payment_status !== 'paid' && $orderModel->status !== 'dibatalkan' && $orderModel->status !== 'menunggu_konfirmasi')
                ? PaymentMethod::where('is_active', true)
                    ->orderBy('id')
                    ->get()
                    ->map(fn (PaymentMethod $pm) => [
                        'id' => $pm->code,
                        'code' => $pm->code,
                        'name' => $pm->name,
                        'type' => $pm->type,
                        'is_manual' => $pm->is_manual,
                        'icon' => $pm->icon,
                        'description' => $pm->description,
                    ])
                : [],
        ]);
    }

    /**
     * Check transaction status on demand.
     */
    public function checkStatus(Request $request, string $order): JsonResponse|RedirectResponse
    {
        $user = $request->user();
        $orderModel = $user->orders()->where('order_number', $order)->first();

        if (! $orderModel) {
            if ($request->wantsJson()) {
                return response()->json([
                    'success' => false,
                    'message' => 'Pesanan tidak ditemukan',
                ], 404);
            }

            return redirect()->route('home')->with('error', 'Pesanan tidak ditemukan.');
        }

        $expiryTime = $orderModel->expired_at ?: ($orderModel->created_at ? $orderModel->created_at->copy()->addHours(24) : null);

        // For manual confirmation orders, auto-cancel if deadline passed and proof NOT yet uploaded
        if ($orderModel->is_manual) {
            if (
                $orderModel->payment_status !== 'paid'
                && $orderModel->status !== 'menunggu_konfirmasi'
                && $expiryTime
                && $expiryTime->isPast()
            ) {
                app(OrderService::class)->cancelOrder($orderModel, 'Batas waktu pembayaran telah berakhir.');
                $orderModel->refresh();
            }

            if ($request->wantsJson()) {
                return response()->json([
                    'success' => true,
                    'payment_status' => $orderModel->payment_status,
                    'status' => $orderModel->status,
                    'message' => $orderModel->payment_status === 'paid'
                        ? 'Pembayaran telah diverifikasi lunas.'
                        : ($orderModel->status === 'dibatalkan'
                            ? 'Pesanan dibatalkan karena melewati batas waktu pembayaran.'
                            : ($orderModel->payment_proof ? 'Bukti transfer sedang diverifikasi oleh admin.' : 'Silakan unggah bukti transfer pembayaran.')),
                ]);
            }

            return redirect()->route('payment.show', ['order' => $orderModel->order_number])
                ->with('info', $orderModel->payment_status === 'paid'
                    ? 'Pembayaran berhasil dikonfirmasi lunas!'
                    : ($orderModel->status === 'dibatalkan'
                        ? 'Pesanan dibatalkan karena melewati batas waktu pembayaran.'
                        : ($orderModel->payment_proof ? 'Bukti transfer sedang diverifikasi oleh admin.' : 'Silakan unggah bukti transfer pembayaran.')));
        }

        if ($orderModel->payment_status === 'pending') {
            // Auto-cancel if pending and expired
            if ($expiryTime && $expiryTime->isPast()) {
                app(OrderService::class)->cancelOrder($orderModel, 'Batas waktu pembayaran telah berakhir.');
                $orderModel->refresh();
            } else {
                // Query status from Midtrans
                $statusRes = $this->midtransPaymentService->getPaymentStatus($orderModel->order_number);
                $status = strtolower((string) ($statusRes['data']['status'] ?? ''));

                if (in_array($status, ['completed', 'paid', 'success'], true)) {
                    DB::transaction(function () use ($orderModel) {
                        $locked = Order::where('id', $orderModel->id)->lockForUpdate()->first();
                        if ($locked && $locked->payment_status === 'pending') {
                            $locked->update([
                                'payment_status' => 'paid',
                                'status' => 'diproses',
                                'paid_at' => now(),
                            ]);
                            try {
                                event(new OrderPaid($locked));
                            } catch (\Throwable $e) {
                                Log::warning('Broadcast OrderPaid failed: '.$e->getMessage());
                            }
                            app(FirebaseNotificationService::class)->notifyPaymentSuccess($locked);
                        }
                    });
                    $orderModel->refresh();
                } elseif (in_array($status, ['canceled', 'expired', 'failed'], true)) {
                    app(OrderService::class)->cancelOrder($orderModel, 'Dibatalkan oleh gateway Midtrans.');
                    $orderModel->refresh();
                }
            }
        }

        if ($request->wantsJson()) {
            return response()->json([
                'success' => true,
                'payment_status' => $orderModel->payment_status,
                'status' => $orderModel->status,
            ]);
        }

        return redirect()->route('payment.show', ['order' => $orderModel->order_number])
            ->with('info', $orderModel->payment_status === 'paid' ? 'Pembayaran berhasil dikonfirmasi!' : 'Status pembayaran: '.ucfirst($orderModel->payment_status));
    }

    /**
     * Upload proof of transfer for manual confirmation payment.
     */
    public function confirmManual(Request $request, string $order): RedirectResponse
    {
        $user = $request->user();
        $orderModel = $user->orders()->where('order_number', $order)->firstOrFail();

        $file = $request->file('payment_proof');
        if ($file instanceof UploadedFile && ! $file->isValid() && $file->getError() !== UPLOAD_ERR_NO_FILE) {
            $errorMsg = match ($file->getError()) {
                UPLOAD_ERR_INI_SIZE => 'Ukuran berkas bukti pembayaran terlalu besar (maksimal 10MB). Silakan pilih berkas yang lebih kecil atau lakukan kompresi terlebih dahulu.',
                UPLOAD_ERR_FORM_SIZE => 'Ukuran berkas melebihi batas maksimal yang diizinkan.',
                UPLOAD_ERR_PARTIAL => 'Berkas hanya terunggah sebagian. Silakan coba unggah kembali.',
                default => 'Gagal mengunggah berkas. Silakan coba beberapa saat lagi.',
            };

            return back()->withErrors(['payment_proof' => $errorMsg])->withInput();
        }

        $validated = $request->validate([
            'payment_proof' => [$orderModel->payment_proof ? 'nullable' : 'required', 'file', 'mimes:jpg,jpeg,png,webp,pdf', 'max:10240'],
            'payment_sender_name' => ['required', 'string', 'max:255'],
            'payment_notes' => ['nullable', 'string', 'max:500'],
        ], [
            'payment_proof.required' => 'Foto atau berkas bukti transfer wajib diunggah.',
            'payment_proof.mimes' => 'Bukti transfer harus berformat JPG, JPEG, PNG, WEBP, atau PDF.',
            'payment_proof.max' => 'Ukuran file bukti transfer maksimal 10MB.',
            'payment_sender_name.required' => 'Nama pemilik rekening pengirim wajib diisi.',
        ]);

        $updateData = [
            'payment_sender_name' => $validated['payment_sender_name'],
            'payment_notes' => $validated['payment_notes'] ?? null,
            'status' => 'menunggu_konfirmasi',
        ];

        if ($request->hasFile('payment_proof')) {
            // Delete old proof file if exists
            if ($orderModel->payment_proof && Storage::disk('public')->exists($orderModel->payment_proof)) {
                Storage::disk('public')->delete($orderModel->payment_proof);
            }

            $file = $request->file('payment_proof');
            $path = $file->store('payment-proofs', 'public');
            $updateData['payment_proof'] = $path;
            $updateData['payment_proof_uploaded_at'] = now();
        }

        $orderModel->update($updateData);

        Log::info("Manual payment proof uploaded for order #{$orderModel->order_number} by user #{$user->id}");

        // Notify admins that a manual payment proof has been uploaded
        try {
            app(FirebaseNotificationService::class)->notifyManualPaymentProofUploaded($orderModel);
        } catch (\Throwable $e) {
            Log::warning("Failed to send manual payment proof notification for order #{$orderModel->order_number}: ".$e->getMessage());
        }

        return redirect()->route('payment.show', ['order' => $orderModel->order_number])
            ->with('success', 'Bukti transfer berhasil diunggah! Tim Aroma Palace akan memverifikasi pesanan Anda segera.');
    }

    /**
     * Change payment method for an unpaid pending order.
     */
    public function changeMethod(Request $request, string $order): RedirectResponse
    {
        $validated = $request->validate([
            'payment_method' => ['required', 'string', 'exists:payment_methods,code'],
        ]);

        $user = $request->user();
        $orderModel = $user?->orders()->where('order_number', $order)->first();
        if (! $orderModel) {
            return redirect()->route('home')->with('error', 'Pesanan tidak ditemukan.');
        }

        if ($orderModel->payment_status === 'paid' || $orderModel->status === 'dibatalkan' || $orderModel->status === 'menunggu_konfirmasi') {
            return redirect()->route('payment.show', ['order' => $orderModel->order_number])
                ->with('error', 'Metode pembayaran tidak dapat diubah untuk pesanan ini.');
        }

        $pm = PaymentMethod::where('code', $validated['payment_method'])
            ->where('is_active', true)
            ->first();

        if (! $pm) {
            return redirect()->route('payment.show', ['order' => $orderModel->order_number])
                ->with('error', 'Metode pembayaran tidak tersedia.');
        }

        if ($pm->is_manual) {
            if (! $orderModel->is_manual) {
                $this->midtransPaymentService->expireTransaction($orderModel->order_number);
            }

            $orderModel->update([
                'payment_method' => $pm->code,
                'payment_channel' => $pm->name,
                'payment_code' => $pm->account_number,
                'payment_url' => null,
                'is_manual' => true,
            ]);

            return redirect()->route('payment.show', ['order' => $orderModel->order_number])
                ->with('success', 'Metode pembayaran berhasil diubah.');
        }

        $cleanMethod = strtolower($pm->code);
        if (str_contains($cleanMethod, 'qris')) {
            $resolvedType = 'qris';
            $resolvedChannel = null;
            $paymentChannel = 'QRIS Instant';
        } elseif (str_contains($cleanMethod, 'credit_card') || str_ends_with($cleanMethod, '_cc') || $cleanMethod === 'cc') {
            $resolvedType = 'cc';
            $resolvedChannel = 'CREDIT_CARD';
            $paymentChannel = 'Kartu Kredit / Debit';
        } elseif (str_contains($cleanMethod, 'ewallet') || in_array($cleanMethod, ['gopay', 'shopeepay'], true)) {
            $resolvedType = 'ewallet';
            $resolvedChannel = str_contains($cleanMethod, 'shopeepay') ? 'SHOPEEPAY' : 'GOPAY';
            $paymentChannel = $resolvedChannel;
        } elseif (str_contains($cleanMethod, 'alfamart') || str_contains($cleanMethod, 'indomaret') || str_contains($cleanMethod, 'cstore')) {
            $resolvedType = 'cstore';
            $resolvedChannel = str_contains($cleanMethod, 'indomaret') ? 'INDOMARET' : 'ALFAMART';
            $paymentChannel = $resolvedChannel === 'INDOMARET' ? 'Indomaret' : 'Alfamart';
        } else {
            $resolvedType = 'bank_transfer';
            $rawBank = str_replace(['_va', 'va_', '_virtual_account', 'virtual_account_'], '', $cleanMethod);
            $resolvedChannel = strtoupper($rawBank);
            $paymentChannel = "{$resolvedChannel} Virtual Account";
        }

        $oldOrderNumber = $orderModel->order_number;
        $wasManual = (bool) $orderModel->is_manual;
        $baseOrderNumber = preg_replace('/-R\d+$/', '', $oldOrderNumber);
        $newOrderNumber = $baseOrderNumber.'-R'.random_int(10, 99);

        $res = $this->midtransPaymentService->createPayment(
            orderNumber: $newOrderNumber,
            paymentType: $resolvedType,
            channelCode: $resolvedChannel,
            amount: (float) $orderModel->total_amount,
            customerName: (string) ($orderModel->recipient_name ?: ($user->name ?? 'Customer')),
            customerEmail: (string) ($user->email ?? 'customer@aromapalace.id'),
            customerPhone: (string) ($orderModel->recipient_phone ?: ($user->phone ?? '08000000000')),
        );

        if (! ($res['success'] ?? false) || empty($res['data'])) {
            return redirect()->route('payment.show', ['order' => $orderModel->order_number])
                ->with('error', 'Gagal mengubah metode pembayaran: '.($res['message'] ?? 'Terjadi kesalahan.'));
        }

        $pData = $res['data'];
        if (! $wasManual) {
            $this->midtransPaymentService->expireTransaction($oldOrderNumber);
        }
        $paymentCode = ($pData['va_number'] ?? null)
            ?: (($pData['qr_string'] ?? null)
            ?: (($pData['payment_link'] ?? null)
            ?: (($pData['payment_url'] ?? null)
            ?: ($pData['payment_id'] ?? null))));

        $orderModel->update([
            'order_number' => $newOrderNumber,
            'payment_method' => $pm->code,
            'payment_channel' => $paymentChannel,
            'payment_code' => $paymentCode,
            'payment_url' => $pData['payment_url'] ?? null,
            'payment_notes' => $pData['payment_id'] ?? null,
            'is_manual' => false,
        ]);

        return redirect()->route('payment.show', ['order' => $newOrderNumber])
            ->with('success', 'Metode pembayaran berhasil diubah.');
    }

    /**
     * Charge Credit Card directly via Midtrans Core API.
     */
    public function chargeCreditCard(Request $request, string $order): JsonResponse
    {
        $validated = $request->validate([
            'token_id' => ['required', 'string', 'max:255'],
        ]);

        $orderModel = $request->user()?->orders()->with('user')->where('order_number', $order)->first();
        if (! $orderModel) {
            return response()->json([
                'success' => false,
                'message' => 'Pesanan tidak ditemukan.',
            ], 404);
        }

        if ($orderModel->payment_status === 'paid') {
            return response()->json([
                'success' => true,
                'paid' => true,
            ]);
        }

        $result = $this->midtransPaymentService->chargeCreditCard($orderModel, (string) $validated['token_id']);

        return response()->json($result, ($result['success'] ?? false) ? 200 : 422);
    }

    /**
     * Handle Midtrans HTTP Notification webhook using official Midtrans SDK.
     */
    public function midtransCallback(Request $request): JsonResponse
    {
        try {
            $payload = $this->midtransPaymentService->parseNotification();
            $result = $this->midtransPaymentService->handleCallback($payload);

            return response()->json($result, ($result['success'] ?? false) ? 200 : 400);
        } catch (\Throwable $e) {
            Log::warning('Midtrans webhook notification failed', [
                'order_id' => $request->input('order_id'),
                'error' => $e->getMessage(),
            ]);

            return response()->json([
                'success' => false,
                'message' => 'Invalid notification.',
            ], 401);
        }
    }
}
