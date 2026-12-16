import { usePage, router } from '@inertiajs/react';
import { useCallback, useEffect, useState } from 'react';

export type Locale = 'id' | 'en';

export const translations = {
    id: {
        // Topbar
        'topbar.free_shipping': 'GRATIS ONGKIR',
        'topbar.free_shipping_sub': 'SELURUH INDONESIA',
        'topbar.authentic': '100% PRODUK ASLI',
        'topbar.authentic_sub': 'LANGSUNG DARI DUBAI',
        'topbar.special_promo': 'Promo Spesial',
        'topbar.claim_voucher': 'Klaim Voucher',
        'topbar.lang_id': 'Indonesia',
        'topbar.lang_en': 'English',

        // Header Navigation
        'nav.home': 'Beranda',
        'nav.catalog': 'Katalog',
        'nav.articles': 'Artikel',
        'nav.stores': 'Butik Kami',
        'nav.about': 'Tentang Kami',
        'nav.membership': 'Membership',
        'nav.orders': 'Pesanan Saya',
        'nav.wishlist': 'Favorit',
        'nav.cart': 'Keranjang',
        'nav.account': 'Akun',
        'nav.admin': 'Admin Panel',
        'nav.search_placeholder': 'Cari parfum mewah...',
        'nav.login': 'Masuk',
        'nav.register': 'Daftar',
        'nav.logout': 'Keluar',
        'nav.products': 'Katalog',

        // Search modal
        'search.title': 'Pencarian Parfum & Koleksi',
        'search.placeholder': 'Ketik nama parfum, merek, atau aroma...',
        'search.recent': 'Pencarian Terakhir',
        'search.clear_all': 'Hapus Semua',
        'search.popular_brands': 'Merek Terpopuler',
        'search.no_results': 'Tidak ada hasil wewangian ditemukan',
        'search.view_all': 'Lihat semua hasil pencarian',

        // Home Page
        'home.hero_badge': 'Authentic Dubai Luxury Perfumes',
        'home.hero_title': 'Keanggunan Aroma Mewah Dubai',
        'home.hero_subtitle': 'Rasakan kemewahan wewangian oud, ambergris, dan bunga langka pilihan terbaik langsung dari jantung Timur Tengah.',
        'home.explore_now': 'Jelajahi Koleksi',
        'home.consult_scent': 'Konsultasi Aroma',
        'home.popular_title': 'Koleksi Parfum Terpopuler',
        'home.popular_subtitle': 'Pilihan wewangian terlaris dengan ulasan terbaik dari para pecinta parfum mewah.',
        'home.promo_title': 'Penawaran Spesial Terbatas',
        'home.promo_subtitle': 'Nikmati potongan harga eksklusif untuk koleksi parfum pilihan Anda.',
        'home.categories_title': 'Kategori Wewangian',
        'home.categories_subtitle': 'Temukan karakter aroma yang merefleksikan kepribadian Anda.',
        'home.brands_title': 'Atelier & Rumah Parfum Terkemuka',
        'home.brands_subtitle': 'Koleksi pilihan dari produsen wewangian terbaik Dubai dan dunia.',
        'home.articles_title': 'Jurnal & Wawasan Wewangian',
        'home.articles_subtitle': 'Eksplorasi tren, seni maserasi, dan panduan memilih signature scent Anda.',
        'home.read_all_articles': 'Baca Semua Artikel',
        'home.view_all_products': 'Lihat Semua Produk',
        'home.vouchers_title': 'Voucher & Promo Eksklusif',
        'home.vouchers_subtitle': 'Klaim penawaran istimewa untuk menghemat belanja wewangian Anda.',

        // Catalog & Products Page
        'catalog.title': 'Koleksi Wewangian Mewah',
        'catalog.subtitle': 'Pilihan parfum otentik Dubai dengan aroma khas yang tahan lama.',
        'catalog.filter_title': 'Filter Produk',
        'catalog.all_categories': 'Semua Kategori',
        'catalog.all_brands': 'Semua Merek',
        'catalog.price_range': 'Rentang Harga',
        'catalog.price_all': 'Semua Harga',
        'catalog.price_under_1500': 'Di bawah Rp 1,5 Juta',
        'catalog.price_1500_2500': 'Rp 1,5 Juta – Rp 2,5 Juta',
        'catalog.price_above_2500': 'Di atas Rp 2,5 Juta',
        'catalog.rating': 'Rating Minimum',
        'catalog.rating_all': 'Semua Rating',
        'catalog.rating_4_up': '★ 4.0 ke atas',
        'catalog.rating_45_up': '★ 4.5 ke atas',
        'catalog.rating_5': '★ 5.0 Sempurna',
        'catalog.only_discount': 'Hanya Promo / Diskon',
        'catalog.reset_filter': 'Reset Filter',
        'catalog.sort_by': 'Urutkan:',
        'catalog.sort_featured': 'Unggulan',
        'catalog.sort_popular': 'Terpopuler',
        'catalog.sort_price_asc': 'Harga: Rendah ke Tinggi',
        'catalog.sort_price_desc': 'Harga: Tinggi ke Rendah',
        'catalog.sort_rating': 'Rating Tertinggi',
        'catalog.sort_discount': 'Diskon Terbesar',
        'catalog.found_count': 'Ditemukan {count} wewangian',
        'catalog.empty_title': 'Wewangian Tidak Ditemukan',
        'catalog.empty_desc': 'Coba ubah kata kunci atau bersihkan filter pencarian Anda.',
        'catalog.filter': 'Filter',
        'catalog.categories': 'Kategori',
        'catalog.allCategories': 'Semua Kategori',
        'catalog.brands': 'Brand',
        'catalog.allBrands': 'Semua Brand',
        'catalog.priceRange': 'Rentang Harga',
        'catalog.concentration': 'Konsentrasi',

        // Product Card & Detail
        'product.quantity': 'Jumlah',
        'product.add_to_cart': 'Tambah ke Keranjang',
        'product.buy_now': 'Beli Sekarang',
        'product.view_detail': 'Lihat Detail',
        'product.out_of_stock': 'Stok Habis',
        'product.in_stock': 'Tersedia',
        'product.stock_left': 'Sisa {count} botol',
        'product.reviews_count': '({count} ulasan)',
        'product.select_variant': 'Pilih Ukuran / Varian',
        'product.description': 'Deskripsi Produk',
        'product.olfactory_pyramid': 'Piramida Aroma',
        'product.top_notes': 'Top Notes',
        'product.heart_notes': 'Heart Notes',
        'product.base_notes': 'Base Notes',
        'product.longevity': 'Ketahanan',
        'product.sillage': 'Pancaran Aroma (Sillage)',
        'product.customer_reviews': 'Ulasan Pelanggan',
        'product.share': 'Bagikan',
        'product.added_to_cart': 'Produk berhasil ditambahkan ke keranjang!',
        'product.added_to_wishlist': 'Ditambahkan ke daftar favorit!',
        'product.removed_from_wishlist': 'Dihapus dari daftar favorit.',
        'product.related_products': 'Wewangian Terkait',

        // Articles Page
        'articles.title': 'Jurnal Wewangian Aroma Palace',
        'articles.subtitle': 'Wawasan mendalam seputar sejarah oud, seni ekstraksi, dan rahasia wewangian bangsawan.',
        'articles.read_time': 'menit baca',
        'articles.read_more': 'Baca Selengkapnya',
        'articles.related': 'Artikel Pilihan Lainnya',
        'articles.share_article': 'Bagikan Artikel',
        'articles.back': 'Kembali ke Artikel',

        // Cart Page
        'cart.title': 'Keranjang Belanja',
        'cart.empty_title': 'Keranjang Belanja Kosong',
        'cart.empty_desc': 'Anda belum memilih wewangian untuk dibeli. Jelajahi katalog kami dan temukan aroma istimewa Anda!',
        'cart.explore': 'Mulai Belanja',
        'cart.item_count': '{count} item dalam keranjang',
        'cart.unit_price': 'Harga Satuan',
        'cart.quantity': 'Jumlah',
        'cart.total': 'Total',
        'cart.clear_all': 'Kosongkan Keranjang',
        'cart.order_summary': 'Ringkasan Pesanan',
        'cart.subtotal': 'Subtotal',
        'cart.discount': 'Diskon Voucher',
        'cart.shipping_est': 'Estimasi Ongkos Kirim',
        'cart.free': 'Gratis',
        'cart.checkout_btn': 'Lanjut ke Pembayaran',

        // Checkout Page
        'checkout.title': 'Penyelesaian Pesanan',
        'checkout.subtitle': 'Periksa kembali alamat pengiriman, opsi kurir, dan metode pembayaran wewangian mewah pilihan Anda sebelum menyelesaikan transaksi.',
        'checkout.delivery_method': 'Metode Penerimaan',
        'checkout.delivery_method_desc': 'Pilih metode yang Anda inginkan',
        'checkout.courier_delivery': 'Kirim ke Alamat',
        'checkout.courier_delivery_sub': 'Dikirim via Kurir ke lokasi Anda',
        'checkout.store_pickup': 'Ambil di Butik',
        'checkout.store_pickup_sub': 'Ambil sendiri di gerai resmi',
        'checkout.shipping_info': 'Informasi Pengiriman',
        'checkout.address_detail': 'Detail Alamat Pengiriman',
        'checkout.change_address': 'Ubah Alamat',
        'checkout.close_edit': 'Tutup',
        'checkout.address_label': 'Label Alamat',
        'checkout.recipient_name': 'Nama Penerima',
        'checkout.phone_number': 'Nomor Telepon (WhatsApp)',
        'checkout.address': 'Alamat Lengkap',
        'checkout.city': 'Kota / Kabupaten',
        'checkout.postal_code': 'Kode Pos',
        'checkout.pickup_store': 'Pilih Butik Resmi Pengambilan',
        'checkout.change_store': 'Ubah Butik',
        'checkout.select_store_desc': 'Kunjungi butik resmi Aroma Palace pilihan Anda untuk mengambil pesanan.',
        'checkout.shipping_option': 'Pilihan Pengiriman & Ekspedisi',
        'checkout.change_courier': 'Ganti Kurir',
        'checkout.courier': 'Pilihan Ekspedisi',
        'checkout.select_courier_modal': 'Pilih Layanan Pengiriman',
        'checkout.select_courier_desc': 'Pilih jasa ekspedisi terpercaya yang sesuai dengan kebutuhan dan estimasi waktu Anda.',
        'checkout.notes': 'Catatan untuk Penjual / Kurir (Opsional)',
        'checkout.notes_placeholder': 'Instruksi khusus untuk kurir atau permintaan kemasan hadiah mewah...',
        'checkout.items_in_order': 'Daftar Produk ({count} item)',
        'checkout.payment_method': 'Metode Pembayaran',
        'checkout.payment_select': 'Pilih metode pembayaran aman',
        'checkout.see_all_payment': 'Lihat Lainnya',
        'checkout.hide_payment': 'Sembunyikan',
        'checkout.voucher_input': 'Punya Kode Promo / Voucher?',
        'checkout.apply': 'Gunakan',
        'checkout.voucher_applied': 'Voucher berhasil digunakan!',
        'checkout.voucher_removed': 'Voucher dibatalkan.',
        'checkout.order_summary': 'Ringkasan Pembayaran',
        'checkout.subtotal': 'Total Harga (Produk)',
        'checkout.shipping_cost': 'Biaya Pengiriman',
        'checkout.voucher_discount': 'Potongan Voucher',
        'checkout.order_total': 'Total Pembayaran',
        'checkout.pay_now': 'Bayar Sekarang',
        'checkout.processing': 'Memproses pesanan...',
        'checkout.confirm_title': 'Konfirmasi Pesanan',
        'checkout.confirm_desc': 'Pastikan rincian pesanan, alamat, dan metode pembayaran Anda sudah sesuai sebelum melanjutkan.',
        'checkout.confirm_btn': 'Konfirmasi & Lanjut Bayar',

        // Payment Page
        'payment.title': 'Pembayaran Pesanan',
        'payment.order_number': 'Nomor Pesanan',
        'payment.total': 'Jumlah yang Harus Dibayar',
        'payment.status': 'Status Pembayaran',
        'payment.status_pending': 'Menunggu Pembayaran',
        'payment.status_paid': 'Pembayaran Berhasil Dikonfirmasi',
        'payment.status_failed': 'Pembayaran Kedaluwarsa / Dibatalkan',
        'payment.qr_instructions': 'Pindai kode QRIS di bawah ini dengan aplikasi perbankan atau dompet digital Anda (GoPay, OVO, Dana, BCA, Mandiri, dll.):',
        'payment.va_instructions': 'Silakan transfer tepat sesuai nominal ke Virtual Account berikut:',
        'payment.check_status': 'Cek Status Pembayaran',
        'payment.success_msg': 'Terima kasih! Pembayaran Anda telah diterima dan pesanan langsung diproses oleh tim kami.',
        'payment.view_order': 'Lihat Status Pesanan',
        'payment.method_label': 'Metode Pembayaran',
        'payment.va_number': 'Nomor Virtual Account',
        'payment.payment_code': 'Kode Pembayaran',
        'payment.copy': 'Salin',
        'payment.copied': 'Tersalin',
        'payment.open_page': 'Buka Halaman Pembayaran',
        'payment.check_btn': 'Cek Status Bayar',
        'payment.checking': 'Mengecek...',
        'payment.shop_more': 'Belanja Lagi',
        'payment.instructions_title': 'Cara Pembayaran',
        'payment.paid_confirmed': 'Pembayaran terkonfirmasi lunas!',
        'payment.not_received': 'Pembayaran belum diterima. Silakan selesaikan transaksi.',

        // Orders Page
        'orders.title': 'Riwayat & Pesanan Saya',
        'orders.subtitle': 'Pantau status transaksi, rincian pembayaran, dan riwayat pesanan wewangian mewah Anda di Aroma Palace.',
        'orders.empty_title': 'Belum Ada Pesanan',
        'orders.empty_desc': 'Anda belum pernah melakukan transaksi wewangian.',
        'orders.status_pending': 'Menunggu Pembayaran',
        'orders.status_processing': 'Sedang Diproses',
        'orders.status_shipped': 'Sedang Dikirim',
        'orders.status_completed': 'Selesai',
        'orders.status_cancelled': 'Dibatalkan',
        'orders.invoice': 'Lihat Invoice',
        'orders.pay_now': 'Bayar Sekarang',
        'orders.courier': 'Kurir:',
        'orders.delivery_type': 'Pengiriman:',
        'orders.pickup': 'Ambil di Butik',
        'orders.home_delivery': 'Pengiriman ke Rumah',
        'orders.tab_all': 'Semua',
        'orders.tab_pending': 'Menunggu Pembayaran',
        'orders.tab_processing': 'Diproses',
        'orders.tab_shipped': 'Dikirim',
        'orders.tab_completed': 'Selesai',
        'orders.view_royale_club': 'Lihat Royale Club →',
        'orders.join_membership_free': 'Gabung Membership (Gratis) →',
        'orders.start_shopping': 'Mulai Belanja Sekarang',
        'orders.shop_more': 'Belanja Lagi →',
        'orders.order_detail': 'Detail Pesanan',
        'orders.complete_payment': 'Selesaikan Pembayaran',
        'orders.payment_method': 'Metode Pembayaran',
        'orders.payment_status': 'Status Pembayaran',
        'orders.order_status': 'Status Pesanan',
        'orders.pickup_store': 'Pengambilan di Butik',
        'orders.delivery': 'Pengiriman',
        'orders.recipient_pickup': 'Nama Pengambil',
        'orders.shipping_address': 'Alamat Pengiriman',
        'orders.order_status_title': 'Status Pesanan',
        'orders.total_shipping': 'Total Ongkos Kirim',
        'orders.payment_fee': 'Ongkos Pembayaran',
        'orders.total_spending': 'Total Belanja',
        'orders.track_order': 'Lacak Pesanan →',
        'orders.store_directions': 'Petunjuk Lokasi Butik →',
        'orders.pickup_now': 'Ambil di Butik →',
        'orders.finish_payment': 'Selesaikan Pembayaran →',
        'orders.total_payment': 'Total Pembayaran ({count} produk)',
        'orders.total_order_items': 'Total Pesanan ({count} barang)',
        'orders.discount_voucher': 'Diskon Voucher',

        // Stores Page
        'stores.title': 'Lokasi Butik & Gerai Resmi',
        'stores.subtitle': 'Temukan butik fisik Aroma Palace terdekat dalam satu peta terpadu untuk merasakan pengalaman olfaktori eksklusif dan konsultasi wewangian secara langsung.',
        'stores.meta_desc': 'Kunjungi butik fisik Aroma Palace di kota Anda. Lihat peta terpadu seluruh gerai resmi di Indonesia.',
        'stores.showing_results': 'Menampilkan hasil untuk "{query}" ({count} gerai)',
        'stores.showing_all': 'Menampilkan {count} butik & gerai resmi',
        'stores.clear_search': 'Hapus Pencarian',
        'stores.search_placeholder': 'Cari nama mall, kota, atau butik...',
        'stores.directions': 'Rute',
        'stores.empty_title': 'Tidak Ada Gerai Ditemukan',
        'stores.empty_desc': 'Tidak ada butik atau gerai fisik yang sesuai dengan kata kunci pencarian Anda.',

        // Wishlist Page
        'wishlist.title': 'Wishlist Wewangian Saya',
        'wishlist.subtitle': 'Daftar aroma mewah Dubai pilihan yang Anda simpan. Pantau ketersediaan produk dan pindahkan ke keranjang kapan pun Anda siap memiliki.',
        'wishlist.empty_title': 'Wishlist Anda Masih Kosong',
        'wishlist.empty_desc': 'Belum ada wewangian yang Anda simpan. Jelajahi katalog mahakarya parfum kami dan klik ikon hati untuk menyimpan aroma impian Anda.',
        'wishlist.explore': 'Jelajahi Koleksi Parfum',
        'wishlist.showing_count': 'Menampilkan {count} wewangian tersimpan',
        'wishlist.saved_badge': 'Tersimpan',
        'wishlist.find_more': '+ Cari Wewangian Lain',
        'wishlist.add_to_cart': 'Masuk Keranjang',

        // Membership Page
        'membership.title': 'Royale Club Membership',
        'membership.subtitle': 'Keanggotaan eksklusif penikmat aroma bangsawan dengan keuntungan poin loyalitas tiada tara.',
        'membership.card_number': 'Nomor Anggota',
        'membership.points': 'Poin Loyalitas',
        'membership.lifetime_points': 'Total Poin Akumulasi',
        'membership.join_now': 'Bergabung Gratis Sekarang',
        'membership.points_in': 'Poin Masuk',
        'membership.points_out': 'Poin Digunakan',
        'membership.history_title': 'Riwayat Poin & Transaksi',
        'membership.empty_history': 'Belum ada riwayat mutasi poin.',
        'membership.redeem_title': 'Tukar Poin dengan Voucher',
        'membership.redeem_subtitle': 'Gunakan poin loyalitas Anda untuk mendapatkan voucher potongan harga eksklusif.',
        'membership.redeem_btn': 'Tukarkan {points} Poin',
        'membership.points_needed': 'Kurang {count} poin lagi',
        'membership.my_vouchers': 'Voucher Saya Hasil Tukar Poin',
        'membership.copy_code': 'Salin Kode',
        'membership.code_copied': 'Kode voucher berhasil disalin!',

        // Footer
        'footer.tagline': 'Kurasi parfum otentik Dubai dengan wewangian mewah, langka, dan berkarakter abadi.',
        'footer.quick_links': 'Tautan Cepat',
        'footer.boutiques': 'Butik Kami',
        'footer.customer_service': 'Layanan Pelanggan',
        'footer.contact_us': 'Hubungi Kami',
        'footer.faq': 'Pertanyaan Umum (FAQ)',
        'footer.shipping_policy': 'Kebijakan Pengiriman',
        'footer.terms': 'Syarat & Ketentuan',
        'footer.privacy': 'Kebijakan Privasi',
        'footer.copyright': 'Hak Cipta Dilindungi Undang-Undang.',

        // Common Buttons & Modals
        'common.close': 'Tutup',
        'common.cancel': 'Batal',
        'common.confirm': 'Konfirmasi',
        'common.save': 'Simpan',
        'common.loading': 'Memuat...',
        'common.back': 'Kembali',
        'common.see_all': 'Lihat Semua',
        'common.seeAll': 'Lihat Semua',
        'common.promo_details': 'Detail Promosi & Voucher',
        'common.terms_condition': 'Syarat & Ketentuan Voucher',
        'common.min_purchase': 'Minimal Belanja',
        'common.max_discount': 'Maksimal Diskon',
        'common.valid_until': 'Berlaku Hingga',
        'common.use_code': 'Gunakan Kode:',
        'common.quick_view': 'Lihat Cepat',
        'common.all': 'Semua',
        'common.addToCart': 'Tambah ke Keranjang',
        'common.copy': 'Salin',
        'common.copied': 'Tersalin',

        // Auth (Login & Register)
        'auth.login_title': 'Masuk ke Akun',
        'auth.login_subtitle': 'Akses keranjang belanja, wishlist wewangian impian, dan penawaran eksklusif Aroma Palace.',
        'auth.email': 'Alamat Email',
        'auth.password': 'Kata Sandi',
        'auth.remember_me': 'Ingat saya',
        'auth.forgot_password': 'Lupa kata sandi?',
        'auth.sign_in_button': 'Masuk Sekarang',
        'auth.processing': 'Memproses...',
        'auth.no_account': 'Belum memiliki akun?',
        'auth.register_now': 'Daftar Sekarang',
        'auth.show': 'Lihat',
        'auth.hide': 'Tutup',
        'auth.register_title': 'Daftar Akun Baru',
        'auth.register_subtitle': 'Bergabunglah untuk menikmati koleksi wewangian mewah dan kemudahan berbelanja di Aroma Palace.',
        'auth.full_name': 'Nama Lengkap',
        'auth.password_min': 'Minimal 6 karakter',
        'auth.register_button': 'Daftar Sekarang',
        'auth.registering': 'Mendaftarkan...',
        'auth.have_account': 'Sudah memiliki akun?',
        'auth.full_name_placeholder': 'Nama Lengkap Anda',
        'auth.email_placeholder': 'nama@email.com',
        'auth.sign_in_link': 'Masuk di sini',
        'auth.login_now': 'Masuk',

        // Account
        'account.title': 'Akun Saya',
        'account.joined_since': 'Bergabung sejak',
        'account.royale_points': 'Royale Points',
        'account.points_suffix': 'Poin',
        'account.my_orders': 'Pesanan Saya',
        'account.view_all': 'Lihat Semua',
        'account.unpaid': 'Belum Dibayar',
        'account.in_progress': 'Berlangsung',
        'account.completed': 'Tiba di Tujuan',
        'account.my_activity': 'Aktivitas Saya',
        'account.my_favorites': 'Favorit Saya',
        'account.change_password': 'Ubah Kata Sandi',
        'account.boutiques': 'Butik Resmi Kami',
        'account.help_center': 'Pusat Bantuan & CS',
        'account.logout': 'Keluar dari Akun',
        'account.verified_badge': 'Akun Terverifikasi',
        'account.since': 'Sejak',
        'account.info_points': 'Informasi Poin',
        'account.edit_profile': 'Edit Profil',
        'account.delete_account_desc': 'Hapus akun dan seluruh data pribadi secara permanen',
        'account.current_password': 'Kata Sandi Saat Ini',
        'account.new_password': 'Kata Sandi Baru',
        'account.confirm_password': 'Konfirmasi Kata Sandi Baru',
        'account.save_password': 'Perbarui Kata Sandi',
        'account.success_profile': 'Profil Anda berhasil diperbarui!',
        'account.success_password': 'Kata sandi Anda berhasil diperbarui!',
        'account.update_profile_title': 'Perbarui Data Profil',
        'account.update_profile_desc': 'Sesuaikan nama lengkap Anda yang tertera pada akun dan pengiriman.',
        'account.save_changes': 'Simpan Perubahan',
        'account.saving': 'Menyimpan...',
        'account.change_password_title': 'Ganti Kata Sandi',
        'account.change_password_desc': 'Perbarui kata sandi akun Anda secara berkala untuk menjaga keamanan.',
        'account.password_hint': 'Demi keamanan akun Anda, jangan gunakan kata sandi yang mudah ditebak.',
        'account.logout_confirm_title': 'Konfirmasi Keluar',
        'account.logout_confirm_desc': 'Apakah Anda yakin ingin keluar dari akun Aroma Palace pada perangkat ini?',
        'account.confirm_logout': 'Ya, Keluar',
        'account.delete_account': 'Hapus Akun',
        'account.delete_confirm_title': 'Hapus Akun Permanen',
        'account.delete_confirm_desc': 'Data profil, favorit, keranjang, dan poin membership Anda akan dihapus permanen. Riwayat transaksi tetap disimpan toko untuk keperluan pembukuan. Masukkan kata sandi untuk melanjutkan.',
        'account.delete_password_placeholder': 'Kata sandi Anda',
        'account.confirm_delete': 'Ya, Hapus Akun',
        'account.deleting': 'Menghapus...',
        'account.points_modal_title': 'Royale Points & Keanggotaan',
        'account.points_modal_desc': 'Royale Points adalah apresiasi eksklusif untuk setiap transaksi wewangian mewah Anda di Aroma Palace.',
        'account.how_earn_points': 'Cara Mendapatkan Poin',
        'account.earn_points_rule': 'Setiap pembelanjaan senilai kelipatan nominal tertentu akan langsung menambahkan Royale Points ke akun Anda.',
        'account.how_use_points': 'Cara Menggunakan Poin',
        'account.use_points_rule': 'Tukarkan poin Anda dengan voucher diskon eksklusif di halaman Royale Club Membership.',
        'account.view_royale_club': 'Buka Halaman Membership →',

        // Invoice
        'invoice.title': 'Faktur Pembelian',
        'invoice.back_to_orders': 'Kembali ke Pesanan',
        'invoice.print': 'Cetak Invoice',
        'invoice.order_number': 'Nomor Pesanan',
        'invoice.invoice_number': 'Nomor Faktur',
        'invoice.date': 'Tanggal Pemesanan',
        'invoice.payment_status': 'Status Pembayaran',
        'invoice.order_status': 'Status Pesanan',
        'invoice.paid': 'Lunas',
        'invoice.unpaid': 'Menunggu Pembayaran',
        'invoice.buyer_info': 'Informasi Pembeli',
        'invoice.recipient': 'Penerima',
        'invoice.shipping_address': 'Alamat Pengiriman',
        'invoice.shipping_method': 'Metode Pengiriman',
        'invoice.pickup_boutique': 'Ambil di Butik',
        'invoice.item': 'Wewangian',
        'invoice.quantity': 'Jumlah',
        'invoice.price': 'Harga Satuan',
        'invoice.total': 'Total',
        'invoice.subtotal': 'Subtotal Produk',
        'invoice.shipping_cost': 'Biaya Pengiriman',
        'invoice.discount': 'Diskon Voucher',
        'invoice.grand_total': 'Total Pembayaran',
        'invoice.payment_method': 'Metode Pembayaran',
        'invoice.thanks': 'Terima kasih telah berbelanja wewangian mewah di Aroma Palace.',
        'invoice.meta_title': 'Invoice #{order_number} • Aroma Palace',
        'invoice.back_to_history': 'Kembali ke Riwayat Pesanan',
        'invoice.download_btn': 'Unduh',
        'invoice.seller_title': 'Informasi Butik / Penjual',
        'invoice.buyer_title': 'Informasi Pembeli',
        'invoice.seller': 'Penjual',
        'invoice.buyer': 'Pembeli',
        'invoice.official_boutique': 'Parfums de Luxe • Butik Resmi',

        // About Page
        'about.meta_title': 'Cerita Kami • Aroma Palace',
        'about.philosophy_badge': 'Tentang Aroma Palace',
        'about.hero_title': 'CERITA KAMI',
        'about.hero_subtitle': 'warisan aroma, dunia keanggunan',
        'about.welcome_lead': 'Selamat datang di Aroma Palace, tempat kekayaan seni wewangian Timur Tengah berpadu dengan keanggunan modern.',
        'about.story_p1': 'Terinspirasi oleh budaya wewangian mewah khas Timur Tengah, Aroma Palace adalah destinasi bagi para pencinta seni wewangian bermutu tinggi. Kami menghadirkan kurasi pilihan wewangian istimewa dari rumah parfum internasional ternama, menawarkan aroma yang merayakan keunikan individu, kemewahan, dan keindahan abadi.',
        'about.quote': 'Kami meyakini bahwa wewangian lebih dari sekadar aroma. Parfum adalah ekspresi kepribadian, cerminan gaya hidup, dan kenangan indah yang menanti untuk diciptakan.',
        'about.story_p2': 'Dari kekayaan mendalam dan memikat oud serta amber, hingga komposisi segar, floral, woody, dan kontemporer, koleksi kurasi pilihan kami menawarkan wewangian untuk setiap suasana hati, momen istimewa, dan kepribadian.',
        'about.invitation': 'Baik saat Anda mencari signature scent sejati, menjelajahi aroma baru, maupun mencari hadiah yang sempurna, Aroma Palace mengundang Anda untuk merasakan kenikmatan petualangan wewangian ini.',
        'about.explore_collection': 'Jelajahi Koleksi',
        'about.find_boutique': 'Temukan Butik Kami',
        'about.quality_standard': 'Standar Kualitas Mahakarya',
        'about.four_pillars_prefix': 'Empat Pilar Keunggulan',
        'about.pillars_badge': 'Prinsip Keunggulan',
        'about.pillars_title': 'Empat Pilar Keunggulan Kami',
        'about.pillars_subtitle': 'Di Aroma Palace, komitmen kami terhadap wewangian istimewa dibangun di atas empat prinsip utama yang mendefinisikan siapa kami dan pengalaman yang kami hadirkan.',
        'about.consultation_badge': 'Atelier Privat',
        'about.consultation_title': 'Konsultasi Wewangian Personal',
        'about.consultation_desc': 'Diskusikan karakter aroma impian Anda bersama Master Parfumeur kami untuk menemukan signature scent yang sempurna.',
        'about.consultation_success': 'Permintaan konsultasi wewangian Anda berhasil dikirim! Tim kami akan segera menghubungi Anda.',
        'about.name_placeholder': 'Nama lengkap Anda',
        'about.email_placeholder': 'nama@email.com',
        'about.scent_family_label': 'Keluarga Aroma Favorit',
        'about.family_woody': 'Oriental Woody (Oud, Sandalwood, Amber)',
        'about.family_floral': 'Velvet Floral (Taif Rose, Jasmine, Iris)',
        'about.family_clean': 'Clean Woody & Musk (White Musk, Cedarwood)',
        'about.family_citrus': 'Fresh Citrus & Bergamot (Spicy Bergamot, Vetiver)',
        'about.family_leather': 'Smoky Leather & Tobacco (Smoked Leather, Birch)',
        'about.notes_label': 'Catatan Tambahan atau Preferensi Khusus',
        'about.notes_placeholder': 'Ceritakan preferensi aroma, momen pemakaian, atau wewangian yang biasa Anda sukai...',
        'about.submitting': 'Mengirim...',
        'about.submit_consultation': 'Jadwalkan Konsultasi Wewangian',
        'about.faq_badge': 'Pertanyaan Umum',
        'about.faq_prefix': 'Tanya Jawab',
        'about.faq_suffix': 'Seputar Koleksi',

        // Brands Page
        'brands.title': 'Brand & Rumah Parfum',
        'brands.subtitle': 'Jelajahi koleksi wewangian autentik dari brand dan atelier ternama dunia.',
        'brands.search_placeholder': 'Cari nama brand wewangian...',
        'brands.empty_title': 'Brand tidak ditemukan',
        'brands.empty_desc': 'Tidak ada brand wewangian yang cocok dengan kata kunci pencarian Anda.',
        'brands.reset_search': 'Reset Pencarian',
        'brands.collections': 'Koleksi',
        'brands.view_collection': 'Lihat Koleksi',

        // Categories Page
        'categories.title': 'Kategori Wewangian',
        'categories.subtitle': 'Pilih karakter dan keluarga aroma yang sempurna untuk setiap momen Anda.',
        'categories.search_placeholder': 'Cari kategori wewangian...',
        'categories.empty_title': 'Kategori tidak ditemukan',
        'categories.empty_desc': 'Tidak ada kategori wewangian yang cocok dengan pencarian Anda.',
        'categories.reset_search': 'Reset Pencarian',
        'categories.products': 'Produk',
        'categories.explore': 'Eksplorasi',
    },

    en: {
        // Topbar
        'topbar.free_shipping': 'FREE SHIPPING',
        'topbar.free_shipping_sub': 'ALL ACROSS INDONESIA',
        'topbar.authentic': '100% AUTHENTIC',
        'topbar.authentic_sub': 'DIRECTLY FROM DUBAI',
        'topbar.special_promo': 'Special Promo',
        'topbar.claim_voucher': 'Claim Voucher',
        'topbar.lang_id': 'Indonesia',
        'topbar.lang_en': 'English',

        // Header Navigation
        'nav.home': 'Home',
        'nav.catalog': 'Catalog',
        'nav.articles': 'Articles',
        'nav.stores': 'Store Locator',
        'nav.about': 'About Us',
        'nav.membership': 'Membership',
        'nav.orders': 'My Orders',
        'nav.wishlist': 'Wishlist',
        'nav.cart': 'Cart',
        'nav.account': 'Account',
        'nav.admin': 'Admin Panel',
        'nav.search_placeholder': 'Search luxury perfumes...',
        'nav.login': 'Log In',
        'nav.register': 'Register',
        'nav.logout': 'Log Out',
        'nav.products': 'Catalog',

        // Search modal
        'search.title': 'Search Perfumes & Collections',
        'search.placeholder': 'Type perfume name, brand, or scent notes...',
        'search.recent': 'Recent Searches',
        'search.clear_all': 'Clear All',
        'search.popular_brands': 'Popular Brands',
        'search.no_results': 'No fragrances found',
        'search.view_all': 'View all search results',

        // Home Page
        'home.hero_badge': 'Authentic Dubai Luxury Perfumes',
        'home.hero_title': 'The Grand Elegance of Dubai Scents',
        'home.hero_subtitle': 'Experience the pinnacle of rich Cambodian oud, golden ambergris, and exquisite rare florals direct from the heart of the Middle East.',
        'home.explore_now': 'Explore Collection',
        'home.consult_scent': 'Scent Consultation',
        'home.popular_title': 'Most Popular Fragrances',
        'home.popular_subtitle': 'Bestselling niche perfumes curated and acclaimed by fragrance connoisseurs worldwide.',
        'home.promo_title': 'Exclusive Limited Offers',
        'home.promo_subtitle': 'Enjoy generous privileges and limited-time savings across signature perfumes.',
        'home.categories_title': 'Fragrance Categories',
        'home.categories_subtitle': 'Discover signature aromatic characters that impeccably reflect your persona.',
        'home.brands_title': 'Renowned Ateliers & Houses',
        'home.brands_subtitle': 'Prestigious creations from the most distinguished perfume artisans of Dubai and Paris.',
        'home.articles_title': 'Fragrance Journal & Insights',
        'home.articles_subtitle': 'Explore perfumery trends, the craft of maceration, and guides to your signature scent.',
        'home.read_all_articles': 'Read All Articles',
        'home.view_all_products': 'View All Products',
        'home.vouchers_title': 'Exclusive Vouchers & Promos',
        'home.vouchers_subtitle': 'Claim bespoke vouchers to elevate your fine fragrance shopping experience.',

        // Catalog & Products Page
        'catalog.title': 'Haute Parfumerie Collection',
        'catalog.subtitle': 'Authentic Dubai perfumes radiating timeless longevity and majestic sillage.',
        'catalog.filter_title': 'Filter Fragrances',
        'catalog.all_categories': 'All Categories',
        'catalog.all_brands': 'All Brands',
        'catalog.price_range': 'Price Range',
        'catalog.price_all': 'All Prices',
        'catalog.price_under_1500': 'Under Rp 1.5M',
        'catalog.price_1500_2500': 'Rp 1.5M – Rp 2.5M',
        'catalog.price_above_2500': 'Above Rp 2.5M',
        'catalog.rating': 'Minimum Rating',
        'catalog.rating_all': 'All Ratings',
        'catalog.rating_4_up': '★ 4.0 & above',
        'catalog.rating_45_up': '★ 4.5 & above',
        'catalog.rating_5': '★ 5.0 Perfect',
        'catalog.only_discount': 'Promotions Only',
        'catalog.reset_filter': 'Reset Filters',
        'catalog.sort_by': 'Sort By:',
        'catalog.sort_featured': 'Featured',
        'catalog.sort_popular': 'Most Popular',
        'catalog.sort_price_asc': 'Price: Low to High',
        'catalog.sort_price_desc': 'Price: High to Low',
        'catalog.sort_rating': 'Highest Rated',
        'catalog.sort_discount': 'Biggest Discount',
        'catalog.found_count': 'Found {count} fragrances',
        'catalog.empty_title': 'No Fragrances Found',
        'catalog.empty_desc': 'Try adjusting your search query or clearing filter criteria.',
        'catalog.filter': 'Filter',
        'catalog.categories': 'Categories',
        'catalog.allCategories': 'All Categories',
        'catalog.brands': 'Brands',
        'catalog.allBrands': 'All Brands',
        'catalog.priceRange': 'Price Range',
        'catalog.concentration': 'Concentration',

        // Product Card & Detail
        'product.quantity': 'Quantity',
        'product.add_to_cart': 'Add to Cart',
        'product.buy_now': 'Buy Now',
        'product.view_detail': 'View Details',
        'product.out_of_stock': 'Out of Stock',
        'product.in_stock': 'In Stock',
        'product.stock_left': 'Only {count} bottles left',
        'product.reviews_count': '({count} reviews)',
        'product.select_variant': 'Select Volume / Variant',
        'product.description': 'Product Description',
        'product.olfactory_pyramid': 'Olfactory Pyramid',
        'product.top_notes': 'Top Notes',
        'product.heart_notes': 'Heart Notes',
        'product.base_notes': 'Base Notes',
        'product.longevity': 'Longevity',
        'product.sillage': 'Sillage & Projection',
        'product.customer_reviews': 'Customer Reviews',
        'product.share': 'Share',
        'product.added_to_cart': 'Item added to shopping cart!',
        'product.added_to_wishlist': 'Added to your wishlist!',
        'product.removed_from_wishlist': 'Removed from your wishlist.',
        'product.related_products': 'Related Fragrances',

        // Articles Page
        'articles.title': 'Aroma Palace Fragrance Journal',
        'articles.subtitle': 'In-depth perspectives on royal oud heritage, distillation artistry, and olfactory luxury.',
        'articles.read_time': 'min read',
        'articles.read_more': 'Read Full Article',
        'articles.related': 'Related Articles',
        'articles.share_article': 'Share Article',
        'articles.back': 'Back to Articles',

        // Cart Page
        'cart.title': 'Shopping Cart',
        'cart.empty_title': 'Your Cart is Empty',
        'cart.empty_desc': 'You have not added any fragrances yet. Explore our luxury catalog and discover your signature scent!',
        'cart.explore': 'Explore Catalog',
        'cart.item_count': '{count} items in cart',
        'cart.unit_price': 'Unit Price',
        'cart.quantity': 'Qty',
        'cart.total': 'Total',
        'cart.clear_all': 'Clear Cart',
        'cart.order_summary': 'Order Summary',
        'cart.subtotal': 'Subtotal',
        'cart.discount': 'Voucher Discount',
        'cart.shipping_est': 'Estimated Shipping',
        'cart.free': 'Free',
        'cart.checkout_btn': 'Proceed to Checkout',

        // Checkout Page
        'checkout.title': 'Order Checkout',
        'checkout.subtitle': 'Please review your delivery address, courier option, and payment method before completing your purchase.',
        'checkout.delivery_method': 'Fulfillment Method',
        'checkout.delivery_method_desc': 'Select your preferred receiving method',
        'checkout.courier_delivery': 'Direct Courier Delivery',
        'checkout.courier_delivery_sub': 'Dispatched via courier to your doorstep',
        'checkout.store_pickup': 'Boutique Pickup (Priority Queue)',
        'checkout.store_pickup_sub': 'Collect in person at our official boutique',
        'checkout.shipping_info': 'Delivery Information',
        'checkout.address_detail': 'Delivery Address Details',
        'checkout.change_address': 'Change Address',
        'checkout.close_edit': 'Close',
        'checkout.address_label': 'Address Label',
        'checkout.recipient_name': 'Recipient Name',
        'checkout.phone_number': 'Phone Number (WhatsApp)',
        'checkout.address': 'Complete Street Address',
        'checkout.city': 'City / Regency',
        'checkout.postal_code': 'Postal Code',
        'checkout.pickup_store': 'Select Official Boutique for Pickup',
        'checkout.change_store': 'Change Boutique',
        'checkout.select_store_desc': 'Visit your chosen Aroma Palace boutique to collect your bespoke order.',
        'checkout.shipping_option': 'Courier & Delivery Service',
        'checkout.change_courier': 'Change Courier',
        'checkout.courier': 'Courier Service',
        'checkout.select_courier_modal': 'Select Delivery Courier',
        'checkout.select_courier_desc': 'Choose a trusted delivery service tailored to your timeline.',
        'checkout.notes': 'Order Notes (Optional)',
        'checkout.notes_placeholder': 'Special instructions for courier or luxury gift packaging request...',
        'checkout.items_in_order': 'Order Items ({count} items)',
        'checkout.payment_method': 'Payment Method',
        'checkout.payment_select': 'Select a secure payment method',
        'checkout.see_all_payment': 'See More',
        'checkout.hide_payment': 'Show Less',
        'checkout.voucher_input': 'Have a Promo Code or Voucher?',
        'checkout.apply': 'Apply',
        'checkout.voucher_applied': 'Voucher applied successfully!',
        'checkout.voucher_removed': 'Voucher removed.',
        'checkout.order_summary': 'Payment Summary',
        'checkout.subtotal': 'Products Subtotal',
        'checkout.shipping_cost': 'Shipping Fee',
        'checkout.voucher_discount': 'Voucher Discount',
        'checkout.order_total': 'Total Amount Due',
        'checkout.pay_now': 'Complete Payment',
        'checkout.processing': 'Processing order...',
        'checkout.confirm_title': 'Confirm Order',
        'checkout.confirm_desc': 'Please ensure your order details, delivery method, and payment choice are accurate before continuing.',
        'checkout.confirm_btn': 'Confirm & Proceed to Pay',

        // Payment Page
        'payment.title': 'Order Payment',
        'payment.order_number': 'Order Number',
        'payment.total': 'Total Amount to Pay',
        'payment.status': 'Payment Status',
        'payment.status_pending': 'Awaiting Payment',
        'payment.status_paid': 'Payment Successfully Confirmed',
        'payment.status_failed': 'Payment Expired or Cancelled',
        'payment.qr_instructions': 'Scan the QRIS code below using your mobile banking or e-wallet app (GoPay, OVO, Dana, BCA, Mandiri, etc.):',
        'payment.va_instructions': 'Please transfer the exact amount to the following Virtual Account:',
        'payment.check_status': 'Check Payment Status',
        'payment.success_msg': 'Thank you! Your payment has been confirmed and your order is immediately being prepared.',
        'payment.view_order': 'View Order Status',
        'payment.method_label': 'Payment Method',
        'payment.va_number': 'Virtual Account Number',
        'payment.payment_code': 'Payment Code',
        'payment.copy': 'Copy',
        'payment.copied': 'Copied',
        'payment.open_page': 'Open Payment Page',
        'payment.check_btn': 'Check Payment Status',
        'payment.checking': 'Checking...',
        'payment.shop_more': 'Shop More',
        'payment.instructions_title': 'Payment Instructions',
        'payment.paid_confirmed': 'Payment successfully confirmed!',
        'payment.not_received': 'Payment not received yet. Please complete your transaction.',

        // Orders Page
        'orders.title': 'My Orders & History',
        'orders.subtitle': 'Track your transactions, payment details, and luxury fragrance purchase history at Aroma Palace.',
        'orders.empty_title': 'No Orders Yet',
        'orders.empty_desc': 'You have not placed any fragrance orders yet.',
        'orders.status_pending': 'Awaiting Payment',
        'orders.status_processing': 'Processing',
        'orders.status_shipped': 'In Transit',
        'orders.status_completed': 'Delivered',
        'orders.status_cancelled': 'Cancelled',
        'orders.invoice': 'View Invoice',
        'orders.pay_now': 'Pay Now',
        'orders.courier': 'Courier:',
        'orders.delivery_type': 'Delivery:',
        'orders.pickup': 'Boutique Pickup',
        'orders.home_delivery': 'Direct Delivery',
        'orders.tab_all': 'All',
        'orders.tab_pending': 'Awaiting Payment',
        'orders.tab_processing': 'Processing',
        'orders.tab_shipped': 'Shipped',
        'orders.tab_completed': 'Completed',
        'orders.view_royale_club': 'View Royale Club →',
        'orders.join_membership_free': 'Join Membership (Free) →',
        'orders.start_shopping': 'Start Shopping Now',
        'orders.shop_more': 'Shop More →',
        'orders.order_detail': 'Order Details',
        'orders.complete_payment': 'Complete Payment',
        'orders.payment_method': 'Payment Method',
        'orders.payment_status': 'Payment Status',
        'orders.order_status': 'Order Status',
        'orders.pickup_store': 'Boutique Pickup',
        'orders.delivery': 'Delivery',
        'orders.recipient_pickup': 'Pickup Person Name',
        'orders.shipping_address': 'Shipping Address',
        'orders.order_status_title': 'Order Status',
        'orders.total_shipping': 'Total Shipping Fee',
        'orders.payment_fee': 'Payment Fee',
        'orders.total_spending': 'Total Amount',
        'orders.track_order': 'Track Order →',
        'orders.store_directions': 'Boutique Directions →',
        'orders.pickup_now': 'Pickup at Boutique →',
        'orders.finish_payment': 'Complete Payment →',
        'orders.total_payment': 'Total Payment ({count} items)',
        'orders.total_order_items': 'Order Total ({count} items)',
        'orders.discount_voucher': 'Voucher Discount',

        // Stores Page
        'stores.title': 'Boutique Locations & Official Ateliers',
        'stores.subtitle': 'Find your nearest physical Aroma Palace boutique on an interactive map for an exclusive olfactory experience and in-person fragrance consultation.',
        'stores.meta_desc': 'Visit Aroma Palace physical boutiques in your city. Explore our interactive map of all official boutiques across Indonesia.',
        'stores.showing_results': 'Showing results for "{query}" ({count} boutiques)',
        'stores.showing_all': 'Showing {count} official boutiques & ateliers',
        'stores.clear_search': 'Clear Search',
        'stores.search_placeholder': 'Search boutique, mall, or city...',
        'stores.directions': 'Directions',
        'stores.empty_title': 'No Boutiques Found',
        'stores.empty_desc': 'No official boutiques match your current search keywords.',

        // Wishlist Page
        'wishlist.title': 'My Fragrance Wishlist',
        'wishlist.subtitle': 'Your curated selection of saved Dubai luxury scents. Keep track of availability and move them to your cart whenever you are ready.',
        'wishlist.empty_title': 'Your Wishlist is Empty',
        'wishlist.empty_desc': 'You have not saved any fragrances yet. Explore our master collection and click the heart icon to save your dream scents.',
        'wishlist.explore': 'Explore Perfume Collection',
        'wishlist.showing_count': 'Showing {count} saved fragrances',
        'wishlist.saved_badge': 'Saved',
        'wishlist.find_more': '+ Discover More Scents',
        'wishlist.add_to_cart': 'Add to Cart',

        // Membership Page
        'membership.title': 'Royale Club Membership',
        'membership.subtitle': 'An elite membership for noble fragrance lovers offering unparalleled loyalty privileges.',
        'membership.card_number': 'Membership Number',
        'membership.points': 'Loyalty Points',
        'membership.lifetime_points': 'Lifetime Accumulated Points',
        'membership.join_now': 'Join Free Today',
        'membership.points_in': 'Points Earned',
        'membership.points_out': 'Points Redeemed',
        'membership.history_title': 'Points & Transaction History',
        'membership.empty_history': 'No points history yet.',
        'membership.redeem_title': 'Redeem Points for Vouchers',
        'membership.redeem_subtitle': 'Exchange your loyalty points for exclusive discount vouchers on your next fine fragrance order.',
        'membership.redeem_btn': 'Redeem {points} Points',
        'membership.points_needed': '{count} more points needed',
        'membership.my_vouchers': 'My Redeemed Vouchers',
        'membership.copy_code': 'Copy Code',
        'membership.code_copied': 'Voucher code copied to clipboard!',

        // Footer
        'footer.tagline': 'Authentic Dubai haute parfumerie celebrating rare ingredients, majestic sillage, and timeless luxury.',
        'footer.quick_links': 'Quick Links',
        'footer.boutiques': 'Store Locator',
        'footer.customer_service': 'Customer Care',
        'footer.contact_us': 'Contact Us',
        'footer.faq': 'Frequently Asked Questions',
        'footer.shipping_policy': 'Shipping Policy',
        'footer.terms': 'Terms & Conditions',
        'footer.privacy': 'Privacy Policy',
        'footer.copyright': 'All rights reserved.',

        // Common Buttons & Modals
        'common.close': 'Close',
        'common.cancel': 'Cancel',
        'common.confirm': 'Confirm',
        'common.save': 'Save',
        'common.loading': 'Loading...',
        'common.back': 'Back',
        'common.see_all': 'See All',
        'common.seeAll': 'See All',
        'common.promo_details': 'Promotion & Voucher Details',
        'common.terms_condition': 'Terms & Conditions',
        'common.min_purchase': 'Minimum Spend',
        'common.max_discount': 'Maximum Discount',
        'common.valid_until': 'Valid Until',
        'common.use_code': 'Use Promo Code:',
        'common.quick_view': 'Quick View',
        'common.all': 'All',
        'common.addToCart': 'Add to Cart',
        'common.copy': 'Copy',
        'common.copied': 'Copied',

        // Auth (Login & Register)
        'auth.login_title': 'Sign In to Account',
        'auth.login_subtitle': 'Access your shopping bag, dream fragrance wishlist, and exclusive privileges.',
        'auth.email': 'Email Address',
        'auth.password': 'Password',
        'auth.remember_me': 'Remember me',
        'auth.forgot_password': 'Forgot password?',
        'auth.sign_in_button': 'Sign In Now',
        'auth.processing': 'Processing...',
        'auth.no_account': "Don't have an account?",
        'auth.register_now': 'Register Now',
        'auth.show': 'Show',
        'auth.hide': 'Hide',
        'auth.register_title': 'Create an Account',
        'auth.register_subtitle': 'Join us to experience rare luxury fragrances and bespoke concierge services.',
        'auth.full_name': 'Full Name',
        'auth.password_min': 'Minimum 6 characters',
        'auth.register_button': 'Register Now',
        'auth.registering': 'Registering...',
        'auth.have_account': 'Already have an account?',
        'auth.full_name_placeholder': 'Your Full Name',
        'auth.email_placeholder': 'name@example.com',
        'auth.sign_in_link': 'Sign in here',
        'auth.login_now': 'Sign In',

        // Account
        'account.title': 'My Account',
        'account.joined_since': 'Member since',
        'account.royale_points': 'Royale Points',
        'account.points_suffix': 'Points',
        'account.my_orders': 'My Orders',
        'account.view_all': 'View All',
        'account.unpaid': 'Unpaid',
        'account.in_progress': 'In Progress',
        'account.completed': 'Delivered',
        'account.my_activity': 'My Activity',
        'account.my_favorites': 'My Wishlist',
        'account.change_password': 'Change Password',
        'account.boutiques': 'Store Locator',
        'account.help_center': 'Help Center & Concierge',
        'account.logout': 'Sign Out',
        'account.verified_badge': 'Verified Account',
        'account.since': 'Since',
        'account.info_points': 'Points Information',
        'account.edit_profile': 'Edit Profile',
        'account.delete_account_desc': 'Permanently delete your account and all personal data',
        'account.current_password': 'Current Password',
        'account.new_password': 'New Password',
        'account.confirm_password': 'Confirm New Password',
        'account.save_password': 'Update Password',
        'account.success_profile': 'Profile updated successfully!',
        'account.success_password': 'Password updated successfully!',
        'account.update_profile_title': 'Update Profile Info',
        'account.update_profile_desc': 'Update your full name associated with your account and deliveries.',
        'account.save_changes': 'Save Changes',
        'account.saving': 'Saving...',
        'account.change_password_title': 'Change Password',
        'account.change_password_desc': 'Update your account password periodically to keep your account safe.',
        'account.password_hint': 'Ensure your new password is unique and hard to guess.',
        'account.logout_confirm_title': 'Confirm Sign Out',
        'account.logout_confirm_desc': 'Are you sure you want to sign out from your Aroma Palace account on this device?',
        'account.confirm_logout': 'Yes, Sign Out',
        'account.delete_account': 'Delete Account',
        'account.delete_confirm_title': 'Delete Account Permanently',
        'account.delete_confirm_desc': 'Your profile, favorites, cart, and membership points will be permanently deleted. Transaction records are kept by the store for bookkeeping. Enter your password to continue.',
        'account.delete_password_placeholder': 'Your password',
        'account.confirm_delete': 'Yes, Delete Account',
        'account.deleting': 'Deleting...',
        'account.points_modal_title': 'Royale Points & Membership',
        'account.points_modal_desc': 'Royale Points are an exclusive privilege celebrating your fine fragrance purchases at Aroma Palace.',
        'account.how_earn_points': 'How to Earn Points',
        'account.earn_points_rule': 'Every order adds Royale Points directly to your account upon completion.',
        'account.how_use_points': 'How to Use Points',
        'account.use_points_rule': 'Redeem your points for bespoke discount vouchers on the Royale Club Membership page.',
        'account.view_royale_club': 'Open Membership Page →',

        // Invoice
        'invoice.title': 'Purchase Invoice',
        'invoice.back_to_orders': 'Back to Orders',
        'invoice.print': 'Print Invoice',
        'invoice.order_number': 'Order Number',
        'invoice.invoice_number': 'Invoice Number',
        'invoice.date': 'Order Date',
        'invoice.payment_status': 'Payment Status',
        'invoice.order_status': 'Order Status',
        'invoice.paid': 'Paid',
        'invoice.unpaid': 'Pending Payment',
        'invoice.buyer_info': 'Buyer Information',
        'invoice.recipient': 'Recipient',
        'invoice.shipping_address': 'Shipping Address',
        'invoice.shipping_method': 'Delivery Method',
        'invoice.pickup_boutique': 'Pickup at Boutique',
        'invoice.item': 'Fragrance',
        'invoice.quantity': 'Qty',
        'invoice.price': 'Unit Price',
        'invoice.total': 'Total',
        'invoice.subtotal': 'Product Subtotal',
        'invoice.shipping_cost': 'Shipping Fee',
        'invoice.discount': 'Voucher Discount',
        'invoice.grand_total': 'Grand Total',
        'invoice.payment_method': 'Payment Method',
        'invoice.thanks': 'Thank you for choosing Aroma Palace for your fine luxury fragrances.',
        'invoice.meta_title': 'Invoice #{order_number} • Aroma Palace',
        'invoice.back_to_history': 'Back to Order History',
        'invoice.download_btn': 'Download',
        'invoice.seller_title': 'Boutique / Seller Information',
        'invoice.buyer_title': 'Buyer Information',
        'invoice.seller': 'Seller',
        'invoice.buyer': 'Buyer',
        'invoice.official_boutique': 'Parfums de Luxe • Official Boutique',

        // About Page
        'about.meta_title': 'Our Story • Aroma Palace',
        'about.philosophy_badge': 'About Aroma Palace',
        'about.hero_title': 'OUR STORY',
        'about.hero_subtitle': 'a heritage of scent, a world of elegance',
        'about.welcome_lead': 'Welcome to Aroma Palace, where the richness of Middle Eastern perfumery meets modern elegance.',
        'about.story_p1': 'Inspired by the luxurious fragrance culture of the Middle East, Aroma Palace is a destination for those who appreciate the art of fine perfumery. We bring together an exceptional selection of fragrances from renowned international perfume houses, offering scents that celebrate individuality, sophistication, and timeless beauty.',
        'about.quote': 'We believe a fragrance is more than just a scent. It is an expression of personality, a reflection of style, and a memory waiting to be created.',
        'about.story_p2': 'From the deep, captivating richness of oud and amber to fresh, floral, woody, and contemporary compositions, our carefully selected collection offers something for every mood, occasion, and personality.',
        'about.invitation': 'Whether you\'re discovering your signature scent, exploring something new, or searching for the perfect gift, Aroma Palace invites you to experience the pleasure of fragrance discovery.',
        'about.explore_collection': 'Explore Collections',
        'about.find_boutique': 'Find Boutiques',
        'about.quality_standard': 'Masterpiece Quality Standard',
        'about.four_pillars_prefix': 'Four Pillars of Excellence',
        'about.pillars_badge': 'Our Principles',
        'about.pillars_title': 'Our Four Pillars of Excellence',
        'about.pillars_subtitle': 'At Aroma Palace, our commitment to exceptional fragrances is built upon four principles that define who we are and the experience we deliver.',
        'about.consultation_badge': 'Private Atelier',
        'about.consultation_title': 'Personal Fragrance Consultation',
        'about.consultation_desc': 'Discuss your dream scent profile with our Master Perfumer to discover your perfect signature scent.',
        'about.consultation_success': 'Your fragrance consultation request has been successfully scheduled! Our team will contact you shortly.',
        'about.name_placeholder': 'Your full name',
        'about.email_placeholder': 'name@email.com',
        'about.scent_family_label': 'Preferred Scent Family',
        'about.family_woody': 'Oriental Woody (Oud, Sandalwood, Amber)',
        'about.family_floral': 'Velvet Floral (Taif Rose, Jasmine, Iris)',
        'about.family_clean': 'Clean Woody & Musk (White Musk, Cedarwood)',
        'about.family_citrus': 'Fresh Citrus & Bergamot (Spicy Bergamot, Vetiver)',
        'about.family_leather': 'Smoky Leather & Tobacco (Smoked Leather, Birch)',
        'about.notes_label': 'Additional Notes or Special Preferences',
        'about.notes_placeholder': 'Tell us about your scent preferences, occasions, or fragrances you usually enjoy...',
        'about.submitting': 'Submitting...',
        'about.submit_consultation': 'Schedule Fragrance Consultation',
        'about.faq_badge': 'Frequently Asked',
        'about.faq_prefix': 'Questions &',
        'about.faq_suffix': 'Answers',

        // Brands Page
        'brands.title': 'Fragrance Brands & Maisons',
        'brands.subtitle': 'Discover authentic luxury collections from the world’s most prestigious ateliers.',
        'brands.search_placeholder': 'Search fragrance brand name...',
        'brands.empty_title': 'No brands found',
        'brands.empty_desc': 'No fragrance brands match your search criteria.',
        'brands.reset_search': 'Reset Search',
        'brands.collections': 'Collections',
        'brands.view_collection': 'View Collection',

        // Categories Page
        'categories.title': 'Fragrance Categories',
        'categories.subtitle': 'Explore scent families and distinct olfactory profiles crafted for every occasion.',
        'categories.search_placeholder': 'Search fragrance categories...',
        'categories.empty_title': 'No categories found',
        'categories.empty_desc': 'No categories match your search criteria.',
        'categories.reset_search': 'Reset Search',
        'categories.products': 'Products',
        'categories.explore': 'Explore',
    },
} as const;

