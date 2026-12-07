<?php

use App\Models\Brand;
use App\Models\CartItem;
use App\Models\Order;
use App\Models\PaymentMethod;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\User;
use App\Models\Voucher;

test('products page with tag special-offers returns both discounted and bogo products', function () {
    $brand = Brand::firstOrCreate(['slug' => 'emper'], ['name' => 'Emper']);

    $discountProduct = Product::create([
        'name' => 'Emper Captcha 36 Edp 100 ml',
        'slug' => 'emper-captcha-36-test',
        'brand_id' => $brand->id,
        'is_draft' => false,
    ]);
    ProductVariant::create([
        'product_id' => $discountProduct->id,
        'name' => '100ml',
        'volume' => 100,
        'price' => 270000,
        'original_price' => 300000,
        'discount_percent' => 10,
        'stock' => 10,
    ]);

    $bogoProduct = Product::create([
        'name' => 'Emper Chifon Sharqia Edp 100 ml',
        'slug' => 'emper-chifon-sharqia-test',
        'brand_id' => $brand->id,
        'is_bogo' => true,
        'is_draft' => false,
    ]);
    ProductVariant::create([
        'product_id' => $bogoProduct->id,
        'name' => '100ml',
        'volume' => 100,
        'price' => 250000,
        'stock' => 10,
    ]);

    $regularProduct = Product::create([
        'name' => 'Regular Fragrance Non Promo',
        'slug' => 'regular-fragrance-non-promo-test',
        'brand_id' => $brand->id,
        'is_bogo' => false,
        'is_special_offers' => false,
        'is_draft' => false,
    ]);
    ProductVariant::create([
        'product_id' => $regularProduct->id,
        'name' => '100ml',
        'volume' => 100,
        'price' => 400000,
        'stock' => 10,
    ]);

    $response = $this->get(route('products.index', ['tag' => 'special-offers']));

    $response->assertOk()
        ->assertInertia(function ($page) use ($discountProduct, $bogoProduct, $regularProduct) {
            $page->component('products');
            $ids = collect($page->toArray()['props']['fragrances'])->pluck('id')->all();
            expect($ids)->toContain($discountProduct->id)
                ->toContain($bogoProduct->id)
                ->not->toContain($regularProduct->id);
        });
});

test('products page with bogo filter returns only bogo products', function () {
    $brand = Brand::firstOrCreate(['slug' => 'le-chameau'], ['name' => 'Le Chameau']);

    $bogoProduct = Product::create([
        'name' => 'Le Chameau Big Ben London Noir',
        'slug' => 'le-chameau-big-ben-test',
        'brand_id' => $brand->id,
        'is_bogo' => true,
        'is_draft' => false,
    ]);
    ProductVariant::create([
        'product_id' => $bogoProduct->id,
        'name' => '85ml',
        'volume' => 85,
        'price' => 220000,
        'stock' => 10,
    ]);

    $discountOnlyProduct = Product::create([
        'name' => 'Le Chameau Passion Of New York',
        'slug' => 'le-chameau-passion-test',
        'brand_id' => $brand->id,
        'is_bogo' => false,
        'is_draft' => false,
    ]);
    ProductVariant::create([
        'product_id' => $discountOnlyProduct->id,
        'name' => '85ml',
        'volume' => 85,
        'price' => 270000,
        'original_price' => 300000,
        'discount_percent' => 10,
        'stock' => 10,
    ]);

    $response = $this->get(route('products.index', ['bogo' => '1']));

    $response->assertOk()
        ->assertInertia(function ($page) use ($bogoProduct, $discountOnlyProduct) {
            $page->component('products')
                ->where('filters.onlyBogo', true);
            $ids = collect($page->toArray()['props']['fragrances'])->pluck('id')->all();
            expect($ids)->toContain($bogoProduct->id)
                ->not->toContain($discountOnlyProduct->id);
        });
});

