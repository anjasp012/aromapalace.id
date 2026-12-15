import React, { useState, useRef } from 'react';
import { router, useForm } from '@inertiajs/react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    Truck,
    Plus,
    Edit3,
    Trash2,
    Upload,
    CheckCircle2,
    XCircle,
    Loader2,
} from 'lucide-react';

export interface ManualCourierItem {
    id: number;
    name: string;
    code: string;
    service_name: string;
    service_code: string;
    etd?: string | null;
    logo?: string | null;
    is_active: boolean;
    sort_order: number;
}

interface ManualCouriersSectionProps {
    manualCouriers: ManualCourierItem[];
}

export default function ManualCouriersSection({ manualCouriers = [] }: ManualCouriersSectionProps) {
    const [modalOpen, setModalOpen] = useState(false);
    const [editingCourier, setEditingCourier] = useState<ManualCourierItem | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<ManualCourierItem | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);
    const [togglingId, setTogglingId] = useState<number | null>(null);

    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const [previewLogo, setPreviewLogo] = useState<string | null>(null);

    const { data, setData, post, processing, errors, reset, clearErrors } = useForm<{
        _method?: string;
        name: string;
        code: string;
        service_name: string;
        service_code: string;
        etd: string;
        logo: File | null;
        is_active: boolean;
    }>({
        name: '',
        code: '',
        service_name: 'Regular',
        service_code: 'REG',
        etd: '2-3 Hari',
        logo: null,
        is_active: true,
    });

    const openCreateModal = () => {
        setEditingCourier(null);
        reset();
        clearErrors();
        setData({
            name: '',
            code: '',
            service_name: 'Regular',
            service_code: 'REG',
            etd: '2-3 Hari',
            logo: null,
            is_active: true,
        });
        setPreviewLogo(null);
        setModalOpen(true);
    };

    const openEditModal = (courier: ManualCourierItem) => {
        setEditingCourier(courier);
        clearErrors();
        setData({
            _method: 'put',
            name: courier.name,
            code: courier.code,
            service_name: courier.service_name || 'Regular',
            service_code: courier.service_code || 'REG',
            etd: courier.etd || '',
            logo: null,
            is_active: Boolean(courier.is_active),
        });
        setPreviewLogo(courier.logo || null);
        setModalOpen(true);
    };

    const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        setData('logo', file);
        setPreviewLogo(URL.createObjectURL(file));
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        const url = editingCourier
            ? `/layanan-pengiriman/manual-couriers/${editingCourier.id}`
            : '/layanan-pengiriman/manual-couriers';

        post(url, {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                setModalOpen(false);
                reset();
                setPreviewLogo(null);
            },
        });
    };

    const handleToggleActive = (courier: ManualCourierItem) => {
        setTogglingId(courier.id);
        router.patch(
            `/layanan-pengiriman/manual-couriers/${courier.id}/toggle`,
            {},
            {
                preserveScroll: true,
                onFinish: () => setTogglingId(null),
            }
        );
    };

    const handleDelete = () => {
        if (!deleteTarget) return;
        setIsDeleting(true);
        router.delete(`/layanan-pengiriman/manual-couriers/${deleteTarget.id}`, {
            preserveScroll: true,
            onFinish: () => {
                setIsDeleting(false);
                setDeleteTarget(null);
            },
        });
    };

    return (
        <div className="space-y-4 pt-2">
            <Card className="shadow-xs border-border/80">
                <CardHeader className="pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                        <div className="flex items-center gap-2 text-[#4A070B] dark:text-red-400">
                            <Truck className="size-4.5" />
                            <CardTitle className="text-base font-bold">Ekspedisi Manual (Tambahan)</CardTitle>
                            <Badge variant="outline" className="text-[11px]">
                                {manualCouriers.length} Kurir
                            </Badge>
                        </div>
                        <CardDescription className="text-xs">
                            Tambahkan ekspedisi manual (misal: TIKI, POS, dll.) beserta nama, kode, dan foto logo. Ongkir otomatis dihitung dari rata-rata harga layanan Regular kurir API.
                        </CardDescription>
                    </div>

                    <Button
                        type="button"
                        size="sm"
                        onClick={openCreateModal}
                        className="bg-[#4A070B] hover:bg-[#380508] text-white shadow-xs gap-1.5 shrink-0 cursor-pointer"
                    >
                        <Plus className="size-4" />
                        <span>Tambah Ekspedisi</span>
                    </Button>
                </CardHeader>

                <CardContent className="p-0 border-t">
                    {manualCouriers.length === 0 ? (
                        <div className="p-8 text-center text-xs text-muted-foreground">
                            Belum ada ekspedisi manual. Klik <strong>Tambah Ekspedisi</strong> untuk menambahkan kurir baru.
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="border-b bg-muted/40 text-[11px] uppercase tracking-wider text-muted-foreground">
                                        <th className="h-9 px-4 font-medium">Logo &amp; Nama Ekspedisi</th>
                                        <th className="h-9 px-4 font-medium">Kode</th>
                                        <th className="h-9 px-4 font-medium">Layanan &amp; Estimasi</th>
                                        <th className="h-9 px-4 text-center font-medium">Status</th>
                                        <th className="h-9 px-4 text-right font-medium">Aksi</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y text-xs">
                                    {manualCouriers.map((courier) => (
                                        <tr key={courier.id} className="hover:bg-muted/30 transition-colors">
                                            <td className="p-4 align-middle">
                                                <div className="flex items-center gap-3">
                                                    <div className="h-9 w-16 rounded-md border bg-white flex items-center justify-center p-1 overflow-hidden shrink-0">
                                                        {courier.logo ? (
                                                            <img
                                                                src={courier.logo}
                                                                alt={courier.name}
                                                                className="h-full w-full object-contain"
                                                            />
                                                        ) : (
                                                            <Truck className="size-4 text-muted-foreground" />
                                                        )}
                                                    </div>
                                                    <div>
                                                        <div className="font-semibold text-foreground">{courier.name}</div>
                                                        <div className="text-[11px] text-muted-foreground">
                                                            Tarif otomatis rata-rata Regular API
                                                        </div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="p-4 align-middle">
                                                <Badge variant="outline" className="font-mono text-[11px]">
                                                    {courier.code}
                                                </Badge>
                                            </td>
                                            <td className="p-4 align-middle">
                                                <div className="font-medium text-foreground">
                                                    {courier.service_name} ({courier.service_code})
                                                </div>
                                                {courier.etd && (
                                                    <div className="text-[11px] text-muted-foreground">
                                                        Estimasi: {courier.etd}
                                                    </div>
                                                )}
                                            </td>
                                            <td className="p-4 align-middle text-center">
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="sm"
                                                    onClick={() => handleToggleActive(courier)}
                                                    disabled={togglingId === courier.id}
                                                    className="h-7 text-xs px-2 cursor-pointer"
                                                >
                                                    {courier.is_active ? (
                                                        <Badge className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20 font-medium">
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
                                            <td className="p-4 align-middle text-right">
                                                <div className="flex items-center justify-end gap-1">
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="icon"
                                                        onClick={() => openEditModal(courier)}
                                                        className="size-8 cursor-pointer"
                                                    >
                                                        <Edit3 className="size-3.5" />
                                                    </Button>
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="icon"
                                                        onClick={() => setDeleteTarget(courier)}
                                                        className="size-8 text-destructive hover:text-destructive hover:bg-destructive/10 cursor-pointer"
                                                    >
                                                        <Trash2 className="size-3.5" />
                                                    </Button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </CardContent>
            </Card>

            {/* Add / Edit Modal */}
            <Dialog open={modalOpen} onOpenChange={setModalOpen}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle>{editingCourier ? 'Edit Ekspedisi Manual' : 'Tambah Ekspedisi Manual'}</DialogTitle>
                        <DialogDescription className="text-xs">
                            Isi nama, kode, dan foto logo ekspedisi. Harga di checkout otomatis mengambil rata-rata layanan Regular dari API.
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                                <label className="text-xs font-semibold">
                                    Nama Ekspedisi <span className="text-destructive">*</span>
                                </label>
                                <Input
                                    value={data.name}
                                    onChange={(e) => setData('name', e.target.value)}
                                    placeholder="Contoh: TIKI"
                                    className="h-9 text-xs"
                                    required
                                />
                                {errors.name && <p className="text-[11px] text-destructive">{errors.name}</p>}
                            </div>
                            <div className="space-y-1.5">
                                <label className="text-xs font-semibold">
                                    Kode Ekspedisi <span className="text-destructive">*</span>
                                </label>
                                <Input
                                    value={data.code}
                                    onChange={(e) => setData('code', e.target.value.toUpperCase())}
                                    placeholder="Contoh: TIKI"
                                    className="h-9 text-xs font-mono uppercase"
                                    required
                                />
                                {errors.code && <p className="text-[11px] text-destructive">{errors.code}</p>}
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                                <label className="text-xs font-semibold">Nama Layanan</label>
                                <Input
                                    value={data.service_name}
                                    onChange={(e) => setData('service_name', e.target.value)}
                                    placeholder="Regular"
                                    className="h-9 text-xs"
                                />
                            </div>
                            <div className="space-y-1.5">
                                <label className="text-xs font-semibold">Kode Layanan</label>
                                <Input
                                    value={data.service_code}
                                    onChange={(e) => setData('service_code', e.target.value.toUpperCase())}
                                    placeholder="REG"
                                    className="h-9 text-xs font-mono uppercase"
                                />
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <label className="text-xs font-semibold">Estimasi Pengiriman (Opsional)</label>
                            <Input
                                value={data.etd}
                                onChange={(e) => setData('etd', e.target.value)}
                                placeholder="Contoh: 2-3 Hari"
                                className="h-9 text-xs"
                            />
                        </div>

                        <div className="space-y-1.5">
                            <label className="text-xs font-semibold">Foto / Logo Ekspedisi</label>
                            <input
                                ref={fileInputRef}
                                type="file"
                                accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
                                className="hidden"
                                onChange={handleLogoChange}
                            />
                            <div className="flex items-center gap-3">
                                <div className="h-12 w-20 rounded-md border bg-white flex items-center justify-center p-1 overflow-hidden shrink-0">
                                    {previewLogo ? (
                                        <img src={previewLogo} alt="Preview Logo" className="h-full w-full object-contain" />
                                    ) : (
                                        <Truck className="size-5 text-muted-foreground" />
                                    )}
                                </div>
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => fileInputRef.current?.click()}
                                    className="gap-1.5 text-xs cursor-pointer"
                                >
                                    <Upload className="size-3.5" />
                                    <span>{previewLogo ? 'Ganti Logo' : 'Unggah Logo'}</span>
                                </Button>
                            </div>
                            {errors.logo && <p className="text-[11px] text-destructive">{errors.logo}</p>}
                        </div>

                        <label className="flex items-center gap-2 text-xs font-medium cursor-pointer pt-1">
                            <input
                                type="checkbox"
                                checked={data.is_active}
                                onChange={(e) => setData('is_active', e.target.checked)}
                                className="size-4 rounded border-border text-[#4A070B] focus:ring-[#4A070B]"
                            />
                            <span>Aktifkan ekspedisi ini di halaman checkout</span>
                        </label>

                        <DialogFooter className="pt-2">
                            <Button type="button" variant="outline" size="sm" onClick={() => setModalOpen(false)}>
                                Batal
                            </Button>
                            <Button
                                type="submit"
                                size="sm"
                                disabled={processing}
                                className="bg-[#4A070B] hover:bg-[#380508] text-white cursor-pointer"
                            >
                                {processing ? (
                                    <>
                                        <Loader2 className="size-3.5 animate-spin mr-1.5" />
                                        <span>Menyimpan...</span>
                                    </>
                                ) : (
                                    <span>Simpan</span>
                                )}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Delete Confirmation Modal */}
            <Dialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Hapus Ekspedisi Manual</DialogTitle>
                        <DialogDescription>
                            Yakin ingin menghapus ekspedisi <strong>{deleteTarget?.name}</strong>?
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button variant="outline" size="sm" onClick={() => setDeleteTarget(null)} disabled={isDeleting}>
                            Batal
                        </Button>
                        <Button variant="destructive" size="sm" onClick={handleDelete} disabled={isDeleting} className="cursor-pointer">
                            {isDeleting ? 'Menghapus...' : 'Ya, Hapus'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