export type TranslationKey = keyof typeof translations.id;

const LOCALE_CHANGED_EVENT = 'aromapalace:locale_changed';

/**
 * Custom React hook for client-side and server-side synchronized translations.
 */
export function useTranslation() {
    const { props } = usePage<{ locale?: string }>();

    // Initial locale resolution: localStorage -> prop -> default 'id'
    const [locale, setLocaleState] = useState<Locale>(() => {
        if (typeof window !== 'undefined') {
            const stored = localStorage.getItem('aromapalace_locale');
            if (stored === 'id' || stored === 'en') {
                return stored as Locale;
            }
        }
        return (props?.locale === 'en' ? 'en' : 'id') as Locale;
    });

    // Keep state in sync if Inertia page prop updates, without letting stale prefetched props override localStorage
    useEffect(() => {
        if (typeof window !== 'undefined') {
            const stored = localStorage.getItem('aromapalace_locale');
            if (stored === 'id' || stored === 'en') {
                setLocaleState(stored as Locale);
                return;
            }
        }
        if (props?.locale && (props.locale === 'id' || props.locale === 'en')) {
            setLocaleState(props.locale as Locale);
            if (typeof window !== 'undefined') {
                localStorage.setItem('aromapalace_locale', props.locale);
            }
        }
    }, [props?.locale]);

    // Instantly sync across all mounted components and tabs in real-time
    useEffect(() => {
        const handleLocaleEvent = (e: CustomEvent<Locale>) => {
            if (e.detail && (e.detail === 'id' || e.detail === 'en')) {
                setLocaleState(e.detail);
            }
        };

        const handleStorageEvent = (e: StorageEvent) => {
            if (e.key === 'aromapalace_locale' && (e.newValue === 'id' || e.newValue === 'en')) {
                setLocaleState(e.newValue as Locale);
            }
        };

        window.addEventListener(LOCALE_CHANGED_EVENT as any, handleLocaleEvent);
        window.addEventListener('storage', handleStorageEvent);

        return () => {
            window.removeEventListener(LOCALE_CHANGED_EVENT as any, handleLocaleEvent);
            window.removeEventListener('storage', handleStorageEvent);
        };
    }, []);

    /**
     * Switch language between 'id' and 'en'
     */
    const setLanguage = useCallback((newLocale: Locale) => {
        setLocaleState(newLocale);
        if (typeof window !== 'undefined') {
            localStorage.setItem('aromapalace_locale', newLocale);
            document.cookie = `locale=${newLocale};path=/;max-age=31536000;SameSite=Lax`;
            window.dispatchEvent(new CustomEvent(LOCALE_CHANGED_EVENT, { detail: newLocale }));
        }

        // Clear any prefetched/cached Inertia pages carrying the previous locale prop
        if (typeof (router as any).flushAll === 'function') {
            (router as any).flushAll();
        }

        router.post('/locale', { locale: newLocale }, {
            preserveScroll: true,
            preserveState: false,
        });
    }, []);

    /**
     * Get translation text by key with optional variable replacements
     */
    const t = useCallback((key: TranslationKey | string, params?: Record<string, string | number>): string => {
        const dict: Record<string, string> = (translations[locale] as Record<string, string>) || translations.id;
        let text = dict[key] || (translations.id as Record<string, string>)[key] || key;

        if (params) {
            Object.entries(params).forEach(([paramKey, val]) => {
                text = text.replace(new RegExp(`\\{${paramKey}\\}`, 'g'), String(val));
            });
        }

        return text;
    }, [locale]);

    /**
     * Helper to pick between Indonesian and English string fields with automatic fallback
     */
    const pickText = useCallback((idText: string | null | undefined, enText: string | null | undefined): string => {
        if (locale === 'en' && enText && enText.trim() !== '') {
            return enText;
        }
        return idText || '';
    }, [locale]);

    return {
        locale,
        isEn: locale === 'en',
        isId: locale === 'id',
        t,
        pickText,
        setLanguage,
    };
}

