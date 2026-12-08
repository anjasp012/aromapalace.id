<?php

namespace Database\Seeders;

use App\Models\CustomerCareContent;
use App\Models\CustomerCareFaq;
use Illuminate\Database\Seeder;

class CustomerCareSeeder extends Seeder
{
    /**
     * Seed default Customer Care & Help content and FAQs if empty.
     */
    public function run(): void
    {
        if (CustomerCareContent::query()->doesntExist()) {
            CustomerCareContent::create([
                'title_id' => 'Layanan Pelanggan & Bantuan',
                'title_en' => 'Customer Service & Help',
                'subtitle_id' => 'Informasi lengkap seputar pembelian, pengiriman, dan garansi wewangian kami.',
                'subtitle_en' => 'Comprehensive information regarding orders, delivery, and guarantees for our fine fragrances.',
                'shipping_title_id' => 'Kebijakan Pengiriman:',
                'shipping_title_en' => 'Shipping Policy:',
                'shipping_content_id' => "Pesanan sebelum pukul 15.00 WIB dikirim pada hari yang sama menggunakan bubble wrap tebal dan kotak kayu bersegel.\nGratis ongkos kirim berlaku untuk pesanan di atas Rp 500.000 ke seluruh kota di Indonesia.",
                'shipping_content_en' => "Orders placed before 3:00 PM WIB are dispatched the same day using heavy protective packaging and sealed wooden crates.\nComplimentary shipping applies to orders over Rp 500,000 to all cities across Indonesia.",
                'returns_title_id' => 'Garansi & Retur:',
                'returns_title_en' => 'Warranty & Returns:',
                'returns_content_id' => 'Barang dapat ditukar jika kemasan pecah atau mengalami kebocoran saat pengiriman dengan menyertakan video unboxing resmi.',
                'returns_content_en' => 'Items can be exchanged promptly if flacons arrive broken or leak during shipment, accompanied by official unboxing video proof.',
                'terms_title_id' => 'Syarat & Ketentuan:',
                'terms_title_en' => 'Terms & Conditions:',
                'terms_content_id' => "Dengan mengakses dan bertransaksi di Aroma Palace, Anda menyetujui seluruh ketentuan belanja, sistem pembayaran, dan ekspedisi kami.\nSeluruh varian parfum yang dijual 100% orisinal dan disimpan dalam suhu terkontrol untuk menjaga kestabilan aroma terbaik.",
                'terms_content_en' => "By accessing and ordering through Aroma Palace, you agree to our terms of service, payment options, and delivery policies.\nAll perfume formulations sold are 100% authentic luxury fragrances stored in climate-controlled cellars.",
            ]);
        }

        if (CustomerCareFaq::query()->doesntExist()) {
            $faqs = [
                [
                    'question_id' => 'Berapa lama daya tahan Extrait de Parfum?',
                    'answer_id' => 'Konsentrasi Extrait de Parfum kami berkisar antara 28% hingga 35%, mampu bertahan 12-16 jam pada kulit dan beberapa hari pada pakaian.',
                    'question_en' => 'How long does Extrait de Parfum last?',
                    'answer_en' => 'Our Extrait de Parfum concentration ranges between 28% and 35%, delivering 12–16 hours of longevity on skin and several days on clothing.',
                    'sort_order' => 0,
                    'is_active' => true,
                ],
                [
                    'question_id' => 'Apakah seluruh produk dijamin asli?',
                    'answer_id' => '100% dijamin original. Kami memiliki jaminan uang kembali bila produk terbukti tidak authentic.',
                    'question_en' => 'Are all fragrances guaranteed authentic?',
                    'answer_en' => '100% guaranteed authentic. We provide a full money-back guarantee should any bottle prove non-authentic.',
                    'sort_order' => 1,
                    'is_active' => true,
                ],
                [
                    'question_id' => 'Apakah tersedia tester / vial kit?',
                    'answer_id' => 'Ya, kami menyediakan Discovery Set 5 x 5ml dengan voucher potongan untuk pembelian produk ukuran penuh.',
                    'question_en' => 'Are discovery vials or tester sets available?',
                    'answer_en' => 'Yes, we provide Discovery Sets of 5 x 5ml with voucher credits redeemable towards your full-sized bottle purchase.',
                    'sort_order' => 2,
                    'is_active' => true,
                ],
            ];

            foreach ($faqs as $faq) {
                CustomerCareFaq::create($faq);
            }
        }
    }
}