test('admin can create and update product with is_bogo flag', function () {
    $this->withServerVariables([
        'HTTP_HOST' => config('app.admin_domain', 'admin.aromapalace.id'),
    ]);

    $admin = User::factory()->admin()->create();
    $brand = Brand::firstOrCreate(['slug' => 'milestone'], ['name' => 'Milestone']);

    $this->actingAs($admin)
        ->post(route('admin.products.store'), [
            'name' => 'Milestone Enjoy Women Edp 85 ml',
            'slug' => 'milestone-enjoy-women-bogo-test',
            'brand_id' => $brand->id,
            'is_bogo' => true,
            'variants' => [
                [
                    'name' => '85ml',
                    'volume' => 85,
                    'price' => 250000,
                    'stock' => 20,
                ],
            ],
        ])
        ->assertRedirect(route('admin.products.index'));

    $product = Product::where('slug', 'milestone-enjoy-women-bogo-test')->firstOrFail();
    expect($product->is_bogo)->toBeTrue();

    $variant = $product->variants()->firstOrFail();

    $this->actingAs($admin)
        ->put(route('admin.products.update', $product), [
            'name' => 'Milestone Enjoy Women Edp 85 ml',
            'slug' => 'milestone-enjoy-women-bogo-test',
            'brand_id' => $brand->id,
            'is_bogo' => false,
            'variants' => [
                [
                    'id' => $variant->id,
                    'name' => '85ml',
                    'volume' => 85,
                    'price' => 250000,
                    'stock' => 20,
                ],
            ],
        ])
        ->assertRedirect(route('admin.products.index'));

    expect($product->fresh()->is_bogo)->toBeFalse();
});