/**
 * Localizes perfume category names based on active locale
 */
export function formatCategoryName(name?: string | null, isEn?: boolean): string {
    if (!name) return '';
    const lower = name.toLowerCase().trim();

    // Jangan ubah nama: Men ya Men, Women ya Women
    if (lower === 'men' || lower === 'men fragrance' || lower === "men's perfume" || lower === "men's fragrance") return 'Men';
    if (lower === 'women' || lower === 'women fragrance' || lower === "women's perfume" || lower === "women's fragrance") return 'Women';
    if (lower === 'unisex' || lower === 'unisex fragrance' || lower === 'parfum unisex') return 'Unisex';

    if (!isEn) {
        if (lower === 'all' || lower === 'all categories') return 'Semua Kategori';
        if (lower === 'all brands') return 'Semua Brand';
        if (lower === 'all genders') return 'Semua Gender';
        if (lower === 'all concentrations') return 'Semua Konsentrasi';
        if (lower === 'all scents' || lower === 'all scent profiles') return 'Semua Profil Aroma';
        if (lower === 'parfum-pria') return 'Men';
        if (lower === 'parfum-wanita') return 'Women';
        if (lower === 'unisex-fragrance') return 'Unisex';
        return name;
    }

    if (lower === 'all' || lower === 'semua' || lower === 'semua kategori') return 'All Categories';
    if (lower === 'semua brand' || lower === 'all brands') return 'All Brands';
    if (lower === 'semua gender' || lower === 'all genders') return 'All Genders';
    if (lower === 'semua konsentrasi' || lower === 'all concentrations') return 'All Concentrations';
    if (lower === 'semua aroma' || lower === 'semua profil aroma' || lower === 'all scents' || lower === 'all scent profiles') return 'All Scent Profiles';
    if (lower === 'parfum-pria') return 'Men';
    if (lower === 'parfum-wanita') return 'Women';
    if (lower === 'unisex-fragrance') return 'Unisex';
    if (lower === 'discovery' || lower.includes('discovery set')) return 'Discovery Sets & Vials';
    if (lower.includes('attar')) return 'Artisanal Attar';
    return name;
}


