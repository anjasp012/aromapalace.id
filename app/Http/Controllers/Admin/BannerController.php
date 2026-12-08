<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Banner;
use App\Support\CatalogCache;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;

class BannerController extends Controller
{
    /**
     * Display the unified Banner, Slider & Popup management page.
     */
    public function index(Request $request): Response
    {
        $search = $request->string('search')->trim()->value();
        $type = $request->string('type')->trim()->value() ?: 'all';

        $bannersQuery = Banner::query()
            ->when($search, function ($query, string $search): void {
                $query->where(function ($q) use ($search): void {
                    $q->where('title', 'like', "%{$search}%")
                        ->orWhere('title_en', 'like', "%{$search}%")
                        ->orWhere('subtitle', 'like', "%{$search}%")
                        ->orWhere('subtitle_en', 'like', "%{$search}%")
                        ->orWhere('description', 'like', "%{$search}%")
                        ->orWhere('description_en', 'like', "%{$search}%")
                        ->orWhere('button_link', 'like', "%{$search}%");
                });
            })
            ->when($type === 'banner', fn ($q) => $q->where('is_banner', true))
            ->when($type === 'slider', fn ($q) => $q->where('is_slider', true))
            ->when($type === 'popup', fn ($q) => $q->where('is_popup', true))
            ->ordered();

        $banners = $bannersQuery->get();

        $metrics = [
            'total_items' => Banner::count(),
            'active_items' => Banner::where('is_active', true)->count(),
            'banner_count' => Banner::forBanner()->count(),
            'slider_count' => Banner::forSlider()->count(),
            'popup_count' => Banner::forPopup()->count(),
        ];

        return Inertia::render('admin/banners/index', [
            'banners' => $banners,
            'filters' => [
                'search' => $search,
                'type' => in_array($type, ['all', 'banner', 'slider', 'popup'], true) ? $type : 'all',
            ],
            'metrics' => $metrics,
        ]);
    }

    /**
     * Show the create form for a unified Banner / Slider / Popup item.
     */
    public function create(Request $request): Response
    {
        $existingBanner = Banner::forBanner()->first(['id', 'title']);
        $requestedType = $request->string('type')->trim()->value();
        $defaultType = in_array($requestedType, ['banner', 'slider', 'popup'], true)
            ? $requestedType
            : 'slider';

        if ($defaultType === 'banner' && $existingBanner) {
            $defaultType = 'slider';
        }

        return Inertia::render('admin/banners/create', [
            'existingBannerItem' => $existingBanner ? [
                'id' => $existingBanner->id,
                'title' => $existingBanner->title,
            ] : null,
            'defaultType' => $defaultType,
        ]);
    }

    /**
     * Store a new unified Banner / Slider / Popup item.
     */
    public function store(Request $request): RedirectResponse
    {
        $uploadError = $this->checkUploadedFileError($request);
        if ($uploadError !== null) {
            return back()->withErrors(['image' => $uploadError])->withInput();
        }

        $isBanner = $request->boolean('is_banner', false);
        $isSlider = $request->boolean('is_slider', false);
        $isPopup = $request->boolean('is_popup', false);

        $validated = $this->validateBannerPayload($request, $isBanner, $isSlider);

        if ($placementError = $this->validatePlacements($isBanner, $isSlider, $isPopup)) {
            return back()->withErrors(['is_banner' => $placementError])->withInput();
        }

        $image = $this->resolveMediaUrl($request, $validated['image'] ?? null);
        if ($image instanceof RedirectResponse) {
            return $image;
        }

        if (empty($image)) {
            return back()->withErrors(['image' => 'Media promosi (gambar, animasi GIF, atau video) wajib diunggah.'])->withInput();
        }

        $nextOrder = ((int) Banner::max('sort_order')) + 1;

        $banner = Banner::create([
            'subtitle' => $validated['subtitle'] ?? null,
            'subtitle_en' => $validated['subtitle_en'] ?? null,
            'title' => trim((string) ($validated['title'] ?? '')),
            'title_en' => $validated['title_en'] ?? null,
            'description' => $validated['description'] ?? null,
            'description_en' => $validated['description_en'] ?? null,
            'image' => $image,
            'button_text' => ! empty($validated['button_text']) ? trim($validated['button_text']) : null,
            'button_text_en' => ! empty($validated['button_text_en']) ? trim($validated['button_text_en']) : null,
            'button_link' => ! empty($validated['button_link']) ? trim($validated['button_link']) : '/products',
            'secondary_button_text' => ! empty($validated['secondary_button_text']) ? trim($validated['secondary_button_text']) : null,
            'secondary_button_text_en' => ! empty($validated['secondary_button_text_en']) ? trim($validated['secondary_button_text_en']) : null,
            'secondary_button_link' => ! empty($validated['secondary_button_link']) ? trim($validated['secondary_button_link']) : null,
            'is_active' => $request->boolean('is_active', true),
            'is_banner' => $isBanner,
            'is_slider' => $isSlider,
            'is_popup' => $isPopup,
            'sort_order' => $nextOrder,
        ]);

        $displayTitle = $banner->title !== '' ? "'{$banner->title}'" : "#{$banner->id}";

        return redirect()->route('admin.banners.index')
            ->with('success', "Promosi {$displayTitle} berhasil ditambahkan.");
    }

