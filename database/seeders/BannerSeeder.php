<?php

namespace Database\Seeders;

use App\Models\Banner;
use Illuminate\Database\Seeder;

class BannerSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        Banner::updateOrCreate(
            ['title' => 'Promo Spesial Hari Ini!'],
            [
                'subtitle' => 'Penawaran Eksklusif',
                'subtitle_en' => 'Exclusive Offer',
                'title_en' => "Today's Special Deals!",
                'description' => 'Dapatkan diskon istimewa untuk berbagai koleksi wewangian terpilih dengan menggunakan kode voucher resmi Aroma Palace.',
                'description_en' => 'Get special discounts for selected luxury fragrance collections with official Aroma Palace voucher codes.',
                'image' => '/images/logo.png',
                'button_text' => 'Belanja Promo',
                'button_text_en' => 'Shop Promo',
                'button_link' => '/products?discount=1',
                'secondary_button_text' => 'Cek Keranjang',
                'secondary_button_text_en' => 'View Cart',
                'secondary_button_link' => '/cart',
                'is_active' => true,
                'is_banner' => true,
                'is_slider' => false,
                'is_popup' => false,
                'sort_order' => 1,
            ]
        );

        Banner::updateOrCreate(
            ['title' => 'Koleksi Eksklusif Oud & Amber'],
            [
                'title_en' => 'Exclusive Oud & Amber Collection',
                'description' => 'Jelajahi keharuman mewah khas Timur Tengah yang diracik khusus untuk memikat setiap indra.',
                'description_en' => 'Explore the luxurious Middle Eastern scents crafted exclusively to captivate every sense.',
                'button_text' => 'Eksplorasi Koleksi',
                'button_text_en' => 'Explore Collection',
                'button_link' => '/products',
                'image' => '/images/logo.png',
                'is_active' => true,
                'is_banner' => false,
                'is_slider' => true,
                'is_popup' => false,
                'sort_order' => 2,
            ]
        );

        Banner::updateOrCreate(
            ['title' => 'Sensasi Keanggunan Parisian Floral'],
            [
                'title_en' => 'The Elegance of Parisian Floral',
                'description' => 'Perpaduan kelopak mawar Grasse dan melati murni dengan ketahanan aroma sepanjang hari.',
                'description_en' => 'A delicate fusion of Grasse rose petals and pure jasmine with long-lasting all-day sillage.',
                'button_text' => 'Eksplorasi Koleksi',
                'button_text_en' => 'Explore Collection',
                'button_link' => '/products',
                'image' => '/images/logo.png',
                'is_active' => true,
                'is_banner' => false,
                'is_slider' => true,
                'is_popup' => false,
                'sort_order' => 3,
            ]
        );
    }
}
