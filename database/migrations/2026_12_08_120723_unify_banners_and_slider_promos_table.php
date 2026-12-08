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
        Schema::table('banners', function (Blueprint $table) {
            if (! Schema::hasColumn('banners', 'is_banner')) {
                $table->boolean('is_banner')->default(false)->after('is_active');
            }
            if (! Schema::hasColumn('banners', 'is_slider')) {
                $table->boolean('is_slider')->default(false)->after('is_banner');
            }
            if (! Schema::hasColumn('banners', 'is_popup')) {
                $table->boolean('is_popup')->default(false)->after('is_slider');
            }
            if (! Schema::hasColumn('banners', 'sort_order')) {
                $table->unsignedInteger('sort_order')->default(0)->after('is_popup');
            }
        });

        // Mark at most 1 existing banner record as the unified mid-banner
        $existingBannerIds = DB::table('banners')->orderByDesc('id')->pluck('id');
        foreach ($existingBannerIds as $index => $bannerId) {
            DB::table('banners')
                ->where('id', $bannerId)
                ->update([
                    'is_banner' => $index === 0,
                    'sort_order' => $index + 1,
                ]);
        }

        // Migrate existing slider_promos records into unified banners table, then drop slider_promos
        if (Schema::hasTable('slider_promos')) {
            $sliders = DB::table('slider_promos')
                ->orderBy('sort_order')
                ->orderBy('id')
                ->get();

            $orderOffset = (int) DB::table('banners')->max('sort_order');

            foreach ($sliders as $idx => $slider) {
                DB::table('banners')->insert([
                    'subtitle' => null,
                    'subtitle_en' => null,
                    'title' => $slider->title,
                    'title_en' => $slider->title_en,
                    'description' => $slider->description,
                    'description_en' => $slider->description_en,
                    'image' => $slider->thumbnail,
                    'button_text' => 'Eksplorasi Koleksi',
                    'button_text_en' => 'Explore Collection',
                    'button_link' => $slider->link ?: '/products',
                    'secondary_button_text' => null,
                    'secondary_button_text_en' => null,
                    'secondary_button_link' => null,
                    'is_active' => true,
                    'is_banner' => false,
                    'is_slider' => true,
                    'is_popup' => false,
                    'sort_order' => $orderOffset + $idx + 1,
                    'created_at' => $slider->created_at ?? now(),
                    'updated_at' => $slider->updated_at ?? now(),
                ]);
            }

            Schema::dropIfExists('slider_promos');
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        if (! Schema::hasTable('slider_promos')) {
            Schema::create('slider_promos', function (Blueprint $table) {
                $table->id();
                $table->string('title');
                $table->string('title_en')->nullable();
                $table->text('description')->nullable();
                $table->text('description_en')->nullable();
                $table->string('link')->nullable();
                $table->string('thumbnail');
                $table->integer('sort_order')->default(0);
                $table->timestamps();
            });
        }

        $sliderRows = DB::table('banners')
            ->where('is_slider', true)
            ->orderBy('sort_order')
            ->get();

        foreach ($sliderRows as $row) {
            DB::table('slider_promos')->insert([
                'title' => $row->title,
                'title_en' => $row->title_en,
                'description' => $row->description,
                'description_en' => $row->description_en,
                'link' => $row->button_link,
                'thumbnail' => $row->image,
                'sort_order' => $row->sort_order,
                'created_at' => $row->created_at,
                'updated_at' => $row->updated_at,
            ]);
        }

        DB::table('banners')->where('is_banner', false)->delete();

        Schema::table('banners', function (Blueprint $table) {
            $columns = array_values(array_filter(
                ['is_banner', 'is_slider', 'is_popup', 'sort_order'],
                fn (string $col) => Schema::hasColumn('banners', $col)
            ));

            if (count($columns) > 0) {
                $table->dropColumn($columns);
            }
        });
    }
};