    /**
     * Show the edit form for an existing Banner / Slider / Popup item.
     */
    public function edit(Banner $banner): Response
    {
        $otherBanner = Banner::forBanner()
            ->where('id', '!=', $banner->id)
            ->first(['id', 'title']);

        return Inertia::render('admin/banners/edit', [
            'banner' => $banner,
            'existingBannerItem' => $otherBanner ? [
                'id' => $otherBanner->id,
                'title' => $otherBanner->title,
            ] : null,
        ]);
    }

    /**
     * Update an existing Banner / Slider / Popup item.
     */
    public function update(Request $request, Banner $banner): RedirectResponse
    {
        $uploadError = $this->checkUploadedFileError($request);
        if ($uploadError !== null) {
            return back()->withErrors(['image' => $uploadError])->withInput();
        }

        $isBanner = $request->boolean('is_banner', false);
        $isSlider = $request->boolean('is_slider', false);
        $isPopup = $request->boolean('is_popup', false);

        $validated = $this->validateBannerPayload($request, $isBanner, $isSlider);

        if ($placementError = $this->validatePlacements($isBanner, $isSlider, $isPopup, $banner->id)) {
            return back()->withErrors(['is_banner' => $placementError])->withInput();
        }

        $image = $this->resolveMediaUrl($request, $validated['image'] ?? null, $banner->image);
        if ($image instanceof RedirectResponse) {
            return $image;
        }

        if (empty($image)) {
            return back()->withErrors(['image' => 'Media promosi (gambar, animasi GIF, atau video) wajib diunggah.'])->withInput();
        }

        $banner->update([
            'subtitle' => $validated['subtitle'] ?? null,
            'subtitle_en' => $validated['subtitle_en'] ?? null,
            'title' => trim((string) ($validated['title'] ?? '')),
            'title_en' => $validated['title_en'] ?? null,
            'description' => $validated['description'] ?? null,
            'description_en' => $validated['description_en'] ?? null,
            'image' => $image,
            'button_text' => ! empty($validated['button_text']) ? trim($validated['button_text']) : null,
            'button_text_en' => ! empty($validated['button_text_en']) ? trim($validated['button_text_en']) : null,
            'button_link' => ! empty($validated['button_link']) ? trim($validated['button_link']) : '/products',
            'secondary_button_text' => ! empty($validated['secondary_button_text']) ? trim($validated['secondary_button_text']) : null,
            'secondary_button_text_en' => ! empty($validated['secondary_button_text_en']) ? trim($validated['secondary_button_text_en']) : null,
            'secondary_button_link' => ! empty($validated['secondary_button_link']) ? trim($validated['secondary_button_link']) : null,
            'is_active' => $request->boolean('is_active', true),
            'is_banner' => $isBanner,
            'is_slider' => $isSlider,
            'is_popup' => $isPopup,
        ]);

        $displayTitle = $banner->title !== '' ? "'{$banner->title}'" : "#{$banner->id}";

        return redirect()->route('admin.banners.index')
            ->with('success', "Promosi {$displayTitle} berhasil diperbarui.");
    }

    /**
     * Toggle active status of a promotional item.
     */
    public function toggleActive(Banner $banner): RedirectResponse
    {
        $banner->update(['is_active' => ! $banner->is_active]);

        $statusText = $banner->is_active ? 'diaktifkan' : 'dinonaktifkan';

        return back()->with('success', "Promosi '{$banner->title}' berhasil {$statusText}.");
    }

