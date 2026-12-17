import React, { useState, useRef } from 'react';
import { Head, Link, useForm, router } from '@inertiajs/react';
import AdminLayout from '@/layouts/AdminLayout';
import { getStorefrontUrl } from '@/lib/route-resolver';
import { cn } from '@/lib/utils';
import {
    ArrowLeft,
    Plus,
    Trash2,
    Image,
    Boxes,
    Save,
    ExternalLink,
    Upload,
    Check,
    Tags,
    Sparkles,
    Clock,
    FileEdit,
    AlertCircle,
    Crop,
} from 'lucide-react';
import ProductImageEditorModal from './ProductImageEditorModal';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { TextEditor } from '@/components/ui/text-editor';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';

interface CategoryOption {
    id: number;
    name: string;
    type?: string;
}

interface BrandOption {
    id: number;
    name: string;
}

interface VariantFormItem {
    id?: number;
    name: string;
    volume: number | string;
    price: number | string;
    original_price?: number | string;
    discount_percent: number | string;
    discount_price?: number | string;
    sku: string;
    stock: number | string;
}

interface ProductDetailProps {
    id: number;
    name: string;
    slug: string;
    category_id?: number | null;
    category_ids?: number[];
    categories?: Array<{ id: number; name: string; type?: string }>;
    brand_id: number | null;
    description: string | null;
    description_en?: string | null;
    is_new_arrivals?: boolean;
    is_best_sellers?: boolean;
    is_special_offers?: boolean;
    is_bogo?: boolean;
    is_draft?: boolean;
    images: string[];
    variants: VariantFormItem[];
}

interface GalleryItem {
    id: string;
    type: 'existing' | 'new';
    previewUrl: string;
    originalUrl?: string;
    file?: File;
    isEdited?: boolean;
    name?: string;
}

interface ProductEditProps {
    product: ProductDetailProps;
    categories: CategoryOption[];
    brands: BrandOption[];
}

