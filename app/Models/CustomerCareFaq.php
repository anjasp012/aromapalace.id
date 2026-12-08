<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property string $question_id
 * @property string $answer_id
 * @property string|null $question_en
 * @property string|null $answer_en
 * @property int $sort_order
 * @property bool $is_active
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
#[Fillable([
    'question_id',
    'answer_id',
    'question_en',
    'answer_en',
    'sort_order',
    'is_active',
])]
class CustomerCareFaq extends Model
{
    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'sort_order' => 'integer',
            'is_active' => 'boolean',
        ];
    }

    /**
     * Flush cached Customer Care data when FAQs change.
     */
    protected static function booted(): void
    {
        static::saved(function (): void {
            CustomerCareContent::clearCache();
        });

        static::deleted(function (): void {
            CustomerCareContent::clearCache();
        });
    }
}
