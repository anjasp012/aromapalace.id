import React, { useState, useEffect } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import AdminLayout from '@/layouts/AdminLayout';
import {
    Search,
    Plus,
    LayoutTemplate,
    SlidersHorizontal,
    Sparkles,
    ExternalLink,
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
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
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

interface PaginationLink {
    url: string | null;
    label: string;
    active: boolean;
}

interface BannersIndexProps {
    banners: {
        data: BannerItem[];
        links: PaginationLink[];
        current_page: number;
        last_page: number;
        total: number;
    };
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
    banners,
    filters,
    metrics,
}: BannersIndexProps) {
    const [search, setSearch] = useState(filters.search || '');
    const [deleteTarget, setDeleteTarget] = useState<BannerItem | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);
    const [togglingId, setTogglingId] = useState<number | null>(null);

    const [items, setItems] = useState<BannerItem[]>(banners.data);
    const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
    const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
    const [isSavingOrder, setIsSavingOrder] = useState(false);
    const [orderSavedSuccess, setOrderSavedSuccess] = useState(false);

    useEffect(() => {
        setItems(banners.data);
    }, [banners.data]);

    const activeType = filters.type || 'all';
    const canReorder = !filters.search && activeType === 'all' && banners.last_page === 1;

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

    const saveNewOrder = (newItems: BannerItem[]) => {
        setItems(newItems);
        setIsSavingOrder(true);
        setOrderSavedSuccess(false);

        const payload = newItems.map((item, idx) => ({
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

    const handleMoveUp = (index: number) => {
        if (index === 0) return;
        const next = [...items];
        const [moved] = next.splice(index, 1);
        next.splice(index - 1, 0, moved);
        saveNewOrder(next);
    };

    const handleMoveDown = (index: number) => {
        if (index === items.length - 1) return;
        const next = [...items];
        const [moved] = next.splice(index, 1);
        next.splice(index + 1, 0, moved);
        saveNewOrder(next);
    };

    const handleDragStart = (e: React.DragEvent, index: number) => {
        setDraggedIndex(index);
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', String(index));
    };

    const handleDragOver = (e: React.DragEvent, index: number) => {
        e.preventDefault();
        if (draggedIndex === null || draggedIndex === index) return;
        setDragOverIndex(index);
    };

    const handleDrop = (e: React.DragEvent, dropIndex: number) => {
        e.preventDefault();
        if (draggedIndex === null || draggedIndex === dropIndex) {
            setDraggedIndex(null);
            setDragOverIndex(null);
            return;
        }
        const next = [...items];
        const [moved] = next.splice(draggedIndex, 1);
        next.splice(dropIndex, 0, moved);
        setDraggedIndex(null);
        setDragOverIndex(null);
        saveNewOrder(next);
    };

    const filterTabs = [
        { key: 'all' as const, label: `Semua (${metrics.total_items})` },
        { key: 'banner' as const, label: `Banner (${metrics.banner_count}/1)` },
        { key: 'slider' as const, label: `Slider (${metrics.slider_count})` },
        { key: 'popup' as const, label: `Popup (${metrics.popup_count})` },
    ];

    return (
        <AdminLayout
            title="Banner, Slider & Popup"
            subtitle="Kelola materi promosi terpadu dalam 1 database. Centang penempatan apakah item tampil sebagai Banner (maks. 1), Hero Slider, atau Popup."
        >
            <Head title="Kelola Banner & Slider - Admin Panel" />

            <div className="space-y-6">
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
                                {metrics.active_items} <span className="text-sm font-normal text-muted-foreground">/ {metrics.total_items}</span>
                            </div>
                            <p className="text-[11px] text-muted-foreground mt-1">
                                Materi promosi aktif di beranda
                            </p>
                        </CardContent>
                    </Card>

                    <Card className="shadow-xs">
                        <CardHeader className="flex flex-row items-center justify-between pb-2">
                            <CardTitle className="text-xs sm:text-sm font-medium text-muted-foreground">
                                Slot Banner
                            </CardTitle>
                            <LayoutTemplate className="size-4 text-[#4A070B]" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-xl sm:text-2xl font-bold">{metrics.banner_count} / 1</div>
                            <p className="text-[11px] text-muted-foreground mt-1">
                                Maksimal 1 banner tengah beranda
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
                                    <Link href="/manajemen-banner/create" className="flex items-center gap-1.5">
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

                {/* 3. Unified Table List */}
                <Card className="shadow-xs overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="border-b bg-muted/50 text-[11px] uppercase tracking-wider text-muted-foreground">
                                    <th className="h-10 px-4 text-left font-medium w-20">Urutan</th>
                                    <th className="h-10 px-4 text-left font-medium">Media &amp; Judul</th>
                                    <th className="h-10 px-4 text-left font-medium">Penempatan</th>
                                    <th className="h-10 px-4 text-left font-medium">Tautan &amp; Bahasa Inggris</th>
                                    <th className="h-10 px-4 text-center font-medium">Status</th>
                                    <th className="h-10 px-4 text-right font-medium">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y text-xs">
                                {items.length === 0 ? (
                                    <tr>
                                        <td colSpan={6} className="p-8 text-center text-muted-foreground">
                                            <div className="flex flex-col items-center justify-center gap-2">
                                                <LayoutTemplate className="size-8 text-muted-foreground/40" />
                                                <p className="text-sm font-medium text-foreground">Belum ada data banner, slider, atau popup</p>
                                                <p className="text-xs text-muted-foreground">Klik &ldquo;Tambah Promosi&rdquo; untuk membuat materi promosi baru.</p>
                                            </div>
                                        </td>
                                    </tr>
                                ) : (
                                    items.map((banner, index) => (
                                        <tr
                                            key={banner.id}
                                            draggable={canReorder}
                                            onDragStart={(e) => canReorder && handleDragStart(e, index)}
                                            onDragOver={(e) => canReorder && handleDragOver(e, index)}
                                            onDrop={(e) => canReorder && handleDrop(e, index)}
                                            onDragEnd={() => {
                                                setDraggedIndex(null);
                                                setDragOverIndex(null);
                                            }}
                                            className={`hover:bg-muted/50 transition-colors ${
                                                dragOverIndex === index ? 'bg-primary/5 ring-1 ring-inset ring-primary/40' : ''
                                            }`}
                                        >
                                            <td className="p-4 align-middle text-muted-foreground font-mono">
                                                <div className="flex items-center gap-1.5">
                                                    {canReorder && (
                                                        <GripVertical className="size-4 text-muted-foreground/50 cursor-grab shrink-0" />
                                                    )}
                                                    <span>#{(banners.current_page - 1) * 50 + index + 1}</span>
                                                    {canReorder && (
                                                        <div className="flex flex-col ml-1">
                                                            <button
                                                                type="button"
                                                                disabled={index === 0 || isSavingOrder}
                                                                onClick={() => handleMoveUp(index)}
                                                                className="p-0.5 hover:text-foreground disabled:opacity-30 cursor-pointer"
                                                                title="Naikkan urutan"
                                                            >
                                                                <ChevronUp className="size-3" />
                                                            </button>
                                                            <button
                                                                type="button"
                                                                disabled={index === items.length - 1 || isSavingOrder}
                                                                onClick={() => handleMoveDown(index)}
                                                                className="p-0.5 hover:text-foreground disabled:opacity-30 cursor-pointer"
                                                                title="Turunkan urutan"
                                                            >
                                                                <ChevronDown className="size-3" />
                                                            </button>
                                                        </div>
                                                    )}
                                                </div>
                                            </td>

                                            {/* Media & Title */}
                                            <td className="p-4 align-middle font-medium text-foreground">
                                                <div className="flex items-center gap-3">
                                                    <div className="w-20 h-14 rounded-md border bg-muted flex items-center justify-center overflow-hidden shrink-0 shadow-xs relative">
                                                        {banner.image ? (
                                                            isVideoUrl(banner.image) ? (
                                                                <>
                                                                    <video
                                                                        src={banner.image}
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
                                                                        src={banner.image}
                                                                        alt={banner.title}
                                                                        className="size-full object-cover"
                                                                        onError={(e) => {
                                                                            (e.target as HTMLElement).style.display = 'none';
                                                                        }}
                                                                    />
                                                                    {isGifUrl(banner.image) && (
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
                                                    <div className="max-w-xs space-y-1">
                                                        {banner.subtitle && (
                                                            <Badge variant="outline" className="text-[10px] py-0 px-1.5 h-4 bg-muted/40 font-normal">
                                                                {banner.subtitle}
                                                            </Badge>
                                                        )}
                                                        <div className="font-semibold text-foreground line-clamp-1">
                                                            {banner.title || `Popup Promo #${banner.id}`}
                                                        </div>
                                                        {banner.description && (
                                                            <p className="text-[11px] text-muted-foreground line-clamp-1">
                                                                {banner.description}
                                                            </p>
                                                        )}
                                                    </div>
                                                </div>
                                            </td>

                                            {/* Placement Badges */}
                                            <td className="p-4 align-middle">
                                                <div className="flex flex-wrap gap-1.5">
                                                    {banner.is_banner && (
                                                        <Badge className="bg-[#4A070B] text-white text-[10px] border-0">
                                                            Banner
                                                        </Badge>
                                                    )}
                                                    {banner.is_slider && (
                                                        <Badge variant="outline" className="bg-sky-500/10 text-sky-700 dark:text-sky-300 border-sky-500/30 text-[10px]">
                                                            Slider
                                                        </Badge>
                                                    )}
                                                    {banner.is_popup && (
                                                        <Badge variant="outline" className="bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 text-[10px]">
                                                            Popup
                                                        </Badge>
                                                    )}
                                                </div>
                                            </td>

                                            {/* Links & English */}
                                            <td className="p-4 align-middle max-w-xs space-y-1">
                                                <div className="flex items-center gap-1.5 text-[11px] text-foreground font-medium">
                                                    <LinkIcon className="size-3 text-primary shrink-0" />
                                                    <code className="bg-muted px-1.5 py-0.5 rounded text-[10px] text-primary truncate max-w-[180px]">
                                                        {banner.button_link || '/products'}
                                                    </code>
                                                </div>
                                                {banner.title_en ? (
                                                    <div className="text-[11px] text-muted-foreground line-clamp-1 flex items-center gap-1">
                                                        <Globe className="size-3 shrink-0" />
                                                        <span className="truncate">{banner.title_en}</span>
                                                    </div>
                                                ) : (
                                                    <span className="text-muted-foreground/60 italic text-[10px] block">
                                                        EN belum diisi
                                                    </span>
                                                )}
                                            </td>

                                            {/* Status */}
                                            <td className="p-4 align-middle text-center">
                                                <Button
                                                    variant="ghost"
                                                    size="sm"
                                                    onClick={() => handleToggleActive(banner)}
                                                    disabled={togglingId === banner.id}
                                                    className="h-7 text-xs px-2 cursor-pointer"
                                                >
                                                    {banner.is_active ? (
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
                                            </td>

                                            {/* Actions */}
                                            <td className="p-4 align-middle text-right">
                                                <div className="flex items-center justify-end gap-1">
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        className="size-8 cursor-pointer"
                                                        asChild
                                                    >
                                                        <Link href={`/manajemen-banner/${banner.id}/edit`}>
                                                            <Edit3 className="size-3.5" />
                                                            <span className="sr-only">Edit</span>
                                                        </Link>
                                                    </Button>
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        onClick={() => setDeleteTarget(banner)}
                                                        className="size-8 text-destructive hover:text-destructive hover:bg-destructive/10 cursor-pointer"
                                                    >
                                                        <Trash2 className="size-3.5" />
                                                        <span className="sr-only">Hapus</span>
                                                    </Button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>

                    {banners.last_page > 1 && (
                        <div className="p-4 border-t flex items-center justify-between text-xs text-muted-foreground">
                            <div>
                                Menampilkan halaman <span className="font-medium text-foreground">{banners.current_page}</span> dari{' '}
                                <span className="font-medium text-foreground">{banners.last_page}</span>
                            </div>
                            <div className="flex gap-1">
                                {banners.links.map((link, idx) => (
                                    <Button
                                        key={idx}
                                        variant={link.active ? 'default' : 'outline'}
                                        size="sm"
                                        disabled={!link.url}
                                        asChild={Boolean(link.url)}
                                        className="h-8 px-3 text-xs"
                                    >
                                        {link.url ? (
                                            <Link href={link.url} dangerouslySetInnerHTML={{ __html: link.label }} />
                                        ) : (
                                            <span dangerouslySetInnerHTML={{ __html: link.label }} />
                                        )}
                                    </Button>
                                ))}
                            </div>
                        </div>
                    )}
                </Card>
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