test('cart calculates bogo discount automatically for multiples of two', function () {
    $user = User::factory()->create();

    $bogoProduct = Product::create([
        'name' => 'Emper Midday Swim Edp 100 ml',
        'slug' => 'emper-midday-swim-cart-test',
        'is_bogo' => true,
        'is_draft' => false,
    ]);
    $variant = ProductVariant::create([
        'product_id' => $bogoProduct->id,
        'name' => '100ml',
        'volume' => 100,
        'price' => 300000,
        'stock' => 10,
    ]);

    $cartItem = CartItem::create([
        'user_id' => $user->id,
        'product_id' => $bogoProduct->id,
        'variant_id' => $variant->id,
        'quantity' => 1,
    ]);

    // Qty 1: no free unit yet
    $this->actingAs($user)->get(route('cart.index'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->where('subtotal', 300000)
            ->where('bogo_discount', 0)
            ->where('total', 300000)
            ->where('items.0.is_bogo', true)
            ->where('items.0.bogo_free_qty', 0)
        );

    // Qty 2: 1 free unit (pay 300k for 2 bottles)
    $cartItem->update(['quantity' => 2]);
    $this->actingAs($user)->get(route('cart.index'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->where('subtotal', 600000)
            ->where('bogo_discount', 300000)
            ->where('total', 300000)
            ->where('items.0.bogo_free_qty', 1)
            ->where('items.0.bogo_discount', 300000)
        );

    // Qty 3: 1 free unit (pay 600k for 3 bottles)
    $cartItem->update(['quantity' => 3]);
    $this->actingAs($user)->get(route('cart.index'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->where('subtotal', 900000)
            ->where('bogo_discount', 300000)
            ->where('total', 600000)
            ->where('items.0.bogo_free_qty', 1)
        );

    // Qty 4: 2 free units (pay 600k for 4 bottles)
    $cartItem->update(['quantity' => 4]);
    $this->actingAs($user)->get(route('cart.index'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->where('subtotal', 1200000)
            ->where('bogo_discount', 600000)
            ->where('total', 600000)
            ->where('items.0.bogo_free_qty', 2)
        );
});

test('checkout applies bogo discount, stacks voucher on net subtotal, and decrements full stock', function () {
    $user = User::factory()->create();

    PaymentMethod::updateOrCreate(
        ['code' => 'manual_test_bogo'],
        [
            'name' => 'Transfer Manual Test',
            'type' => 'manual',
            'is_active' => true,
            'account_number' => '1234567890',
            'account_name' => 'Aroma Palace',
            'use_unique_code' => false,
        ]
    );

    $bogoProduct = Product::create([
        'name' => 'Ajmal Aurum Women Edp 75 ml',
        'slug' => 'ajmal-aurum-checkout-test',
        'is_bogo' => true,
        'is_draft' => false,
    ]);
    $variant = ProductVariant::create([
        'product_id' => $bogoProduct->id,
        'name' => '75ml',
        'volume' => 75,
        'price' => 400000,
        'stock' => 10,
    ]);

    CartItem::create([
        'user_id' => $user->id,
        'product_id' => $bogoProduct->id,
        'variant_id' => $variant->id,
        'quantity' => 2,
    ]);

    $voucher = Voucher::create([
        'code' => 'EXTRA10TEST',
        'name' => 'Extra 10%',
        'type' => 'percentage',
        'discount_target' => 'subtotal',
        'value' => 10,
        'min_order_amount' => 100000,
        'is_active' => true,
        'voucher_type' => 'biasa',
        'applicable_type' => 'all',
    ]);

    $response = $this->actingAs($user)->post(route('checkout.store'), [
        'delivery_type' => 'delivery',
        'recipient_name' => 'Tester BOGO',
        'recipient_phone' => '081234567890',
        'address' => 'Jl. Kemang Raya No. 1',
        'city' => 'Jakarta Selatan',
        'shipping_cost' => 20000,
        'payment_method' => 'manual_test_bogo',
        'voucher_code' => $voucher->code,
    ]);

    $response->assertRedirect();

    $order = Order::where('user_id', $user->id)->latest('id')->firstOrFail();

    // Gross subtotal = 2 * 400.000 = 800.000
    // BOGO discount = 400.000 => Net subtotal = 400.000
    // Voucher 10% on net subtotal = 40.000
    // Total discount = 440.000; Total amount = 800.000 - 440.000 + 20.000 = 380.000
    expect($order->subtotal)->toBe(800000)
        ->and($order->bogo_discount)->toBe(400000)
        ->and($order->discount_amount)->toBe(440000)
        ->and($order->total_amount)->toBe(380000)
        ->and($variant->fresh()->stock)->toBe(8);
});

test('cart auto-removes applied voucher when item removal drops subtotal below min_order_amount', function () {
    $user = User::factory()->create();
    $brand = Brand::firstOrCreate(['slug' => 'emper'], ['name' => 'Emper']);

    $product = Product::create([
        'name' => 'Emper Voucher Revalidate Test',
        'slug' => 'emper-voucher-revalidate-test',
        'brand_id' => $brand->id,
        'is_draft' => false,
    ]);
    $variant = ProductVariant::create([
        'product_id' => $product->id,
        'name' => '100ml',
        'volume' => 100,
        'price' => 600000,
        'stock' => 10,
    ]);

    $cartItem = CartItem::create([
        'user_id' => $user->id,
        'product_id' => $product->id,
        'variant_id' => $variant->id,
        'quantity' => 2,
    ]);

    $voucher = Voucher::create([
        'code' => 'SPEND1JT',
        'name' => 'Spend 1M Disc 15%',
        'type' => 'percentage',
        'discount_target' => 'subtotal',
        'value' => 15,
        'min_order_amount' => 1000000,
        'is_active' => true,
        'voucher_type' => 'biasa',
        'applicable_type' => 'all',
    ]);

    // Apply voucher while subtotal is 1.200.000 (>= 1.000.000)
    $this->actingAs($user)->post(route('cart.voucher.apply'), [
        'code' => $voucher->code,
    ])->assertSessionHas('applied_voucher', 'SPEND1JT');

    // Decrease quantity from 2 to 1 so subtotal drops to 600.000 (< 1.000.000)
    $this->actingAs($user)->patch(route('cart.update', $cartItem->id), [
        'quantity' => 1,
    ])->assertRedirect();

    // Viewing cart should auto-detach the voucher and surface removal reason
    $this->actingAs($user)->get(route('cart.index'))
        ->assertOk()
        ->assertSessionMissing('applied_voucher')
        ->assertInertia(fn ($page) => $page
            ->where('initial_voucher', '')
            ->where('subtotal', 600000)
            ->where('voucher_removed_reason', fn ($val) => is_string($val) && str_contains($val, 'SPEND1JT'))
        );

    // Re-adding quantity back to 2 lets the user re-apply cleanly
    $this->actingAs($user)->patch(route('cart.update', $cartItem->id), [
        'quantity' => 2,
    ])->assertRedirect();

    $this->actingAs($user)->post(route('cart.voucher.apply'), [
        'code' => $voucher->code,
    ])->assertSessionHas('applied_voucher', 'SPEND1JT');
});
