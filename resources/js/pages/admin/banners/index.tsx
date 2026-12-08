import React, { useState, useEffect } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import AdminLayout from '@/layouts/AdminLayout';
import {
    Search,
    Plus,
    LayoutTemplate,
    SlidersHorizontal,
    Sparkles,
    Edit3,
    Trash2,
    RefreshCw,
    Image as ImageIcon,
    Globe,
    Link as LinkIcon,
    CheckCircle2,
    XCircle,
    GripVertical,
    ChevronUp,
    ChevronDown,
    Check,
    Loader2,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
    DialogFooter,
} from '@/components/ui/dialog';
import { isVideoUrl, isGifUrl } from '@/lib/utils';

interface BannerItem {
    id: number;
    subtitle?: string | null;
    subtitle_en?: string | null;
    title: string;
    title_en?: string | null;
    description?: string | null;
    description_en?: string | null;
    image: string;
    button_text?: string | null;
    button_text_en?: string | null;
    button_link?: string | null;
    secondary_button_text?: string | null;
    secondary_button_text_en?: string | null;
    secondary_button_link?: string | null;
    is_active: boolean;
    is_banner: boolean;
    is_slider: boolean;
    is_popup: boolean;
    sort_order?: number;
    created_at?: string;
}

interface BannersIndexProps {
    banners: BannerItem[];
    filters: {
        search: string;
        type: 'all' | 'banner' | 'slider' | 'popup';
    };
    metrics: {
        total_items: number;
        active_items: number;
        banner_count: number;
        slider_count: number;
        popup_count: number;
    };
}

