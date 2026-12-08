<?php

use App\Models\Banner;
use App\Models\User;

test('admin must select at least one placement when creating promo item', function () {
    $adminDomain = config('app.admin_domain', env('ADMIN_DOMAIN', 'admin.aromapalace.id'));
    $admin = User::factory()->admin()->create();

    $this->actingAs($admin)
        ->from("http://{$adminDomain}/manajemen-banner/create")
        ->post("http://{$adminDomain}/manajemen-banner", [
            'title' => 'Promo Tanpa Penempatan',
            'image' => '/images/logo.png',
            'is_banner' => false,
            'is_slider' => false,
            'is_popup' => false,
        ])
        ->assertRedirect("http://{$adminDomain}/manajemen-banner/create")
        ->assertSessionHasErrors('is_banner');
});

test('admin can only have one banner item while slider and popup allow multiple items', function () {
    $adminDomain = config('app.admin_domain', env('ADMIN_DOMAIN', 'admin.aromapalace.id'));
    $admin = User::factory()->admin()->create();

    $existingBanner = Banner::factory()->create([
        'title' => 'Banner Pertama',
        'is_banner' => true,
        'is_slider' => false,
        'is_popup' => false,
    ]);

    // Second item trying to take Banner slot must be rejected
    $this->actingAs($admin)
        ->from("http://{$adminDomain}/manajemen-banner/create")
        ->post("http://{$adminDomain}/manajemen-banner", [
            'title' => 'Banner Kedua',
            'image' => '/images/logo.png',
            'is_banner' => true,
            'is_slider' => false,
            'is_popup' => false,
        ])
        ->assertRedirect("http://{$adminDomain}/manajemen-banner/create")
        ->assertSessionHasErrors('is_banner');

    // Editing the existing banner item itself is allowed
    $this->actingAs($admin)
        ->put("http://{$adminDomain}/manajemen-banner/{$existingBanner->id}", [
            'title' => 'Banner Pertama Updated',
            'image' => '/images/logo.png',
            'is_banner' => true,
            'is_slider' => true,
            'is_popup' => false,
            'is_active' => true,
        ])
        ->assertRedirect("http://{$adminDomain}/manajemen-banner");

    expect($existingBanner->fresh()->title)->toBe('Banner Pertama Updated')
        ->and($existingBanner->fresh()->is_slider)->toBeTrue();

    // Creating multiple slider and popup items is allowed
    $this->actingAs($admin)
        ->post("http://{$adminDomain}/manajemen-banner", [
            'title' => 'Slider & Popup 1',
            'image' => '/images/logo.png',
            'is_banner' => false,
            'is_slider' => true,
            'is_popup' => true,
            'is_active' => true,
        ])
        ->assertRedirect("http://{$adminDomain}/manajemen-banner");

    $this->actingAs($admin)
        ->post("http://{$adminDomain}/manajemen-banner", [
            'button_link' => '/products?tag=special-offers',
            'image' => '/images/logo.png',
            'is_banner' => false,
            'is_slider' => false,
            'is_popup' => true,
            'is_active' => true,
        ])
        ->assertRedirect("http://{$adminDomain}/manajemen-banner");

    expect(Banner::forBanner()->count())->toBe(1)
        ->and(Banner::forSlider()->count())->toBe(2)
        ->and(Banner::forPopup()->count())->toBe(2);
});

test('home page receives unified sliderPromos, banner, and promoPopups from banners table', function () {
    Banner::query()->delete();

    Banner::factory()->create([
        'title' => 'Mid Banner Promo',
        'is_banner' => true,
        'is_slider' => false,
        'is_popup' => false,
        'is_active' => true,
    ]);

    Banner::factory()->create([
        'title' => 'Hero Slider 1',
        'is_banner' => false,
        'is_slider' => true,
        'is_popup' => false,
        'is_active' => true,
    ]);

    Banner::factory()->create([
        'title' => 'Holiday Popup 1',
        'is_banner' => false,
        'is_slider' => true,
        'is_popup' => true,
        'is_active' => true,
    ]);

    Banner::factory()->create([
        'title' => 'Holiday Popup 2',
        'is_banner' => false,
        'is_slider' => false,
        'is_popup' => true,
        'is_active' => true,
    ]);

    $this->get('/')
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->where('banner.title', 'Mid Banner Promo')
            ->has('sliderPromos', 2)
            ->has('promoPopups', 2)
        );
});
