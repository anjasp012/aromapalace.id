<?php

namespace App\Http\Middleware;

use App\Models\CustomerCareContent;
use App\Models\Notification;
use App\Models\Setting;
use App\Models\Voucher;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that's loaded on the first page visit.
     *
     * @see https://inertiajs.com/server-side-setup#root-template
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determines the current asset version.
     *
     * @see https://inertiajs.com/asset-versioning
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Handle the incoming request and prevent stale browser caching on Inertia pages.
     */
    public function handle(Request $request, \Closure $next)
    {
        $response = parent::handle($request, $next);

        $response->headers->set('Cache-Control', 'no-cache, no-store, max-age=0, must-revalidate, private');
        $response->headers->set('Pragma', 'no-cache');
        $response->headers->set('Expires', 'Fri, 01 Jan 1990 00:00:00 GMT');

        return $response;
    }

    /**
     * Define the props that are shared by default.
     *
     * @see https://inertiajs.com/shared-data
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        $user = $request->user();

        return [
            ...parent::share($request),
            'name' => config('app.name'),
            'admin_url' => function () use ($request) {
                $host = $request->getHost();
                $adminDomain = config('app.admin_domain', env('ADMIN_DOMAIN', 'admin.aromapalace.id'));
                $port = $request->getPort();
                $portSuffix = ($port && ! in_array($port, [80, 443])) ? ":{$port}" : '';
                $scheme = $request->getScheme();

                if ($host === 'localhost' || $host === '127.0.0.1' || str_ends_with($host, '.test')) {
                    return "{$scheme}://{$adminDomain}{$portSuffix}";
                }

                return rtrim(config('app.admin_url', "https://{$adminDomain}"), '/');
            },
            'storefront_url' => function () use ($request) {
                $host = $request->getHost();
                $port = $request->getPort();
                $portSuffix = ($port && ! in_array($port, [80, 443])) ? ":{$port}" : '';
                $scheme = $request->getScheme();

                if (str_starts_with($host, 'admin.')) {
                    $cleanHost = preg_replace('/^admin\./', '', $host);

                    return "{$scheme}://{$cleanHost}{$portSuffix}";
                }

                $configuredUrl = config('app.url');
                if (! empty($configuredUrl)) {
                    return rtrim($configuredUrl, '/');
                }

                return "{$scheme}://{$host}{$portSuffix}";
            },
            'locale' => fn () => app()->getLocale(),
            'flash' => [
                'success' => fn () => $request->session()->get('success'),
                'error' => fn () => $request->session()->get('error'),
            ],
            'app_update' => fn () => [
                'min_version' => (string) Setting::get('app_min_version', '1.0.0'),
                'latest_version' => (string) Setting::get('app_latest_version', '1.0.0'),
                'force_update' => filter_var(Setting::get('app_force_update', false), FILTER_VALIDATE_BOOLEAN),
                'title' => (string) Setting::get('app_update_title', 'Pembaruan Aplikasi Tersedia'),
                'message' => (string) Setting::get('app_update_message', 'Versi baru aplikasi Aroma Palace telah tersedia dengan peningkatan fitur dan stabilitas. Mohon perbarui aplikasi Anda untuk melanjutkan berbelanja.'),
                'playstore_url' => (string) Setting::get('app_playstore_url', 'https://play.google.com/store/apps/details?id=com.aromapalace.app'),
                'appstore_url' => (string) Setting::get('app_appstore_url', 'https://apps.apple.com/app/aromapalace/id6740000000'),
            ],
            'contact' => fn () => [
                'email' => (string) Setting::get('store_email', 'support@aromapalace.id'),
                'phone' => (string) Setting::get('store_phone', '081288889999'),
                'whatsapp' => (string) Setting::get('store_whatsapp', '6289529591732'),
                'store_name' => (string) Setting::get('store_name', 'Aroma Palace Official'),
                'facebook' => (string) Setting::get('store_facebook', 'https://facebook.com/aromapalace'),
                'instagram' => (string) Setting::get('store_instagram', 'https://instagram.com/aromapalace'),
                'youtube' => (string) Setting::get('store_youtube', 'https://youtube.com/@aromapalace'),
                'tiktok' => (string) Setting::get('store_tiktok', 'https://tiktok.com/@aromapalace'),
            ],
            'customer_care' => fn () => CustomerCareContent::sharedData(),
            'header_vouchers' => fn () => Cache::remember('active_header_vouchers', 600, function () {
                return Voucher::query()
                    ->where('is_active', true)
                    ->where('voucher_type', '!=', 'reward')
                    ->whereNull('user_id')
                    ->where(function ($q) {
                        $q->whereNull('starts_at')->orWhere('starts_at', '<=', now());
                    })
                    ->where(function ($q) {
                        $q->whereNull('expires_at')->orWhere('expires_at', '>=', now());
                    })
                    ->select(['id', 'code', 'name', 'name_en', 'description', 'description_en', 'terms', 'type', 'discount_target', 'voucher_type', 'value', 'min_order_amount', 'max_discount_amount'])
                    ->get();
            }),
            'auth' => [
                'user' => $user,
                'is_admin' => fn () => $user ? $user->isAdmin() : false,
                'wishlist_ids' => fn () => ($user && ! $user->isAdmin()) ? $user->wishlists()->pluck('product_id')->all() : [],
                'wishlist_count' => fn () => ($user && ! $user->isAdmin()) ? (int) $user->wishlists()->count() : 0,
                'cart_count' => fn () => ($user && ! $user->isAdmin()) ? (int) $user->cartItems()->count() : 0,
                'membership' => fn () => ($user && ! $user->isAdmin() && $user->membership) ? [
                    'membership_number' => $user->membership->membership_number,
                    'points' => $user->membership->points,
                    'points_formatted' => number_format($user->membership->points, 0, ',', '.'),
                ] : null,
                'search_history' => fn () => $user ? $user->searchHistories()->latest('updated_at')->take(10)->pluck('query')->all() : [],
            ],
            'admin_notifications' => fn () => ($user && $user->isAdmin())
                ? Notification::query()
                    ->where('for_admin', true)
                    ->latest('id')
                    ->take(15)
                    ->get()
                    ->map(fn (Notification $n) => [
                        'id' => $n->id,
                        'type' => $n->type,
                        'title' => $n->title,
                        'body' => $n->body,
                        'url' => $n->admin_url ?: $n->url,
                        'is_read' => $n->is_read,
                        'created_at' => $n->created_at ? $n->created_at->diffForHumans() : null,
                    ])
                    ->values()
                    ->all()
                : [],
            'admin_unread_notifications_count' => fn () => ($user && $user->isAdmin())
                ? (int) Notification::query()
                    ->where('for_admin', true)
                    ->where('is_read', false)
                    ->count()
                : 0,
        ];
    }
}
