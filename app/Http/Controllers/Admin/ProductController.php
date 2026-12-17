<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Brand;
use App\Models\Category;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\ProductGallery;
use App\Models\ProductVariant;
use App\Services\ProductImportService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ProductController extends Controller
{
    /**
     * Display a listing of products with variants, categories, and inventory metrics.
     */
    public function index(Request $request): Response
    {
        $search = trim((string) $request->query('search', ''));
        $categoryId = $request->query('category_id');
        $brandId = $request->query('brand_id');
        $stockFilter = (string) $request->query('stock_filter', 'all');
        $statusFilter = (string) $request->query('status', 'all');

        if ($statusFilter === 'trashed' || $statusFilter === 'sampah') {
            $query = Product::onlyTrashed()->with([
                'categories',
                'brand',
                'variants' => fn ($vq) => $vq->withTrashed(),
                'galleries',
            ])->latest('deleted_at');
        } else {
            $query = Product::with(['categories', 'brand', 'variants', 'galleries'])->latest('id');

            if ($statusFilter === 'draft') {
                $query->where('is_draft', true);
            } elseif ($statusFilter === 'published') {
                $query->where('is_draft', false);
            }
        }

        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('slug', 'like', "%{$search}%")
                    ->orWhereHas('variants', function ($vq) use ($search) {
                        $vq->where('sku', 'like', "%{$search}%")
                            ->orWhere('name', 'like', "%{$search}%")
                            ->orWhere('volume', 'like', "%{$search}%");
                    })
                    ->orWhereHas('brand', function ($bq) use ($search) {
                        $bq->where('name', 'like', "%{$search}%");
                    })
                    ->orWhereHas('categories', function ($cq) use ($search) {
                        $cq->where('name', 'like', "%{$search}%");
                    });
            });
        }

        if ($categoryId && $categoryId !== 'all') {
            $query->whereHas('categories', function ($cq) use ($categoryId) {
                $cq->where('categories.id', $categoryId);
            });
        }

        if ($brandId && $brandId !== 'all') {
            $query->where('brand_id', $brandId);
        }

        if ($stockFilter === 'low_stock') {
            $query->whereHas('variants', function ($vq) {
                $vq->where('stock', '>', 0)->where('stock', '<=', 10);
            });
        } elseif ($stockFilter === 'out_of_stock') {
            $query->whereDoesntHave('variants', function ($vq) {
                $vq->where('stock', '>', 0);
            });
        }

        $products = $query->paginate(12)->withQueryString()->through(function (Product $product) {
            $rawImage = $product->galleries->first()?->image;
            $primaryImage = ($rawImage && ! str_contains((string) $rawImage, 'unsplash.com')) ? $rawImage : null;

            $totalStock = $product->variants->sum('stock');
            $minPrice = $product->variants->min('price') ?? 0;
            $maxPrice = $product->variants->max('price') ?? 0;

            return [
                'id' => $product->id,
                'name' => $product->name,
                'slug' => $product->slug,
                'category' => $product->categories->first() ? [
                    'id' => $product->categories->first()->id,
                    'name' => $product->categories->first()->name,
                    'type' => $product->categories->first()->type,
                ] : null,
                'categories' => $product->categories->map(fn (Category $c) => [
                    'id' => $c->id,
                    'name' => $c->name,
                    'type' => $c->type,
                ]),
                'brand' => $product->brand ? [
                    'id' => $product->brand->id,
                    'name' => $product->brand->name,
                ] : null,
                'description' => $product->description,
                'description_en' => $product->description_en,
                'primary_image' => $primaryImage,
                'images_count' => $product->galleries->count(),
                'total_stock' => $totalStock,
                'min_price' => $minPrice,
                'min_price_formatted' => 'Rp '.number_format($minPrice, 0, ',', '.'),
                'max_price' => $maxPrice,
                'max_price_formatted' => 'Rp '.number_format($maxPrice, 0, ',', '.'),
                'variants' => $product->variants->map(fn (ProductVariant $variant) => [
                    'id' => $variant->id,
                    'name' => $variant->name,
                    'volume' => $variant->volume,
                    'price' => $variant->price,
                    'price_formatted' => 'Rp '.number_format($variant->price, 0, ',', '.'),
                    'original_price' => $variant->original_price,
                    'original_price_formatted' => $variant->original_price ? 'Rp '.number_format($variant->original_price, 0, ',', '.') : null,
                    'discount_percent' => $variant->discount_percent,
                    'sku' => $variant->sku,
                    'stock' => $variant->stock,
                    'in_stock' => $variant->stock > 0,
                ]),
                'variants_count' => $product->variants->count(),
                'is_new_arrivals' => (bool) $product->is_new_arrivals,
                'is_best_sellers' => (bool) $product->is_best_sellers,
                'is_special_offers' => (bool) $product->is_special_offers,
                'is_bogo' => (bool) $product->is_bogo,
                'is_draft' => (bool) $product->is_draft,
                'created_at' => $product->created_at?->format('d M Y'),
                'is_deleted' => (bool) $product->deleted_at,
                'deleted_at' => $product->deleted_at?->format('d M Y, H:i'),
                'deleted_at_human' => $product->deleted_at?->diffForHumans(),
            ];
        });

        // Summary metrics
        $totalProducts = Product::count();
        $draftCount = Product::where('is_draft', true)->count();
        $publishedCount = Product::where('is_draft', false)->count();
        $totalVariants = ProductVariant::count();
        $lowStockCount = Product::whereHas('variants', fn ($q) => $q->where('stock', '>', 0)->where('stock', '<=', 10))->count();
        $outOfStockCount = Product::whereDoesntHave('variants', fn ($q) => $q->where('stock', '>', 0))->count();
        $trashedCount = Product::onlyTrashed()->count();

        $categories = Category::select('id', 'name', 'type')->orderBy('type')->orderBy('name')->get();
        $brands = Brand::select('id', 'name')->orderBy('name')->get();

        return Inertia::render('admin/products/index', [
            'products' => $products,
            'categories' => $categories,
            'brands' => $brands,
            'filters' => [
                'search' => $search,
                'category_id' => $categoryId ?: 'all',
                'brand_id' => $brandId ?: 'all',
                'stock_filter' => $stockFilter,
                'status' => $statusFilter,
            ],
            'metrics' => [
                'total_products' => $totalProducts,
                'draft_count' => $draftCount,
                'published_count' => $publishedCount,
                'total_variants' => $totalVariants,
                'low_stock_count' => $lowStockCount,
                'out_of_stock_count' => $outOfStockCount,
                'trashed_count' => $trashedCount,
                'total_categories' => $categories->count(),
                'total_brands' => $brands->count(),
            ],
        ]);
    }

    /**
     * Show the form for creating a new product with variants.
     */
    public function create(): Response
    {
        $categories = Category::select('id', 'name', 'type')->orderBy('type')->orderBy('name')->get();
        $brands = Brand::select('id', 'name')->orderBy('name')->get();

        return Inertia::render('admin/products/create', [
            'categories' => $categories,
            'brands' => $brands,
        ]);
    }

    /**
     * Store a newly created product with its variants and gallery images in storage.
     */
    public function store(Request $request): RedirectResponse
    {
        $isDraft = $request->boolean('is_draft');

        $rules = [
            'name' => ['required', 'string', 'max:255'],
            'slug' => ['nullable', 'string', 'max:255', 'unique:products,slug'],
            'category_id' => ['nullable', 'integer', 'exists:categories,id'],
            'category_ids' => ['nullable', 'array'],
            'category_ids.*' => ['integer', 'exists:categories,id'],
            'brand_id' => ['nullable', 'integer', 'exists:brands,id'],
            'description' => ['nullable', 'string'],
            'description_en' => ['nullable', 'string'],
            'is_new_arrivals' => ['nullable', 'boolean'],
            'is_best_sellers' => ['nullable', 'boolean'],
            'is_special_offers' => ['nullable', 'boolean'],
            'is_bogo' => ['nullable', 'boolean'],
            'is_draft' => ['nullable', 'boolean'],
            'images' => ['nullable', 'array'],
            'images.*' => ['nullable'],
        ];

        if ($isDraft) {
            $rules['variants'] = ['nullable', 'array'];
            $rules['variants.*.name'] = ['nullable', 'string', 'max:255'];
            $rules['variants.*.volume'] = ['nullable'];
            $rules['variants.*.price'] = ['nullable'];
            $rules['variants.*.original_price'] = ['nullable'];
            $rules['variants.*.discount_percent'] = ['nullable'];
            $rules['variants.*.discount_price'] = ['nullable'];
            $rules['variants.*.sku'] = ['nullable', 'string', 'max:100'];
            $rules['variants.*.stock'] = ['nullable'];
        } else {
            $rules['variants'] = ['required', 'array', 'min:1'];
            $rules['variants.*.name'] = ['required', 'string', 'max:255'];
            $rules['variants.*.volume'] = ['required'];
            $rules['variants.*.price'] = ['required', 'integer', 'min:0'];
            $rules['variants.*.original_price'] = ['nullable', 'integer', 'min:0'];
            $rules['variants.*.discount_percent'] = ['nullable', 'integer', 'min:0', 'max:100'];
            $rules['variants.*.discount_price'] = ['nullable', 'integer', 'min:0'];
            $rules['variants.*.sku'] = ['nullable', 'string', 'max:100'];
            $rules['variants.*.stock'] = ['required', 'integer', 'min:0'];
        }

        $validated = $request->validate($rules, [
            'name.required' => 'Nama parfum wajib diisi.',
            'slug.unique' => 'URL slug ini sudah digunakan oleh produk lain.',
            'variants.required' => 'Produk wajib memiliki setidaknya 1 varian ukuran.',
            'variants.min' => 'Produk wajib memiliki setidaknya 1 varian ukuran.',
            'variants.*.name.required' => 'Label varian wajib diisi (contoh: 50ml Reguler).',
            'variants.*.volume.required' => 'Volume (ml) varian wajib diisi.',
            'variants.*.price.required' => 'Harga jual (Rp) varian wajib diisi.',
            'variants.*.price.min' => 'Harga jual tidak boleh bernilai negatif.',
            'variants.*.stock.required' => 'Stok unit varian wajib diisi.',
            'variants.*.stock.min' => 'Stok unit tidak boleh bernilai negatif.',
        ]);

        if ($request->has('images')) {
            $imageFiles = $request->file('images');
            if (is_array($imageFiles)) {
                foreach ($imageFiles as $imgFile) {
                    if ($imgFile instanceof UploadedFile && ! $imgFile->isValid() && $imgFile->getError() !== UPLOAD_ERR_NO_FILE) {
                        return back()->withErrors(['images' => 'Ukuran file foto produk terlalu besar (maksimal 10MB per foto). Silakan pilih foto yang lebih kecil atau lakukan kompresi terlebih dahulu.'])->withInput();
                    }
                }
            }
        }

        if ($request->hasFile('images')) {
            $request->validate([
                'images.*' => ['file', 'image', 'mimes:jpeg,png,jpg,webp', 'max:10240'],
            ], [
                'images.*.image' => 'File foto produk harus berupa gambar yang valid (JPG, PNG, WEBP).',
                'images.*.mimes' => 'Format foto produk harus berupa JPG, PNG, atau WEBP.',
                'images.*.max' => 'Ukuran file foto produk maksimal adalah 10MB per foto.',
            ]);
        }

        if ($request->hasFile('replaced_images_files')) {
            $request->validate([
                'replaced_images_files.*' => ['file', 'image', 'mimes:jpeg,png,jpg,webp', 'max:10240'],
            ], [
                'replaced_images_files.*.image' => 'File foto produk hasil edit harus berupa gambar yang valid (JPG, PNG, WEBP).',
                'replaced_images_files.*.mimes' => 'Format foto produk hasil edit harus berupa JPG, PNG, atau WEBP.',
                'replaced_images_files.*.max' => 'Ukuran file foto produk hasil edit maksimal adalah 10MB per foto.',
            ]);
        }

        // Validate that non-empty variant names within the same request are distinct
        if (! empty($validated['variants']) && is_array($validated['variants'])) {
            $variantNames = [];
            foreach ($validated['variants'] as $v) {
                $trimmed = trim(mb_strtolower($v['name'] ?? ''));
                if ($trimmed !== '') {
                    $variantNames[] = $trimmed;
                }
            }
            if (count($variantNames) !== count(array_unique($variantNames))) {
                return back()->withErrors(['variants' => 'Setiap varian dalam satu produk harus memiliki nama varian yang berbeda (contoh: Varian Oren, Varian Hijau).'])->withInput();
            }
        }

        DB::transaction(function () use ($validated, $request, $isDraft) {
            $slug = ! empty($validated['slug'])
                ? Str::slug($validated['slug'])
                : $this->generateUniqueSlug($validated['name']);

            $product = Product::create([
                'name' => $validated['name'],
                'slug' => $slug,
                'brand_id' => $validated['brand_id'] ?? null,
                'description' => $validated['description'] ?? null,
                'description_en' => $validated['description_en'] ?? null,
                'is_new_arrivals' => $request->boolean('is_new_arrivals'),
                'is_best_sellers' => $request->boolean('is_best_sellers'),
                'is_special_offers' => $request->boolean('is_special_offers'),
                'is_bogo' => $request->boolean('is_bogo'),
                'is_draft' => $request->boolean('is_draft'),
            ]);

            // Sync categories (supports category_ids array or single category_id)
            $catIds = $request->input('category_ids', []);
            if (empty($catIds) && $request->filled('category_id')) {
                $catIds = [(int) $request->input('category_id')];
            }
            $product->categories()->sync($catIds);

            // Save gallery images
            $hasGalleries = false;

            // 1. Handle uploaded image files
            if ($request->hasFile('images')) {
                foreach ($request->file('images') as $file) {
                    if ($file instanceof UploadedFile && $file->isValid()) {
                        $path = $file->store('products', 'public');
                        ProductGallery::create([
                            'product_id' => $product->id,
                            'image' => Storage::url($path),
                        ]);
                        $hasGalleries = true;
                    }
                }
            }

            // 2. Handle string image URLs (tests or seeds)
            if ($request->has('images') && is_array($request->input('images'))) {
                foreach ($request->input('images') as $img) {
                    if (is_string($img) && ! empty($img)) {
                        ProductGallery::create([
                            'product_id' => $product->id,
                            'image' => trim($img),
                        ]);
                        $hasGalleries = true;
                    }
                }
            }

            // Save variants
            if (! empty($validated['variants']) && is_array($validated['variants'])) {
                foreach ($validated['variants'] as $index => $v) {
                    $hasData = ! empty(trim($v['name'] ?? ''))
                        || ! empty($v['volume'])
                        || (isset($v['price']) && $v['price'] !== '')
                        || (isset($v['stock']) && $v['stock'] !== '');

                    if (! $hasData && $isDraft) {
                        continue;
                    }

                    $inputPrice = isset($v['price']) && $v['price'] !== '' ? (int) $v['price'] : 0;
                    $inputOriginalPrice = ! empty($v['original_price']) ? (int) $v['original_price'] : null;
                    $inputDiscountPrice = ! empty($v['discount_price']) ? (int) $v['discount_price'] : null;
                    $discountPercent = ! empty($v['discount_percent']) ? (int) $v['discount_percent'] : null;

                    if ($inputDiscountPrice !== null && $inputDiscountPrice > 0 && $inputDiscountPrice < $inputPrice) {
                        $price = $inputDiscountPrice;
                        $originalPrice = $inputPrice;
                        if (! $discountPercent) {
                            $discountPercent = (int) round((($originalPrice - $price) / $originalPrice) * 100);
                        }
                    } elseif ($inputOriginalPrice && $inputOriginalPrice > $inputPrice) {
                        $price = $inputPrice;
                        $originalPrice = $inputOriginalPrice;
                        if (! $discountPercent) {
                            $discountPercent = (int) round((($originalPrice - $price) / $originalPrice) * 100);
                        }
                    } else {
                        $price = $inputPrice;
                        $originalPrice = null;
                        $discountPercent = null;
                    }

                    $volInt = ! empty($v['volume'])
                        ? (int) filter_var($v['volume'], FILTER_SANITIZE_NUMBER_INT)
                        : 50;
                    if ($volInt <= 0) {
                        $volInt = 50;
                    }

                    $variantName = ! empty(trim($v['name'] ?? ''))
                        ? trim($v['name'])
                        : ($volInt.'ml Reguler');

                    $variantSlug = Str::slug($variantName) ?: 'v'.($index + 1);
                    $sku = ! empty($v['sku'])
                        ? trim($v['sku'])
                        : 'AP-'.$product->id.'-'.$volInt.'-'.$variantSlug;

                    ProductVariant::create([
                        'product_id' => $product->id,
                        'name' => $variantName,
                        'volume' => $volInt,
                        'price' => $price,
                        'original_price' => $originalPrice,
                        'discount_percent' => $discountPercent,
                        'sku' => $sku,
                        'stock' => isset($v['stock']) && $v['stock'] !== '' ? (int) $v['stock'] : 0,
                    ]);
                }
            }
        });

        return redirect()->route('admin.products.index')
            ->with('success', "Produk \"{$validated['name']}\" beserta variannya berhasil ditambahkan!");
    }

    /**
     * Export products and their variants to a UTF-8 CSV file (Excel-compatible).
     */
    public function export(Request $request): StreamedResponse
    {
        $search = trim((string) $request->query('search', ''));
        $categoryId = $request->query('category_id');
        $brandId = $request->query('brand_id');
        $statusFilter = (string) $request->query('status', 'all');

        if ($statusFilter === 'trashed' || $statusFilter === 'sampah') {
            $query = Product::onlyTrashed()->with([
                'categories',
                'brand',
                'variants' => fn ($vq) => $vq->withTrashed(),
            ])->latest('deleted_at');
        } else {
            $query = Product::with(['categories', 'brand', 'variants'])->latest('id');

            if ($statusFilter === 'draft') {
                $query->where('is_draft', true);
            } elseif ($statusFilter === 'published') {
                $query->where('is_draft', false);
            }
        }

        if ($search !== '') {
            $query->where(function ($q) use ($search): void {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('slug', 'like', "%{$search}%")
                    ->orWhereHas('variants', function ($vq) use ($search): void {
                        $vq->where('sku', 'like', "%{$search}%")
                            ->orWhere('name', 'like', "%{$search}%")
                            ->orWhere('volume', 'like', "%{$search}%");
                    })
                    ->orWhereHas('brand', function ($bq) use ($search): void {
                        $bq->where('name', 'like', "%{$search}%");
                    });
            });
        }

        if ($categoryId !== null && $categoryId !== '' && $categoryId !== 'all') {
            $query->whereHas('categories', fn ($q) => $q->where('categories.id', (int) $categoryId));
        }

        if ($brandId !== null && $brandId !== '' && $brandId !== 'all') {
            $query->where('brand_id', (int) $brandId);
        }

        $filename = 'export_produk_'.now()->format('Y-m-d_His').'.csv';

        return response()->streamDownload(function () use ($query): void {
            $handle = fopen('php://output', 'w');
            if ($handle === false) {
                return;
            }

            // UTF-8 BOM so Microsoft Excel opens Indonesian characters cleanly
            fwrite($handle, "\xEF\xBB\xBF");

            fputcsv($handle, [
                'ID Produk',
                'Nama Produk',
                'Brand',
                'Kategori',
                'Varian',
                'Volume (ml)',
                'SKU',
                'Stok',
                'Harga',
                'Harga Asli / Coret',
                'Diskon (%)',
                'Promo BOGO',
                'Special Offers',
                'Best Sellers',
                'New Arrivals',
                'Status',
                'Slug',
            ]);

            $query->chunk(200, function ($products) use ($handle): void {
                foreach ($products as $product) {
                    $brandName = $product->brand?->name ?? '';
                    $categoryNames = $product->categories->pluck('name')->implode(', ');
                    $statusText = $product->trashed()
                        ? 'Sampah'
                        : ($product->is_draft ? 'Draft' : 'Published');

                    $variants = $product->variants->isEmpty() ? collect([null]) : $product->variants;

                    foreach ($variants as $variant) {
                        $price = $variant?->price;
                        $originalPrice = $variant?->original_price;
                        $discountPercent = 0;

                        if ($originalPrice !== null && $price !== null && $originalPrice > $price && $originalPrice > 0) {
                            $discountPercent = (int) round((($originalPrice - $price) / $originalPrice) * 100);
                        } elseif ($variant?->discount_percent) {
                            $discountPercent = (int) $variant->discount_percent;
                        }

                        fputcsv($handle, [
                            $product->id,
                            $product->name,
                            $brandName,
                            $categoryNames,
                            $variant?->name ?? '',
                            $variant?->volume ?? '',
                            $variant?->sku ?? '',
                            $variant?->stock ?? '',
                            $price ?? '',
                            $originalPrice ?? '',
                            $discountPercent,
                            $product->is_bogo ? 'Ya' : 'Tidak',
                            $product->is_special_offers ? 'Ya' : 'Tidak',
                            $product->is_best_sellers ? 'Ya' : 'Tidak',
                            $product->is_new_arrivals ? 'Ya' : 'Tidak',
                            $statusText,
                            $product->slug,
                        ]);
                    }
                }
            });

            fclose($handle);
        }, $filename, [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }

    /**
     * Download CSV template for product importing.
     */
    public function downloadImportTemplate(ProductImportService $importService): HttpResponse
    {
        $csv = $importService->generateTemplateCsv();

        return response($csv, 200, [
            'Content-Type' => 'text/csv; charset=UTF-8',
            'Content-Disposition' => 'attachment; filename="template_import_produk.csv"',
        ]);
    }

    /**
     * Preview product import data before execution.
     */
    public function previewImport(Request $request, ProductImportService $importService): JsonResponse
    {
        $request->validate([
            'file' => ['nullable', 'file', 'max:10240'],
            'raw_text' => ['nullable', 'string'],
            'rows' => ['nullable', 'array'],
        ]);

        if ($request->hasFile('file')) {
            $rawRows = $importService->parseInput($request->file('file'));
            $normalized = $importService->normalizeRows($rawRows);
        } elseif ($request->filled('raw_text')) {
            $rawRows = $importService->parseRawText($request->input('raw_text'));
            $normalized = $importService->normalizeRows($rawRows);
        } elseif ($request->has('rows') && is_array($request->input('rows'))) {
            $normalized = $request->input('rows');
        } else {
            return response()->json([
                'success' => false,
                'message' => 'Silakan unggah file Excel/CSV atau tempel teks data produk.',
            ], 422);
        }

        if (empty($normalized)) {
            return response()->json([
                'success' => false,
                'message' => 'Tidak ada data produk yang terdeteksi. Pastikan kolom sesuai format (Brand, Product, Price, Varian).',
            ], 422);
        }

        $previewData = $importService->preview($normalized);

        return response()->json([
            'success' => true,
            'data' => $previewData,
            'normalized_rows' => $normalized,
        ]);
    }

    /**
     * Import products and variants from uploaded file, raw text, or parsed rows.
     */
    public function import(Request $request, ProductImportService $importService): RedirectResponse|JsonResponse
    {
        $request->validate([
            'file' => ['nullable', 'file', 'max:10240'],
            'raw_text' => ['nullable', 'string'],
            'rows' => ['nullable', 'array'],
        ]);

        if ($request->hasFile('file')) {
            $rawRows = $importService->parseInput($request->file('file'));
            $rows = $importService->normalizeRows($rawRows);
        } elseif ($request->filled('raw_text')) {
            $rawRows = $importService->parseRawText($request->input('raw_text'));
            $rows = $importService->normalizeRows($rawRows);
        } elseif ($request->has('rows') && is_array($request->input('rows'))) {
            $rows = $request->input('rows');
        } else {
            if ($request->wantsJson()) {
                return response()->json([
                    'success' => false,
                    'message' => 'Tidak ada data produk untuk diimpor.',
                ], 422);
            }

            return back()->with('error', 'Tidak ada data produk untuk diimpor.');
        }

        if (empty($rows)) {
            if ($request->wantsJson()) {
                return response()->json([
                    'success' => false,
                    'message' => 'Data produk kosong atau format kolom tidak sesuai.',
                ], 422);
            }

            return back()->with('error', 'Data produk kosong atau format kolom tidak sesuai.');
        }

        $result = $importService->executeImport($rows);

        $msg = sprintf(
            'Berhasil mengimpor %d produk (%d baru, %d diperbarui) dan %d varian (%d baru, %d diperbarui).',
            $result['products_created'] + $result['products_updated'],
            $result['products_created'],
            $result['products_updated'],
            $result['variants_created'] + $result['variants_updated'],
            $result['variants_created'],
            $result['variants_updated']
        );

        if ($result['brands_created'] > 0) {
            $msg .= sprintf(' %d brand baru otomatis didaftarkan.', $result['brands_created']);
        }

        if ($request->wantsJson()) {
            return response()->json([
                'success' => true,
                'message' => $msg,
                'result' => $result,
            ]);
        }

        return redirect()->route('admin.products.index')->with('success', $msg);
    }

    /**
     * Show the form for editing the specified product.
     */
    public function edit(Product $product): Response
    {
        $product->load(['categories', 'brand', 'variants', 'galleries']);

        $categories = Category::select('id', 'name', 'type')->orderBy('type')->orderBy('name')->get();
        $brands = Brand::select('id', 'name')->orderBy('name')->get();

        return Inertia::render('admin/products/edit', [
            'product' => [
                'id' => $product->id,
                'name' => $product->name,
                'slug' => $product->slug,
                'category_id' => $product->categories->first()?->id,
                'category_ids' => $product->categories->pluck('id')->all(),
                'categories' => $product->categories->map(fn (Category $c) => [
                    'id' => $c->id,
                    'name' => $c->name,
                    'type' => $c->type,
                ]),
                'brand_id' => $product->brand_id,
                'description' => $product->description,
                'description_en' => $product->description_en,
                'is_new_arrivals' => (bool) $product->is_new_arrivals,
                'is_best_sellers' => (bool) $product->is_best_sellers,
                'is_special_offers' => (bool) $product->is_special_offers,
                'is_bogo' => (bool) $product->is_bogo,
                'is_draft' => (bool) $product->is_draft,
                'images' => $product->galleries->pluck('image')->reject(fn ($img) => empty($img) || str_contains((string) $img, 'unsplash.com'))->values()->all(),
                'variants' => $product->variants->map(fn (ProductVariant $variant) => [
                    'id' => $variant->id,
                    'name' => $variant->name,
                    'volume' => $variant->volume,
                    'price' => $variant->original_price && $variant->original_price > $variant->price ? $variant->original_price : $variant->price,
                    'original_price' => $variant->original_price,
                    'discount_price' => $variant->original_price && $variant->original_price > $variant->price ? $variant->price : '',
                    'discount_percent' => $variant->discount_percent ?? '',
                    'sku' => $variant->sku,
                    'stock' => $variant->stock,
                ]),
            ],
            'categories' => $categories,
            'brands' => $brands,
        ]);
    }

    /**
     * Update the specified product, galleries, and variants.
     */
    public function update(Request $request, Product $product): RedirectResponse
    {
        $isDraft = $request->boolean('is_draft');

        $rules = [
            'name' => ['required', 'string', 'max:255'],
            'slug' => [
                'nullable',
                'string',
                'max:255',
                Rule::unique('products', 'slug')->ignore($product->id),
            ],
            'category_id' => ['nullable', 'integer', 'exists:categories,id'],
            'category_ids' => ['nullable', 'array'],
            'category_ids.*' => ['integer', 'exists:categories,id'],
            'brand_id' => ['nullable', 'integer', 'exists:brands,id'],
            'description' => ['nullable', 'string'],
            'description_en' => ['nullable', 'string'],
            'is_new_arrivals' => ['nullable', 'boolean'],
            'is_best_sellers' => ['nullable', 'boolean'],
            'is_special_offers' => ['nullable', 'boolean'],
            'is_bogo' => ['nullable', 'boolean'],
            'is_draft' => ['nullable', 'boolean'],
            'existing_images' => ['nullable', 'array'],
            'existing_images.*' => ['string'],
            'images' => ['nullable', 'array'],
            'images.*' => ['nullable'],
            'replaced_images_urls' => ['nullable', 'array'],
            'replaced_images_urls.*' => ['string'],
            'replaced_images_files' => ['nullable', 'array'],
            'replaced_images_files.*' => ['nullable'],
        ];

        if ($isDraft) {
            $rules['variants'] = ['nullable', 'array'];
            $rules['variants.*.id'] = ['nullable', 'integer'];
            $rules['variants.*.name'] = ['nullable', 'string', 'max:255'];
            $rules['variants.*.volume'] = ['nullable'];
            $rules['variants.*.price'] = ['nullable'];
            $rules['variants.*.original_price'] = ['nullable'];
            $rules['variants.*.discount_percent'] = ['nullable'];
            $rules['variants.*.discount_price'] = ['nullable'];
            $rules['variants.*.sku'] = ['nullable', 'string', 'max:100'];
            $rules['variants.*.stock'] = ['nullable'];
        } else {
            $rules['variants'] = ['required', 'array', 'min:1'];
            $rules['variants.*.id'] = ['nullable', 'integer'];
            $rules['variants.*.name'] = ['required', 'string', 'max:255'];
            $rules['variants.*.volume'] = ['required'];
            $rules['variants.*.price'] = ['required', 'integer', 'min:0'];
            $rules['variants.*.original_price'] = ['nullable', 'integer', 'min:0'];
            $rules['variants.*.discount_percent'] = ['nullable', 'integer', 'min:0', 'max:100'];
            $rules['variants.*.discount_price'] = ['nullable', 'integer', 'min:0'];
            $rules['variants.*.sku'] = ['nullable', 'string', 'max:100'];
            $rules['variants.*.stock'] = ['required', 'integer', 'min:0'];
        }

        $validated = $request->validate($rules, [
            'name.required' => 'Nama parfum wajib diisi.',
            'slug.unique' => 'URL slug ini sudah digunakan oleh produk lain.',
            'variants.required' => 'Produk wajib memiliki setidaknya 1 varian ukuran.',
            'variants.min' => 'Produk wajib memiliki setidaknya 1 varian ukuran.',
            'variants.*.name.required' => 'Label varian wajib diisi (contoh: 50ml Reguler).',
            'variants.*.volume.required' => 'Volume (ml) varian wajib diisi.',
            'variants.*.price.required' => 'Harga jual (Rp) varian wajib diisi.',
            'variants.*.price.min' => 'Harga jual tidak boleh bernilai negatif.',
            'variants.*.stock.required' => 'Stok unit varian wajib diisi.',
            'variants.*.stock.min' => 'Stok unit tidak boleh bernilai negatif.',
        ]);

        if ($request->has('images')) {
            $imageFiles = $request->file('images');
            if (is_array($imageFiles)) {
                foreach ($imageFiles as $imgFile) {
                    if ($imgFile instanceof UploadedFile && ! $imgFile->isValid() && $imgFile->getError() !== UPLOAD_ERR_NO_FILE) {
                        return back()->withErrors(['images' => 'Ukuran file foto produk terlalu besar (maksimal 10MB per foto). Silakan pilih foto yang lebih kecil atau lakukan kompresi terlebih dahulu.'])->withInput();
                    }
                }
            }
        }

        if ($request->hasFile('images')) {
            $request->validate([
                'images.*' => ['file', 'image', 'mimes:jpeg,png,jpg,webp', 'max:10240'],
            ], [
                'images.*.image' => 'File foto produk harus berupa gambar yang valid (JPG, PNG, WEBP).',
                'images.*.mimes' => 'Format foto produk harus berupa JPG, PNG, atau WEBP.',
                'images.*.max' => 'Ukuran file foto produk maksimal adalah 10MB per foto.',
            ]);
        }

        if ($request->hasFile('replaced_images_files')) {
            $request->validate([
                'replaced_images_files.*' => ['file', 'image', 'mimes:jpeg,png,jpg,webp', 'max:10240'],
            ], [
                'replaced_images_files.*.image' => 'File foto produk hasil edit harus berupa gambar yang valid (JPG, PNG, WEBP).',
                'replaced_images_files.*.mimes' => 'Format foto produk hasil edit harus berupa JPG, PNG, atau WEBP.',
                'replaced_images_files.*.max' => 'Ukuran file foto produk hasil edit maksimal adalah 10MB per foto.',
            ]);
        }

        // Validate that non-empty variant names within the same request are distinct
        if (! empty($validated['variants']) && is_array($validated['variants'])) {
            $variantNames = [];
            foreach ($validated['variants'] as $v) {
                $trimmed = trim(mb_strtolower($v['name'] ?? ''));
                if ($trimmed !== '') {
                    $variantNames[] = $trimmed;
                }
            }
            if (count($variantNames) !== count(array_unique($variantNames))) {
                return back()->withErrors(['variants' => 'Setiap varian dalam satu produk harus memiliki nama varian yang berbeda (contoh: Varian Oren, Varian Hijau).'])->withInput();
            }
        }

        DB::transaction(function () use ($validated, $request, $product, $isDraft) {
            $slug = ! empty($validated['slug'])
                ? Str::slug($validated['slug'])
                : Str::slug($validated['name']);

            $product->update([
                'name' => $validated['name'],
                'slug' => $slug,
                'brand_id' => $validated['brand_id'] ?? null,
                'description' => $validated['description'] ?? null,
                'description_en' => $validated['description_en'] ?? null,
                'is_new_arrivals' => $request->boolean('is_new_arrivals'),
                'is_best_sellers' => $request->boolean('is_best_sellers'),
                'is_special_offers' => $request->boolean('is_special_offers'),
                'is_bogo' => $request->boolean('is_bogo'),
                'is_draft' => $request->boolean('is_draft'),
            ]);

            // Sync categories (supports category_ids array or single category_id)
            $catIds = $request->input('category_ids', []);
            if (empty($catIds) && $request->filled('category_id')) {
                $catIds = [(int) $request->input('category_id')];
            }
            $product->categories()->sync($catIds);

            // Sync galleries
            // 1. Keep existing images passed by client
            $existingImages = $request->input('existing_images', []);
            if (! is_array($existingImages)) {
                $existingImages = [];
            }

            // Delete gallery rows no longer in existing_images
            $product->galleries()->whereNotIn('image', $existingImages)->delete();

            // Update replaced existing image rows in-place (keeps row id, position, and primary image!)
            if ($request->hasFile('replaced_images_files')) {
                $replacedUrls = $request->input('replaced_images_urls', []);
                $replacedFiles = $request->file('replaced_images_files', []);
                if (is_array($replacedFiles)) {
                    foreach ($replacedFiles as $idx => $newFile) {
                        $oldUrl = $replacedUrls[$idx] ?? null;
                        if ($oldUrl && $newFile instanceof UploadedFile && $newFile->isValid()) {
                            $path = $newFile->store('products', 'public');
                            $newPath = Storage::url($path);
                            $product->galleries()->where('image', $oldUrl)->update([
                                'image' => $newPath,
                            ]);
                        }
                    }
                }
            }

            // 2. Upload new image files
            if ($request->hasFile('images')) {
                foreach ($request->file('images') as $file) {
                    if ($file instanceof UploadedFile && $file->isValid()) {
                        $path = $file->store('products', 'public');
                        ProductGallery::create([
                            'product_id' => $product->id,
                            'image' => Storage::url($path),
                        ]);
                    }
                }
            }

            // 3. Also support new string image URLs if any
            if ($request->has('images') && is_array($request->input('images'))) {
                foreach ($request->input('images') as $img) {
                    if (is_string($img) && ! empty($img) && ! in_array($img, $existingImages)) {
                        ProductGallery::create([
                            'product_id' => $product->id,
                            'image' => trim($img),
                        ]);
                    }
                }
            }

            // Sync variants
            $submittedVariantIds = [];
            if (! empty($validated['variants']) && is_array($validated['variants'])) {
                foreach ($validated['variants'] as $index => $v) {
                    $hasData = ! empty(trim($v['name'] ?? ''))
                        || ! empty($v['volume'])
                        || (isset($v['price']) && $v['price'] !== '')
                        || (isset($v['stock']) && $v['stock'] !== '')
                        || ! empty($v['id']);

                    if (! $hasData && $isDraft) {
                        continue;
                    }

                    $inputPrice = isset($v['price']) && $v['price'] !== '' ? (int) $v['price'] : 0;
                    $inputOriginalPrice = ! empty($v['original_price']) ? (int) $v['original_price'] : null;
                    $inputDiscountPrice = ! empty($v['discount_price']) ? (int) $v['discount_price'] : null;
                    $discountPercent = ! empty($v['discount_percent']) ? (int) $v['discount_percent'] : null;

                    if ($inputDiscountPrice !== null && $inputDiscountPrice > 0 && $inputDiscountPrice < $inputPrice) {
                        $price = $inputDiscountPrice;
                        $originalPrice = $inputPrice;
                        if (! $discountPercent) {
                            $discountPercent = (int) round((($originalPrice - $price) / $originalPrice) * 100);
                        }
                    } elseif ($inputOriginalPrice && $inputOriginalPrice > $inputPrice) {
                        $price = $inputPrice;
                        $originalPrice = $inputOriginalPrice;
                        if (! $discountPercent) {
                            $discountPercent = (int) round((($originalPrice - $price) / $originalPrice) * 100);
                        }
                    } else {
                        $price = $inputPrice;
                        $originalPrice = null;
                        $discountPercent = null;
                    }

                    $volInt = ! empty($v['volume'])
                        ? (int) filter_var($v['volume'], FILTER_SANITIZE_NUMBER_INT)
                        : 50;
                    if ($volInt <= 0) {
                        $volInt = 50;
                    }

                    $variantName = ! empty(trim($v['name'] ?? ''))
                        ? trim($v['name'])
                        : ($volInt.'ml Reguler');

                    $variantSlug = Str::slug($variantName) ?: 'v'.($index + 1);
                    $sku = ! empty($v['sku'])
                        ? trim($v['sku'])
                        : 'AP-'.$product->id.'-'.$volInt.'-'.$variantSlug;

                    if (! empty($v['id'])) {
                        $existingVariant = ProductVariant::where('product_id', $product->id)
                            ->where('id', $v['id'])
                            ->first();

                        if ($existingVariant) {
                            $existingVariant->update([
                                'name' => $variantName,
                                'volume' => $volInt,
                                'price' => $price,
                                'original_price' => $originalPrice,
                                'discount_percent' => $discountPercent,
                                'sku' => $sku,
                                'stock' => isset($v['stock']) && $v['stock'] !== '' ? (int) $v['stock'] : 0,
                            ]);
                            $submittedVariantIds[] = $existingVariant->id;

                            continue;
                        }
                    }

                    $newVariant = ProductVariant::create([
                        'product_id' => $product->id,
                        'name' => $variantName,
                        'volume' => $volInt,
                        'price' => $price,
                        'original_price' => $originalPrice,
                        'discount_percent' => $discountPercent,
                        'sku' => $sku,
                        'stock' => isset($v['stock']) && $v['stock'] !== '' ? (int) $v['stock'] : 0,
                    ]);
                    $submittedVariantIds[] = $newVariant->id;
                }
            }

            // Delete removed variants that are no longer present
            if (! empty($submittedVariantIds)) {
                $product->variants()->whereNotIn('id', $submittedVariantIds)->delete();
            } elseif (! $isDraft) {
                $product->variants()->delete();
            }
        });

        return redirect()->route('admin.products.index')
            ->with('success', "Produk \"{$validated['name']}\" berhasil diperbarui!");
    }

    /**
     * Remove the specified product from storage.
     */
    public function destroy(Product $product): RedirectResponse
    {
        // Prevent deleting product if it's currently in an active order
        $hasActiveOrders = OrderItem::where('product_id', $product->id)
            ->whereHas('order', function ($query) {
                $query->whereIn('status', ['menunggu_pembayaran', 'diproses', 'dikirim'])
                    ->orWhere(fn ($q) => $q->whereNull('status')->whereIn('payment_status', ['pending', 'paid']));
            })
            ->exists();

        if ($hasActiveOrders) {
            return redirect()->route('admin.products.index')->with('error', "Produk \"{$product->name}\" tidak dapat dihapus saat ini karena sedang berada dalam transaksi pesanan aktif yang belum selesai.");
        }

        $name = $product->name;

        // Clean up wishlist and cart entries for this discontinued product
        $product->wishlists()->delete();
        $product->cartItems()->delete();

        // Soft delete variants and product (historical order items remain intact)
        $product->variants()->delete();
        $product->delete();

        return redirect()->route('admin.products.index')
            ->with('success', "Produk \"{$name}\" berhasil dihapus.");
    }

    /**
     * Quickly update a variant's stock from table without opening full edit form.
     */
    public function updateVariantStock(Request $request, Product $product, ProductVariant $variant): RedirectResponse
    {
        $validated = $request->validate([
            'stock' => ['required', 'integer', 'min:0'],
        ]);

        $variant->update(['stock' => (int) $validated['stock']]);

        return back()->with('success', "Stok varian {$variant->volume} berhasil diperbarui menjadi {$variant->stock} unit.");
    }

    /**
     * Inline autosave for a variant's price and stock from the products table.
     */
    public function inlineUpdateVariant(Request $request, Product $product, ProductVariant $variant): JsonResponse
    {
        abort_if((int) $variant->product_id !== (int) $product->id, 404);

        $validated = $request->validate([
            'price' => ['required', 'integer', 'min:0'],
            'stock' => ['required', 'integer', 'min:0'],
        ]);

        $normalPrice = (int) $validated['price'];
        $stock = (int) $validated['stock'];

        if ($variant->discount_percent !== null && $variant->discount_percent > 0) {
            $originalPrice = $normalPrice;
            $price = (int) round($normalPrice * (1 - ($variant->discount_percent / 100)));
            $discountPercent = (int) $variant->discount_percent;
        } else {
            $originalPrice = null;
            $price = $normalPrice;
            $discountPercent = null;
        }

        $variant->update([
            'original_price' => $originalPrice,
            'price' => $price,
            'discount_percent' => $discountPercent,
            'stock' => $stock,
        ]);

        $totalStock = (int) $product->variants()->sum('stock');

        return response()->json([
            'success' => true,
            'variant' => [
                'id' => $variant->id,
                'price' => $variant->price,
                'price_formatted' => 'Rp '.number_format($variant->price, 0, ',', '.'),
                'original_price' => $variant->original_price,
                'original_price_formatted' => $variant->original_price !== null
                    ? 'Rp '.number_format($variant->original_price, 0, ',', '.')
                    : null,
                'discount_percent' => $variant->discount_percent,
                'stock' => $variant->stock,
                'in_stock' => $variant->stock > 0,
            ],
            'total_stock' => $totalStock,
        ]);
    }

    /**
     * Delete a single variant.
     */
    public function destroyVariant(Product $product, ProductVariant $variant): RedirectResponse
    {
        if ($product->variants()->count() <= 1) {
            return back()->with('error', 'Produk harus memiliki setidaknya 1 varian aktif.');
        }

        $volume = $variant->volume;
        $variant->delete();

        return back()->with('success', "Varian {$volume} berhasil dihapus dari produk \"{$product->name}\".");
    }

    /**
     * Generate unique slug for products.
     */
    protected function generateUniqueSlug(string $name, ?int $ignoreId = null): string
    {
        $baseSlug = Str::slug($name);
        $slug = $baseSlug;
        $count = 1;

        while (Product::where('slug', $slug)->when($ignoreId, fn ($q) => $q->where('id', '!=', $ignoreId))->exists()) {
            $count++;
            $slug = "{$baseSlug}-{$count}";
        }

        return $slug;
    }

    /**
     * Restore a soft-deleted product and its variants.
     */
    public function restore(int|string $id): RedirectResponse
    {
        $product = Product::onlyTrashed()->findOrFail($id);
        $name = $product->name;

        $product->restore();
        $product->variants()->onlyTrashed()->restore();

        return back()->with('success', "Produk \"{$name}\" berhasil dipulihkan.");
    }

    /**
     * Permanently delete a product, variants, and its images.
     */
    public function forceDelete(int|string $id): RedirectResponse
    {
        $product = Product::onlyTrashed()->with(['galleries', 'variants' => fn ($q) => $q->withTrashed()])->findOrFail($id);
        $name = $product->name;

        // Check if there are active orders with this product
        $hasActiveOrders = OrderItem::where('product_id', $product->id)
            ->whereHas('order', fn ($q) => $q->whereNull('deleted_at')->whereIn('status', ['menunggu_pembayaran', 'diproses', 'dikirim']))
            ->exists();

        if ($hasActiveOrders) {
            return back()->with('error', "Produk \"{$name}\" tidak dapat dihapus permanen karena masih tercatat pada transaksi pesanan aktif.");
        }

        // Delete gallery image files
        foreach ($product->galleries as $gallery) {
            if ($gallery->image && ! str_starts_with($gallery->image, 'http')) {
                $cleanPath = preg_replace('/^\/?storage\//', '', $gallery->image);
                Storage::disk('public')->delete($cleanPath);
            }
            $gallery->delete();
        }

        // Force delete variants and product
        $product->variants()->withTrashed()->forceDelete();
        $product->categories()->detach();
        $product->forceDelete();

        return back()->with('success', "Produk \"{$name}\" berhasil dihapus permanen dari database.");
    }
}
