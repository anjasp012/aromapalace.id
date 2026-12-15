import React, { useState, useRef } from 'react';
import { Link, useForm } from '@inertiajs/react';
import {
    ArrowLeft,
    Save,
    Image as ImageIcon,
    Upload,
    SlidersHorizontal,
    Trash2,
    Link as LinkIcon,
    LayoutTemplate,
    Layers,
    Sparkles,
    AlertCircle,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { isVideoUrl, isGifUrl } from '@/lib/utils';

export interface UnifiedBannerRecord {
    id?: number;
    subtitle?: string | null;
    subtitle_en?: string | null;
    title: string;
    title_en?: string | null;
    description?: string | null;
    description_en?: string | null;
    button_text?: string | null;
    button_text_en?: string | null;
    button_link?: string | null;
    secondary_button_text?: string | null;
    secondary_button_text_en?: string | null;
    secondary_button_link?: string | null;
    image?: string | null;
    is_active: boolean;
    is_banner: boolean;
    is_slider: boolean;
    is_popup: boolean;
}

export interface ExistingBannerSlotInfo {
    id: number;
    title: string;
}

interface BannerFormProps {
    mode: 'create' | 'edit';
    banner?: UnifiedBannerRecord;
    existingBannerItem?: ExistingBannerSlotInfo | null;
    defaultType?: 'banner' | 'slider' | 'popup';
}

export default function BannerForm({
    mode,
    banner,
    existingBannerItem = null,
    defaultType = 'slider',
}: BannerFormProps) {
    const isEdit = mode === 'edit' && Boolean(banner?.id);
    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const [previewUrl, setPreviewUrl] = useState<string | null>(banner?.image || null);
    const [isMediaVideo, setIsMediaVideo] = useState<boolean>(() => isVideoUrl(banner?.image || ''));
    const [isDragging, setIsDragging] = useState(false);

    const { data, setData, post, processing, errors, setError, clearErrors } = useForm<{
        _method?: string;
        subtitle: string;
        subtitle_en: string;
        title: string;
        title_en: string;
        description: string;
        description_en: string;
        button_text: string;
        button_text_en: string;
        button_link: string;
        secondary_button_text: string;
        secondary_button_text_en: string;
        secondary_button_link: string;
        image: File | null;
        is_active: boolean;
        is_banner: boolean;
        is_slider: boolean;
        is_popup: boolean;
    }>({
        ...(isEdit ? { _method: 'put' } : {}),
        subtitle: banner?.subtitle || '',
        subtitle_en: banner?.subtitle_en || '',
        title: banner?.title || '',
        title_en: banner?.title_en || '',
        description: banner?.description || '',
        description_en: banner?.description_en || '',
        button_text: banner?.button_text || '',
        button_text_en: banner?.button_text_en || '',
        button_link: banner?.button_link || '/products',
        secondary_button_text: banner?.secondary_button_text || '',
        secondary_button_text_en: banner?.secondary_button_text_en || '',
        secondary_button_link: banner?.secondary_button_link || '',
        image: null,
        is_active: banner ? Boolean(banner.is_active) : true,
        is_banner: banner ? Boolean(banner.is_banner) : defaultType === 'banner',
        is_slider: banner ? Boolean(banner.is_slider) : defaultType === 'slider',
        is_popup: banner ? Boolean(banner.is_popup) : defaultType === 'popup',
    });

    const isBannerSlotTaken = Boolean(existingBannerItem) && !data.is_banner;
    const isPopupOnly = data.is_popup && !data.is_banner && !data.is_slider;
    const showsContentSection = data.is_banner || data.is_slider;

    const handleFile = (file: File) => {
        const isVideo = file.type.startsWith('video/') || /\.(mp4|webm|ogg|mov|m4v)$/i.test(file.name);
        const isImg = file.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|svg|avif)$/i.test(file.name);

        if (!isVideo && !isImg) {
            alert('⚠️ Format Berkas Tidak Didukung!\n\nSilakan pilih berkas media yang valid: Foto/GIF (JPG, PNG, WEBP, GIF, SVG) atau Video (MP4, WEBM, MOV).');
            if (fileInputRef.current) fileInputRef.current.value = '';
            return;
        }

        const maxMB = isVideo ? 50 : 10;
        const typeLabel = isVideo ? 'video' : 'foto';
        const fileSizeMB = file.size / (1024 * 1024);
        if (fileSizeMB > maxMB) {
            alert(`⚠️ Ukuran Berkas Terlalu Besar!\n\nUkuran file: ${fileSizeMB.toFixed(2)} MB\nBatas maksimal ukuran ${typeLabel} adalah ${maxMB} MB.\n\nSilakan pilih berkas yang lebih kecil atau lakukan kompresi terlebih dahulu.`);
            setError('image', `Ukuran ${typeLabel} terlalu besar (${fileSizeMB.toFixed(2)} MB). Maksimal ukuran file adalah ${maxMB} MB.`);
            if (fileInputRef.current) fileInputRef.current.value = '';
            return;
        }

        clearErrors('image');
        setData('image', file);
        setPreviewUrl(URL.createObjectURL(file));
        setIsMediaVideo(isVideo);
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            handleFile(file);
        }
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
        const file = e.dataTransfer.files?.[0];
        if (file) {
            handleFile(file);
        }
    };

    const handleRemoveOrResetImage = () => {
        if (isEdit && banner?.image) {
            setData('image', null);
            setPreviewUrl(banner.image);
            setIsMediaVideo(isVideoUrl(banner.image));
        } else {
            setData('image', null);
            setPreviewUrl(null);
            setIsMediaVideo(false);
        }
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    };

    const handleTogglePlacement = (field: 'is_banner' | 'is_slider' | 'is_popup', checked: boolean) => {
        clearErrors('is_banner');
        setData(field, checked);
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();

        if (!data.is_banner && !data.is_slider && !data.is_popup) {
            setError('is_banner', 'Pilih minimal satu penempatan tampilan (Banner, Slider, atau Popup).');
            document.getElementById('placement-section')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            return;
        }

        if (!data.image && !previewUrl) {
            setError('image', 'Media promosi (gambar, animasi GIF, atau video) wajib diunggah.');
            document.getElementById('media-dropzone')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            return;
        }

        const targetUrl = isEdit ? `/manajemen-banner/${banner!.id}` : '/manajemen-banner';
        post(targetUrl, {
            forceFormData: true,
        });
    };

    return (
        <form onSubmit={handleSubmit} className="w-full space-y-6 pb-10">
            {/* Header Actions */}
            <div className="flex items-center justify-between gap-3">
                <Button variant="ghost" size="sm" asChild className="p-0 hover:bg-transparent">
                    <Link
                        href="/manajemen-banner"
                        className="flex items-center gap-2 text-muted-foreground hover:text-foreground"
                    >
                        <ArrowLeft className="size-4" />
                        <span>Kembali ke Daftar Banner &amp; Slider</span>
                    </Link>
                </Button>

                <div className="flex items-center gap-2">
                    <Button variant="outline" size="sm" asChild>
                        <Link href="/manajemen-banner">Batal</Link>
                    </Button>
                    <Button type="submit" size="sm" disabled={processing} className="cursor-pointer bg-[#4A070B] hover:bg-[#360407] text-white">
                        <Save className="size-4 mr-1.5" />
                        <span>{processing ? 'Menyimpan...' : isEdit ? 'Simpan Perubahan' : 'Simpan Promosi'}</span>
                    </Button>
                </div>
            </div>

            {/* BAGIAN 1: JENIS PENEMPATAN & STATUS */}
            <Card id="placement-section" className={errors.is_banner ? 'border-destructive' : ''}>
                <CardHeader>
                    <div className="flex items-center gap-2.5">
                        <span className="size-6 rounded-full bg-[#4A070B] text-white text-xs font-bold flex items-center justify-center shrink-0">
                            1
                        </span>
                        <div>
                            <CardTitle className="text-base flex items-center gap-2">
                                <Layers className="size-4 text-primary" />
                                <span>Jenis &amp; Penempatan Tampilan</span>
                                <span className="text-destructive font-bold text-xs">* (Centang minimal 1)</span>
                            </CardTitle>
                            <CardDescription>
                                Pilih kategori penempatan. <strong>Banner</strong> maksimal 1 item, sedangkan <strong>Slider</strong> dan <strong>Popup</strong> dapat lebih dari 1 item.
                            </CardDescription>
                        </div>
                    </div>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        {/* Checkbox: Banner (Max 1) */}
                        <label
                            className={`relative flex items-start gap-3 p-4 rounded-xl border transition-all select-none ${
                                isBannerSlotTaken
                                    ? 'border-border/60 bg-muted/40 opacity-70 cursor-not-allowed'
                                    : data.is_banner
                                        ? 'border-[#4A070B] bg-[#4A070B]/5 dark:bg-[#4A070B]/20 cursor-pointer shadow-xs'
                                        : 'border-border hover:border-primary/50 hover:bg-muted/30 cursor-pointer'
                            }`}
                        >
                            <input
                                type="checkbox"
                                checked={data.is_banner}
                                disabled={isBannerSlotTaken}
                                onChange={(e) => handleTogglePlacement('is_banner', e.target.checked)}
                                className="size-4 mt-0.5 rounded border-gray-300 text-[#4A070B] focus:ring-[#4A070B]"
                            />
                            <div className="space-y-1 flex-1">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
                                        <LayoutTemplate className="size-3.5 text-[#4A070B] dark:text-[#E8D0BA]" />
                                        <span>Banner</span>
                                    </span>
                                    <Badge variant="outline" className="text-[10px] py-0 px-1.5 h-4 border-amber-500/40 text-amber-700 dark:text-amber-300">
                                        Maks. 1
                                    </Badge>
                                </div>
                                <p className="text-[11px] text-muted-foreground leading-relaxed">
                                    Mid-banner eksklusif di bagian tengah halaman beranda.
                                </p>
                            </div>
                        </label>

                        {/* Checkbox: Slider (> 1 allowed) */}
                        <label
                            className={`relative flex items-start gap-3 p-4 rounded-xl border transition-all cursor-pointer select-none ${
                                data.is_slider
                                    ? 'border-[#4A070B] bg-[#4A070B]/5 dark:bg-[#4A070B]/20 shadow-xs'
                                    : 'border-border hover:border-primary/50 hover:bg-muted/30'
                            }`}
                        >
                            <input
                                type="checkbox"
                                checked={data.is_slider}
                                onChange={(e) => handleTogglePlacement('is_slider', e.target.checked)}
                                className="size-4 mt-0.5 rounded border-gray-300 text-[#4A070B] focus:ring-[#4A070B]"
                            />
                            <div className="space-y-1 flex-1">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
                                        <SlidersHorizontal className="size-3.5 text-sky-600 dark:text-sky-400" />
                                        <span>Slider</span>
                                    </span>
                                    <Badge variant="outline" className="text-[10px] py-0 px-1.5 h-4 border-sky-500/40 text-sky-700 dark:text-sky-300">
                                        Boleh &gt; 1
                                    </Badge>
                                </div>
                                <p className="text-[11px] text-muted-foreground leading-relaxed">
                                    Hero carousel utama pada bagian paling atas beranda.
                                </p>
                            </div>
                        </label>

                        {/* Checkbox: Popup (> 1 allowed) */}
                        <label
                            className={`relative flex items-start gap-3 p-4 rounded-xl border transition-all cursor-pointer select-none ${
                                data.is_popup
                                    ? 'border-[#4A070B] bg-[#4A070B]/5 dark:bg-[#4A070B]/20 shadow-xs'
                                    : 'border-border hover:border-primary/50 hover:bg-muted/30'
                            }`}
                        >
                            <input
                                type="checkbox"
                                checked={data.is_popup}
                                onChange={(e) => handleTogglePlacement('is_popup', e.target.checked)}
                                className="size-4 mt-0.5 rounded border-gray-300 text-[#4A070B] focus:ring-[#4A070B]"
                            />
                            <div className="space-y-1 flex-1">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
                                        <Sparkles className="size-3.5 text-emerald-600 dark:text-emerald-400" />
                                        <span>Popup</span>
                                    </span>
                                    <Badge variant="outline" className="text-[10px] py-0 px-1.5 h-4 border-emerald-500/40 text-emerald-700 dark:text-emerald-300">
                                        Boleh &gt; 1
                                    </Badge>
                                </div>
                                <p className="text-[11px] text-muted-foreground leading-relaxed">
                                    Popup gambar ukuran asli + 1 tautan saat beranda dibuka.
                                </p>
                            </div>
                        </label>
                    </div>

                    {existingBannerItem && !data.is_banner && (
                        <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/20 text-xs text-amber-800 dark:text-amber-300 flex items-center gap-2">
                            <AlertCircle className="size-4 shrink-0" />
                            <span>
                                Slot <strong>Banner</strong> sedang dipakai oleh <strong>&ldquo;{existingBannerItem.title}&rdquo;</strong>. Hapus centang Banner pada item tersebut jika ingin memindahkannya ke item ini.
                            </span>
                        </div>
                    )}

                    {errors.is_banner && (
                        <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-xs text-destructive font-medium flex items-center gap-2">
                            <AlertCircle className="size-4 shrink-0" />
                            <span>{errors.is_banner}</span>
                        </div>
                    )}

                    <div className="pt-3 border-t flex items-center gap-2.5">
                        <input
                            id="is_active"
                            type="checkbox"
                            checked={data.is_active}
                            onChange={(e) => setData('is_active', e.target.checked)}
                            className="size-4 rounded border-border text-[#4A070B] focus:ring-[#4A070B]"
                        />
                        <label htmlFor="is_active" className="text-xs font-semibold text-foreground cursor-pointer">
                            Aktifkan promosi ini agar tampil di beranda storefront
                        </label>
                    </div>
                </CardContent>
            </Card>

            {/* BAGIAN 2: MEDIA & TAUTAN UTAMA (Dipakai semua jenis: Banner, Slider, dan Popup) */}
            <Card>
                <CardHeader>
                    <div className="flex items-center gap-2.5">
                        <span className="size-6 rounded-full bg-[#4A070B] text-white text-xs font-bold flex items-center justify-center shrink-0">
                            2
                        </span>
                        <div>
                            <CardTitle className="text-base flex items-center gap-2">
                                <ImageIcon className="size-4 text-primary" />
                                <span>{isPopupOnly ? 'Gambar & Tautan Popup' : 'Media & Tautan Utama'}</span>
                                {!isEdit && <span className="text-destructive font-bold text-xs">* (Wajib)</span>}
                            </CardTitle>
                            <CardDescription>
                                {isPopupOnly
                                    ? 'Popup hanya menampilkan media gambar/video sesuai ukuran aslinya dan 1 tautan saat diklik.'
                                    : 'Unggah media gambar/GIF/video dan masukkan tautan tujuan utama.'}
                            </CardDescription>
                        </div>
                    </div>
                </CardHeader>
                <CardContent className="space-y-5">
                    <div className="space-y-3">
                        <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml,image/avif,video/mp4,video/webm,video/ogg,video/quicktime"
                            className="hidden"
                            onChange={handleFileChange}
                            onClick={(e) => e.stopPropagation()}
                        />
                        <div
                            id="media-dropzone"
                            onDragOver={handleDragOver}
                            onDragLeave={handleDragLeave}
                            onDrop={handleDrop}
                            onClick={() => fileInputRef.current?.click()}
                            className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all ${errors.image
                                ? 'border-destructive bg-destructive/5 ring-2 ring-destructive/20'
                                : isDragging
                                    ? 'border-primary bg-primary/5 scale-[0.99]'
                                    : 'border-border hover:border-primary/60 hover:bg-muted/40'
                                }`}
                        >
                            <div className="flex flex-col items-center justify-center gap-2">
                                <div
                                    className={`size-12 rounded-full flex items-center justify-center ${errors.image
                                        ? 'bg-destructive/10 text-destructive'
                                        : 'bg-primary/10 text-primary'
                                        }`}
                                >
                                    <Upload className="size-6" />
                                </div>
                                <div className="text-sm font-semibold text-foreground">
                                    {previewUrl ? 'Klik atau seret berkas untuk mengganti media' : 'Klik untuk memilih atau seret berkas media ke sini'}
                                </div>
                                <p className="text-xs text-muted-foreground">
                                    Mendukung Foto (JPG, PNG, WEBP, GIF Maks. 10MB) &amp; Video (MP4, WEBM, MOV Maks. 50MB)
                                </p>
                            </div>
                        </div>

                        {errors.image && (
                            <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-xs text-destructive font-medium flex items-center gap-2">
                                <span>⚠️ {errors.image}</span>
                            </div>
                        )}

                        {previewUrl && (
                            <div className="relative mt-4 rounded-xl overflow-hidden border bg-muted group max-w-xl mx-auto shadow-sm">
                                <div className={`${isPopupOnly ? 'max-h-[420px]' : 'aspect-[16/9]'} w-full overflow-hidden flex items-center justify-center bg-black/5 dark:bg-black/40`}>
                                    {isMediaVideo ? (
                                        <video
                                            src={previewUrl}
                                            autoPlay
                                            loop
                                            muted
                                            playsInline
                                            controls
                                            className={isPopupOnly ? 'max-h-[420px] w-auto object-contain' : 'size-full object-cover'}
                                        />
                                    ) : (
                                        <img
                                            src={previewUrl}
                                            alt="Pratinjau Media"
                                            className={isPopupOnly ? 'max-h-[420px] w-auto object-contain' : 'size-full object-cover'}
                                            onError={(e) => {
                                                (e.target as HTMLElement).style.display = 'none';
                                            }}
                                        />
                                    )}
                                </div>
                                <div className="absolute top-3 left-3 flex items-center gap-1.5 pointer-events-none">
                                    <Badge className="bg-black/75 backdrop-blur-md text-white text-[10px] border-none font-medium px-2 py-0.5">
                                        {isMediaVideo
                                            ? 'Video (Looping)'
                                            : isGifUrl(previewUrl)
                                                ? 'GIF Animasi'
                                                : data.image instanceof File
                                                    ? 'File Baru'
                                                    : 'Media Terpasang'}
                                    </Badge>
                                </div>
                                {data.image instanceof File && (
                                    <div className="px-3 py-2 bg-background/90 border-t flex items-center justify-between text-xs">
                                        <span className="truncate max-w-[280px] font-medium text-foreground">
                                            {data.image.name}
                                        </span>
                                        <span className="text-muted-foreground font-mono text-[11px]">
                                            {(data.image.size / (1024 * 1024)).toFixed(2)} MB
                                        </span>
                                    </div>
                                )}
                                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            fileInputRef.current?.click();
                                        }}
                                        className="bg-white/90 text-foreground hover:bg-white cursor-pointer"
                                    >
                                        <Upload className="size-4 mr-1.5" />
                                        <span>Ganti File</span>
                                    </Button>
                                    <Button
                                        type="button"
                                        variant="destructive"
                                        size="sm"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            handleRemoveOrResetImage();
                                        }}
                                        className="cursor-pointer"
                                    >
                                        <Trash2 className="size-4 mr-1.5" />
                                        <span>{isEdit ? 'Reset Semula' : 'Hapus Media'}</span>
                                    </Button>
                                </div>
                            </div>
                        )}
                    </div>

                    <div className="pt-4 border-t space-y-2">
                        <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                            <LinkIcon className="size-3.5 text-primary" />
                            <span>Tautan Tujuan Utama (Link URL)</span>
                        </label>
                        <Input
                            type="text"
                            placeholder="/products?tag=special-offers atau /products?discount=1"
                            value={data.button_link}
                            onChange={(e) => setData('button_link', e.target.value)}
                            className="text-xs font-mono"
                        />
                        <p className="text-[11px] text-muted-foreground">
                            Halaman tujuan ketika pengunjung mengklik popup, gambar slider, atau tombol utama banner.
                        </p>
                        {errors.button_link && <p className="text-xs text-destructive">{errors.button_link}</p>}
                    </div>
                </CardContent>
            </Card>

            {/* BAGIAN 3: KONTEN TEKS & TOMBOL (Hanya muncul bila Banner atau Slider dicentang) */}
            {showsContentSection && (
                <Card>
                    <CardHeader>
                        <div className="flex items-center gap-2.5">
                            <span className="size-6 rounded-full bg-[#4A070B] text-white text-xs font-bold flex items-center justify-center shrink-0">
                                3
                            </span>
                            <div>
                                <CardTitle className="text-base flex items-center gap-2">
                                    <SlidersHorizontal className="size-4 text-primary" />
                                    <span>Konten Teks &amp; Label Tombol ({data.is_banner && data.is_slider ? 'Banner & Slider' : data.is_banner ? 'Banner' : 'Slider'})</span>
                                </CardTitle>
                                <CardDescription>
                                    Isi judul, deskripsi, dan label tombol dwibahasa untuk tampilan Banner atau Hero Slider.
                                </CardDescription>
                            </div>
                        </div>
                    </CardHeader>
                    <CardContent className="space-y-6">
                        <Tabs defaultValue="id" className="w-full">
                            <TabsList className="grid w-full grid-cols-2 max-w-xs mb-4">
                                <TabsTrigger value="id">Bahasa Indonesia</TabsTrigger>
                                <TabsTrigger value="en">English (Opsional)</TabsTrigger>
                            </TabsList>

                            {/* Indonesian Fields */}
                            <TabsContent value="id" className="space-y-4">
                                {data.is_banner && (
                                    <div className="space-y-2">
                                        <label className="text-xs font-medium text-foreground">
                                            Subtitle / Label Badge Banner (ID)
                                        </label>
                                        <Input
                                            type="text"
                                            placeholder="Contoh: Penawaran Eksklusif"
                                            value={data.subtitle}
                                            onChange={(e) => setData('subtitle', e.target.value)}
                                            className="text-xs"
                                        />
                                        {errors.subtitle && <p className="text-xs text-destructive">{errors.subtitle}</p>}
                                    </div>
                                )}

                                <div className="space-y-2">
                                    <label className="text-xs font-medium text-foreground">
                                        Judul Utama (ID) <span className="text-destructive">*</span>
                                    </label>
                                    <Input
                                        type="text"
                                        placeholder="Contoh: Promo Spesial Hari Ini!"
                                        value={data.title}
                                        onChange={(e) => setData('title', e.target.value)}
                                        className="text-xs"
                                        required
                                    />
                                    {errors.title && <p className="text-xs text-destructive">{errors.title}</p>}
                                </div>

                                <div className="space-y-2">
                                    <label className="text-xs font-medium text-foreground">
                                        Deskripsi Promo (ID)
                                    </label>
                                    <Textarea
                                        placeholder="Tuliskan deskripsi singkat mengenai promo atau koleksi..."
                                        rows={3}
                                        value={data.description}
                                        onChange={(e) => setData('description', e.target.value)}
                                        className="text-xs resize-none"
                                    />
                                    {errors.description && <p className="text-xs text-destructive">{errors.description}</p>}
                                </div>
                            </TabsContent>

                            {/* English Fields */}
                            <TabsContent value="en" className="space-y-4">
                                {data.is_banner && (
                                    <div className="space-y-2">
                                        <label className="text-xs font-medium text-foreground">
                                            Subtitle / Banner Badge (EN)
                                        </label>
                                        <Input
                                            type="text"
                                            placeholder="e.g. Exclusive Offer"
                                            value={data.subtitle_en}
                                            onChange={(e) => setData('subtitle_en', e.target.value)}
                                            className="text-xs"
                                        />
                                    </div>
                                )}

                                <div className="space-y-2">
                                    <label className="text-xs font-medium text-foreground">
                                        Headline Title (EN)
                                    </label>
                                    <Input
                                        type="text"
                                        placeholder="e.g. Today's Special Deals!"
                                        value={data.title_en}
                                        onChange={(e) => setData('title_en', e.target.value)}
                                        className="text-xs"
                                    />
                                </div>

                                <div className="space-y-2">
                                    <label className="text-xs font-medium text-foreground">
                                        Description (EN)
                                    </label>
                                    <Textarea
                                        placeholder="Provide brief English description for international customers..."
                                        rows={3}
                                        value={data.description_en}
                                        onChange={(e) => setData('description_en', e.target.value)}
                                        className="text-xs resize-none"
                                    />
                                </div>
                            </TabsContent>
                        </Tabs>

                        <div className="pt-4 border-t space-y-4">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <label className="text-xs font-medium text-foreground">
                                        Teks Tombol Utama (ID)
                                    </label>
                                    <Input
                                        type="text"
                                        placeholder="Belanja Promo / Eksplorasi Koleksi"
                                        value={data.button_text}
                                        onChange={(e) => setData('button_text', e.target.value)}
                                        className="text-xs"
                                    />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-xs font-medium text-foreground">
                                        Teks Tombol Utama (EN)
                                    </label>
                                    <Input
                                        type="text"
                                        placeholder="Shop Promo / Explore Collection"
                                        value={data.button_text_en}
                                        onChange={(e) => setData('button_text_en', e.target.value)}
                                        className="text-xs"
                                    />
                                </div>
                            </div>

                            {data.is_banner && (
                                <div className="pt-3 border-t">
                                    <p className="text-xs font-medium text-muted-foreground mb-3">
                                        Tombol Sekunder Banner (Opsional):
                                    </p>
                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                        <div className="space-y-2">
                                            <label className="text-xs font-medium text-foreground">
                                                Teks Sekunder (ID)
                                            </label>
                                            <Input
                                                type="text"
                                                placeholder="Cek Keranjang"
                                                value={data.secondary_button_text}
                                                onChange={(e) => setData('secondary_button_text', e.target.value)}
                                                className="text-xs"
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <label className="text-xs font-medium text-foreground">
                                                Teks Sekunder (EN)
                                            </label>
                                            <Input
                                                type="text"
                                                placeholder="View Cart"
                                                value={data.secondary_button_text_en}
                                                onChange={(e) => setData('secondary_button_text_en', e.target.value)}
                                                className="text-xs"
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <label className="text-xs font-medium text-foreground">
                                                Arahan Tautan Sekunder
                                            </label>
                                            <Input
                                                type="text"
                                                placeholder="/cart"
                                                value={data.secondary_button_link}
                                                onChange={(e) => setData('secondary_button_link', e.target.value)}
                                                className="text-xs font-mono"
                                            />
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                    </CardContent>
                </Card>
            )}

            {/* Bottom Actions */}
            <div className="flex items-center justify-end gap-2 pt-2">
                <Button variant="outline" size="sm" asChild>
                    <Link href="/manajemen-banner">Batal</Link>
                </Button>
                <Button
                    type="submit"
                    size="sm"
                    disabled={processing}
                    className="cursor-pointer bg-[#4A070B] hover:bg-[#360407] text-white"
                >
                    <Save className="size-4 mr-1.5" />
                    <span>{processing ? 'Menyimpan...' : isEdit ? 'Simpan Perubahan' : 'Simpan Promosi'}</span>
                </Button>
            </div>
        </form>
    );
}