    /**
     * Reorder promotional items by updating sort_order.
     */
    public function reorder(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'items' => ['required', 'array'],
            'items.*.id' => ['required', 'integer', 'exists:banners,id'],
            'items.*.sort_order' => ['required', 'integer'],
        ]);

        foreach ($validated['items'] as $item) {
            Banner::where('id', $item['id'])->update(['sort_order' => $item['sort_order']]);
        }

        CatalogCache::flush();

        return back()->with('success', 'Urutan banner & slider berhasil disimpan.');
    }

    /**
     * Delete a promotional item and remove local storage media if applicable.
     */
    public function destroy(Banner $banner): RedirectResponse
    {
        $title = $banner->title;

        $this->deleteLocalMedia($banner->image);

        $banner->delete();

        return redirect()->route('admin.banners.index')
            ->with('success', "Promosi '{$title}' berhasil dihapus.");
    }

    /**
     * Validate core promotional fields.
     *
     * @return array<string, mixed>
     */
    protected function validateBannerPayload(Request $request, bool $isBanner = true, bool $isSlider = false): array
    {
        $requiresTitle = $isBanner || $isSlider;

        return $request->validate([
            'subtitle' => ['nullable', 'string', 'max:255'],
            'subtitle_en' => ['nullable', 'string', 'max:255'],
            'title' => [$requiresTitle ? 'required' : 'nullable', 'string', 'max:255'],
            'title_en' => ['nullable', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:1000'],
            'description_en' => ['nullable', 'string', 'max:1000'],
            'image' => ['nullable'],
            'button_text' => ['nullable', 'string', 'max:100'],
            'button_text_en' => ['nullable', 'string', 'max:100'],
            'button_link' => ['nullable', 'string', 'max:255'],
            'secondary_button_text' => ['nullable', 'string', 'max:100'],
            'secondary_button_text_en' => ['nullable', 'string', 'max:100'],
            'secondary_button_link' => ['nullable', 'string', 'max:255'],
            'is_active' => ['nullable', 'boolean'],
            'is_banner' => ['nullable', 'boolean'],
            'is_slider' => ['nullable', 'boolean'],
            'is_popup' => ['nullable', 'boolean'],
        ]);
    }

    /**
     * Ensure at least one placement checkbox is chosen and max 1 Banner is enforced.
     */
    protected function validatePlacements(
        bool $isBanner,
        bool $isSlider,
        bool $isPopup,
        ?int $ignoreId = null
    ): ?string {
        if (! $isBanner && ! $isSlider && ! $isPopup) {
            return 'Pilih minimal satu penempatan tampilan (Banner, Slider, atau Popup).';
        }

        if ($isBanner) {
            $alreadyExists = Banner::forBanner()
                ->when($ignoreId !== null, fn ($q) => $q->where('id', '!=', $ignoreId))
                ->exists();

            if ($alreadyExists) {
                return 'Hanya diperbolehkan memiliki maksimal 1 item dengan penempatan Banner. Silakan edit item Banner yang sudah ada atau hapus centang Banner pada item lain.';
            }
        }

        return null;
    }

    /**
     * Check PHP upload errors before validation.
     */
    protected function checkUploadedFileError(Request $request): ?string
    {
        $file = $request->file('image');
        if ($file instanceof UploadedFile && ! $file->isValid() && $file->getError() !== UPLOAD_ERR_NO_FILE) {
            return match ($file->getError()) {
                UPLOAD_ERR_INI_SIZE => 'Ukuran berkas terlalu besar (maksimal 10MB untuk foto, 50MB untuk video). Silakan pilih berkas yang lebih kecil atau lakukan kompresi terlebih dahulu.',
                UPLOAD_ERR_FORM_SIZE => 'Ukuran berkas melebihi batas maksimal yang diizinkan.',
                UPLOAD_ERR_PARTIAL => 'Berkas hanya terunggah sebagian. Silakan coba unggah kembali.',
                default => 'Gagal mengunggah berkas media. Silakan coba beberapa saat lagi.',
            };
        }

        return null;
    }

    /**
     * Validate and store uploaded media or reuse string path.
     */
    protected function resolveMediaUrl(
        Request $request,
        mixed $rawImageInput,
        ?string $existingImage = null
    ): string|RedirectResponse|null {
        if ($request->hasFile('image')) {
            $file = $request->file('image');
            $mime = $file->getMimeType() ?? '';
            $ext = strtolower($file->getClientOriginalExtension());
            $isVideo = str_starts_with($mime, 'video/') || in_array($ext, ['mp4', 'webm', 'ogg', 'mov', 'm4v'], true);
            $maxKb = $isVideo ? 51200 : 10240;
            $maxLabel = $isVideo ? '50MB' : '10MB';
            $typeLabel = $isVideo ? 'video' : 'foto';

            $request->validate([
                'image' => [
                    'file',
                    'mimes:jpeg,png,jpg,webp,gif,svg,avif,mp4,webm,ogg,mov,m4v',
                    "max:{$maxKb}",
                ],
            ], [
                'image.file' => 'Media promosi harus berupa berkas yang valid.',
                'image.mimes' => 'Format file media harus berupa Foto/GIF (JPG, PNG, WEBP, GIF, SVG) atau Video (MP4, WebM, OGG, MOV).',
                'image.max' => "Ukuran berkas {$typeLabel} maksimal {$maxLabel}.",
            ]);

            if ($file instanceof UploadedFile && $file->isValid()) {
                $this->deleteLocalMedia($existingImage);
                $path = $file->store('banners', 'public');

                return Storage::url($path);
            }
        }

        if (is_string($rawImageInput) && trim($rawImageInput) !== '') {
            return trim($rawImageInput);
        }

        return $existingImage;
    }

    /**
     * Delete previously stored banner or legacy slider-promo media file.
     */
    protected function deleteLocalMedia(?string $url): void
    {
        if (empty($url)) {
            return;
        }

        if (str_contains($url, '/storage/banners/') || str_contains($url, '/storage/slider-promos/')) {
            $storagePath = str_replace('/storage/', '', $url);
            Storage::disk('public')->delete($storagePath);
        }
    }
}
