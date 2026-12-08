<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;

/**
 * @property int $id
 * @property string $title_id
 * @property string|null $title_en
 * @property string $subtitle_id
 * @property string|null $subtitle_en
 * @property string $shipping_title_id
 * @property string|null $shipping_title_en
 * @property string $shipping_content_id
 * @property string|null $shipping_content_en
 * @property string $returns_title_id
 * @property string|null $returns_title_en
 * @property string $returns_content_id
 * @property string|null $returns_content_en
 * @property string $terms_title_id
 * @property string|null $terms_title_en
 * @property string $terms_content_id
 * @property string|null $terms_content_en
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
#[Fillable([
    'title_id',
    'title_en',
    'subtitle_id',
    'subtitle_en',
    'shipping_title_id',
    'shipping_title_en',
    'shipping_content_id',
    'shipping_content_en',
    'returns_title_id',
    'returns_title_en',
    'returns_content_id',
    'returns_content_en',
    'terms_title_id',
    'terms_title_en',
    'terms_content_id',
    'terms_content_en',
])]
class CustomerCareContent extends Model
{
    public const CACHE_KEY = 'customer_care_shared_data';

    protected const CACHE_TTL_SECONDS = 86400;

    /**
     * Flush cached Customer Care data when database records change.
     */
    protected static function booted(): void
    {
        static::saved(function (): void {
            static::clearCache();
        });

        static::deleted(function (): void {
            static::clearCache();
        });
    }

    /**
     * Clear the shared Customer Care cache.
     */
    public static function clearCache(): void
    {
        Cache::forget(static::CACHE_KEY);
    }

    /**
     * Fetch Customer Care content and active FAQs from the database (cached).
     *
     * @return array<string, mixed>|null
     */
    public static function sharedData(): ?array
    {
        return Cache::remember(static::CACHE_KEY, static::CACHE_TTL_SECONDS, function (): ?array {
            $content = static::query()->first();
            if (! $content) {
                return null;
            }

            $faqs = CustomerCareFaq::query()
                ->where('is_active', true)
                ->orderBy('sort_order')
                ->orderBy('id')
                ->get(['id', 'question_id', 'answer_id', 'question_en', 'answer_en'])
                ->toArray();

            return [
                'title_id' => $content->title_id,
                'title_en' => $content->title_en,
                'subtitle_id' => $content->subtitle_id,
                'subtitle_en' => $content->subtitle_en,
                'shipping_title_id' => $content->shipping_title_id,
                'shipping_title_en' => $content->shipping_title_en,
                'shipping_content_id' => $content->shipping_content_id,
                'shipping_content_en' => $content->shipping_content_en,
                'returns_title_id' => $content->returns_title_id,
                'returns_title_en' => $content->returns_title_en,
                'returns_content_id' => $content->returns_content_id,
                'returns_content_en' => $content->returns_content_en,
                'terms_title_id' => $content->terms_title_id,
                'terms_title_en' => $content->terms_title_en,
                'terms_content_id' => $content->terms_content_id,
                'terms_content_en' => $content->terms_content_en,
                'faqs' => $faqs,
            ];
        });
    }
}
