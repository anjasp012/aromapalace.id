<?php

namespace App\Http\Controllers;

use App\Jobs\CancelExpiredOrderJob;
use App\Models\DeviceToken;
use App\Models\LoyaltyPointHistory;
use App\Models\ManualCourier;
use App\Models\Order;
use App\Models\PaymentMethod;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\Store;
use App\Models\User;
use App\Models\Voucher;
use App\Services\CatalogService;
use App\Services\FirebaseNotificationService;
use App\Services\KurirAPIService;
use App\Services\MidtransPaymentService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class CheckoutController extends Controller
{
    public function __construct(
        protected MidtransPaymentService $midtransPaymentService,
        protected FirebaseNotificationService $notificationService,
        protected KurirAPIService $kurirAPIService,
    ) {}

    /**
     * Display the checkout and payment configuration page.
     */
    public function index(Request $request): Response|RedirectResponse
    {
        $user = $request->user();

        $cartRecords = $user->cartItems()
            ->with([
                'variant',
                'product' => fn ($q) => $q->with(CatalogService::$eagerRelations),
            ])
            ->latest()
            ->get();

        if ($cartRecords->isEmpty()) {
            return redirect()->route('cart.index')->with('error', 'Keranjang belanja Anda masih kosong. Silakan pilih wewangian terlebih dahulu.');
        }

        // Strict validation: if any item is deleted, draft, or out of stock, redirect to cart with clear message
        foreach ($cartRecords as $record) {
            if (! $record->product) {
                $record->delete();

                return redirect()->route('cart.index')
                    ->with('error', 'Sebagian wewangian di keranjang belanja Anda telah dihapus atau tidak tersedia lagi. Keranjang Anda telah diperbarui.');
            }

            if ($record->product->is_draft) {
                return redirect()->route('cart.index')
                    ->with('error', "Produk wewangian '{$record->product->name}' sedang berstatus draft (belum dipublikasikan) dan tidak dapat dibeli. Silakan hapus atau ganti produk tersebut dari keranjang.");
            }

            if (! $record->variant) {
                return redirect()->route('cart.index')
                    ->with('error', "Varian wewangian untuk '{$record->product->name}' tidak ditemukan. Silakan periksa kembali keranjang belanja Anda.");
            }

            if ($record->variant->stock <= 0) {
                return redirect()->route('cart.index')
                    ->with('error', "Mohon maaf, stok untuk '{$record->product->name} ({$record->variant->name})' telah habis. Silakan periksa kembali keranjang belanja Anda.");
            }

            if ($record->quantity > $record->variant->stock) {
                return redirect()->route('cart.index')
                    ->with('error', "Jumlah pesanan wewangian '{$record->product->name} ({$record->variant->name})' melebihi stok yang tersedia (tersisa {$record->variant->stock} unit). Silakan sesuaikan jumlah pesanan.");
            }
        }

        $items = [];
        $voucherItems = [];
        $subtotal = 0;
        $bogoDiscount = 0;

        foreach ($cartRecords as $record) {
            $product = CatalogService::formatProduct($record->product);
            $variant = $record->variant;
            $unitPrice = $variant ? (int) $variant->price : (int) ($product['raw_price'] ?? 0);
            $volume = $variant ? (int) $variant->volume : (int) filter_var($product['volume'] ?? 50, FILTER_SANITIZE_NUMBER_INT);
            $isBogo = (bool) $record->product->is_bogo;
            $bogoCalc = CatalogService::calculateBogoForItem($isBogo, $unitPrice, (int) $record->quantity);

            $itemTotal = $unitPrice * $record->quantity;
            $subtotal += $itemTotal;
            $bogoDiscount += $bogoCalc['discount'];

            $items[] = [
                'id' => $record->id,
                'product_id' => $record->product_id,
                'variant_id' => $record->variant_id,
                'quantity' => $record->quantity,
                'volume' => $volume,
                'variant_name' => $variant?->name,
                'unit_price' => $unitPrice,
                'unit_price_formatted' => 'Rp '.number_format($unitPrice, 0, ',', '.'),
                'total_price' => $itemTotal,
                'total_price_formatted' => 'Rp '.number_format($itemTotal, 0, ',', '.'),
                'is_bogo' => $isBogo,
                'bogo_free_qty' => $bogoCalc['free_qty'],
                'bogo_discount' => $bogoCalc['discount'],
                'bogo_discount_formatted' => 'Rp '.number_format($bogoCalc['discount'], 0, ',', '.'),
                'effective_total' => $bogoCalc['effective_total'],
                'effective_total_formatted' => 'Rp '.number_format($bogoCalc['effective_total'], 0, ',', '.'),
                'product' => $product,
            ];

            $voucherItems[] = [
                'product_id' => $record->product_id,
                'total_price' => $bogoCalc['effective_total'],
            ];
        }

        $netSubtotal = max(0, $subtotal - $bogoDiscount);

        // Voucher handling from query or session
        if ($request->has('remove_voucher')) {
            session()->forget('applied_voucher');
            $initialVoucher = '';
        } else {
            $initialVoucher = strtoupper(trim((string) ($request->query('voucher') ?: session('applied_voucher', ''))));
            if ($initialVoucher !== '') {
                session(['applied_voucher' => $initialVoucher]);
            }
        }
        $discountAmount = $this->calculateDiscount($initialVoucher, $netSubtotal, $user, $voucherItems);
        if ($initialVoucher !== '' && $discountAmount === 0) {
            $vCheck = Voucher::where('code', $initialVoucher)->first();
            if ($vCheck && $vCheck->hasBeenUsedBy($user)) {
                session()->forget('applied_voucher');
                $initialVoucher = '';
            }
        }
        $total = max(0, $netSubtotal - $discountAmount);

        $usedOrders = Order::where('user_id', $user->id)
            ->where('status', '!=', 'dibatalkan')
            ->whereNotIn('payment_status', ['cancelled', 'canceled', 'failed', 'expired'])
            ->get(['voucher_id', 'voucher_code']);

        $usedVoucherIds = $usedOrders->pluck('voucher_id')->filter()->all();
        $usedVoucherCodes = $usedOrders->pluck('voucher_code')->filter()->map(fn ($c) => strtoupper(trim((string) $c)))->all();

        $userRedeemedCodes = [];
        if ($user && $user->membership) {
            $userRedeemedCodes = LoyaltyPointHistory::where('membership_id', $user->membership->id)
                ->where('type', 'redeemed')
                ->whereNotNull('reference_id')
                ->pluck('reference_id')
                ->map(fn ($c) => strtoupper(trim((string) $c)))
                ->all();
        }

        $vouchers = Voucher::query()
            ->where('is_active', true)
            ->where(function ($q) {
                $q->whereNull('starts_at')->orWhere('starts_at', '<=', now());
            })
            ->where(function ($q) {
                $q->whereNull('expires_at')->orWhere('expires_at', '>=', now());
            })
            ->where(function ($q) {
                $q->whereNull('usage_limit')->orWhereColumn('used_count', '<', 'usage_limit');
            })
            ->where(function ($q) use ($user, $userRedeemedCodes) {
                $q->where(function ($sq) {
                    $sq->whereIn('voucher_type', ['biasa', 'ongkir'])
                        ->where('code', 'not like', 'REW-%')
                        ->whereNull('user_id');
                });
                if ($user) {
                    $q->orWhere(function ($sq) use ($user, $userRedeemedCodes) {
                        $sq->where(function ($rw) {
                            $rw->where('voucher_type', 'reward')
                                ->orWhere('code', 'like', 'REW-%');
                        })->where(function ($rw) use ($user, $userRedeemedCodes) {
                            $rw->where('user_id', $user->id);
                            if (! empty($userRedeemedCodes)) {
                                $rw->orWhereIn('code', $userRedeemedCodes);
                            }
                        });
                    });
                }
            })
            ->get()
            ->filter(fn (Voucher $v) => ! in_array($v->id, $usedVoucherIds, true) && ! in_array(strtoupper(trim($v->code)), $usedVoucherCodes, true));

        $allProductIds = $vouchers->pluck('applicable_product_ids')
            ->filter()
            ->flatten()
            ->map(fn ($id) => (int) $id)
            ->unique()
            ->all();

        $productNames = ! empty($allProductIds)
            ? Product::whereIn('id', $allProductIds)->pluck('name', 'id')->all()
            : [];

        $availableVouchers = $vouchers->map(function (Voucher $v) use ($userRedeemedCodes, $netSubtotal, $items, $productNames) {
            $isReward = $v->voucher_type === 'reward' || in_array(strtoupper(trim($v->code)), $userRedeemedCodes, true) || str_starts_with($v->code, 'REW-');
            $applicableIds = ! empty($v->applicable_product_ids) ? array_map('intval', (array) $v->applicable_product_ids) : [];

            $applicableProductNames = [];
            foreach ($applicableIds as $pid) {
                if (isset($productNames[$pid])) {
                    $applicableProductNames[] = $productNames[$pid];
                }
            }

            $hasApplicableItems = true;
            $applicableSubtotal = $netSubtotal;
            if ($v->applicable_type === 'specific' && ! empty($applicableIds)) {
                $matchingItems = array_filter($items, fn ($it) => in_array((int) $it['product_id'], $applicableIds, true));
                $hasApplicableItems = ! empty($matchingItems);
                $applicableSubtotal = array_sum(array_map(fn ($it) => (int) ($it['effective_total'] ?? $it['total_price']), $matchingItems));
            }

            $meetsMinOrder = $applicableSubtotal >= $v->min_order_amount;
            $isEligible = $hasApplicableItems && $meetsMinOrder;
            $shortageAmount = max(0, $v->min_order_amount - $applicableSubtotal);

            $reasonIneligible = null;
            if (! $hasApplicableItems) {
                $reasonIneligible = 'Khusus produk: '.implode(', ', $applicableProductNames);
            } elseif (! $meetsMinOrder) {
                $reasonIneligible = 'Kurang Rp '.number_format($shortageAmount, 0, ',', '.').' lagi';
            }

            $isShipping = $v->isShippingVoucher();

            return [
                'id' => $v->id,
                'code' => $v->code,
                'name' => $v->name,
                'description' => $v->description,
                'terms' => $v->terms ?? [],
                'type' => $v->type,
                'discount_target' => $isShipping ? 'shipping' : 'subtotal',
                'is_shipping' => $isShipping,
                'value' => (int) $v->value,
                'min_order_amount' => (int) $v->min_order_amount,
                'min_order_amount_formatted' => $v->min_order_amount > 0 ? 'Rp '.number_format($v->min_order_amount, 0, ',', '.') : 'Tanpa Min. Belanja',
                'min_order_amount_formatted_en' => $v->min_order_amount > 0 ? 'Rp '.number_format($v->min_order_amount, 0, ',', '.') : 'No Min. Spend',
                'max_discount_amount' => $v->max_discount_amount ? (int) $v->max_discount_amount : null,
                'formatted_discount' => $v->getFormattedDiscount('id'),
                'formatted_discount_en' => $v->getFormattedDiscount('en'),
                'expires_at' => $v->expires_at?->format('d M Y'),
                'expires_at_iso' => $v->expires_at?->toIso8601String(),
                'voucher_type' => $isShipping ? 'ongkir' : ($isReward ? 'reward' : 'biasa'),
                'category' => $isShipping ? 'voucher_ongkir' : ($isReward ? 'hanya_untuk_anda' : 'voucher_biasa'),
                'category_label' => $isShipping ? 'Voucher Ongkir' : ($isReward ? 'Hanya Untuk Anda' : 'Voucher Biasa'),
                'applicable_type' => $v->applicable_type ?? 'all',
                'applicable_product_ids' => $applicableIds,
                'applicable_product_names' => $applicableProductNames,
                'is_eligible' => $isEligible,
                'shortage_amount' => $shortageAmount,
                'reason_ineligible' => $reasonIneligible,
            ];
        })->values();

        $voucherState = Voucher::resolveAppliedVoucherState(
            (string) $initialVoucher,
            $availableVouchers->all(),
            $items,
            app()->getLocale() === 'en'
        );

        if ($voucherState['code'] === '' && $initialVoucher !== '') {
            session()->forget('applied_voucher');
            $initialVoucher = '';
            $discountAmount = 0;
            $total = $netSubtotal;
        }

        $stores = Store::query()->orderBy('id')->get()->map(fn (Store $s) => [
            'id' => $s->id,
            'name' => $s->name,
            'description' => $s->description,
            'thumbnail' => $s->thumbnail,
            'latitude' => (float) $s->latitude,
            'longitude' => (float) $s->longitude,
            'gmaps_link' => $s->gmaps_link,
        ])->values()->all();

        $paymentMethods = PaymentMethod::where('is_active', true)
            ->get()
            ->map(fn (PaymentMethod $pm) => [
                'id' => $pm->code,
                'code' => $pm->code,
                'name' => $pm->name,
                'icon' => $pm->icon,
                'type' => $pm->type ?? 'automatic',
                'is_manual' => $pm->is_manual,
                'account_number' => $pm->account_number,
                'account_name' => $pm->account_name,
                'instructions' => $pm->instructions,
            ])
            ->values()
            ->all();

        $primaryAddress = $user->primaryAddress ?: $user->addresses()->where('is_primary', true)->first() ?: $user->addresses()->first();
        if ($primaryAddress && ! $primaryAddress->is_primary && ! $user->addresses()->where('is_primary', true)->exists()) {
            $primaryAddress->update(['is_primary' => true]);
        }

        // Hitung total berat paket dari keranjang belanja (minimal 1000g untuk standar ekspedisi)
        $totalWeight = 0;
        foreach ($items as $item) {
            $volNum = (int) filter_var($item['volume'] ?? '100', FILTER_SANITIZE_NUMBER_INT);
            $itemWeight = max(250, ($volNum > 0 ? $volNum : 100) * 3);
            $totalWeight += $itemWeight * (int) ($item['quantity'] ?? 1);
        }
        $totalWeight = max(1000, $totalWeight);

        $initialShippingRates = [];
        $initialShippingError = null;

        if ($primaryAddress && $primaryAddress->district_id) {
            $rateDetails = $this->kurirAPIService->getRatesWithDetails((string) $primaryAddress->district_id, $totalWeight);
            $initialShippingRates = $rateDetails['rates'] ?? [];
            if (empty($initialShippingRates)) {
                $initialShippingError = $rateDetails['message'] ?? null;
            }
        } elseif ($primaryAddress && empty($primaryAddress->district_id)) {
            $initialShippingError = 'Kecamatan tujuan (District Code) belum ditentukan pada alamat ini.';
        }

        $initialShippingCost = (! empty($initialShippingRates) && isset($initialShippingRates[0]['price']))
            ? (int) $initialShippingRates[0]['price']
            : 0;

        return Inertia::render('checkout', [
            'items' => $items,
            'subtotal' => $subtotal,
            'subtotal_formatted' => 'Rp '.number_format($subtotal, 0, ',', '.'),
            'bogo_discount' => $bogoDiscount,
            'bogo_discount_formatted' => 'Rp '.number_format($bogoDiscount, 0, ',', '.'),
            'net_subtotal' => $netSubtotal,
            'net_subtotal_formatted' => 'Rp '.number_format($netSubtotal, 0, ',', '.'),
            'shipping_fee' => $initialShippingCost,
            'shipping_fee_formatted' => $initialShippingCost > 0 ? 'Rp '.number_format($initialShippingCost, 0, ',', '.') : 'Ongkos kirim dihitung saat pemilihan kurir',
            'discount_amount' => $discountAmount,
            'discount_amount_formatted' => 'Rp '.number_format($discountAmount, 0, ',', '.'),
            'total' => max(0, $total + $initialShippingCost),
            'total_formatted' => 'Rp '.number_format(max(0, $total + $initialShippingCost), 0, ',', '.'),
            'initial_voucher' => $initialVoucher,
            'voucher_removed_reason' => $voucherState['removed_reason'],
            'available_vouchers' => $availableVouchers,
            'stores' => $stores,
            'payment_methods' => $paymentMethods,
            'initial_shipping_rates' => $initialShippingRates,
            'initial_shipping_error' => $initialShippingError,
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'phone' => $user->phone ?: ($primaryAddress?->recipient_phone ?? ''),
                'address' => $primaryAddress?->formatted_address ?: ($primaryAddress?->address ?? ''),
                'city' => $primaryAddress?->city_name ?? '',
                'postal_code' => $primaryAddress?->postal_code ?? '',
            ],
            'addresses' => $user->addresses()->get(),
            'primary_address' => $primaryAddress,
        ]);
    }

    /**
     * Return live shipping rates from RajaOngkir for a given destination subdistrict or district.
     * Called via AJAX from the checkout page when the user selects an address.
     */
    public function shippingRates(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'destination_district_id' => ['nullable', 'integer', 'min:1'],
            'destination_subdistrict_id' => ['nullable', 'integer', 'min:1'],
            'address_id' => ['nullable', 'integer', 'min:1'],
            'weight' => ['nullable', 'integer', 'min:100', 'max:50000'],
        ]);

        $destinationId = (int) ($validated['destination_district_id'] ?? 0);

        if ($destinationId <= 0 && ! empty($validated['address_id'])) {
            $address = $request->user()?->addresses()->find($validated['address_id']);
            if ($address?->district_id) {
                $destinationId = (int) $address->district_id;
            }
        }

        if ($destinationId <= 0 && ! empty($validated['destination_subdistrict_id'])) {
            $address = $request->user()?->addresses()->where('subdistrict_id', $validated['destination_subdistrict_id'])->first();
            if ($address?->district_id) {
                $destinationId = (int) $address->district_id;
            } else {
                $destinationId = (int) $validated['destination_subdistrict_id'];
            }
        }

        if ($destinationId <= 0 && $request->user()) {
            $addr = $request->user()->primaryAddress ?: $request->user()->addresses()->first();
            if ($addr?->district_id) {
                $destinationId = (int) $addr->district_id;
            }
        }

        $weight = max(100, (int) ($validated['weight'] ?? 1000));

        if ($destinationId <= 0) {
            return response()->json([
                'status' => false,
                'message' => 'Kecamatan tujuan (District Code) belum ditentukan pada alamat ini.',
                'rates' => [],
            ]);
        }

        $rateDetails = $this->kurirAPIService->getRatesWithDetails((string) $destinationId, $weight);
        $apiRates = $rateDetails['rates'] ?? [];
        $mergedRates = $this->appendManualCourierRates($apiRates);

        return response()->json([
            'status' => ($rateDetails['status'] ?? false) || count($mergedRates) > 0,
            'message' => $rateDetails['message'] ?? null,
            'rates' => $mergedRates,
        ]);
    }

    /**
     * Append active manual couriers priced at the average of API Regular rates.
     *
     * @param  array<int, array<string, mixed>>  $apiRates
     * @return array<int, array<string, mixed>>
     */
    protected function appendManualCourierRates(array $apiRates): array
    {
        $manualCouriers = ManualCourier::query()->active()->ordered()->get();
        if ($manualCouriers->isEmpty()) {
            return $apiRates;
        }

        $regularPrices = [];
        $fallbackPrices = [];

        foreach ($apiRates as $rate) {
            $price = (int) ($rate['price'] ?? $rate['cost'] ?? 0);
            if ($price <= 0) {
                continue;
            }

            $fallbackPrices[] = $price;

            $type = strtolower((string) ($rate['type'] ?? ''));
            $name = strtolower((string) ($rate['name'] ?? ''));
            $code = strtoupper((string) ($rate['code'] ?? ''));

            if (str_contains($type, 'reg') || str_contains($name, 'reg') || $code === 'REG') {
                $regularPrices[] = $price;
            }
        }

        $sourcePrices = count($regularPrices) > 0 ? $regularPrices : $fallbackPrices;
        if (count($sourcePrices) === 0) {
            return $apiRates;
        }

        $avgPrice = (int) round(array_sum($sourcePrices) / count($sourcePrices));

        foreach ($manualCouriers as $courier) {
            $code = strtoupper($courier->code);
            $serviceCode = strtoupper($courier->service_code ?: 'REG');
            $serviceName = $courier->service_name ?: 'Regular';
            $logo = $courier->logo ?: '';

            $apiRates[] = [
                'service' => $code,
                'name' => "{$courier->name} - {$serviceName} ({$serviceCode})",
                'code' => $serviceCode,
                'type' => $serviceName,
                'price' => $avgPrice,
                'cost' => $avgPrice,
                'price_formatted' => number_format($avgPrice, 0, ',', '.'),
                'etd' => $courier->etd ?: '',
                'insurance' => '0',
                'logo' => $logo,
                'courier_logo' => $logo,
                'is_manual' => true,
            ];
        }

        return $apiRates;
    }

    /**
     * Store a newly created order and clear the user's cart.
     */
    public function store(Request $request): RedirectResponse
    {
        if ($request->has('recipient_phone')) {
            $request->merge([
                'recipient_phone' => preg_replace('/[\s\-\.]/', '', (string) $request->input('recipient_phone')),
            ]);
        }

        $validated = $request->validate([
            'delivery_type' => ['nullable', 'string', 'in:delivery,pickup'],
            'store_id' => ['nullable', 'integer', 'exists:stores,id'],
            'address_id' => ['nullable', 'integer', 'exists:user_addresses,id'],
            'recipient_name' => ['required', 'string', 'max:120'],
            'recipient_phone' => [
                'required',
                'string',
                'max:25',
                'regex:/^(\+628|628|08|02)[0-9]{6,13}$/',
            ],
            'address' => ['required_if:delivery_type,delivery', 'nullable', 'string', 'max:500'],
            'province_id' => ['nullable', 'integer'],
            'province_name' => ['nullable', 'string', 'max:100'],
            'city_id' => ['nullable', 'integer'],
            'city_name' => ['nullable', 'string', 'max:100'],
            'district_id' => ['nullable', 'integer'],
            'district_name' => ['nullable', 'string', 'max:100'],
            'subdistrict_id' => ['nullable', 'integer'],
            'subdistrict_name' => ['nullable', 'string', 'max:100'],
            'city' => ['required_if:delivery_type,delivery', 'nullable', 'string', 'max:100'],
            'postal_code' => ['nullable', 'string', 'max:15'],
            'courier' => ['nullable', 'string', 'max:150'],
            'courier_service' => ['nullable', 'string', 'max:100'],
            'courier_service_type' => ['nullable', 'string', 'max:100'],
            'shipping_cost' => ['nullable', 'integer', 'min:0'],
            'payment_method' => [
                'required',
                'string',
                Rule::exists('payment_methods', 'code')->where('is_active', true),
            ],
            'voucher_code' => ['nullable', 'string', 'max:50'],
            'insurance' => ['nullable', 'boolean'],
            'notes' => ['nullable', 'string', 'max:500'],
            'device_token' => ['nullable', 'string', 'max:500'],
        ], [
            'recipient_phone.regex' => 'Nomor telepon harus dimulai dengan 08, 628, +628, atau 02 dan hanya berisi angka.',
        ]);

        $user = $request->user();

        // 1. Race condition guard: Concurrency lock per user to prevent duplicate checkout submissions
        $lock = Cache::lock("checkout_submission_lock_user_{$user->id}", 15);
        if (! $lock->get()) {
            return redirect()->route('cart.index')
                ->with('error', 'Pesanan Anda sedang diproses. Mohon tunggu sejenak dan jangan mengirim transaksi berulang.');
        }

        try {
            $cartRecords = $user->cartItems()
                ->with([
                    'variant',
                    'product' => fn ($q) => $q->with(CatalogService::$eagerRelations),
                ])
                ->get();

            if ($cartRecords->isEmpty()) {
                return redirect()->route('cart.index')->with('error', 'Keranjang belanja Anda kosong.');
            }

            // Pre-validation: verify all cart items before calling payment gateway or creating order
            foreach ($cartRecords as $record) {
                if (! $record->product) {
                    $record->delete();

                    return redirect()->route('cart.index')
                        ->with('error', 'Salah satu produk di keranjang Anda telah dihapus atau tidak tersedia lagi. Keranjang Anda telah diperbarui.');
                }

                if ($record->product->is_draft) {
                    return redirect()->route('cart.index')
                        ->with('error', "Mohon maaf, wewangian '{$record->product->name}' sedang berstatus draft (belum dipublikasikan) dan tidak dapat dibeli.");
                }

                if (! $record->variant) {
                    return redirect()->route('cart.index')
                        ->with('error', "Varian wewangian untuk '{$record->product->name}' tidak ditemukan atau telah dihapus.");
                }

                if ($record->variant->stock <= 0) {
                    return redirect()->route('cart.index')
                        ->with('error', "Mohon maaf, stok untuk '{$record->product->name} ({$record->variant->name})' telah habis.");
                }

                if ($record->quantity > $record->variant->stock) {
                    return redirect()->route('cart.index')
                        ->with('error', "Jumlah pesanan untuk '{$record->product->name} ({$record->variant->name})' melebihi stok yang tersedia (tersisa {$record->variant->stock} unit).");
                }
            }

            $orderItemsData = [];
            $voucherItemsData = [];
            $subtotal = 0;
            $bogoDiscount = 0;

            foreach ($cartRecords as $record) {
                $product = CatalogService::formatProduct($record->product);
                $variant = $record->variant;
                $unitPrice = $variant ? (int) $variant->price : (int) ($product['raw_price'] ?? 0);
                $volume = $variant ? (int) $variant->volume : (int) filter_var($product['volume'] ?? 50, FILTER_SANITIZE_NUMBER_INT);
                $isBogo = (bool) $record->product->is_bogo;
                $bogoCalc = CatalogService::calculateBogoForItem($isBogo, $unitPrice, (int) $record->quantity);
                $itemTotal = $unitPrice * $record->quantity;
                $subtotal += $itemTotal;
                $bogoDiscount += $bogoCalc['discount'];

                $orderItemsData[] = [
                    'product_id' => $record->product_id,
                    'variant_id' => $record->variant_id,
                    'product_name' => $product['name'],
                    'variant_name' => $variant?->name,
                    'volume' => $volume,
                    'price' => $unitPrice,
                    'quantity' => $record->quantity,
                    'total_price' => $itemTotal,
                ];

                $voucherItemsData[] = [
                    'product_id' => $record->product_id,
                    'total_price' => $bogoCalc['effective_total'],
                ];
            }

            $netSubtotal = max(0, $subtotal - $bogoDiscount);

            $voucherCode = strtoupper(trim((string) ($validated['voucher_code'] ?? '')));
            $voucher = $voucherCode !== '' ? Voucher::where('code', $voucherCode)->first() : null;

            if ($voucher && $voucher->hasBeenUsedBy($user->id)) {
                return redirect()->route('checkout.index')
                    ->withInput()
                    ->with('error', "Voucher '{$voucher->code}' hanya dapat digunakan 1 kali per akun dan sudah pernah Anda gunakan.");
            }

            if ($voucher && ($voucher->voucher_type === 'reward' || str_starts_with($voucher->code, 'REW-'))) {
                $isOwner = false;
                if ($voucher->user_id && (int) $voucher->user_id === (int) $user->id) {
                    $isOwner = true;
                } else {
                    $isOwner = LoyaltyPointHistory::where('user_id', $user->id)
                        ->where('type', 'redeemed')
                        ->where('reference_id', $voucher->code)
                        ->exists();
                }

                if (! $isOwner) {
                    return redirect()->route('checkout.index')
                        ->withInput()
                        ->with('error', "Voucher '{$voucher->code}' merupakan voucher khusus reward milik akun lain.");
                }
            }

            if ($voucher && $voucher->applicable_type === 'specific' && ! empty($voucher->applicable_product_ids)) {
                $orderProductIds = array_map(fn ($it) => (int) $it['product_id'], $orderItemsData);
                $allowedIds = array_map('intval', (array) $voucher->applicable_product_ids);
                if (empty(array_intersect($orderProductIds, $allowedIds))) {
                    return redirect()->route('checkout.index')
                        ->withInput()
                        ->with('error', "Voucher '{$voucher->code}' hanya berlaku untuk produk tertentu yang belum ada di pesanan Anda.");
                }
            }

            $deliveryType = $validated['delivery_type'] ?? 'delivery';
            $shippingCost = $deliveryType === 'delivery' ? max(0, (int) ($validated['shipping_cost'] ?? 0)) : 0;
            $voucherDiscount = $voucher
                ? $voucher->calculateDiscount($netSubtotal, $user->id, $voucherItemsData, $shippingCost)
                : $this->calculateDiscount($voucherCode, $netSubtotal, $user->id, $voucherItemsData, $shippingCost);
            $voucherId = ($voucher && $voucherDiscount > 0) ? $voucher->id : null;
            $discountAmount = $bogoDiscount + $voucherDiscount;
            $insuranceCost = $request->boolean('insurance') ? 9000 : 0;
            $baseTotal = max(0, $subtotal - $discountAmount + $shippingCost + $insuranceCost);
            $totalAmount = $baseTotal;
            $uniqueCode = null;

            $paymentMethod = $validated['payment_method'];
            $pm = PaymentMethod::where('code', $paymentMethod)->where('is_active', true)->first();

            $isManualPayment = $pm ? $pm->is_manual : str_starts_with($paymentMethod, 'manual_');
            $channelName = $pm ? $pm->name : 'Virtual Account';
            $orderNumber = 'ARPL-'.date('Ymd').'-'.strtoupper(Str::random(5));
            $paymentStatus = 'pending';
            $gatewayPaymentId = null;
            $expiredAt = null;

            if ($totalAmount === 0) {
                $paymentCode = 'FREE-VOUCHER';
                $paymentStatus = 'paid';
                $paymentChannel = 'Free Voucher';
            } elseif ($isManualPayment) {
                $paymentChannel = $pm ? $pm->name : 'Transfer Manual';
                $paymentCode = ($pm && $pm->account_number) ? $pm->account_number : 'MANUAL-'.strtoupper(Str::random(6));
                $expiredAt = now()->addHours(24);
                $gatewayPaymentUrl = null;

                // Check if unique code is enabled for this specific payment method
                $methodUnique = $pm ? (bool) $pm->use_unique_code : false;

                if ($methodUnique && $baseTotal > 0) {
                    $uniqueCode = rand(100, 999);
                    $totalAmount = $baseTotal + $uniqueCode;
                }
            } else {
                $cleanMethod = strtolower(trim($paymentMethod));

                if ($cleanMethod === 'qris') {
                    $resolvedType = 'qris';
                    $resolvedChannel = null;
                    $paymentChannel = 'QRIS Instant';
                } elseif (str_contains($cleanMethod, 'credit_card') || str_ends_with($cleanMethod, '_cc') || $cleanMethod === 'cc') {
                    $resolvedType = 'cc';
                    $resolvedChannel = 'CREDIT_CARD';
                    $paymentChannel = 'Kartu Kredit / Debit';
                } elseif (str_contains($cleanMethod, 'ewallet') || in_array($cleanMethod, ['ovo', 'dana', 'shopeepay', 'linkaja'], true)) {
                    $resolvedType = 'ewallet';
                    $resolvedChannel = match (true) {
                        str_contains($cleanMethod, 'ovo') => 'OVO',
                        str_contains($cleanMethod, 'dana') => 'DANA',
                        str_contains($cleanMethod, 'shopeepay') => 'SHOPEEPAY',
                        str_contains($cleanMethod, 'linkaja') => 'LINKAJA',
                        default => 'OVO',
                    };
                    $paymentChannel = $resolvedChannel;
                } elseif (str_contains($cleanMethod, 'alfamart') || str_contains($cleanMethod, 'indomaret') || str_contains($cleanMethod, 'cstore')) {
                    $resolvedType = 'cstore';
                    $resolvedChannel = str_contains($cleanMethod, 'indomaret') ? 'INDOMARET' : 'ALFAMART';
                    $paymentChannel = $resolvedChannel === 'INDOMARET' ? 'Indomaret' : 'Alfamart';
                } else {
                    $resolvedType = 'bank_transfer';
                    // Strip common VA prefixes/suffixes to get clean bank code
                    $rawBank = str_replace(['_va', 'va_', '_virtual_account', 'virtual_account_'], '', $cleanMethod);

                    $resolvedChannel = match ($rawBank) {
                        'bca' => 'BCA',
                        'bni' => 'BNI',
                        'mandiri' => 'MANDIRI',
                        'bri' => 'BRI',
                        'permata' => 'PERMATA',
                        'sahabat_sampoerna', 'sampoerna' => 'SAHABAT_SAMPOERNA',
                        'cimb', 'cimb_niaga' => 'CIMB',
                        'bsi', 'syariah' => 'BSI',
                        'bjb' => 'BJB',
                        'dbs', 'digibank' => 'DBS',
                        'bnc', 'neo', 'neo_commerce' => 'BNC',
                        default => strtoupper($rawBank),
                    };

                    $paymentChannel = "{$resolvedChannel} Virtual Account";
                }

                // Midtrans requires minimum amount of Rp 10.000 for automatic gateway payments
                if ($totalAmount < 10000) {
                    return redirect()->route('checkout.index')
                        ->withInput()
                        ->with('error', 'Total belanja untuk pembayaran online gateway minimal Rp 10.000. Silakan pilih transfer manual atau sesuaikan pesanan Anda.');
                }

                $customerPhone = (string) ($validated['recipient_phone'] ?? ($user->phone ?? '08000000000'));
                $customerName = (string) ($validated['recipient_name'] ?? ($user->name ?? 'Customer'));
                $customerEmail = (string) ($user->email ?? 'customer@aromapalace.id');

                // Call Midtrans API to create real payment transaction
                $midtransRes = $this->midtransPaymentService->createPayment(
                    orderNumber: $orderNumber,
                    paymentType: $resolvedType,
                    channelCode: $resolvedChannel,
                    amount: $totalAmount,
                    customerName: $customerName,
                    customerEmail: $customerEmail,
                    customerPhone: $customerPhone,
                );

                $success = ($midtransRes['success'] ?? false) && ! empty($midtransRes['data']);
                if (! $success) {
                    $errorMsg = $midtransRes['message']
                        ?? 'Layanan pembayaran Midtrans sedang mengalami kendala teknis.';

                    Log::error('Midtrans checkout error: Transaction creation failed', [
                        'order' => $orderNumber,
                        'resolved_type' => $resolvedType,
                        'resolved_channel' => $resolvedChannel,
                        'amount' => $totalAmount,
                        'response' => $midtransRes,
                        'error' => $errorMsg,
                        'user_id' => $user->id,
                    ]);

                    return redirect()->route('checkout.index')
                        ->withInput()
                        ->with('error', "Gagal memproses pembayaran: {$errorMsg}. Silakan coba beberapa saat lagi atau pilih metode pembayaran lain.");
                }

                $pData = $midtransRes['data'];
                $paymentCode = ($pData['va_number'] ?? null)
                    ?: (($pData['qr_string'] ?? null)
                    ?: (($pData['payment_link'] ?? null)
                    ?: (($pData['payment_url'] ?? null)
                    ?: ($pData['payment_id'] ?? ($pData['id'] ?? null)))));

                $gatewayPaymentId = $pData['payment_id'] ?? ($pData['id'] ?? null);
                $gatewayPaymentUrl = $pData['payment_url'] ?? null;

                // Parse expired_at from payment gateway response
                $rawExpiredAt = $pData['expired_at']
                    ?? ($pData['expires_at']
                    ?? ($pData['expired_time']
                    ?? ($pData['expiry_time']
                    ?? ($pData['expiry_date'] ?? null))));

                if (! empty($rawExpiredAt)) {
                    try {
                        $expiredAt = is_numeric($rawExpiredAt)
                            ? Carbon::createFromTimestamp($rawExpiredAt)
                            : Carbon::parse($rawExpiredAt);
                    } catch (\Throwable $e) {
                        Log::warning('Failed to parse gateway expired_at: '.$e->getMessage(), ['raw' => $rawExpiredAt]);
                        $expiredAt = now()->addHours(24);
                    }
                } else {
                    $expiredAt = now()->addHours(24);
                }

                if (! $paymentCode) {
                    return redirect()->route('checkout.index')
                        ->withInput()
                        ->with('error', 'Gerbang pembayaran tidak mengembalikan kode pembayaran yang valid. Silakan coba kembali.');
                }
            }

            $deliveryType = $validated['delivery_type'] ?? 'delivery';
            $storeId = null;

            $address = null;
            if (! empty($validated['address_id'])) {
                $address = $user->addresses()->find($validated['address_id']);
            }
            if (! $address && $deliveryType === 'delivery') {
                $address = $user->primaryAddress ?: $user->addresses()->first();
            }

            if ($deliveryType === 'pickup') {
                $store = ! empty($validated['store_id']) ? Store::find($validated['store_id']) : Store::first();
                $storeId = $store?->id;
                $storeName = $store ? $store->name : 'Butik Resmi Aroma Palace';
                $orderAddress = 'Ambil di butik: '.($store ? $store->name.' - '.$store->description : 'Butik Resmi Aroma Palace');
                $provinceId = null;
                $provinceName = null;
                $cityId = null;
                $cityName = 'Ambil di Butik';
                $districtId = null;
                $districtName = null;
                $subdistrictId = null;
                $subdistrictName = null;
                $courierService = 'pickup';
                $courierServiceType = 'Ambil Mandiri di Butik ('.$storeName.')';
                $shippingCost = 0;
            } else {
                $orderAddress = $validated['address'] ?? ($address?->formatted_address ?: ($address?->address ?? '-'));
                $provinceId = ! empty($validated['province_id']) ? (int) $validated['province_id'] : ($address?->province_id ?? null);
                $provinceName = $validated['province_name'] ?? ($address?->province_name ?? null);
                $cityId = ! empty($validated['city_id']) ? (int) $validated['city_id'] : ($address?->city_id ?? null);
                $cityName = $validated['city_name'] ?? ($address?->city_name ?? ($validated['city'] ?? null));
                $districtId = ! empty($validated['district_id']) ? (int) $validated['district_id'] : ($address?->district_id ?? null);
                $districtName = $validated['district_name'] ?? ($address?->district_name ?? null);
                $subdistrictId = ! empty($validated['subdistrict_id']) ? (int) $validated['subdistrict_id'] : ($address?->subdistrict_id ?? null);
                $subdistrictName = $validated['subdistrict_name'] ?? ($address?->subdistrict_name ?? null);

                $courierService = $validated['courier_service'] ?? null;
                $courierServiceType = $validated['courier_service_type'] ?? null;
                if (empty($courierService) && ! empty($validated['courier'])) {
                    if (str_contains($validated['courier'], ' - ')) {
                        [$s, $t] = explode(' - ', $validated['courier'], 2);
                        $courierService = trim($s);
                        $courierServiceType = trim($t);
                    } elseif (preg_match('/^(J&T|JNE|SiCepat|Anteraja|TIKI|POS|Wahana|Ninja|Lion)\s+(.+)$/i', $validated['courier'], $matches)) {
                        $courierService = trim($matches[1]);
                        $courierServiceType = trim($matches[2]);
                    } else {
                        $courierService = $validated['courier'];
                        $courierServiceType = null;
                    }
                }
                $courierService = $courierService ?: 'JNE';
                $courierServiceType = $courierServiceType ?: ($validated['courier_service_type'] ?? null);
            }

            $order = DB::transaction(function () use (
                $user,
                $orderNumber,
                $deliveryType,
                $storeId,
                $validated,
                $orderAddress,
                $provinceId,
                $provinceName,
                $cityId,
                $cityName,
                $districtId,
                $districtName,
                $subdistrictId,
                $subdistrictName,
                $address,
                $courierService,
                $courierServiceType,
                $shippingCost,
                $uniqueCode,
                $paymentMethod,
                $paymentChannel,
                $paymentCode,
                $paymentStatus,
                $subtotal,
                $discountAmount,
                $bogoDiscount,
                $voucherCode,
                $voucherId,
                $totalAmount,
                $orderItemsData,
                $gatewayPaymentId,
                $gatewayPaymentUrl,
                $expiredAt
            ) {
                // 2. Race condition guard: Lock Cart Items and verify cart is still available
                $lockedCartItems = $user->cartItems()->lockForUpdate()->get();
                if ($lockedCartItems->isEmpty()) {
                    throw new \Exception('Keranjang belanja Anda kosong atau telah diproses di jendela lain.');
                }

                // 3. Race condition guard: Lock Parent Product & Product Variants & verify/deduct stock atomically
                foreach ($orderItemsData as $itemData) {
                    $product = Product::where('id', $itemData['product_id'])->lockForUpdate()->first();
                    if (! $product) {
                        throw new \Exception("Produk wewangian '{$itemData['product_name']}' sudah tidak tersedia atau telah dihapus.");
                    }
                    if ($product->is_draft) {
                        throw new \Exception("Mohon maaf, produk wewangian '{$product->name}' sedang berstatus draft (belum dipublikasikan) dan tidak dapat dibeli.");
                    }

                    if (! empty($itemData['variant_id'])) {
                        $variant = ProductVariant::where('id', $itemData['variant_id'])->lockForUpdate()->first();
                        if (! $variant) {
                            throw new \Exception("Varian wewangian '{$itemData['product_name']}' tidak ditemukan atau telah dihapus.");
                        }
                        if ($variant->stock <= 0) {
                            throw new \Exception("Mohon maaf, stok untuk '{$itemData['product_name']} ({$itemData['variant_name']})' telah habis.");
                        }
                        if ($variant->stock < $itemData['quantity']) {
                            throw new \Exception("Mohon maaf, stok untuk '{$itemData['product_name']} ({$itemData['variant_name']})' tersisa {$variant->stock} unit. Jumlah pesanan Anda melebihi stok yang tersedia.");
                        }
                        $variant->decrement('stock', $itemData['quantity']);
                    }
                }

                // 4. Race condition guard: Lock Voucher & verify quota atomically
                if ($voucherId) {
                    $lockedVoucher = Voucher::where('id', $voucherId)->lockForUpdate()->first();
                    if ($lockedVoucher) {
                        if (! $lockedVoucher->is_active) {
                            throw new \Exception("Voucher '{$lockedVoucher->code}' sudah tidak aktif.");
                        }
                        if ($lockedVoucher->starts_at && now()->lt($lockedVoucher->starts_at)) {
                            throw new \Exception("Voucher '{$lockedVoucher->code}' belum dapat digunakan.");
                        }
                        if ($lockedVoucher->expires_at && now()->gt($lockedVoucher->expires_at)) {
                            throw new \Exception("Voucher '{$lockedVoucher->code}' telah kedaluwarsa.");
                        }
                        if ($lockedVoucher->usage_limit !== null && $lockedVoucher->used_count >= $lockedVoucher->usage_limit) {
                            throw new \Exception("Voucher '{$lockedVoucher->code}' telah mencapai batas kuota penggunaan.");
                        }
                        if ($lockedVoucher->hasBeenUsedBy($user->id)) {
                            throw new \Exception("Voucher '{$lockedVoucher->code}' hanya dapat digunakan 1 kali per akun.");
                        }
                        $lockedVoucher->increment('used_count');
                    }
                }

                $order = Order::create([
                    'order_number' => $orderNumber,
                    'user_id' => $user->id,
                    'delivery_type' => $deliveryType,
                    'store_id' => $storeId,
                    'recipient_name' => $validated['recipient_name'],
                    'recipient_phone' => $validated['recipient_phone'],
                    'address' => $orderAddress,
                    'province_id' => $provinceId,
                    'province_name' => $provinceName,
                    'city_id' => $cityId,
                    'city_name' => $cityName,
                    'district_id' => $districtId,
                    'district_name' => $districtName,
                    'subdistrict_id' => $subdistrictId,
                    'subdistrict_name' => $subdistrictName,
                    'postal_code' => $validated['postal_code'] ?? ($address?->postal_code ?? null),
                    'latitude' => $address?->latitude !== null ? (float) $address->latitude : null,
                    'longitude' => $address?->longitude !== null ? (float) $address->longitude : null,
                    'courier_service' => $courierService,
                    'courier_service_type' => $courierServiceType,
                    'shipping_cost' => $shippingCost,
                    'unique_code' => $uniqueCode,
                    'payment_method' => $paymentMethod,
                    'payment_channel' => $paymentChannel,
                    'payment_code' => $paymentCode,
                    'payment_status' => $paymentStatus,
                    'status' => $paymentStatus === 'paid' ? 'diproses' : 'menunggu_pembayaran',
                    'subtotal' => $subtotal,
                    'discount_amount' => $discountAmount,
                    'bogo_discount' => $bogoDiscount,
                    'voucher_code' => $voucherCode ?: null,
                    'voucher_id' => $voucherId,
                    'total_amount' => $totalAmount,
                    'payment_notes' => $gatewayPaymentId,
                    'payment_url' => $gatewayPaymentUrl,
                    'expired_at' => $expiredAt,
                    'notes' => $validated['notes'] ?? null,
                ]);

                foreach ($orderItemsData as $itemData) {
                    $order->items()->create($itemData);
                }

                // Save user's contact to profile if empty
                if (! empty($validated['recipient_phone']) && empty($user->phone)) {
                    $user->update(['phone' => $validated['recipient_phone']]);
                }

                // Clear the user's cart & applied voucher
                $user->cartItems()->delete();
                session()->forget('applied_voucher');

                return $order;
            });

            // Ensure customer's browser device token is linked to user_id
            if ($request->filled('device_token')) {
                DeviceToken::updateOrCreate(
                    ['token' => $request->input('device_token')],
                    [
                        'user_id' => $user->id,
                        'device_type' => 'web',
                        'role' => $user->isAdmin() ? 'admin' : 'customer',
                        'last_used_at' => now(),
                    ]
                );
            }

            // Trigger push notification to Admins & Customer asynchronously after response
            defer(function () use ($order) {
                try {
                    $this->notificationService->notifyNewOrder($order);
                } catch (\Throwable $e) {
                    Log::warning('Deferred notifyNewOrder failed: '.$e->getMessage());
                }
            });

            if ($order->payment_status !== 'paid') {
                // Delayed Job: Auto cancel after 24 hours if still unpaid, restore stock, and send FCM notification
                CancelExpiredOrderJob::dispatch($order->id)->delay(now()->addHours(24));
            }

            $isEn = app()->getLocale() === 'en';

            return redirect()->route('payment.show', ['order' => $order->order_number])
                ->with('success', $isEn ? 'Your luxury fragrance order has been placed successfully!' : 'Pesanan wewangian mewah Anda berhasil dibuat!');
        } catch (\Throwable $e) {
            Log::error('Checkout process error: '.$e->getMessage(), [
                'user_id' => $user->id,
                'trace' => $e->getTraceAsString(),
            ]);

            $isEn = app()->getLocale() === 'en';

            return redirect()->route('cart.index')
                ->with('error', $e->getMessage() ?: ($isEn ? 'An error occurred while processing your order. Please check your cart.' : 'Terjadi kesalahan saat memproses pesanan. Silakan periksa kembali keranjang Anda.'));
        } finally {
            $lock->release();
        }
    }

    /**
     * Display the payment page with countdown and instructions.
     * Delegates to PaymentController.
     */
    public function payment(Request $request, int|string $order): Response|RedirectResponse
    {
        return app(PaymentController::class)->show($request, $order);
    }

    /**
     * Display the authenticated user's orders history.
     * Delegates to OrderController.
     */
    public function orders(Request $request): Response
    {
        return app(OrderController::class)->index($request);
    }

    /**
     * Calculate discount amount from a promo code for a given user.
     */
    private function calculateDiscount(string $code, int $subtotal, User|int|null $user = null, ?array $items = null, int $shippingCost = 0): int
    {
        $code = strtoupper(trim($code));
        if ($code === '') {
            return 0;
        }

        $voucher = Voucher::where('code', $code)->where('is_active', true)->first();
        if ($voucher) {
            return $voucher->calculateDiscount($subtotal, $user, $items, $shippingCost);
        }

        return 0;
    }
}