export default function AdminProductEdit({
    product,
    categories = [],
    brands = [],
}: ProductEditProps) {
    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const [galleryItems, setGalleryItems] = useState<GalleryItem[]>(() => {
        const existing = product.images || [];
        return existing.map((url, idx) => ({
            id: `existing-${idx}`,
            type: 'existing' as const,
            previewUrl: url,
            originalUrl: url,
            isEdited: false,
            name: `Foto tersimpan #${idx + 1}`,
        }));
    });
    const [editingIndex, setEditingIndex] = useState<number | null>(null);
    const [isDragging, setIsDragging] = useState(false);

    const { data, setData, post, processing, errors, setError, clearErrors, transform } = useForm<{
        _method: string;
        name: string;
        slug: string;
        category_ids: number[];
        brand_id: string;
        description: string;
        description_en: string;
        is_new_arrivals: boolean;
        is_best_sellers: boolean;
        is_special_offers: boolean;
        is_bogo: boolean;
        is_draft: boolean;
        existing_images: string[];
        images: File[];
        variants: VariantFormItem[];
    }>({
        _method: 'put',
        name: product.name || '',
        slug: product.slug || '',
        category_ids: product.category_ids && product.category_ids.length > 0
            ? product.category_ids
            : (product.categories ? product.categories.map((c) => c.id) : (product.category_id ? [product.category_id] : [])),
        brand_id: product.brand_id ? String(product.brand_id) : '',
        description: product.description || '',
        description_en: product.description_en || '',
        is_new_arrivals: Boolean(product.is_new_arrivals),
        is_best_sellers: Boolean(product.is_best_sellers),
        is_special_offers: Boolean(product.is_special_offers),
        is_bogo: Boolean(product.is_bogo),
        is_draft: Boolean(product.is_draft),
        existing_images: product.images || [],
        images: [],
        variants: product.variants && product.variants.length > 0
            ? product.variants.map((v) => ({
                id: v.id,
                name: v.name,
                volume: v.volume,
                price: v.price,
                original_price: v.original_price ?? '',
                discount_percent: v.discount_percent ?? '',
                discount_price: (v as any).discount_price ?? '',
                sku: v.sku ?? '',
                stock: v.stock,
            }))
            : [
                {
                    name: '',
                    volume: '',
                    price: '',
                    original_price: '',
                    discount_percent: '',
                    discount_price: '',
                    sku: '',
                    stock: '',
                },
            ],
    });

    const [isDeleting, setIsDeleting] = useState(false);
    const [showDeleteModal, setShowDeleteModal] = useState(false);

    const handleFilesSelected = (files: FileList | null) => {
        if (!files || files.length === 0) return;
        const newItems: GalleryItem[] = [];
        const maxMB = 10;
        const oversizedFiles: string[] = [];
        const invalidTypeFiles: string[] = [];

        for (let i = 0; i < files.length; i++) {
            const file = files[i];
            const isImg = file.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|svg|avif)$/i.test(file.name);
            if (!isImg) {
                invalidTypeFiles.push(file.name);
                continue;
            }
            const sizeMB = file.size / (1024 * 1024);
            if (sizeMB > maxMB) {
                oversizedFiles.push(`"${file.name}" (${sizeMB.toFixed(2)} MB)`);
                continue;
            }
            newItems.push({
                id: `new-${Date.now()}-${i}`,
                type: 'new' as const,
                file,
                previewUrl: URL.createObjectURL(file),
                isEdited: false,
                name: file.name,
            });
        }

        if (invalidTypeFiles.length > 0) {
            alert(`⚠️ Format Berkas Tidak Valid!\n\nFile berikut bukan gambar yang didukung (JPG, PNG, WEBP):\n- ${invalidTypeFiles.join('\n- ')}`);
        }

        if (oversizedFiles.length > 0) {
            alert(`⚠️ Ukuran Foto Terlalu Besar!\n\nBatas maksimal ukuran foto produk adalah ${maxMB} MB per foto.\nFile berikut melebihi batas dan batal ditambahkan:\n- ${oversizedFiles.join('\n- ')}\n\nSilakan kompres foto sebelum diunggah.`);
        }

        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }

        if (newItems.length > 0) {
            setGalleryItems((prev) => [...prev, ...newItems]);
        }
    };

    const handleRemoveItem = (index: number) => {
        setGalleryItems((prev) => {
            const next = [...prev];
            const removed = next.splice(index, 1)[0];
            if (removed && removed.previewUrl.startsWith('blob:')) {
                URL.revokeObjectURL(removed.previewUrl);
            }
            return next;
        });
    };

    const handleSaveEditedImage = (editedFile: File, newPreviewUrl: string) => {
        if (editingIndex === null) return;
        setGalleryItems((prev) => {
            const next = [...prev];
            const current = next[editingIndex];
            if (current) {
                if (current.previewUrl.startsWith('blob:')) {
                    URL.revokeObjectURL(current.previewUrl);
                }
                next[editingIndex] = {
                    ...current,
                    file: editedFile,
                    previewUrl: newPreviewUrl,
                    isEdited: true, // Tag Diedit!
                    name: editedFile.name || current.name,
                };
            }
            return next;
        });
        setEditingIndex(null);
    };

    const handleDragOver = (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(true);
    };

    const handleDragLeave = (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(false);
    };

    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        setIsDragging(false);
        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
            handleFilesSelected(e.dataTransfer.files);
        }
    };

    const handleAddVariant = () => {
        if (errors.variants) {
            clearErrors('variants' as any);
        }
        const newVariant: VariantFormItem = {
            name: '',
            volume: '',
            price: '',
            original_price: '',
            discount_percent: '',
            discount_price: '',
            sku: '',
            stock: '',
        };
        setData('variants', [...data.variants, newVariant]);
    };

    const handleRemoveVariant = (index: number) => {
        if (data.variants.length <= 1) return;
        const newVariants = [...data.variants];
        newVariants.splice(index, 1);
        setData('variants', newVariants);
    };

    const getNestedError = (key: string): string | undefined => {
        return (errors as Record<string, string | undefined>)[key];
    };

    const handleVariantChange = (
        index: number,
        field: keyof VariantFormItem,
        value: string | number
    ) => {
        const errorKey = `variants.${index}.${String(field)}`;
        if (getNestedError(errorKey)) {
            clearErrors(errorKey as any);
        }

        const newVariants = [...data.variants];
        const currentVariant = { ...newVariants[index], [field]: value };

        if (field === 'price') {
            const p = parseInt(String(value)) || 0;
            const discPercent = parseInt(String(currentVariant.discount_percent)) || 0;
            const discPrice = parseInt(String(currentVariant.discount_price)) || 0;

            if (p > 0) {
                if (discPercent > 0) {
                    currentVariant.discount_price = Math.round(p * (1 - discPercent / 100));
                } else if (discPrice > 0 && discPrice < p) {
                    currentVariant.discount_percent = Math.round(((p - discPrice) / p) * 100);
                }
            } else {
                currentVariant.discount_percent = '';
                currentVariant.discount_price = '';
            }
        } else if (field === 'discount_percent') {
            const rawVal = String(value).trim();
            if (rawVal === '') {
                currentVariant.discount_percent = '';
                currentVariant.discount_price = '';
            } else {
                const disc = Math.min(100, Math.max(0, parseInt(rawVal) || 0));
                currentVariant.discount_percent = disc > 0 ? disc : '';
                const p = parseInt(String(currentVariant.price)) || 0;
                if (p > 0 && disc > 0) {
                    currentVariant.discount_price = Math.round(p * (1 - disc / 100));
                } else {
                    currentVariant.discount_price = '';
                }
            }
        } else if (field === 'discount_price') {
            const rawVal = String(value).trim();
            if (rawVal === '') {
                currentVariant.discount_price = '';
                currentVariant.discount_percent = '';
            } else {
                const dp = parseInt(rawVal) || 0;
                currentVariant.discount_price = dp > 0 ? dp : '';
                const p = parseInt(String(currentVariant.price)) || 0;
                if (p > 0 && dp > 0 && dp < p) {
                    currentVariant.discount_percent = Math.round(((p - dp) / p) * 100);
                } else {
                    currentVariant.discount_percent = '';
                }
            }
        }

        newVariants[index] = currentVariant;
        setData('variants', newVariants);
    };

    const slugify = (text: string) => {
        return text
            .toString()
            .toLowerCase()
            .trim()
            .replace(/\s+/g, '-')
            .replace(/[^\w\-]+/g, '')
            .replace(/\-\-+/g, '-');
    };

    const toggleCategory = (id: number) => {
        setData('category_ids', data.category_ids.includes(id)
            ? data.category_ids.filter((catId) => catId !== id)
            : [...data.category_ids, id]
        );
    };

    const groupedCategories = React.useMemo(() => {
        const groups: Record<string, CategoryOption[]> = {
            genders: [],
            concentrates: [],
            scents: [],
            others: [],
        };
        categories.forEach((cat) => {
            const t = (cat.type || 'others').toLowerCase();
            if (groups[t]) {
                groups[t].push(cat);
            } else {
                groups.others.push(cat);
            }
        });
        return groups;
    }, [categories]);

    const handleNameChange = (nameValue: string) => {
        if (errors.name) {
            clearErrors('name');
        }
        setData((prev) => ({
            ...prev,
            name: nameValue,
            slug: prev.slug === '' || prev.slug === slugify(prev.name) ? slugify(nameValue) : prev.slug,
        }));
    };

    const scrollToFirstError = (errObj?: Record<string, any>) => {
        setTimeout(() => {
            const errorKeys = errObj ? Object.keys(errObj) : Object.keys(errors);
            for (const key of errorKeys) {
                let elementId = '';
                if (key === 'name') {
                    elementId = 'field-name';
                } else if (key.startsWith('variants.')) {
                    const parts = key.split('.');
                    if (parts.length >= 3) {
                        elementId = `field-variant-${parts[1]}-${parts[2]}`;
                    }
                } else if (key === 'variants') {
                    elementId = 'card-variants';
                }
                if (elementId) {
                    const el = document.getElementById(elementId);
                    if (el) {
                        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                        el.focus();
                        break;
                    }
                }
            }
        }, 60);
    };

    const validateForm = (): boolean => {
        clearErrors();
        const newErrors: Record<string, string> = {};
        let firstErrorElementId: string | null = null;

        if (!data.name || data.name.trim() === '') {
            newErrors['name'] = 'Nama parfum wajib diisi.';
            firstErrorElementId = 'field-name';
        }

        if (!data.variants || data.variants.length === 0) {
            newErrors['variants'] = 'Produk wajib memiliki setidaknya 1 varian ukuran.';
            if (!firstErrorElementId) {
                firstErrorElementId = 'card-variants';
            }
        } else {
            const seenNames = new Map<string, number>();

            data.variants.forEach((v, idx) => {
                const vName = String(v.name || '').trim();
                const vVolume = String(v.volume ?? '').trim();
                const vPrice = String(v.price ?? '').trim();
                const vStock = String(v.stock ?? '').trim();

                if (!vName) {
                    newErrors[`variants.${idx}.name`] = 'Label varian wajib diisi (contoh: 50ml Reguler).';
                    if (!firstErrorElementId) firstErrorElementId = `field-variant-${idx}-name`;
                } else {
                    const lower = vName.toLowerCase();
                    if (seenNames.has(lower)) {
                        newErrors[`variants.${idx}.name`] = 'Label varian tidak boleh sama dengan varian lainnya.';
                        if (!firstErrorElementId) firstErrorElementId = `field-variant-${idx}-name`;
                    } else {
                        seenNames.set(lower, idx);
                    }
                }

                if (!vVolume || Number(vVolume) <= 0) {
                    newErrors[`variants.${idx}.volume`] = 'Volume (ml) varian wajib diisi.';
                    if (!firstErrorElementId) firstErrorElementId = `field-variant-${idx}-volume`;
                }

                if (vPrice === '' || Number(vPrice) < 0) {
                    newErrors[`variants.${idx}.price`] = 'Harga jual (Rp) varian wajib diisi.';
                    if (!firstErrorElementId) firstErrorElementId = `field-variant-${idx}-price`;
                }

                if (vStock === '' || Number(vStock) < 0) {
                    newErrors[`variants.${idx}.stock`] = 'Stok unit varian wajib diisi.';
                    if (!firstErrorElementId) firstErrorElementId = `field-variant-${idx}-stock`;
                }
            });
        }

        if (Object.keys(newErrors).length > 0) {
            setError(newErrors as any);
            window.showAdminToast?.(
                'Mohon lengkapi kolom wajib (*) yang ditandai merah.',
                'warning',
                'Form Belum Lengkap'
            );

            if (firstErrorElementId) {
                setTimeout(() => {
                    const el = document.getElementById(firstErrorElementId!);
                    if (el) {
                        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                        el.focus();
                    }
                }, 60);
            }
            return false;
        }

        return true;
    };

    const handleSave = (asDraft: boolean) => {
        if (asDraft) {
            // Khusus draft: tanpa validasi varian. Hanya periksa nama parfum jika belum diisi.
            if (!data.name || data.name.trim() === '') {
                clearErrors();
                setError('name', 'Nama parfum wajib diisi.');
                const el = document.getElementById('field-name');
                if (el) {
                    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    el.focus();
                }
                window.showAdminToast?.(
                    'Nama parfum wajib diisi untuk menyimpan draft.',
                    'warning',
                    'Form Belum Lengkap'
                );
                return;
            }
            clearErrors();
        } else {
            // Untuk publikasi, validasi penuh nama dan seluruh varian wajib
            if (!validateForm()) {
                return;
            }
        }

        const existingImagesToKeep: string[] = [];
        const replacedUrls: string[] = [];
        const replacedFiles: File[] = [];
        const newFilesToUpload: File[] = [];

        galleryItems.forEach((item) => {
            if (item.type === 'existing' && item.originalUrl) {
                existingImagesToKeep.push(item.originalUrl);
                if (item.isEdited && item.file) {
                    replacedUrls.push(item.originalUrl);
                    replacedFiles.push(item.file);
                }
            } else if (item.type === 'new' && item.file) {
                newFilesToUpload.push(item.file);
            }
        });

        setData('is_draft', asDraft);
        transform((prev) => ({
            ...prev,
            is_draft: asDraft,
            existing_images: existingImagesToKeep,
            images: newFilesToUpload,
            replaced_images_urls: replacedUrls,
            replaced_images_files: replacedFiles,
        }));
        post(`/manajemen-produk/${product.id}`, {
            forceFormData: true,
            onError: (backendErrors) => {
                window.showAdminToast?.(
                    'Terdapat data yang belum valid. Silakan periksa kolom yang ditandai merah.',
                    'error',
                    'Gagal Menyimpan'
                );
                scrollToFirstError(backendErrors);
            },
        });
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        handleSave(data.is_draft);
    };

    const handleDeleteProduct = () => {
        setIsDeleting(true);
        router.delete(`/manajemen-produk/${product.id}`, {
            onFinish: () => setIsDeleting(false),
        });
    };

    const totalImagesCount = galleryItems.length;

    return (
        <AdminLayout
            title={`Edit Produk: ${product.name}`}
            subtitle="Perbarui data parfum, foto galeri, serta varian ukuran dan stok."
        >
            <form onSubmit={handleSubmit} className="w-full space-y-6">
                {/* Header Actions */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <Button variant="ghost" size="sm" asChild className="p-0 hover:bg-transparent">
                        <Link href="/manajemen-produk" className="flex items-center gap-2 text-muted-foreground hover:text-foreground">
                            <ArrowLeft className="size-4" />
                            <span>Kembali ke Katalog</span>
                        </Link>
                    </Button>

                    <div className="flex flex-wrap items-center gap-2">
                        {data.is_draft ? (
                            <Button variant="outline" size="sm" disabled className="opacity-60 cursor-not-allowed">
                                <span className="text-muted-foreground text-xs">Draft (Belum Publik)</span>
                            </Button>
                        ) : (
                            <Button variant="outline" size="sm" asChild>
                                <a
                                    href={getStorefrontUrl(`/products/${product.slug}`)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="flex items-center gap-1.5"
                                >
                                    <span>Lihat di Toko</span>
                                    <ExternalLink className="size-3.5" />
                                </a>
                            </Button>
                        )}

                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setShowDeleteModal(true)}
                            className="text-destructive hover:bg-destructive/10 border-destructive/30"
                        >
                            <Trash2 className="size-3.5 mr-1" />
                            <span>Hapus</span>
                        </Button>

                        <Button
                            type="button"
                            variant="secondary"
                            size="sm"
                            disabled={processing}
                            onClick={() => handleSave(true)}
                            className="border border-border text-amber-700 dark:text-amber-400"
                        >
                            <FileEdit className="size-4 mr-1.5" />
                            <span>Simpan Draft</span>
                        </Button>

                        <Button
                            type="button"
                            size="sm"
                            disabled={processing}
                            onClick={() => handleSave(false)}
                            className="bg-[#4A070B] hover:bg-[#380508] text-white"
                        >
                            <Save className="size-4 mr-1.5" />
                            <span>{processing ? 'Menyimpan...' : 'Perbarui & Publikasikan'}</span>
                        </Button>
                    </div>
                </div>

                {/* Card 1: Informasi Produk */}
                <Card>
                    <CardHeader>
                        <CardTitle className="text-base font-semibold">1. Informasi Utama</CardTitle>
                        <CardDescription>Nama, URL slug, kategori, dan deskripsi parfum.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4 text-xs">
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            <div className="space-y-1.5">
                                <label htmlFor="field-name" className="font-medium text-foreground">
                                    Nama Parfum <span className="text-destructive">*</span>
                                </label>
                                <Input
                                    id="field-name"
                                    type="text"
                                    value={data.name}
                                    onChange={(e) => handleNameChange(e.target.value)}
                                    className={cn(
                                        "h-9",
                                        errors.name && "border-destructive focus-visible:ring-destructive/30 bg-destructive/5"
                                    )}
                                />
                                {errors.name && (
                                    <p className="text-destructive text-[11px] font-medium flex items-center gap-1 mt-1 animate-in fade-in-50">
                                        <AlertCircle className="size-3.5 shrink-0" />
                                        <span>{errors.name}</span>
                                    </p>
                                )}
                            </div>

                            <div className="space-y-1.5">
                                <label className="font-medium text-foreground">Brand</label>
                                <Select
                                    value={data.brand_id || undefined}
                                    onValueChange={(val) => setData('brand_id', val)}
                                >
                                    <SelectTrigger className="h-9 w-full text-xs">
                                        <SelectValue placeholder="Pilih Brand" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {brands.map((b) => (
                                            <SelectItem key={b.id} value={String(b.id)}>
                                                {b.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                {errors.brand_id && <p className="text-destructive text-[11px]">{errors.brand_id}</p>}
                            </div>

                            <div className="space-y-1.5">
                                <label className="font-medium text-foreground">URL Slug</label>
                                <Input
                                    type="text"
                                    value={data.slug}
                                    onChange={(e) => setData('slug', slugify(e.target.value))}
                                    className="h-9 font-mono"
                                />
                                {errors.slug && <p className="text-destructive text-[11px]">{errors.slug}</p>}
                            </div>

                            <div className="space-y-3 col-span-full p-4 rounded-xl border border-border bg-card">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <label className="font-semibold text-foreground flex items-center gap-2 text-sm">
                                            <span>Kategori Produk (Gender, Konsentrasi, Scent)</span>
                                        </label>
                                        <p className="text-[11px] text-muted-foreground mt-0.5">
                                            Pilih satu atau beberapa kategori untuk produk ini (bisa memilih gender, jenis konsentrasi, dan aroma).
                                        </p>
                                    </div>
                                    <Badge variant="outline" className="font-mono text-[11px]">
                                        {data.category_ids.length} dipilih
                                    </Badge>
                                </div>

                                {/* Section 1: Genders */}
                                {groupedCategories.genders.length > 0 && (
                                    <div className="space-y-1.5 p-3 rounded-xl bg-muted/20 border border-border/60">
                                        <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                                            Gender / Karakter Pengguna
                                        </span>
                                        <div className="flex flex-wrap gap-2 pt-1">
                                            {groupedCategories.genders.map((c) => {
                                                const isSelected = data.category_ids.includes(c.id);
                                                return (
                                                    <button
                                                        key={c.id}
                                                        type="button"
                                                        onClick={() => toggleCategory(c.id)}
                                                        className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-1.5 border ${isSelected
                                                            ? 'bg-[#4A070B] text-white border-[#4A070B] shadow-xs'
                                                            : 'bg-card hover:bg-muted text-foreground border-border/80'
                                                            }`}
                                                    >
                                                        {isSelected && <Check className="size-3.5" />}
                                                        <span>{c.name}</span>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>
                                )}

                                {/* Section 2: Concentrates */}
                                {groupedCategories.concentrates.length > 0 && (
                                    <div className="space-y-1.5 p-3 rounded-xl bg-muted/20 border border-border/60">
                                        <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                                            Konsentrasi Parfum
                                        </span>
                                        <div className="flex flex-wrap gap-2 pt-1">
                                            {groupedCategories.concentrates.map((c) => {
                                                const isSelected = data.category_ids.includes(c.id);
                                                return (
                                                    <button
                                                        key={c.id}
                                                        type="button"
                                                        onClick={() => toggleCategory(c.id)}
                                                        className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-1.5 border ${isSelected
                                                            ? 'bg-amber-700 text-white border-amber-700 shadow-xs'
                                                            : 'bg-card hover:bg-muted text-foreground border-border/80'
                                                            }`}
                                                    >
                                                        {isSelected && <Check className="size-3.5" />}
                                                        <span>{c.name}</span>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>
                                )}

                                {/* Section 3: Scents */}
                                {groupedCategories.scents.length > 0 && (
                                    <div className="space-y-1.5 p-3 rounded-xl bg-muted/20 border border-border/60">
                                        <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                                            Aroma / Scent Notes
                                        </span>
                                        <div className="flex flex-wrap gap-2 pt-1">
                                            {groupedCategories.scents.map((c) => {
                                                const isSelected = data.category_ids.includes(c.id);
                                                return (
                                                    <button
                                                        key={c.id}
                                                        type="button"
                                                        onClick={() => toggleCategory(c.id)}
                                                        className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-1.5 border ${isSelected
                                                            ? 'bg-purple-800 text-white border-purple-800 shadow-xs'
                                                            : 'bg-card hover:bg-muted text-foreground border-border/80'
                                                            }`}
                                                    >
                                                        {isSelected && <Check className="size-3.5" />}
                                                        <span>{c.name}</span>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>
                                )}

                                {/* Section 4: Others */}
                                {groupedCategories.others.length > 0 && (
                                    <div className="space-y-1.5 p-3 rounded-xl bg-muted/20 border border-border/60">
                                        <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                                            Kategori Lainnya
                                        </span>
                                        <div className="flex flex-wrap gap-2 pt-1">
                                            {groupedCategories.others.map((c) => {
                                                const isSelected = data.category_ids.includes(c.id);
                                                return (
                                                    <button
                                                        key={c.id}
                                                        type="button"
                                                        onClick={() => toggleCategory(c.id)}
                                                        className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-1.5 border ${isSelected
                                                            ? 'bg-zinc-800 text-white border-zinc-800 shadow-xs'
                                                            : 'bg-card hover:bg-muted text-foreground border-border/80'
                                                            }`}
                                                    >
                                                        {isSelected && <Check className="size-3.5" />}
                                                        <span>{c.name}</span>
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>
                                )}

                                {errors.category_ids && <p className="text-destructive text-[11px]">{errors.category_ids}</p>}
                            </div>

                            {/* Section: Tag & Highlight Produk */}
                            <div className="space-y-3 col-span-full pt-3 border-t border-border/70">
                                <div>
                                    <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                                        <span>Highlight & Label Produk (Navbar & Badge)</span>
                                    </label>
                                    <p className="text-[11px] text-muted-foreground mt-0.5">
                                        Tentukan apakah produk ini masuk ke menu koleksi khusus dan mendapatkan badge label di card produk.
                                    </p>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
                                    {/* New Arrivals */}
                                    <div
                                        onClick={() => setData('is_new_arrivals', !data.is_new_arrivals)}
                                        className={`p-3 rounded-xl border cursor-pointer transition-all flex items-start gap-3 select-none ${data.is_new_arrivals
                                            ? 'bg-[#176b62]/10 border-[#176b62]/50 dark:bg-[#176b62]/20'
                                            : 'bg-card hover:bg-muted/40 border-border/70'
                                            }`}
                                    >
                                        <input
                                            type="checkbox"
                                            checked={data.is_new_arrivals}
                                            onChange={(e) => setData('is_new_arrivals', e.target.checked)}
                                            className="mt-0.5 rounded text-[#176b62] focus:ring-[#176b62]"
                                        />
                                        <div className="space-y-1">
                                            <div className="flex items-center gap-1.5">
                                                <span className="font-semibold text-xs text-foreground">New Arrivals</span>
                                                <Badge className="text-[9px] bg-[#176b62] hover:bg-[#176b62] text-white border-0 py-0 h-4 font-medium">
                                                    Baru
                                                </Badge>
                                            </div>
                                            <p className="text-[10px] text-muted-foreground leading-snug">
                                                Tampil di menu NEW ARRIVALS & tampilkan badge Baru pada foto produk.
                                            </p>
                                        </div>
                                    </div>

                                    {/* Best Sellers */}
                                    <div
                                        onClick={() => setData('is_best_sellers', !data.is_best_sellers)}
                                        className={`p-3 rounded-xl border cursor-pointer transition-all flex items-start gap-3 select-none ${data.is_best_sellers
                                            ? 'bg-[#c29a4a]/10 border-[#c29a4a]/50 dark:bg-[#c29a4a]/20'
                                            : 'bg-card hover:bg-muted/40 border-border/70'
                                            }`}
                                    >
                                        <input
                                            type="checkbox"
                                            checked={data.is_best_sellers}
                                            onChange={(e) => setData('is_best_sellers', e.target.checked)}
                                            className="mt-0.5 rounded text-[#c29a4a] focus:ring-[#c29a4a]"
                                        />
                                        <div className="space-y-1">
                                            <div className="flex items-center gap-1.5">
                                                <span className="font-semibold text-xs text-foreground">Best Sellers</span>
                                                <Badge className="text-[9px] bg-[#c29a4a] hover:bg-[#c29a4a] text-white font-medium border-0 py-0 h-4">
                                                    Terlaris
                                                </Badge>
                                            </div>
                                            <p className="text-[10px] text-muted-foreground leading-snug">
                                                Tampil di menu BEST SELLERS & tampilkan badge Terlaris pada foto produk.
                                            </p>
                                        </div>
                                    </div>

                                    {/* Special Offers */}
                                    <div
                                        onClick={() => setData('is_special_offers', !data.is_special_offers)}
                                        className={`p-3 rounded-xl border cursor-pointer transition-all flex items-start gap-3 select-none ${data.is_special_offers
                                            ? 'bg-[#8c263e]/10 border-[#8c263e]/40 dark:bg-[#8c263e]/20'
                                            : 'bg-card hover:bg-muted/40 border-border/70'
                                            }`}
                                    >
                                        <input
                                            type="checkbox"
                                            checked={data.is_special_offers}
                                            onChange={(e) => setData('is_special_offers', e.target.checked)}
                                            className="mt-0.5 rounded text-[#8c263e] focus:ring-[#8c263e]"
                                        />
                                        <div className="space-y-1">
                                            <div className="flex items-center gap-1.5">
                                                <span className="font-semibold text-xs text-foreground">Special Offers</span>
                                                <Badge className="text-[9px] bg-[#8c263e] hover:bg-[#8c263e] text-white border-0 py-0 h-4 font-medium">
                                                    Spesial
                                                </Badge>
                                            </div>
                                            <p className="text-[10px] text-muted-foreground leading-snug">
                                                Tampil di menu SPECIAL OFFERS & tampilkan badge Spesial pada foto produk.
                                            </p>
                                        </div>
                                    </div>

                                    {/* Buy 1 Get 1 */}
                                    <div
                                        onClick={() => setData('is_bogo', !data.is_bogo)}
                                        className={`p-3 rounded-xl border cursor-pointer transition-all flex items-start gap-3 select-none ${data.is_bogo
                                            ? 'bg-[#4A070B]/10 border-[#4A070B]/50 dark:bg-[#E8D0BA]/15'
                                            : 'bg-card hover:bg-muted/40 border-border/70'
                                            }`}
                                    >
                                        <input
                                            type="checkbox"
                                            checked={data.is_bogo}
                                            onChange={(e) => setData('is_bogo', e.target.checked)}
                                            className="mt-0.5 rounded text-[#4A070B] focus:ring-[#4A070B]"
                                        />
                                        <div className="space-y-1">
                                            <div className="flex items-center gap-1.5">
                                                <span className="font-semibold text-xs text-foreground">Buy 1 Get 1</span>
                                                <Badge className="text-[9px] bg-yellow-400 hover:bg-yellow-400 text-neutral-950 border-0 py-0 h-4 font-medium">
                                                    BOGO
                                                </Badge>
                                            </div>
                                            <p className="text-[10px] text-muted-foreground leading-snug">
                                                Otomatis beli 1 gratis 1 di keranjang &amp; checkout, serta tampil di Special Offers.
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className="col-span-full pt-2 border-t border-border">
                                <Tabs defaultValue="id" className="w-full">
                                    <div className="flex items-center justify-between mb-3">
                                        <label className="font-medium text-foreground">Deskripsi Parfum</label>
                                        <TabsList className="grid grid-cols-2 w-56 h-8">
                                            <TabsTrigger value="id" className="flex items-center gap-1.5 text-xs">
                                                <span className="text-sm">🇮🇩</span>
                                                <span>Indonesia</span>
                                            </TabsTrigger>
                                            <TabsTrigger value="en" className="flex items-center gap-1.5 text-xs">
                                                <span className="text-sm">🇬🇧</span>
                                                <span>English</span>
                                            </TabsTrigger>
                                        </TabsList>
                                    </div>

                                    <TabsContent value="id" className="space-y-1.5 mt-0">
                                        <TextEditor
                                            value={data.description}
                                            onChange={(val) => setData('description', val)}
                                            placeholder="Penjelasan aroma, piramida notes wewangian, dan karakter parfum dalam Bahasa Indonesia..."
                                            error={errors.description}
                                            minHeight="220px"
                                        />
                                        {errors.description && <p className="text-destructive text-[11px]">{errors.description}</p>}
                                    </TabsContent>

                                    <TabsContent value="en" className="space-y-1.5 mt-0">
                                        <TextEditor
                                            value={data.description_en}
                                            onChange={(val) => setData('description_en', val)}
                                            placeholder="Fragrance notes pyramid, olfactory character, and inspiration in English..."
                                            error={errors.description_en}
                                            minHeight="220px"
                                        />
                                        {errors.description_en && <p className="text-destructive text-[11px]">{errors.description_en}</p>}
                                    </TabsContent>
                                </Tabs>
                            </div>
                        </div>
                    </CardContent>
                </Card>

                {/* Card 2: Galeri Foto */}
                <Card>
                    <CardHeader className="pb-3">
                        <CardTitle className="text-base font-semibold">2. Galeri Foto Produk</CardTitle>
                        <CardDescription>Upload file foto botol parfum (JPG, PNG, WEBP). Foto pertama akan menjadi foto utama produk.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <input
                            ref={fileInputRef}
                            type="file"
                            multiple
                            accept="image/*"
                            className="hidden"
                            onChange={(e) => handleFilesSelected(e.target.files)}
                        />
                        {totalImagesCount === 0 ? (
                            <div
                                onDragOver={handleDragOver}
                                onDragLeave={handleDragLeave}
                                onDrop={handleDrop}
                                onClick={() => fileInputRef.current?.click()}
                                className={`border-2 border-dashed rounded-xl p-8 text-center flex flex-col items-center justify-center cursor-pointer transition-all ${isDragging
                                    ? 'border-primary bg-primary/5 scale-[0.99]'
                                    : 'border-muted-foreground/25 hover:border-primary/50 bg-muted/10 hover:bg-muted/20'
                                    }`}
                            >
                                <div className="size-12 rounded-full bg-primary/10 text-primary flex items-center justify-center mb-3">
                                    <Upload className="size-6" />
                                </div>
                                <div className="text-sm font-semibold text-foreground">
                                    Klik atau seret foto ke sini untuk upload
                                </div>
                                <div className="text-xs text-muted-foreground mt-1">
                                    Bisa memilih atau seret beberapa file foto sekaligus (JPG, PNG, WEBP)
                                </div>
                            </div>
                        ) : (
                            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
                                {galleryItems.map((item, idx) => (
                                    <div
                                        key={item.id}
                                        className={cn(
                                            "group relative rounded-lg border bg-muted overflow-hidden aspect-square flex items-center justify-center transition-all",
                                            item.isEdited
                                                ? "border-amber-500/60 ring-1 ring-amber-500/30"
                                                : item.type === 'new'
                                                ? "border-primary/40 ring-1 ring-primary/20"
                                                : "border-border"
                                        )}
                                    >
                                        <img
                                            src={item.previewUrl}
                                            alt={item.name || `Foto ${idx + 1}`}
                                            className="w-full h-full object-cover"
                                        />

                                        {/* Badges Container (Top-Left) */}
                                        <div className="absolute top-2 left-2 flex flex-col gap-1 items-start pointer-events-none z-10">
                                            {idx === 0 && (
                                                <Badge className="text-[10px] bg-primary text-primary-foreground font-semibold shadow-xs">
                                                    Utama
                                                </Badge>
                                            )}
                                            {item.isEdited && (
                                                <Badge className="text-[10px] bg-amber-600 hover:bg-amber-600 text-white font-semibold shadow-xs">
                                                    Diedit
                                                </Badge>
                                            )}
                                        </div>

                                        {/* Action Buttons (Top-Right) */}
                                        <div className="absolute top-2 right-2 flex items-center gap-1 z-10">
                                            <Button
                                                type="button"
                                                variant="secondary"
                                                size="icon"
                                                onClick={() => setEditingIndex(idx)}
                                                className="size-7 bg-white/90 dark:bg-zinc-800/90 hover:bg-white text-foreground shadow-sm"
                                                title="Sesuaikan ukuran & posisi foto (Crop / Grid)"
                                            >
                                                <Crop className="size-3.5 text-[#4A070B] dark:text-[#E8D0BA]" />
                                            </Button>
                                            <Button
                                                type="button"
                                                variant="destructive"
                                                size="icon"
                                                onClick={() => handleRemoveItem(idx)}
                                                className="size-7 opacity-90 hover:opacity-100 shadow-sm"
                                                title="Hapus foto ini"
                                            >
                                                <Trash2 className="size-3.5" />
                                            </Button>
                                        </div>

                                        {/* Bottom Label */}
                                        <div className="absolute bottom-0 inset-x-0 bg-black/60 text-[10px] text-white px-2 py-1 truncate">
                                            {item.name || (item.type === 'existing' ? `Tersimpan #${idx + 1}` : 'Foto baru')}
                                        </div>
                                    </div>
                                ))}

                                <button
                                    type="button"
                                    onDragOver={handleDragOver}
                                    onDragLeave={handleDragLeave}
                                    onDrop={handleDrop}
                                    onClick={() => fileInputRef.current?.click()}
                                    className={`border-2 border-dashed rounded-lg flex flex-col items-center justify-center aspect-square transition-all cursor-pointer ${isDragging
                                        ? 'border-primary bg-primary/10 text-primary scale-95'
                                        : 'border-muted-foreground/25 hover:border-primary/50 text-muted-foreground hover:text-foreground bg-muted/10 hover:bg-muted/20'
                                        }`}
                                >
                                    <Plus className="size-6 mb-1" />
                                    <span className="text-xs font-medium">Tambah Foto</span>
                                </button>
                            </div>
                        )}
                        {errors.images && <p className="text-destructive text-xs">{errors.images}</p>}
                        {errors.existing_images && <p className="text-destructive text-xs">{errors.existing_images}</p>}
                    </CardContent>
                </Card>

                {/* Card 3: Varian Ukuran & Stok */}
                <Card id="card-variants">
                    <CardHeader className="flex flex-row items-center justify-between pb-3">
                        <div>
                            <CardTitle className="text-base font-semibold">3. Varian Ukuran &amp; Stok</CardTitle>
                            <CardDescription>Atur volume, harga jual, diskon, harga diskon, dan stok tiap varian.</CardDescription>
                        </div>
                        <Button type="button" variant="outline" size="sm" onClick={handleAddVariant} className="h-8">
                            <Plus className="size-3.5 mr-1" />
                            <span>Tambah Varian</span>
                        </Button>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        {errors.variants && (
                            <div className="p-3 rounded-lg border border-destructive/30 bg-destructive/5 text-destructive text-xs font-medium flex items-center gap-2 animate-in fade-in-50">
                                <AlertCircle className="size-4 shrink-0" />
                                <span>{errors.variants}</span>
                            </div>
                        )}

                        <div className="space-y-3">
                            {data.variants.map((variant, idx) => {
                                const nameErr = getNestedError(`variants.${idx}.name`);
                                const volumeErr = getNestedError(`variants.${idx}.volume`);
                                const priceErr = getNestedError(`variants.${idx}.price`);
                                const stockErr = getNestedError(`variants.${idx}.stock`);

                                return (
                                    <div key={idx} className="rounded-lg border p-3.5 space-y-3 bg-muted/20">
                                        <div className="flex items-center justify-between">
                                            <span className="text-xs font-semibold">
                                                Varian #{idx + 1}{variant.name ? ` - ${variant.name}` : ''}{variant.volume ? ` (${variant.volume}ml)` : ''} {variant.id ? `(ID: ${variant.id})` : '(Varian Baru)'}
                                            </span>
                                            {data.variants.length > 1 && (
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="sm"
                                                    onClick={() => handleRemoveVariant(idx)}
                                                    className="h-7 text-xs text-destructive hover:bg-destructive/10"
                                                >
                                                    <Trash2 className="size-3.5 mr-1" />
                                                    <span>Hapus</span>
                                                </Button>
                                            )}
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                                            <div className="space-y-1 lg:col-span-2">
                                                <label htmlFor={`field-variant-${idx}-name`} className="font-medium text-foreground">
                                                    Label Varian <span className="text-destructive">*</span>
                                                </label>
                                                <Input
                                                    id={`field-variant-${idx}-name`}
                                                    type="text"
                                                    placeholder="cth: Varian Oren, 50ml Reguler, dll"
                                                    value={variant.name}
                                                    onChange={(e) => handleVariantChange(idx, 'name', e.target.value)}
                                                    className={cn(
                                                        "h-8 text-xs",
                                                        nameErr && "border-destructive focus-visible:ring-destructive/30 bg-destructive/5"
                                                    )}
                                                />
                                                {nameErr && (
                                                    <p className="text-destructive text-[11px] font-medium flex items-center gap-1 mt-1 animate-in fade-in-50">
                                                        <AlertCircle className="size-3.5 shrink-0" />
                                                        <span>{nameErr}</span>
                                                    </p>
                                                )}
                                            </div>

                                            <div className="space-y-1">
                                                <label htmlFor={`field-variant-${idx}-volume`} className="font-medium text-foreground">
                                                    Volume (ml) <span className="text-destructive">*</span>
                                                </label>
                                                <Input
                                                    id={`field-variant-${idx}-volume`}
                                                    type="number"
                                                    min={1}
                                                    placeholder="cth: 50, 100"
                                                    value={variant.volume}
                                                    onChange={(e) => handleVariantChange(idx, 'volume', e.target.value)}
                                                    className={cn(
                                                        "h-8 text-xs font-medium",
                                                        volumeErr && "border-destructive focus-visible:ring-destructive/30 bg-destructive/5"
                                                    )}
                                                />
                                                {volumeErr && (
                                                    <p className="text-destructive text-[11px] font-medium flex items-center gap-1 mt-1 animate-in fade-in-50">
                                                        <AlertCircle className="size-3.5 shrink-0" />
                                                        <span>{volumeErr}</span>
                                                    </p>
                                                )}
                                            </div>

                                            <div className="space-y-1">
                                                <label className="font-medium text-foreground">SKU</label>
                                                <Input
                                                    type="text"
                                                    placeholder="cth: SKU-001 (opsional)"
                                                    value={variant.sku}
                                                    onChange={(e) => handleVariantChange(idx, 'sku', e.target.value)}
                                                    className="h-8 text-xs font-mono"
                                                />
                                            </div>

                                            <div className="space-y-1">
                                                <label htmlFor={`field-variant-${idx}-price`} className="font-medium text-foreground">
                                                    Harga Jual (Rp) <span className="text-destructive">*</span>
                                                </label>
                                                <Input
                                                    id={`field-variant-${idx}-price`}
                                                    type="text"
                                                    inputMode="numeric"
                                                    placeholder="cth: 1.500.000"
                                                    value={variant.price !== '' && variant.price !== null && variant.price !== undefined ? Number(variant.price).toLocaleString('id-ID') : ''}
                                                    onChange={(e) => handleVariantChange(idx, 'price', e.target.value.replace(/[^\d]/g, ''))}
                                                    className={cn(
                                                        "h-8 text-xs font-semibold",
                                                        priceErr && "border-destructive focus-visible:ring-destructive/30 bg-destructive/5"
                                                    )}
                                                />
                                                {priceErr && (
                                                    <p className="text-destructive text-[11px] font-medium flex items-center gap-1 mt-1 animate-in fade-in-50">
                                                        <AlertCircle className="size-3.5 shrink-0" />
                                                        <span>{priceErr}</span>
                                                    </p>
                                                )}
                                            </div>

                                            <div className="space-y-1">
                                                <label className="font-medium text-foreground">Diskon (%)</label>
                                                <Input
                                                    type="number"
                                                    min={0}
                                                    max={100}
                                                    placeholder="cth: 15"
                                                    value={variant.discount_percent}
                                                    onChange={(e) => handleVariantChange(idx, 'discount_percent', e.target.value)}
                                                    className="h-8 text-xs"
                                                />
                                            </div>

                                            <div className="space-y-1">
                                                <label className="font-medium text-foreground">Harga Diskon (Rp)</label>
                                                <Input
                                                    type="text"
                                                    inputMode="numeric"
                                                    placeholder="cth: 1.275.000 (otomatis)"
                                                    value={variant.discount_price !== '' && variant.discount_price !== null && variant.discount_price !== undefined ? Number(variant.discount_price).toLocaleString('id-ID') : ''}
                                                    onChange={(e) => handleVariantChange(idx, 'discount_price', e.target.value.replace(/[^\d]/g, ''))}
                                                    className="h-8 text-xs font-medium text-emerald-600 dark:text-emerald-400"
                                                />
                                            </div>

                                            <div className="space-y-1">
                                                <label htmlFor={`field-variant-${idx}-stock`} className="font-medium text-foreground">
                                                    Stok Unit <span className="text-destructive">*</span>
                                                </label>
                                                <Input
                                                    id={`field-variant-${idx}-stock`}
                                                    type="number"
                                                    min={0}
                                                    placeholder="cth: 20"
                                                    value={variant.stock}
                                                    onChange={(e) => handleVariantChange(idx, 'stock', e.target.value)}
                                                    className={cn(
                                                        "h-8 text-xs font-semibold",
                                                        stockErr && "border-destructive focus-visible:ring-destructive/30 bg-destructive/5"
                                                    )}
                                                />
                                                {stockErr && (
                                                    <p className="text-destructive text-[11px] font-medium flex items-center gap-1 mt-1 animate-in fade-in-50">
                                                        <AlertCircle className="size-3.5 shrink-0" />
                                                        <span>{stockErr}</span>
                                                    </p>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </CardContent>
                </Card>

                {/* Bottom Actions */}
                <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                    <Button variant="outline" size="sm" asChild>
                        <Link href="/manajemen-produk">Batal</Link>
                    </Button>
                    <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        disabled={processing}
                        onClick={() => handleSave(true)}
                        className="border border-border text-amber-700 dark:text-amber-400"
                    >
                        <FileEdit className="size-4 mr-1.5" />
                        <span>Simpan Draft</span>
                    </Button>
                    <Button
                        type="button"
                        size="sm"
                        disabled={processing}
                        onClick={() => handleSave(false)}
                        className="bg-[#4A070B] hover:bg-[#380508] text-white"
                    >
                        <Save className="size-4 mr-1.5" />
                        <span>{processing ? 'Menyimpan...' : 'Perbarui & Publikasikan'}</span>
                    </Button>
                </div>
            </form>

            {/* Delete Modal */}
            {showDeleteModal && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
                    onClick={() => setShowDeleteModal(false)}
                >
                    <Card
                        className="max-w-sm w-full p-6 space-y-4 shadow-xl"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="size-10 rounded-full bg-destructive/10 text-destructive flex items-center justify-center mx-auto">
                            <Trash2 className="size-5" />
                        </div>

                        <div className="text-center space-y-1.5">
                            <h3 className="font-semibold text-sm text-foreground">
                                Hapus Produk Ini?
                            </h3>
                            <p className="text-xs text-muted-foreground leading-relaxed">
                                Apakah Anda yakin ingin menghapus <span className="font-medium text-foreground">"{product.name}"</span>? Seluruh varian dan foto galeri akan dihapus permanen.
                            </p>
                        </div>

                        <div className="flex items-center justify-center gap-2 pt-2">
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => setShowDeleteModal(false)}
                            >
                                Batal
                            </Button>
                            <Button
                                type="button"
                                variant="destructive"
                                size="sm"
                                disabled={isDeleting}
                                onClick={handleDeleteProduct}
                            >
                                {isDeleting ? 'Menghapus...' : 'Ya, Hapus'}
                            </Button>
                        </div>
                    </Card>
                </div>
            )}

            {editingIndex !== null && galleryItems[editingIndex] && (
                <ProductImageEditorModal
                    open={editingIndex !== null}
                    imageUrl={galleryItems[editingIndex].previewUrl}
                    imageName={galleryItems[editingIndex].name || galleryItems[editingIndex].file?.name || 'product-image.jpg'}
                    onClose={() => setEditingIndex(null)}
                    onSave={handleSaveEditedImage}
                />
            )}
        </AdminLayout>
    );
}
