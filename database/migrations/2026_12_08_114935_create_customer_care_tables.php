<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('customer_care_contents', function (Blueprint $table) {
            $table->id();
            $table->string('title_id');
            $table->string('title_en')->nullable();
            $table->text('subtitle_id');
            $table->text('subtitle_en')->nullable();
            $table->string('shipping_title_id');
            $table->string('shipping_title_en')->nullable();
            $table->text('shipping_content_id');
            $table->text('shipping_content_en')->nullable();
            $table->string('returns_title_id');
            $table->string('returns_title_en')->nullable();
            $table->text('returns_content_id');
            $table->text('returns_content_en')->nullable();
            $table->string('terms_title_id');
            $table->string('terms_title_en')->nullable();
            $table->text('terms_content_id');
            $table->text('terms_content_en')->nullable();
            $table->timestamps();
        });

        Schema::create('customer_care_faqs', function (Blueprint $table) {
            $table->id();
            $table->string('question_id', 500);
            $table->text('answer_id');
            $table->string('question_en', 500)->nullable();
            $table->text('answer_en')->nullable();
            $table->unsignedInteger('sort_order')->default(0);
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        $now = now();

        DB::table('customer_care_contents')->insert([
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
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        DB::table('customer_care_faqs')->insert([
            [
                'question_id' => 'Berapa lama daya tahan Extrait de Parfum?',
                'answer_id' => 'Konsentrasi Extrait de Parfum kami berkisar antara 28% hingga 35%, mampu bertahan 12-16 jam pada kulit dan beberapa hari pada pakaian.',
                'question_en' => 'How long does Extrait de Parfum last?',
                'answer_en' => 'Our Extrait de Parfum concentration ranges between 28% and 35%, delivering 12–16 hours of longevity on skin and several days on clothing.',
                'sort_order' => 0,
                'is_active' => true,
                'created_at' => $now,
                'updated_at' => $now,
            ],
            [
                'question_id' => 'Apakah seluruh produk dijamin asli?',
                'answer_id' => '100% dijamin original. Kami memiliki jaminan uang kembali bila produk terbukti tidak authentic.',
                'question_en' => 'Are all fragrances guaranteed authentic?',
                'answer_en' => '100% guaranteed authentic. We provide a full money-back guarantee should any bottle prove non-authentic.',
                'sort_order' => 1,
                'is_active' => true,
                'created_at' => $now,
                'updated_at' => $now,
            ],
            [
                'question_id' => 'Apakah tersedia tester / vial kit?',
                'answer_id' => 'Ya, kami menyediakan Discovery Set 5 x 5ml dengan voucher potongan untuk pembelian produk ukuran penuh.',
                'question_en' => 'Are discovery vials or tester sets available?',
                'answer_en' => 'Yes, we provide Discovery Sets of 5 x 5ml with voucher credits redeemable towards your full-sized bottle purchase.',
                'sort_order' => 2,
                'is_active' => true,
                'created_at' => $now,
                'updated_at' => $now,
            ],
        ]);
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('customer_care_faqs');
        Schema::dropIfExists('customer_care_contents');
    }
};