export default function AdminBannersIndex({
    banners = [],
    filters,
    metrics,
}: BannersIndexProps) {
    const [search, setSearch] = useState(filters.search || '');
    const [deleteTarget, setDeleteTarget] = useState<BannerItem | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);
    const [togglingId, setTogglingId] = useState<number | null>(null);

    const [bannerItems, setBannerItems] = useState<BannerItem[]>(() => banners.filter((b) => b.is_banner));
    const [sliderItems, setSliderItems] = useState<BannerItem[]>(() => banners.filter((b) => b.is_slider));
    const [popupItems, setPopupItems] = useState<BannerItem[]>(() => banners.filter((b) => b.is_popup));

    const [dragSection, setDragSection] = useState<'slider' | 'popup' | null>(null);
    const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
    const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
    const [isSavingOrder, setIsSavingOrder] = useState(false);
    const [orderSavedSuccess, setOrderSavedSuccess] = useState(false);

    useEffect(() => {
        setBannerItems(banners.filter((b) => b.is_banner));
        setSliderItems(banners.filter((b) => b.is_slider));
        setPopupItems(banners.filter((b) => b.is_popup));
    }, [banners]);

    const activeType = filters.type || 'all';
    const canReorder = !filters.search;

    const handleFilterChange = (nextType: 'all' | 'banner' | 'slider' | 'popup', nextSearch = search) => {
        router.get(
            '/manajemen-banner',
            {
                type: nextType === 'all' ? undefined : nextType,
                search: nextSearch || undefined,
            },
            { preserveState: true }
        );
    };

    const handleSearchSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        handleFilterChange(activeType, search);
    };

    const handleResetSearch = () => {
        setSearch('');
        router.get('/manajemen-banner');
    };

    const handleDeleteSubmit = () => {
        if (!deleteTarget) return;
        setIsDeleting(true);
        router.delete(`/manajemen-banner/${deleteTarget.id}`, {
            onFinish: () => {
                setIsDeleting(false);
                setDeleteTarget(null);
            },
        });
    };

    const handleToggleActive = (banner: BannerItem) => {
        setTogglingId(banner.id);
        router.patch(`/manajemen-banner/${banner.id}/toggle-active`, {}, {
            preserveScroll: true,
            onFinish: () => setTogglingId(null),
        });
    };

    const saveGroupOrder = (group: 'slider' | 'popup', nextGroupItems: BannerItem[]) => {
        if (group === 'slider') {
            setSliderItems(nextGroupItems);
        } else {
            setPopupItems(nextGroupItems);
        }

        setIsSavingOrder(true);
        setOrderSavedSuccess(false);

        const payload = nextGroupItems.map((item, idx) => ({
            id: item.id,
            sort_order: idx + 1,
        }));

        router.post(
            '/manajemen-banner/reorder',
            { items: payload },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setIsSavingOrder(false);
                    setOrderSavedSuccess(true);
                    setTimeout(() => setOrderSavedSuccess(false), 2500);
                },
                onError: () => {
                    setIsSavingOrder(false);
                },
            }
        );
    };

    const handleMoveGroupItem = (group: 'slider' | 'popup', index: number, direction: -1 | 1) => {
        const list = group === 'slider' ? sliderItems : popupItems;
        const target = index + direction;
        if (target < 0 || target >= list.length) return;
        const next = [...list];
        const [moved] = next.splice(index, 1);
        next.splice(target, 0, moved);
        saveGroupOrder(group, next);
    };

    const handleDropGroupItem = (group: 'slider' | 'popup', dropIndex: number) => {
        if (dragSection !== group || draggedIndex === null || draggedIndex === dropIndex) {
            setDragSection(null);
            setDraggedIndex(null);
            setDragOverIndex(null);
            return;
        }
        const list = group === 'slider' ? sliderItems : popupItems;
        const next = [...list];
        const [moved] = next.splice(draggedIndex, 1);
        next.splice(dropIndex, 0, moved);
        setDragSection(null);
        setDraggedIndex(null);
        setDragOverIndex(null);
        saveGroupOrder(group, next);
    };

    const renderMediaThumb = (item: BannerItem, isPopupPreview = false) => (
        <div
            className={`${isPopupPreview ? 'w-16 h-16' : 'w-20 h-14'} rounded-md border bg-muted flex items-center justify-center overflow-hidden shrink-0 shadow-xs relative`}
        >
            {item.image ? (
                isVideoUrl(item.image) ? (
                    <>
                        <video
                            src={item.image}
                            autoPlay
                            loop
                            muted
                            playsInline
                            className="size-full object-cover"
                        />
                        <span className="absolute bottom-1 right-1 bg-black/80 text-[8px] font-bold text-white px-1 py-0.5 rounded leading-none">
                            VID
                        </span>
                    </>
                ) : (
                    <>
                        <img
                            src={item.image}
                            alt={item.title || `Popup #${item.id}`}
                            className={`size-full ${isPopupPreview ? 'object-contain bg-[#2B0305]/90' : 'object-cover'}`}
                            onError={(e) => {
                                (e.target as HTMLElement).style.display = 'none';
                            }}
                        />
                        {isGifUrl(item.image) && (
                            <span className="absolute bottom-1 right-1 bg-black/80 text-[8px] font-bold text-white px-1 py-0.5 rounded leading-none">
                                GIF
                            </span>
                        )}
                    </>
                )
            ) : (
                <ImageIcon className="size-4 text-muted-foreground" />
            )}
        </div>
    );

    const renderStatusBadgeButton = (item: BannerItem) => (
        <Button
            variant="ghost"
            size="sm"
            onClick={() => handleToggleActive(item)}
            disabled={togglingId === item.id}
            className="h-7 text-xs px-2 cursor-pointer"
        >
            {item.is_active ? (
                <Badge className="bg-emerald-500/10 text-emerald-600 hover:bg-emerald-500/20 border-emerald-500/20 font-medium">
                    <CheckCircle2 className="size-3 mr-1" />
                    Aktif
                </Badge>
            ) : (
                <Badge variant="outline" className="text-muted-foreground font-normal">
                    <XCircle className="size-3 mr-1" />
                    Nonaktif
                </Badge>
            )}
        </Button>
    );

    const renderRowActions = (item: BannerItem) => (
        <div className="flex items-center justify-end gap-1">
            <Button
                variant="ghost"
                size="icon"
                className="size-8 cursor-pointer"
                asChild
            >
                <Link href={`/manajemen-banner/${item.id}/edit`}>
                    <Edit3 className="size-3.5" />
                    <span className="sr-only">Edit</span>
                </Link>
            </Button>
            <Button
                variant="ghost"
                size="icon"
                onClick={() => setDeleteTarget(item)}
                className="size-8 text-destructive hover:text-destructive hover:bg-destructive/10 cursor-pointer"
            >
                <Trash2 className="size-3.5" />
                <span className="sr-only">Hapus</span>
            </Button>
        </div>
    );

    const filterTabs = [
        { key: 'all' as const, label: `Semua (${metrics.total_items})` },
        { key: 'banner' as const, label: `Banner (${metrics.banner_count}/1)` },
        { key: 'slider' as const, label: `Slider (${metrics.slider_count})` },
        { key: 'popup' as const, label: `Popup (${metrics.popup_count})` },
    ];

    const showBannerSection = activeType === 'all' || activeType === 'banner';
    const showSliderSection = activeType === 'all' || activeType === 'slider';
    const showPopupSection = activeType === 'all' || activeType === 'popup';

    return (
        <AdminLayout
            title="Banner, Slider & Popup"
            subtitle="Dikelompokkan per penempatan tampilan (Banner Maks. 1, Hero Slider, dan Popup Promosi)."
        >
            <Head title="Kelola Banner & Slider - Admin Panel" />

            <div className="space-y-6 pb-10">
                {/* 1. Metrics Overview */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <Card className="shadow-xs">
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-xs sm:text-sm font-medium text-muted-foreground">
                                Total Item Aktif
                            </CardTitle>
                            <CheckCircle2 className="size-4 text-emerald-600" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-xl sm:text-2xl font-bold">
                                {metrics.active_items}{' '}
                                <span className="text-sm font-normal text-muted-foreground">/ {metrics.total_items}</span>
                            </div>
                            <p className="text-[11px] text-muted-foreground mt-1">
                                Materi promosi aktif
                            </p>
                        </CardContent>
                    </Card>

                    <Card className="shadow-xs">
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-xs sm:text-sm font-medium text-muted-foreground">
                                Banner Tengah
                            </CardTitle>
                            <LayoutTemplate className="size-4 text-[#4A070B]" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-xl sm:text-2xl font-bold">{metrics.banner_count} / 1</div>
                            <p className="text-[11px] text-muted-foreground mt-1">
                                Maksimal 1 banner di beranda
                            </p>
                        </CardContent>
                    </Card>

                    <Card className="shadow-xs">
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-xs sm:text-sm font-medium text-muted-foreground">
                                Hero Slider
                            </CardTitle>
                            <SlidersHorizontal className="size-4 text-sky-600" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-xl sm:text-2xl font-bold text-sky-600">{metrics.slider_count}</div>
                            <p className="text-[11px] text-muted-foreground mt-1">
                                Boleh lebih dari 1 slide
                            </p>
                        </CardContent>
                    </Card>

                    <Card className="shadow-xs">
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-xs sm:text-sm font-medium text-muted-foreground">
                                Promo Popup
                            </CardTitle>
                            <Sparkles className="size-4 text-emerald-600" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-xl sm:text-2xl font-bold text-emerald-600">{metrics.popup_count}</div>
                            <p className="text-[11px] text-muted-foreground mt-1">
                                Boleh lebih dari 1 popup
                            </p>
                        </CardContent>
                    </Card>
                </div>

                {/* 2. Search, Filter Tabs & Add Action Bar */}
                <Card className="shadow-xs">
                    <CardContent className="p-4 space-y-3">
                        <div className="flex flex-col sm:flex-row gap-3 justify-between items-center">
                            <form onSubmit={handleSearchSubmit} className="flex gap-2 w-full sm:w-80">
                                <div className="relative w-full">
                                    <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
                                    <Input
                                        type="text"
                                        placeholder="Cari judul, subtitle, atau tautan..."
                                        value={search}
                                        onChange={(e) => setSearch(e.target.value)}
                                        className="pl-8 text-xs h-9"
                                    />
                                </div>
                                <Button type="submit" size="sm" variant="secondary" className="h-9 cursor-pointer">
                                    Cari
                                </Button>
                                {(filters.search || activeType !== 'all') && (
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="ghost"
                                        onClick={handleResetSearch}
                                        className="h-9 text-xs"
                                    >
                                        <RefreshCw className="size-3.5 mr-1" />
                                        Reset
                                    </Button>
                                )}
                            </form>

                            <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                                {isSavingOrder && (
                                    <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                                        <Loader2 className="size-3.5 animate-spin" />
                                        Menyimpan urutan...
                                    </span>
                                )}
                                {orderSavedSuccess && (
                                    <span className="inline-flex items-center gap-1 text-xs text-emerald-600 font-medium">
                                        <Check className="size-3.5" />
                                        Urutan tersimpan
                                    </span>
                                )}
                                <Button size="sm" asChild className="w-full sm:w-auto h-9 bg-[#4A070B] hover:bg-[#360407] text-white">
                                    <Link
                                        href={`/manajemen-banner/create${activeType !== 'all' ? `?type=${activeType}` : ''}`}
                                        className="flex items-center gap-1.5"
                                    >
                                        <Plus className="size-4" />
                                        <span>Tambah Promosi</span>
                                    </Link>
                                </Button>
                            </div>
                        </div>

                        <div className="flex items-center gap-2 flex-wrap pt-1 border-t border-border/60">
                            {filterTabs.map((tab) => {
                                const isActive = activeType === tab.key;
                                return (
                                    <button
                                        key={tab.key}
                                        type="button"
                                        onClick={() => handleFilterChange(tab.key)}
                                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                                            isActive
                                                ? 'bg-[#4A070B] text-white'
                                                : 'bg-muted/60 text-muted-foreground hover:text-foreground hover:bg-muted'
                                        }`}
                                    >
                                        {tab.label}
                                    </button>
                                );
                            })}
                        </div>
                    </CardContent>
                </Card>

                {/* GROUP 1: BANNER TENGAH BERANDA (MAKS. 1) */}
                {showBannerSection && (
                    <Card className="shadow-xs overflow-hidden">
                        <CardHeader className="bg-muted/30 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b">
                            <div>
                                <CardTitle className="text-sm font-bold flex items-center gap-2">
                                    <LayoutTemplate className="size-4 text-[#4A070B]" />
                                    <span>Banner Tengah Beranda</span>
                                    <Badge variant="outline" className="text-[10px] border-amber-500/40 text-amber-700 dark:text-amber-300">
                                        Maks. 1 Item
                                    </Badge>
                                </CardTitle>
                                <CardDescription className="text-xs">
                                    Penawaran eksklusif di bagian tengah halaman beranda.
                                </CardDescription>
                            </div>
                            {metrics.banner_count === 0 && (
                                <Button size="sm" variant="outline" asChild className="h-8 text-xs shrink-0">
                                    <Link href="/manajemen-banner/create?type=banner" className="flex items-center gap-1.5">
                                        <Plus className="size-3.5" />
                                        <span>Tambah Banner</span>
                                    </Link>
                                </Button>
                            )}
                        </CardHeader>

                        {bannerItems.length === 0 ? (
                            <CardContent className="p-6 text-center text-xs text-muted-foreground">
                                {filters.search
                                    ? 'Tidak ada Banner yang cocok dengan kata kunci pencarian.'
                                    : 'Slot Banner masih kosong. Anda dapat menambahkan 1 Banner promosi.'}
                            </CardContent>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left border-collapse">
                                    <thead>
                                        <tr className="border-b bg-muted/40 text-[11px] uppercase tracking-wider text-muted-foreground">
                                            <th className="h-9 px-4 text-left font-medium">Media &amp; Konten</th>
                                            <th className="h-9 px-4 text-left font-medium">Tautan &amp; Tombol</th>
                                            <th className="h-9 px-4 text-center font-medium">Status</th>
                                            <th className="h-9 px-4 text-right font-medium">Aksi</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y text-xs">
                                        {bannerItems.map((banner) => (
                                            <tr key={banner.id} className="hover:bg-muted/40 transition-colors">
                                                <td className="p-4 align-middle">
                                                    <div className="flex items-center gap-3">
                                                        {renderMediaThumb(banner)}
                                                        <div className="max-w-sm space-y-1">
                                                            {banner.subtitle && (
                                                                <Badge variant="outline" className="text-[10px] py-0 px-1.5 h-4 bg-muted/40 font-normal">
                                                                    {banner.subtitle}
                                                                </Badge>
                                                            )}
                                                            <div className="font-semibold text-foreground line-clamp-1">
                                                                {banner.title}
                                                            </div>
                                                            {banner.description && (
                                                                <p className="text-[11px] text-muted-foreground line-clamp-1">
                                                                    {banner.description}
                                                                </p>
                                                            )}
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="p-4 align-middle space-y-1">
                                                    <div className="flex items-center gap-1.5 text-[11px] font-medium">
                                                        <LinkIcon className="size-3 text-primary shrink-0" />
                                                        <span>{banner.button_text || 'Belanja Promo'}:</span>
                                                        <code className="bg-muted px-1.5 py-0.5 rounded text-[10px] text-primary">
                                                            {banner.button_link || '/products'}
                                                        </code>
                                                    </div>
                                                    {banner.secondary_button_link && (
                                                        <div className="text-[10px] text-muted-foreground">
                                                            Sekunder: {banner.secondary_button_text} ({banner.secondary_button_link})
                                                        </div>
                                                    )}
                                                </td>
                                                <td className="p-4 align-middle text-center">
                                                    {renderStatusBadgeButton(banner)}
                                                </td>
                                                <td className="p-4 align-middle text-right">
                                                    {renderRowActions(banner)}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </Card>
                )}

                {/* GROUP 2: HERO SLIDER (URUTAN 1, 2, 3...) */}
                {showSliderSection && (
                    <Card className="shadow-xs overflow-hidden">
                        <CardHeader className="bg-muted/30 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b">
                            <div>
                                <CardTitle className="text-sm font-bold flex items-center gap-2">
                                    <SlidersHorizontal className="size-4 text-sky-600" />
                                    <span>Hero Slider Beranda</span>
                                    <Badge variant="outline" className="text-[10px] border-sky-500/40 text-sky-700 dark:text-sky-300">
                                        {sliderItems.length} Slide
                                    </Badge>
                                </CardTitle>
                                <CardDescription className="text-xs">
                                    Carousel utama paling atas. Urutan slide dapat digeser (drag) atau memakai tombol naik/turun.
                                </CardDescription>
                            </div>
                            <Button size="sm" variant="outline" asChild className="h-8 text-xs shrink-0">
                                <Link href="/manajemen-banner/create?type=slider" className="flex items-center gap-1.5">
                                    <Plus className="size-3.5" />
                                    <span>Tambah Slider</span>
                                </Link>
                            </Button>
                        </CardHeader>

                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="border-b bg-muted/40 text-[11px] uppercase tracking-wider text-muted-foreground">
                                        <th className="h-9 px-4 text-left font-medium w-28">Slide #</th>
                                        <th className="h-9 px-4 text-left font-medium">Media &amp; Judul Slider</th>
                                        <th className="h-9 px-4 text-left font-medium">Tautan &amp; Bahasa Inggris</th>
                                        <th className="h-9 px-4 text-center font-medium">Status</th>
                                        <th className="h-9 px-4 text-right font-medium">Aksi</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y text-xs">
                                    {sliderItems.length === 0 ? (
                                        <tr>
                                            <td colSpan={5} className="p-6 text-center text-muted-foreground">
                                                Belum ada item Slider. Klik &ldquo;Tambah Slider&rdquo; untuk membuat slide baru.
                                            </td>
                                        </tr>
                                    ) : (
                                        sliderItems.map((slider, index) => (
                                            <tr
                                                key={`slider-${slider.id}`}
                                                draggable={canReorder}
                                                onDragStart={(e) => {
                                                    if (!canReorder) return;
                                                    setDragSection('slider');
                                                    setDraggedIndex(index);
                                                    e.dataTransfer.effectAllowed = 'move';
                                                    e.dataTransfer.setData('text/plain', String(index));
                                                }}
                                                onDragOver={(e) => {
                                                    if (!canReorder || dragSection !== 'slider' || draggedIndex === index) return;
                                                    e.preventDefault();
                                                    setDragOverIndex(index);
                                                }}
                                                onDrop={(e) => {
                                                    e.preventDefault();
                                                    if (canReorder) handleDropGroupItem('slider', index);
                                                }}
                                                onDragEnd={() => {
                                                    setDragSection(null);
                                                    setDraggedIndex(null);
                                                    setDragOverIndex(null);
                                                }}
                                                className={`hover:bg-muted/40 transition-colors ${
                                                    dragSection === 'slider' && dragOverIndex === index
                                                        ? 'bg-sky-500/5 ring-1 ring-inset ring-sky-500/40'
                                                        : ''
                                                }`}
                                            >
                                                <td className="p-4 align-middle text-muted-foreground font-mono">
                                                    <div className="flex items-center gap-1.5">
                                                        {canReorder && (
                                                            <GripVertical className="size-4 text-muted-foreground/50 cursor-grab shrink-0" />
                                                        )}
                                                        <span className="font-semibold text-foreground">{index + 1}</span>
                                                        {canReorder && (
                                                            <div className="flex flex-col ml-1">
                                                                <button
                                                                    type="button"
                                                                    disabled={index === 0 || isSavingOrder}
                                                                    onClick={() => handleMoveGroupItem('slider', index, -1)}
                                                                    className="p-0.5 hover:text-foreground disabled:opacity-30 cursor-pointer"
                                                                    title="Naikkan urutan"
                                                                >
                                                                    <ChevronUp className="size-3" />
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    disabled={index === sliderItems.length - 1 || isSavingOrder}
                                                                    onClick={() => handleMoveGroupItem('slider', index, 1)}
                                                                    className="p-0.5 hover:text-foreground disabled:opacity-30 cursor-pointer"
                                                                    title="Turunkan urutan"
                                                                >
                                                                    <ChevronDown className="size-3" />
                                                                </button>
                                                            </div>
                                                        )}
                                                    </div>
                                                </td>
                                                <td className="p-4 align-middle">
                                                    <div className="flex items-center gap-3">
                                                        {renderMediaThumb(slider)}
                                                        <div className="max-w-xs space-y-1">
                                                            <div className="font-semibold text-foreground line-clamp-1 flex items-center gap-1.5">
                                                                <span>{slider.title}</span>
                                                                {(slider.is_banner || slider.is_popup) && (
                                                                    <Badge variant="outline" className="text-[9px] py-0 px-1.5 h-4">
                                                                        {[
                                                                            slider.is_banner ? 'Banner' : null,
                                                                            slider.is_popup ? 'Popup' : null,
                                                                        ]
                                                                            .filter(Boolean)
                                                                            .join(' & ')}
                                                                    </Badge>
                                                                )}
                                                            </div>
                                                            {slider.description && (
                                                                <p className="text-[11px] text-muted-foreground line-clamp-1">
                                                                    {slider.description}
                                                                </p>
                                                            )}
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="p-4 align-middle space-y-1">
                                                    <div className="flex items-center gap-1.5 text-[11px] font-medium">
                                                        <LinkIcon className="size-3 text-primary shrink-0" />
                                                        <code className="bg-muted px-1.5 py-0.5 rounded text-[10px] text-primary truncate max-w-[190px]">
                                                            {slider.button_link || '/products'}
                                                        </code>
                                                    </div>
                                                    {slider.title_en ? (
                                                        <div className="text-[11px] text-muted-foreground line-clamp-1 flex items-center gap-1">
                                                            <Globe className="size-3 shrink-0" />
                                                            <span className="truncate">{slider.title_en}</span>
                                                        </div>
                                                    ) : (
                                                        <span className="text-muted-foreground/60 italic text-[10px] block">
                                                            EN belum diisi
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="p-4 align-middle text-center">
                                                    {renderStatusBadgeButton(slider)}
                                                </td>
                                                <td className="p-4 align-middle text-right">
                                                    {renderRowActions(slider)}
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </Card>
                )}

                {/* GROUP 3: POPUP PROMOSI (URUTAN 1, 2, 3...) */}
                {showPopupSection && (
                    <Card className="shadow-xs overflow-hidden">
                        <CardHeader className="bg-muted/30 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b">
                            <div>
                                <CardTitle className="text-sm font-bold flex items-center gap-2">
                                    <Sparkles className="size-4 text-emerald-600" />
                                    <span>Popup Promosi Beranda</span>
                                    <Badge variant="outline" className="text-[10px] border-emerald-500/40 text-emerald-700 dark:text-emerald-300">
                                        {popupItems.length} Popup
                                    </Badge>
                                </CardTitle>
                                <CardDescription className="text-xs">
                                    Menampilkan gambar ukuran asli + 1 tautan saat pengunjung membuka beranda. Urutan slide popup dapat diatur di sini.
                                </CardDescription>
                            </div>
                            <Button size="sm" variant="outline" asChild className="h-8 text-xs shrink-0">
                                <Link href="/manajemen-banner/create?type=popup" className="flex items-center gap-1.5">
                                    <Plus className="size-3.5" />
                                    <span>Tambah Popup</span>
                                </Link>
                            </Button>
                        </CardHeader>

                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="border-b bg-muted/40 text-[11px] uppercase tracking-wider text-muted-foreground">
                                        <th className="h-9 px-4 text-left font-medium w-28">Popup #</th>
                                        <th className="h-9 px-4 text-left font-medium">Gambar Popup</th>
                                        <th className="h-9 px-4 text-left font-medium">Tautan Klik (Link URL)</th>
                                        <th className="h-9 px-4 text-center font-medium">Status</th>
                                        <th className="h-9 px-4 text-right font-medium">Aksi</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y text-xs">
                                    {popupItems.length === 0 ? (
                                        <tr>
                                            <td colSpan={5} className="p-6 text-center text-muted-foreground">
                                                Belum ada item Popup. Klik &ldquo;Tambah Popup&rdquo; untuk membuat popup promosi baru.
                                            </td>
                                        </tr>
                                    ) : (
                                        popupItems.map((popup, index) => (
                                            <tr
                                                key={`popup-${popup.id}`}
                                                draggable={canReorder}
                                                onDragStart={(e) => {
                                                    if (!canReorder) return;
                                                    setDragSection('popup');
                                                    setDraggedIndex(index);
                                                    e.dataTransfer.effectAllowed = 'move';
                                                    e.dataTransfer.setData('text/plain', String(index));
                                                }}
                                                onDragOver={(e) => {
                                                    if (!canReorder || dragSection !== 'popup' || draggedIndex === index) return;
                                                    e.preventDefault();
                                                    setDragOverIndex(index);
                                                }}
                                                onDrop={(e) => {
                                                    e.preventDefault();
                                                    if (canReorder) handleDropGroupItem('popup', index);
                                                }}
                                                onDragEnd={() => {
                                                    setDragSection(null);
                                                    setDraggedIndex(null);
                                                    setDragOverIndex(null);
                                                }}
                                                className={`hover:bg-muted/40 transition-colors ${
                                                    dragSection === 'popup' && dragOverIndex === index
                                                        ? 'bg-emerald-500/5 ring-1 ring-inset ring-emerald-500/40'
                                                        : ''
                                                }`}
                                            >
                                                <td className="p-4 align-middle text-muted-foreground font-mono">
                                                    <div className="flex items-center gap-1.5">
                                                        {canReorder && (
                                                            <GripVertical className="size-4 text-muted-foreground/50 cursor-grab shrink-0" />
                                                        )}
                                                        <span className="font-semibold text-foreground">{index + 1}</span>
                                                        {canReorder && (
                                                            <div className="flex flex-col ml-1">
                                                                <button
                                                                    type="button"
                                                                    disabled={index === 0 || isSavingOrder}
                                                                    onClick={() => handleMoveGroupItem('popup', index, -1)}
                                                                    className="p-0.5 hover:text-foreground disabled:opacity-30 cursor-pointer"
                                                                    title="Naikkan urutan"
                                                                >
                                                                    <ChevronUp className="size-3" />
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    disabled={index === popupItems.length - 1 || isSavingOrder}
                                                                    onClick={() => handleMoveGroupItem('popup', index, 1)}
                                                                    className="p-0.5 hover:text-foreground disabled:opacity-30 cursor-pointer"
                                                                    title="Turunkan urutan"
                                                                >
                                                                    <ChevronDown className="size-3" />
                                                                </button>
                                                            </div>
                                                        )}
                                                    </div>
                                                </td>
                                                <td className="p-4 align-middle">
                                                    <div className="flex items-center gap-3">
                                                        {renderMediaThumb(popup, true)}
                                                        <div className="space-y-1">
                                                            <div className="font-medium text-foreground flex items-center gap-1.5">
                                                                <span>{popup.title || `Popup Promo #${index + 1}`}</span>
                                                                {(popup.is_banner || popup.is_slider) && (
                                                                    <Badge variant="outline" className="text-[9px] py-0 px-1.5 h-4">
                                                                        {[
                                                                            popup.is_banner ? 'Banner' : null,
                                                                            popup.is_slider ? 'Slider' : null,
                                                                        ]
                                                                            .filter(Boolean)
                                                                            .join(' & ')}
                                                                    </Badge>
                                                                )}
                                                            </div>
                                                            <span className="text-[11px] text-muted-foreground">
                                                                Tampil penuh mengikuti rasio gambar
                                                            </span>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="p-4 align-middle">
                                                    <div className="flex items-center gap-1.5 text-[11px] font-medium">
                                                        <LinkIcon className="size-3 text-primary shrink-0" />
                                                        <code className="bg-muted px-1.5 py-0.5 rounded text-[10px] text-primary truncate max-w-[240px]">
                                                            {popup.button_link || '/products'}
                                                        </code>
                                                    </div>
                                                </td>
                                                <td className="p-4 align-middle text-center">
                                                    {renderStatusBadgeButton(popup)}
                                                </td>
                                                <td className="p-4 align-middle text-right">
                                                    {renderRowActions(popup)}
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </Card>
                )}
            </div>

            {/* Delete Confirmation Modal */}
            <Dialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Konfirmasi Hapus Promosi</DialogTitle>
                        <DialogDescription>
                            Apakah Anda yakin ingin menghapus <strong>{deleteTarget?.title || `Popup Promo #${deleteTarget?.id}`}</strong>? Tindakan ini bersifat permanen dan tidak dapat dibatalkan.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter className="gap-2 sm:gap-0">
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setDeleteTarget(null)}
                            disabled={isDeleting}
                        >
                            Batal
                        </Button>
                        <Button
                            variant="destructive"
                            size="sm"
                            onClick={handleDeleteSubmit}
                            disabled={isDeleting}
                            className="cursor-pointer"
                        >
                            {isDeleting ? 'Menghapus...' : 'Ya, Hapus'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </AdminLayout>
    );
}
