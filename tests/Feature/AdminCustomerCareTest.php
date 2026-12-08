<?php

use App\Models\CustomerCareContent;
use App\Models\CustomerCareFaq;
use App\Models\User;

test('guest cannot access admin customer care page', function () {
    $adminDomain = config('app.admin_domain', env('ADMIN_DOMAIN', 'admin.aromapalace.id'));

    $this->get("http://{$adminDomain}/layanan-pelanggan")
        ->assertRedirect("http://{$adminDomain}/login");
});

test('regular customer cannot access admin customer care page', function () {
    $adminDomain = config('app.admin_domain', env('ADMIN_DOMAIN', 'admin.aromapalace.id'));
    $customer = User::factory()->create(['role' => 'customer']);

    $this->actingAs($customer)
        ->get("http://{$adminDomain}/layanan-pelanggan")
        ->assertRedirect("http://{$adminDomain}/login");
});

test('admin can view customer care cms page with seeded database records', function () {
    $adminDomain = config('app.admin_domain', env('ADMIN_DOMAIN', 'admin.aromapalace.id'));
    $admin = User::factory()->admin()->create();

    $response = $this->actingAs($admin)
        ->get("http://{$adminDomain}/layanan-pelanggan");

    $response->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('admin/customer-care/index')
            ->has('customerCare')
            ->where('customerCare.title_id', 'Layanan Pelanggan & Bantuan')
            ->has('customerCare.faqs', 3)
        );
});

test('admin can update customer care database records and storefront receives shared props', function () {
    $adminDomain = config('app.admin_domain', env('ADMIN_DOMAIN', 'admin.aromapalace.id'));
    $admin = User::factory()->admin()->create();
    $firstFaq = CustomerCareFaq::query()->orderBy('sort_order')->first();

    $payload = [
        'title_id' => 'Pusat Layanan Pelanggan',
        'title_en' => 'Customer Help Center',
        'subtitle_id' => 'Panduan lengkap berbelanja parfum di Aroma Palace.',
        'subtitle_en' => 'Complete fragrance shopping guide at Aroma Palace.',
        'faqs' => [
            [
                'id' => $firstFaq?->id,
                'question_id' => 'Bagaimana cara melacak pengiriman?',
                'answer_id' => 'Anda dapat melacak pengiriman di menu Pesanan Saya.',
                'question_en' => 'How do I track my shipment?',
                'answer_en' => 'You can track shipments from the My Orders page.',
                'is_active' => true,
            ],
            [
                'question_id' => 'Apakah bisa COD?',
                'answer_id' => 'Pembayaran tersedia via VA, QRIS, dan Transfer Bank.',
                'question_en' => '',
                'answer_en' => '',
                'is_active' => false,
            ],
        ],
        'shipping_title_id' => 'Aturan Pengiriman:',
        'shipping_title_en' => '',
        'shipping_content_id' => "Dikirim setiap hari kerja.\nGratis ongkir minimal belanja Rp 500.000.",
        'shipping_content_en' => '',
        'returns_title_id' => 'Ketentuan Retur:',
        'returns_title_en' => 'Return Policy:',
        'returns_content_id' => 'Klaim wajib disertai video unboxing.',
        'returns_content_en' => 'Claims require an unboxing video.',
        'terms_title_id' => 'Aturan Umum:',
        'terms_title_en' => 'General Terms:',
        'terms_content_id' => 'Semua transaksi mengikuti kebijakan resmi.',
        'terms_content_en' => 'All transactions follow official policies.',
    ];

    $this->actingAs($admin)
        ->from("http://{$adminDomain}/layanan-pelanggan")
        ->post("http://{$adminDomain}/layanan-pelanggan", $payload)
        ->assertRedirect("http://{$adminDomain}/layanan-pelanggan")
        ->assertSessionHas('success');

    $content = CustomerCareContent::query()->firstOrFail();
    expect($content->title_id)->toBe('Pusat Layanan Pelanggan')
        ->and($content->title_en)->toBe('Customer Help Center')
        ->and($content->shipping_content_en)->toBeNull()
        ->and(CustomerCareFaq::query()->count())->toBe(2);

    $this->get('/')
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->where('customer_care.title_id', 'Pusat Layanan Pelanggan')
            ->has('customer_care.faqs', 1)
        );
});

test('admin customer care update validates required indonesian fields', function () {
    $adminDomain = config('app.admin_domain', env('ADMIN_DOMAIN', 'admin.aromapalace.id'));
    $admin = User::factory()->admin()->create();

    $this->actingAs($admin)
        ->from("http://{$adminDomain}/layanan-pelanggan")
        ->post("http://{$adminDomain}/layanan-pelanggan", [
            'title_id' => '',
            'subtitle_id' => '',
            'shipping_title_id' => '',
            'shipping_content_id' => '',
            'returns_title_id' => '',
            'returns_content_id' => '',
            'terms_title_id' => '',
            'terms_content_id' => '',
        ])
        ->assertRedirect("http://{$adminDomain}/layanan-pelanggan")
        ->assertSessionHasErrors([
            'title_id',
            'subtitle_id',
            'shipping_title_id',
            'shipping_content_id',
            'returns_title_id',
            'returns_content_id',
            'terms_title_id',
            'terms_content_id',
        ]);
});
