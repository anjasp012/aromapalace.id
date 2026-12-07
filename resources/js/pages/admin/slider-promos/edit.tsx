import React, { useState, useRef } from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
import AdminLayout from '@/layouts/AdminLayout';
import {
    ArrowLeft,
    Save,
    Image as ImageIcon,
    Upload,
    SlidersHorizontal,
    Trash2,
    Link as LinkIcon,
    Film,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { isVideoUrl, isGifUrl } from '@/lib/utils';

interface SliderPromoData {
    id: number;
    title: string;
    title_en?: string | null;
    description?: string | null;
    description_en?: string | null;
    link?: string | null;
    thumbnail: string;
}

interface AdminSliderPromoEditProps {
    sliderPromo: SliderPromoData;
}

export default function AdminSliderPromoEdit({ sliderPromo }: AdminSliderPromoEditProps) {
    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const [previewUrl, setPreviewUrl] = useState<string | null>(sliderPromo.thumbnail || null);
    const [isMediaVideo, setIsMediaVideo] = useState<boolean>(() => isVideoUrl(sliderPromo.thumbnail || ''));
    const [isDragging, setIsDragging] = useState(false);

    const { data, setData, post, processing, errors, setError, clearErrors } = useForm<{
        _method: string;
        title: string;
        title_en: string;
        description: string;
        description_en: string;
        link: string;
        thumbnail: File | null;
    }>({
        _method: 'put',
        title: sliderPromo.title || '',
        title_en: sliderPromo.title_en || '',
        description: sliderPromo.description || '',
        description_en: sliderPromo.description_en || '',
        link: sliderPromo.link || '/products',
        thumbnail: null,
    });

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
            setError('thumbnail', `Ukuran ${typeLabel} terlalu besar (${fileSizeMB.toFixed(2)} MB). Maksimal ukuran file adalah ${maxMB} MB.`);
            if (fileInputRef.current) fileInputRef.current.value = '';
            return;
        }

        clearErrors('thumbnail');
        setData('thumbnail', file);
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

    const handleResetImage = () => {
        setData('thumbnail', null);
        setPreviewUrl(sliderPromo.thumbnail);
        setIsMediaVideo(isVideoUrl(sliderPromo.thumbnail || ''));
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!data.thumbnail && !previewUrl) {
            setError('thumbnail', 'Banner media (gambar, animasi GIF, atau video) wajib diunggah.');
            const dropzone = document.getElementById('media-dropzone');
            dropzone?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            return;
        }
        post(`/manajemen-slider-promo/${sliderPromo.id}`, {
            forceFormData: true,
        });
    };

    return (
        <AdminLayout
            title={`Edit Slider: ${sliderPromo.title}`}
            subtitle="Perbarui banner visual, narasi dwibahasa, atau tautan promosi."
        >
            <Head title={`Edit Slider: ${sliderPromo.title} - Admin Panel`} />

            <form onSubmit={handleSubmit} className="w-full space-y-6">
                {/* Header Actions */}
                <div className="flex items-center justify-between">
                    <Button variant="ghost" size="sm" asChild className="p-0 hover:bg-transparent">
                        <Link
                            href="/manajemen-slider-promo"
                            className="flex items-center gap-2 text-muted-foreground hover:text-foreground"
                        >
                            <ArrowLeft className="size-4" />
                            <span>Kembali ke Daftar Slider</span>
                        </Link>
                    </Button>

                    <div className="flex items-center gap-2">
                        <Button variant="outline" size="sm" asChild>
                            <Link href="/manajemen-slider-promo">Batal</Link>
                        </Button>
                        <Button type="submit" size="sm" disabled={processing} className="cursor-pointer">
                            <Save className="size-4 mr-1.5" />
                            <span>{processing ? 'Menyimpan...' : 'Perbarui Slider Promo'}</span>
                        </Button>
                    </div>
                </div>

                {/* 1. Banner Image Card */}
                <Card>
                    <CardHeader>
                        <CardTitle className="text-base flex items-center justify-between">
                            <span className="flex items-center gap-2">
                                <ImageIcon className="size-4 text-primary" />
                                <span>Media Banner / Video / GIF</span>
                                <span className="text-destructive font-bold text-xs">* (Wajib diunggah)</span>
                            </span>
                        </CardTitle>
                        <CardDescription>
                            Format landscape disarankan (500x400 atau rasio 16:9). Unggah berkas Gambar, GIF Animasi, atau Video loop dari perangkat.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml,image/avif,video/mp4,video/webm,video/ogg,video/quicktime"
                            className="hidden"
                            onChange={handleFileChange}
                            onClick={(e) => {
                                e.stopPropagation();
                                (e.target as HTMLInputElement).value = '';
                            }}
                        />
                        <div
                            id="media-dropzone"
                            onDragOver={handleDragOver}
                            onDragLeave={handleDragLeave}
                            onDrop={handleDrop}
                            onClick={() => fileInputRef.current?.click()}
                            className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all ${
                                errors.thumbnail
                                    ? 'border-destructive bg-destructive/5 ring-2 ring-destructive/20'
                                    : isDragging
                                    ? 'border-primary bg-primary/5 scale-[0.99]'
                                    : 'border-border hover:border-primary/60 hover:bg-muted/40'
                            }`}
                        >
                            <div className="flex flex-col items-center justify-center gap-2">
                                <div
                                    className={`size-12 rounded-full flex items-center justify-center ${
                                        errors.thumbnail
                                            ? 'bg-destructive/10 text-destructive'
                                            : 'bg-primary/10 text-primary'
                                    }`}
                                >
                                    <Upload className="size-6" />
                                </div>
                                <div className="text-sm font-semibold text-foreground">
                                    Klik untuk mengganti media atau seret berkas ke sini
                                </div>
                                <p className="text-xs text-muted-foreground">
                                    Mendukung Foto (JPG, PNG, WEBP, GIF Maks. 10MB) &amp; Video (MP4, WEBM, MOV Maks. 50MB)
                                </p>
                            </div>
                        </div>

                        {errors.thumbnail && (
                            <div className="p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-xs text-destructive font-medium flex items-center gap-2">
                                <span>⚠️ {errors.thumbnail}</span>
                            </div>
                        )}

                        {/* Media Preview Box */}
                        {previewUrl && (
                            <div className="relative mt-4 rounded-xl overflow-hidden border bg-muted group max-w-xl mx-auto shadow-sm">
                                <div className="aspect-[16/7] w-full overflow-hidden flex items-center justify-center bg-black/5 dark:bg-black/40">
                                    {isMediaVideo ? (
                                        <video
                                            src={previewUrl}
                                            autoPlay
                                            loop
                                            muted
                                            playsInline
                                            controls
                                            className="size-full object-cover"
                                        />
                                    ) : (
                                        <img
                                            src={previewUrl}
                                            alt={data.title || 'Pratinjau Banner'}
                                            className="size-full object-cover"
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
                                            : 'Gambar Banner'}
                                    </Badge>
                                </div>
                                {data.thumbnail instanceof File && (
                                    <div className="px-3 py-2 bg-background/90 border-t flex items-center justify-between text-xs">
                                        <span className="truncate max-w-[280px] font-medium text-foreground">
                                            {data.thumbnail.name}
                                        </span>
                                        <span className="text-muted-foreground font-mono text-[11px]">
                                            {(data.thumbnail.size / (1024 * 1024)).toFixed(2)} MB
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
                                            handleResetImage();
                                        }}
                                        className="cursor-pointer"
                                    >
                                        <Trash2 className="size-4 mr-1.5" />
                                        <span>Reset Semula</span>
                                    </Button>
                                </div>
                            </div>
                        )}
                    </CardContent>
                </Card>

                {/* 2. Bilingual Content Tabs */}
                <Card>
                    <CardHeader>
                        <CardTitle className="text-base flex items-center gap-2">
                            <SlidersHorizontal className="size-4 text-primary" />
                            <span>Teks Banner Dwibahasa</span>
                        </CardTitle>
                        <CardDescription>
                            Isi judul tajuk dan deskripsi singkat dalam Bahasa Indonesia &amp; Inggris.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <Tabs defaultValue="id" className="w-full">
                            <TabsList className="grid w-full grid-cols-2 max-w-xs mb-4">
                                <TabsTrigger value="id" className="flex items-center gap-1.5">
                                    <Badge variant="outline" className="text-[10px] py-0 px-1">ID</Badge>
                                    <span>Bahasa Indonesia</span>
                                </TabsTrigger>
                                <TabsTrigger value="en" className="flex items-center gap-1.5">
                                    <Badge variant="secondary" className="text-[10px] py-0 px-1">EN</Badge>
                                    <span>English</span>
                                </TabsTrigger>
                            </TabsList>

                            {/* Bahasa Indonesia Content */}
                            <TabsContent value="id" className="space-y-4">
                                <div className="space-y-2">
                                    <label className="text-xs font-medium text-foreground flex items-center gap-1">
                                        <span>Judul Banner (ID)</span>
                                        <span className="text-destructive">*</span>
                                    </label>
                                    <Input
                                        type="text"
                                        placeholder="cth. Koleksi Eksklusif Oud & Amber"
                                        value={data.title}
                                        onChange={(e) => setData('title', e.target.value)}
                                        className="text-xs font-semibold"
                                    />
                                    {errors.title && (
                                        <p className="text-xs text-destructive font-medium">{errors.title}</p>
                                    )}
                                </div>

                                <div className="space-y-2">
                                    <label className="text-xs font-medium text-foreground">
                                        Deskripsi Subtitle (ID)
                                    </label>
                                    <Textarea
                                        rows={3}
                                        placeholder="cth. Jelajahi keharuman mewah khas Timur Tengah yang diracik khusus untuk memikat setiap indra."
                                        value={data.description}
                                        onChange={(e) => setData('description', e.target.value)}
                                        className="text-xs"
                                    />
                                    {errors.description && (
                                        <p className="text-xs text-destructive font-medium">{errors.description}</p>
                                    )}
                                </div>
                            </TabsContent>

                            {/* English Content */}
                            <TabsContent value="en" className="space-y-4">
                                <div className="space-y-2">
                                    <label className="text-xs font-medium text-foreground">
                                        Judul Banner (EN)
                                    </label>
                                    <Input
                                        type="text"
                                        placeholder="e.g. Exclusive Oud & Amber Collection"
                                        value={data.title_en}
                                        onChange={(e) => setData('title_en', e.target.value)}
                                        className="text-xs font-semibold"
                                    />
                                    {errors.title_en && (
                                        <p className="text-xs text-destructive font-medium">{errors.title_en}</p>
                                    )}
                                </div>

                                <div className="space-y-2">
                                    <label className="text-xs font-medium text-foreground">
                                        Deskripsi Subtitle (EN)
                                    </label>
                                    <Textarea
                                        rows={3}
                                        placeholder="e.g. Explore the luxurious Middle Eastern scents crafted exclusively to captivate every sense."
                                        value={data.description_en}
                                        onChange={(e) => setData('description_en', e.target.value)}
                                        className="text-xs"
                                    />
                                    {errors.description_en && (
                                        <p className="text-xs text-destructive font-medium">{errors.description_en}</p>
                                    )}
                                </div>
                            </TabsContent>
                        </Tabs>
                    </CardContent>
                </Card>

                {/* 3. Link / Action Configuration */}
                <Card>
                    <CardHeader>
                        <CardTitle className="text-base flex items-center gap-2">
                            <LinkIcon className="size-4 text-primary" />
                            <span>Tautan Tujuan (Link Tombol)</span>
                        </CardTitle>
                        <CardDescription>
                            Halaman yang akan dibuka saat pengunjung menekan tombol &ldquo;Belanja Sekarang&rdquo; atau mengklik banner.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="space-y-2">
                            <label className="text-xs font-medium text-foreground">URL atau Path Tujuan</label>
                            <Input
                                type="text"
                                placeholder="/products?tag=special-offers"
                                value={data.link}
                                onChange={(e) => setData('link', e.target.value)}
                                className="text-xs font-mono"
                            />
                            <div className="flex flex-wrap items-center gap-1.5 pt-1">
                                <span className="text-[11px] text-muted-foreground mr-1">Pintasan Cepat:</span>
                                {[
                                    { label: 'Semua Promo (Diskon + Buy 1 Get 1)', url: '/products?tag=special-offers' },
                                    { label: 'Produk Diskon Saja', url: '/products?discount=1' },
                                    { label: 'Buy 1 Get 1 Saja', url: '/products?bogo=1' },
                                    { label: 'Semua Koleksi', url: '/products' },
                                ].map((preset) => (
                                    <button
                                        key={preset.url}
                                        type="button"
                                        onClick={() => setData('link', preset.url)}
                                        className={`px-2 py-1 rounded-md text-[10.5px] border transition cursor-pointer ${data.link === preset.url
                                            ? 'bg-primary text-primary-foreground border-primary font-semibold'
                                            : 'bg-muted/50 text-muted-foreground hover:text-foreground border-border'
                                            }`}
                                    >
                                        {preset.label}
                                    </button>
                                ))}
                            </div>
                            <p className="text-[11px] text-muted-foreground">
                                Gunakan <code>/products?tag=special-offers</code> untuk menampilkan gabungan produk diskon (10%/30%) dan produk Buy 1 Get 1.
                            </p>
                            {errors.link && (
                                <p className="text-xs text-destructive font-medium">{errors.link}</p>
                            )}
                        </div>
                    </CardContent>
                </Card>

                {/* Bottom Submit Actions */}
                <div className="flex items-center justify-end gap-3 pt-2">
                    <Button variant="outline" size="default" asChild>
                        <Link href="/manajemen-slider-promo">Batal</Link>
                    </Button>
                    <Button type="submit" size="default" disabled={processing} className="cursor-pointer">
                        <Save className="size-4 mr-2" />
                        <span>{processing ? 'Menyimpan...' : 'Perbarui Slider Promo'}</span>
                    </Button>
                </div>
            </form>
        </AdminLayout>
    );
}
