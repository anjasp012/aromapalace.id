<?php

namespace App\Http\Controllers;

use App\Models\Article;
use App\Models\Banner;
use App\Models\Brand;
use App\Models\Category;
use App\Models\Product;
use App\Models\Voucher;
use App\Services\CatalogService;
use App\Support\CatalogCache;
use Inertia\Inertia;
use Inertia\Response;

class HomeController extends Controller
{
    /**
     * Display the Aroma Palace home showcase page.
     */
    public function index(): Response
    {
        return Inertia::render('home', CatalogCache::remember('home', fn () => $this->homeData()));
    }

    /**
     * Build the home page props from the database.
     *
     * @return array<string, mixed>
     */
    protected function homeData(): array
    {
        // 1. Popular Products from DB (ordered by reviews or highest rating)
        $popularProducts = Product::published()->with([
            'variants',
            'galleries',
            'primaryImage',
            'reviews',
            'categories',
            'brandRelation',
        ])
            ->withCount('reviews')
            ->orderByDesc('reviews_count')
            ->take(5)
            ->get()
            ->map(function (Product $p) {
                $formatted = CatalogService::formatProduct($p);
                $formatted['isPopular'] = true;

                return $formatted;
            })
            ->values()
            ->all();

        // 2. Discounted Products from DB (having variants with original_price > price)
        $discountedProducts = Product::published()->with([
            'variants',
            'galleries',
            'primaryImage',
            'reviews',
            'categories',
            'brandRelation',
        ])
            ->whereHas('variants', fn ($v) => $v->whereNotNull('original_price')->whereColumn('original_price', '>', 'price'))
            ->get()
            ->map(fn (Product $p) => CatalogService::formatProduct($p))
            ->values()
            ->all();

        // If discounted is empty, fallback to popular or newest
        if (empty($discountedProducts)) {
            $discountedProducts = $popularProducts;
        }

        // 3. Recommended Products from DB (Curated Just For You - Limit 5)
        $recommendedProducts = Product::published()->with([
            'variants',
            'galleries',
            'primaryImage',
            'reviews',
            'categories',
            'brandRelation',
        ])
            ->latest('id')
            ->take(5)
            ->get()
            ->map(fn (Product $p) => CatalogService::formatProduct($p))
            ->values()
            ->all();

        if (empty($recommendedProducts)) {
            $recommendedProducts = $popularProducts;
        }

        // 4. Scents from DB (Product by Scents - Only Scents, limit 7)
        $scents = Category::scents()
            ->withCount('products')
            ->orderBy('sort_order', 'asc')
            ->orderBy('id', 'asc')
            ->take(7)
            ->get()
            ->map(function (Category $c) {
                return [
                    'id' => $c->id,
                    'name' => $c->name,
                    'name_en' => $c->name_en,
                    'slug' => $c->slug,
                    'description' => $c->description,
                    'description_en' => $c->description_en,
                    'productsCount' => (int) $c->products_count,
                    'image' => $c->thumbnail ?: null,
                    'type' => 'scents',
                ];
            })
            ->values()
            ->all();

        // 5. Brands from DB (Featured Brands - Limit 6)
        $brands = Brand::withCount('products')
            ->orderBy('sort_order', 'asc')
            ->orderBy('id', 'asc')
            ->take(6)
            ->get()
            ->map(function (Brand $b) {
                return [
                    'name' => $b->name,
                    'slug' => $b->slug,
                    'description' => $b->description ?? '',
                    'description_en' => $b->description_en ?? '',
                    'collectionsCount' => $b->products_count,
                    'image' => $b->thumbnail ?? 'https://images.unsplash.com/photo-1592945403244-b3fbafd7f539?auto=format&fit=crop&w=200&q=80',
                ];
            })->values()->all();

        // 6. Vouchers from DB (Hanya voucher promo umum, jangan tampilkan voucher reward atau voucher khusus user)
        $vouchers = Voucher::where('is_active', true)
            ->where('voucher_type', '!=', 'reward')
            ->whereNull('user_id')
            ->where(function ($q) {
                $q->whereNull('expires_at')->orWhere('expires_at', '>=', now());
            })
            ->get()
            ->map(function (Voucher $v) {
                $badge = $v->getFormattedDiscount('id');
                $badgeEn = $v->getFormattedDiscount('en');
                $expiry = $v->expires_at
                    ? $v->expires_at->format('d M Y')
                    : 'Berlaku Selamanya';
                $expiryEn = $v->expires_at
                    ? $v->expires_at->format('d M Y')
                    : 'Valid Forever';
                $minSpend = $v->min_order_amount > 0
                    ? 'Rp '.number_format($v->min_order_amount, 0, ',', '.')
                    : 'Tanpa Min. Belanja';
                $minSpendEn = $v->min_order_amount > 0
                    ? 'Rp '.number_format($v->min_order_amount, 0, ',', '.')
                    : 'No Min. Spend';
                $maxDiscount = $v->max_discount_amount
                    ? 'Maks. Rp '.number_format($v->max_discount_amount, 0, ',', '.')
                    : null;
                $maxDiscountEn = $v->max_discount_amount
                    ? 'Max. Rp '.number_format($v->max_discount_amount, 0, ',', '.')
                    : null;

                return [
                    'code' => $v->code,
                    'badge' => $badge,
                    'badge_en' => $badgeEn,
                    'expires_at' => $v->expires_at?->toIso8601String(),
                    'expiry' => $expiry,
                    'expiry_en' => $expiryEn,
                    'title' => $v->name,
                    'title_en' => $v->name_en,
                    'desc' => $v->description ?? "Gunakan kode promo {$v->code} untuk mendapatkan diskon istimewa.",
                    'desc_en' => $v->description_en ?? "Use promo code {$v->code} to get a special discount.",
                    'minSpend' => $minSpend,
                    'minSpend_en' => $minSpendEn,
                    'maxDiscount' => $maxDiscount,
                    'maxDiscount_en' => $maxDiscountEn,
                    'terms' => $v->terms ?? [
                        "Gunakan kode promo {$v->code} saat checkout.",
                        $v->min_order_amount > 0 ? "Minimal belanja {$minSpend}." : 'Tanpa minimal belanja.',
                        'Berlaku selama periode promosi aktif.',
                    ],
                    'terms_en' => $v->terms_en ?? [
                        "Use promo code {$v->code} at checkout.",
                        $v->min_order_amount > 0 ? "Minimum spend {$minSpend}." : 'No minimum spend.',
                        'Valid during the active promotional period.',
                    ],
                ];
            })
            ->values()
            ->all();

        // 7. Articles from DB
        $articles = Article::published()
            ->latest()
            ->take(4)
            ->get()
            ->map(fn (Article $art) => [
                'id' => $art->id,
                'slug' => $art->slug,
                'title' => $art->title,
                'title_en' => $art->title_en,
                'readTime' => $art->read_time,
                'date' => $art->created_at->format('d M Y'),
                'excerpt' => $art->excerpt,
                'excerpt_en' => $art->excerpt_en,
                'thumbnail' => $art->thumbnail,
            ])
            ->values()
            ->all();

        // 8. Hero Slider Items from unified banners table
        $sliderPromos = Banner::query()
            ->active()
            ->forSlider()
            ->ordered()
            ->get()
            ->map(fn (Banner $item) => [
                'id' => $item->id,
                'title' => $item->title,
                'title_en' => $item->title_en,
                'description' => $item->description,
                'description_en' => $item->description_en,
                'link' => $item->button_link ?: '/products',
                'thumbnail' => $item->image,
                'button_text' => $item->button_text,
                'button_text_en' => $item->button_text_en,
            ])
            ->values()
            ->all();

        // 9. Promotional Mid-Banner from unified banners table (max 1)
        $bannerModel = Banner::query()
            ->active()
            ->forBanner()
            ->ordered()
            ->first();

        $banner = $bannerModel ? $this->mapBannerPayload($bannerModel) : null;

        // 10. Promotional Popups from unified banners table (1 or more)
        $promoPopups = Banner::query()
            ->active()
            ->forPopup()
            ->ordered()
            ->get()
            ->map(fn (Banner $item) => $this->mapBannerPayload($item))
            ->values()
            ->all();

        return [
            'popularProducts' => $popularProducts,
            'discountedProducts' => $discountedProducts,
            'recommendedProducts' => $recommendedProducts,
            'scents' => $scents,
            'categories' => $scents,
            'brands' => $brands,
            'vouchers' => $vouchers,
            'articles' => $articles,
            'sliderPromos' => $sliderPromos,
            'banner' => $banner,
            'promoPopups' => $promoPopups,
        ];
    }

    /**
     * Format a Banner record for mid-banner or popup display.
     *
     * @return array<string, mixed>
     */
    protected function mapBannerPayload(Banner $item): array
    {
        return [
            'id' => $item->id,
            'subtitle' => $item->subtitle,
            'subtitle_en' => $item->subtitle_en,
            'title' => $item->title,
            'title_en' => $item->title_en,
            'description' => $item->description,
            'description_en' => $item->description_en,
            'image' => $item->image,
            'button_text' => $item->button_text,
            'button_text_en' => $item->button_text_en,
            'button_link' => $item->button_link,
            'secondary_button_text' => $item->secondary_button_text,
            'secondary_button_text_en' => $item->secondary_button_text_en,
            'secondary_button_link' => $item->secondary_button_link,
        ];
    }
}
