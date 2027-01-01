import React from 'react';
import { Loader2 } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';

export interface PaymentMethodModalItem {
    id: string;
    name: string;
    description?: string | null;
    icon?: string | null;
    logo?: string;
    logoStyle?: string;
    is_manual?: boolean;
}

interface PaymentMethodModalProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    methods: PaymentMethodModalItem[];
    selectedId: string;
    onSelect: (id: string) => void;
    loadingId?: string | null;
    isEn?: boolean;
    title?: string;
    description?: string;
}

function formatPaymentImageUrl(icon: string): string {
    if (icon.startsWith('http://') || icon.startsWith('https://') || icon.startsWith('/')) {
        return icon;
    }
    return `/storage/${icon.replace(/^\/+/, '')}`;
}

function isPaymentIconImage(icon?: string | null): boolean {
    if (!icon) return false;
    return (
        icon.startsWith('http://') ||
        icon.startsWith('https://') ||
        icon.startsWith('/') ||
        /\.(png|jpe?g|webp|svg|gif)(\?.*)?$/i.test(icon)
    );
}

export default function PaymentMethodModal({
    open,
    onOpenChange,
    methods,
    selectedId,
    onSelect,
    loadingId = null,
    isEn = false,
    title,
    description,
}: PaymentMethodModalProps) {
    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-lg max-h-[85vh] flex flex-col p-0 overflow-hidden">
                <DialogHeader className="px-5 py-4 border-b border-border/80">
                    <DialogTitle className="text-base font-bold">
                        {title || (isEn ? 'Payment Method' : 'Metode Pembayaran')}
                    </DialogTitle>
                    <DialogDescription className="text-xs">
                        {description || (isEn ? 'Choose your preferred payment method.' : 'Pilih metode pembayaran yang ingin Anda gunakan.')}
                    </DialogDescription>
                </DialogHeader>
                <div className="p-4 overflow-y-auto space-y-2.5">
                    {methods.map((pm) => {
                        const isSelected = selectedId === pm.id;
                        const isLoadingThis = loadingId === pm.id;
                        const hasImage = isPaymentIconImage(pm.icon);
                        return (
                            <div
                                key={pm.id}
                                onClick={() => {
                                    if (loadingId === null) {
                                        onSelect(pm.id);
                                    }
                                }}
                                className={`rounded-md p-3 flex items-center justify-between gap-2.5 transition select-none ${
                                    isSelected
                                        ? 'border-2 border-[#4A070B] dark:border-[#E8D0BA] bg-[#4A070B]/5 dark:bg-[#E8D0BA]/5 cursor-pointer'
                                        : loadingId !== null
                                          ? 'border border-border/80 bg-background/50 opacity-60 cursor-wait'
                                          : 'border border-border/80 hover:border-border bg-background/50 cursor-pointer'
                                }`}
                            >
                                <div className="flex items-center gap-2.5 min-w-0">
                                    {hasImage ? (
                                        <div className="w-12 h-7 rounded border border-border/60 bg-white dark:bg-muted p-0.5 flex items-center justify-center shrink-0 overflow-hidden">
                                            <img
                                                src={formatPaymentImageUrl(pm.icon!)}
                                                alt={pm.name}
                                                className="max-h-full max-w-full object-contain"
                                            />
                                        </div>
                                    ) : null}
                                    <span
                                        style={{ display: hasImage ? 'none' : 'inline-flex' }}
                                        className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded-sm shrink-0 tracking-tight ${pm.logoStyle || 'bg-muted text-foreground'}`}
                                    >
                                        {pm.logo || pm.name.slice(0, 4).toUpperCase()}
                                    </span>
                                    <div className="min-w-0">
                                        <div className="flex items-center gap-1.5 flex-wrap">
                                            <span className="text-xs font-bold text-foreground block truncate">
                                                {pm.name}
                                            </span>
                                            {pm.is_manual ? (
                                                <span className="text-[9.5px] font-bold px-1.5 py-0.2 rounded-sm bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/30 shrink-0">
                                                    {isEn ? 'Manual' : 'Konfirmasi Manual'}
                                                </span>
                                            ) : (
                                                <span className="text-[9.5px] font-bold px-1.5 py-0.2 rounded-sm bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 shrink-0">
                                                    {isEn ? 'Automatic' : 'Otomatis'}
                                                </span>
                                            )}
                                        </div>
                                        {pm.description && (
                                            <span className="text-[10.5px] text-muted-foreground block truncate">
                                                {pm.description}
                                            </span>
                                        )}
                                    </div>
                                </div>
                                {isLoadingThis ? (
                                    <Loader2 className="w-4 h-4 animate-spin text-[#4A070B] dark:text-[#E8D0BA] shrink-0" />
                                ) : (
                                    <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${isSelected ? 'border-[#4A070B] dark:border-[#E8D0BA]' : 'border-muted-foreground/40'}`}>
                                        {isSelected && <div className="w-2 h-2 rounded-full bg-[#4A070B] dark:bg-[#E8D0BA]" />}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            </DialogContent>
        </Dialog>
    );
}
