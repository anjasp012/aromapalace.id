import React from 'react';
import { Head, useForm } from '@inertiajs/react';
import AdminLayout from '@/layouts/AdminLayout';
import {
    LifeBuoy,
    HelpCircle,
    Truck,
    ShieldCheck,
    FileText,
    Plus,
    Trash2,
    ArrowUp,
    ArrowDown,
    Save,
    Loader2,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

export interface CustomerCareFaqItem {
    id?: number;
    question_id: string;
    answer_id: string;
    question_en: string;
    answer_en: string;
    is_active: boolean;
}

export interface CustomerCareConfig {
    title_id: string;
    title_en: string;
    subtitle_id: string;
    subtitle_en: string;
    faqs: CustomerCareFaqItem[];
    shipping_title_id: string;
    shipping_title_en: string;
    shipping_content_id: string;
    shipping_content_en: string;
    returns_title_id: string;
    returns_title_en: string;
    returns_content_id: string;
    returns_content_en: string;
    terms_title_id: string;
    terms_title_en: string;
    terms_content_id: string;
    terms_content_en: string;
}

interface CustomerCareIndexProps {
    customerCare: CustomerCareConfig;
}

export default function CustomerCareIndex({ customerCare }: CustomerCareIndexProps) {
    const { data, setData, post, processing, errors } = useForm<CustomerCareConfig>({
        title_id: customerCare.title_id || 'Layanan Pelanggan & Bantuan',
        title_en: customerCare.title_en || '',
        subtitle_id: customerCare.subtitle_id || '',
        subtitle_en: customerCare.subtitle_en || '',
        faqs: Array.isArray(customerCare.faqs)
            ? customerCare.faqs.map((faq) => ({
                id: faq.id,
                question_id: faq.question_id || '',
                answer_id: faq.answer_id || '',
                question_en: faq.question_en || '',
                answer_en: faq.answer_en || '',
                is_active: faq.is_active ?? true,
            }))
            : [],
        shipping_title_id: customerCare.shipping_title_id || 'Kebijakan Pengiriman:',
        shipping_title_en: customerCare.shipping_title_en || '',
        shipping_content_id: customerCare.shipping_content_id || '',
        shipping_content_en: customerCare.shipping_content_en || '',
        returns_title_id: customerCare.returns_title_id || 'Garansi & Retur:',
        returns_title_en: customerCare.returns_title_en || '',
        returns_content_id: customerCare.returns_content_id || '',
        returns_content_en: customerCare.returns_content_en || '',
        terms_title_id: customerCare.terms_title_id || 'Syarat & Ketentuan:',
        terms_title_en: customerCare.terms_title_en || '',
        terms_content_id: customerCare.terms_content_id || '',
        terms_content_en: customerCare.terms_content_en || '',
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        post('/layanan-pelanggan', {
            preserveScroll: true,
        });
    };

    const handleAddFaq = () => {
        setData('faqs', [
            ...data.faqs,
            { question_id: '', answer_id: '', question_en: '', answer_en: '', is_active: true },
        ]);
    };

    const handleUpdateFaq = <K extends keyof CustomerCareFaqItem>(
        index: number,
        field: K,
        value: CustomerCareFaqItem[K]
    ) => {
        const next = data.faqs.map((item, idx) =>
            idx === index ? { ...item, [field]: value } : item
        );
        setData('faqs', next);
    };

    const handleRemoveFaq = (index: number) => {
        setData(
            'faqs',
            data.faqs.filter((_, idx) => idx !== index)
        );
    };

    const handleMoveFaq = (index: number, direction: -1 | 1) => {
        const target = index + direction;
        if (target < 0 || target >= data.faqs.length) {
            return;
        }
        const next = [...data.faqs];
        const [moved] = next.splice(index, 1);
        next.splice(target, 0, moved);
        setData('faqs', next);
    };

    const getError = (key: string): string | undefined => {
        return (errors as Record<string, string | undefined>)[key];
    };

    const policySections = [
        {
            tab: 'shipping',
            label: 'Pengiriman',
            icon: Truck,
            titleIdKey: 'shipping_title_id' as const,
            titleEnKey: 'shipping_title_en' as const,
            contentIdKey: 'shipping_content_id' as const,
            contentEnKey: 'shipping_content_en' as const,
            titleIdPlaceholder: 'Kebijakan Pengiriman:',
            titleEnPlaceholder: 'Shipping Policy:',
            helperText: 'Pisahkan paragraf dengan menekan Enter (baris baru).',
        },
        {
            tab: 'returns',
            label: 'Garansi',
            icon: ShieldCheck,
            titleIdKey: 'returns_title_id' as const,
            titleEnKey: 'returns_title_en' as const,
            contentIdKey: 'returns_content_id' as const,
            contentEnKey: 'returns_content_en' as const,
            titleIdPlaceholder: 'Garansi & Retur:',
            titleEnPlaceholder: 'Warranty & Returns:',
            helperText: 'Pisahkan paragraf dengan menekan Enter (baris baru).',
        },
        {
            tab: 'terms',
            label: 'Ketentuan',
            icon: FileText,
            titleIdKey: 'terms_title_id' as const,
            titleEnKey: 'terms_title_en' as const,
            contentIdKey: 'terms_content_id' as const,
            contentEnKey: 'terms_content_en' as const,
            titleIdPlaceholder: 'Syarat & Ketentuan:',
            titleEnPlaceholder: 'Terms & Conditions:',
            helperText: 'Pisahkan paragraf dengan menekan Enter (baris baru).',
        },
    ];

    return (
        <AdminLayout
            title="Layanan Pelanggan & Bantuan"
            subtitle="Kelola konten FAQ, Pengiriman, Garansi, dan Syarat & Ketentuan pada popup bantuan storefront."
        >
            <Head title="Layanan Pelanggan & Bantuan - Admin Aroma Palace" />

            <form onSubmit={handleSubmit} className="w-full space-y-6 pb-12">
                {/* Header Action Bar */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-card p-4 sm:p-6 rounded-2xl border shadow-xs">
                    <div className="space-y-1">
                        <div className="flex items-center gap-2">
                            <span className="p-2 rounded-xl bg-[#4A070B]/10 text-[#4A070B] dark:bg-[#4A070B]/20 dark:text-red-400">
                                <LifeBuoy className="size-5" />
                            </span>
                            <h1 className="text-xl font-bold tracking-tight text-foreground">
                                Layanan Pelanggan &amp; Bantuan
                            </h1>
                        </div>
                        <p className="text-xs sm:text-sm text-muted-foreground">
                            Atur isi popup &ldquo;Layanan Pelanggan &amp; Bantuan&rdquo; (FAQ, Pengiriman, Garansi, dan Ketentuan) dalam Bahasa Indonesia dan Inggris.
                        </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                        <Button
                            type="submit"
                            disabled={processing}
                            className="bg-[#4A070B] hover:bg-[#380508] text-white shadow-xs gap-2 px-5 font-medium cursor-pointer"
                        >
                            {processing ? (
                                <>
                                    <Loader2 className="size-4 animate-spin" />
                                    <span>Menyimpan...</span>
                                </>
                            ) : (
                                <>
                                    <Save className="size-4" />
                                    <span>Simpan Perubahan</span>
                                </>
                            )}
                        </Button>
                    </div>
                </div>

                {/* Section 1: Header Popup */}
                <Card className="shadow-xs border-border/80">
                    <CardHeader className="pb-4">
                        <CardTitle className="text-base font-bold">Judul &amp; Deskripsi Popup</CardTitle>
                        <CardDescription className="text-xs">
                            Ditampilkan di bagian paling atas popup saat pelanggan mengklik menu FAQ, Pengiriman, Garansi, atau Ketentuan di footer.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                            <label className="text-xs font-semibold text-foreground">
                                Judul Popup (Indonesia) <span className="text-destructive">*</span>
                            </label>
                            <Input
                                type="text"
                                value={data.title_id}
                                onChange={(e) => setData('title_id', e.target.value)}
                                placeholder="Layanan Pelanggan & Bantuan"
                                className="h-10 text-sm"
                                required
                            />
                            {errors.title_id && <p className="text-xs text-destructive">{errors.title_id}</p>}
                        </div>

                        <div className="space-y-1.5">
                            <label className="text-xs font-semibold text-foreground">
                                Popup Title (English)
                            </label>
                            <Input
                                type="text"
                                value={data.title_en}
                                onChange={(e) => setData('title_en', e.target.value)}
                                placeholder="Customer Service & Help"
                                className="h-10 text-sm"
                            />
                            {errors.title_en && <p className="text-xs text-destructive">{errors.title_en}</p>}
                        </div>

                        <div className="space-y-1.5">
                            <label className="text-xs font-semibold text-foreground">
                                Deskripsi Singkat (Indonesia) <span className="text-destructive">*</span>
                            </label>
                            <Textarea
                                rows={2}
                                value={data.subtitle_id}
                                onChange={(e) => setData('subtitle_id', e.target.value)}
                                placeholder="Informasi lengkap seputar pembelian, pengiriman, dan garansi wewangian kami."
                                className="text-sm resize-none"
                                required
                            />
                            {errors.subtitle_id && <p className="text-xs text-destructive">{errors.subtitle_id}</p>}
                        </div>

                        <div className="space-y-1.5">
                            <label className="text-xs font-semibold text-foreground">
                                Short Description (English)
                            </label>
                            <Textarea
                                rows={2}
                                value={data.subtitle_en}
                                onChange={(e) => setData('subtitle_en', e.target.value)}
                                placeholder="Comprehensive information regarding orders, delivery, and guarantees for our fine fragrances."
                                className="text-sm resize-none"
                            />
                            {errors.subtitle_en && <p className="text-xs text-destructive">{errors.subtitle_en}</p>}
                        </div>
                    </CardContent>
                </Card>

                {/* Section 2: Tab FAQ (Accordion List) */}
                <Card className="shadow-xs border-border/80">
                    <CardHeader className="pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="space-y-1">
                            <div className="flex items-center gap-2 text-[#4A070B] dark:text-red-400">
                                <HelpCircle className="size-4.5" />
                                <CardTitle className="text-base font-bold">Daftar Tanya Jawab (FAQ)</CardTitle>
                                <Badge variant="secondary" className="text-[11px]">
                                    {data.faqs.length} Item
                                </Badge>
                            </div>
                            <CardDescription className="text-xs">
                                Tambah, ubah urutan, atau hapus daftar pertanyaan yang tampil di tab FAQ. Jika versi Inggris dikosongkan, otomatis memakai teks Indonesia.
                            </CardDescription>
                        </div>

                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={handleAddFaq}
                            className="gap-1.5 shrink-0 cursor-pointer"
                        >
                            <Plus className="size-4" />
                            <span>Tambah Pertanyaan</span>
                        </Button>
                    </CardHeader>

                    <CardContent className="space-y-4">
                        {data.faqs.length === 0 ? (
                            <div className="rounded-xl border border-dashed border-border p-8 text-center space-y-2">
                                <HelpCircle className="size-7 mx-auto text-muted-foreground/60" />
                                <p className="text-sm font-medium text-foreground">Belum ada item FAQ</p>
                                <p className="text-xs text-muted-foreground">
                                    Klik tombol &ldquo;Tambah Pertanyaan&rdquo; untuk membuat pertanyaan baru.
                                </p>
                            </div>
                        ) : (
                            data.faqs.map((faq, index) => (
                                <div
                                    key={index}
                                    className="rounded-xl border border-border/80 bg-muted/20 p-4 space-y-4"
                                >
                                    <div className="flex items-center justify-between gap-2 pb-2 border-b border-border/60">
                                        <div className="flex items-center gap-3">
                                            <span className="text-xs font-bold text-foreground">
                                                FAQ #{index + 1}
                                            </span>
                                            <label className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground cursor-pointer select-none">
                                                <input
                                                    type="checkbox"
                                                    checked={faq.is_active}
                                                    onChange={(e) => handleUpdateFaq(index, 'is_active', e.target.checked)}
                                                    className="size-3.5 rounded border-gray-300 text-[#4A070B] focus:ring-[#4A070B]"
                                                />
                                                <span>{faq.is_active ? 'Tampil' : 'Disembunyikan'}</span>
                                            </label>
                                        </div>
                                        <div className="flex items-center gap-1">
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="icon"
                                                disabled={index === 0}
                                                onClick={() => handleMoveFaq(index, -1)}
                                                className="h-7 w-7 cursor-pointer"
                                                title="Pindah ke atas"
                                            >
                                                <ArrowUp className="size-3.5" />
                                            </Button>
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="icon"
                                                disabled={index === data.faqs.length - 1}
                                                onClick={() => handleMoveFaq(index, 1)}
                                                className="h-7 w-7 cursor-pointer"
                                                title="Pindah ke bawah"
                                            >
                                                <ArrowDown className="size-3.5" />
                                            </Button>
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="icon"
                                                onClick={() => handleRemoveFaq(index)}
                                                className="h-7 w-7 text-destructive hover:text-destructive hover:bg-destructive/10 cursor-pointer"
                                                title="Hapus FAQ"
                                            >
                                                <Trash2 className="size-3.5" />
                                            </Button>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div className="space-y-3">
                                            <div className="space-y-1.5">
                                                <label className="text-xs font-semibold text-foreground">
                                                    Pertanyaan (Indonesia) <span className="text-destructive">*</span>
                                                </label>
                                                <Input
                                                    type="text"
                                                    value={faq.question_id}
                                                    onChange={(e) => handleUpdateFaq(index, 'question_id', e.target.value)}
                                                    placeholder="Contoh: Berapa lama daya tahan Extrait de Parfum?"
                                                    className="h-9 text-sm bg-background"
                                                    required
                                                />
                                                {getError(`faqs.${index}.question_id`) && (
                                                    <p className="text-xs text-destructive">{getError(`faqs.${index}.question_id`)}</p>
                                                )}
                                            </div>
                                            <div className="space-y-1.5">
                                                <label className="text-xs font-semibold text-foreground">
                                                    Jawaban (Indonesia) <span className="text-destructive">*</span>
                                                </label>
                                                <Textarea
                                                    rows={3}
                                                    value={faq.answer_id}
                                                    onChange={(e) => handleUpdateFaq(index, 'answer_id', e.target.value)}
                                                    placeholder="Tuliskan jawaban lengkap..."
                                                    className="text-sm bg-background resize-y"
                                                    required
                                                />
                                                {getError(`faqs.${index}.answer_id`) && (
                                                    <p className="text-xs text-destructive">{getError(`faqs.${index}.answer_id`)}</p>
                                                )}
                                            </div>
                                        </div>

                                        <div className="space-y-3">
                                            <div className="space-y-1.5">
                                                <label className="text-xs font-semibold text-foreground">
                                                    Question (English)
                                                </label>
                                                <Input
                                                    type="text"
                                                    value={faq.question_en}
                                                    onChange={(e) => handleUpdateFaq(index, 'question_en', e.target.value)}
                                                    placeholder="Example: How long does Extrait de Parfum last?"
                                                    className="h-9 text-sm bg-background"
                                                />
                                            </div>
                                            <div className="space-y-1.5">
                                                <label className="text-xs font-semibold text-foreground">
                                                    Answer (English)
                                                </label>
                                                <Textarea
                                                    rows={3}
                                                    value={faq.answer_en}
                                                    onChange={(e) => handleUpdateFaq(index, 'answer_en', e.target.value)}
                                                    placeholder="Write English answer (optional)..."
                                                    className="text-sm bg-background resize-y"
                                                />
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            ))
                        )}
                    </CardContent>
                </Card>

                {/* Section 3: Tab Pengiriman, Garansi & Ketentuan */}
                <Card className="shadow-xs border-border/80">
                    <CardHeader className="pb-4">
                        <CardTitle className="text-base font-bold">Konten Tab Kebijakan (Pengiriman, Garansi &amp; Ketentuan)</CardTitle>
                        <CardDescription className="text-xs">
                            Edit teks pada masing-masing tab di popup Layanan Pelanggan &amp; Bantuan. Setiap baris baru pada kolom isi akan tampil sebagai paragraf terpisah.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <Tabs defaultValue="shipping" className="w-full">
                            <TabsList className="grid grid-cols-3 w-full max-w-md mb-4">
                                {policySections.map((sec) => {
                                    const Icon = sec.icon;
                                    return (
                                        <TabsTrigger key={sec.tab} value={sec.tab} className="text-xs gap-1.5 cursor-pointer">
                                            <Icon className="size-3.5" />
                                            <span>{sec.label}</span>
                                        </TabsTrigger>
                                    );
                                })}
                            </TabsList>

                            {policySections.map((sec) => (
                                <TabsContent key={sec.tab} value={sec.tab} className="space-y-4">
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div className="space-y-4 p-4 rounded-xl border border-border/70 bg-muted/20">
                                            <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                                                Bahasa Indonesia
                                            </div>

                                            <div className="space-y-1.5">
                                                <label className="text-xs font-semibold text-foreground">
                                                    Judul Bagian <span className="text-destructive">*</span>
                                                </label>
                                                <Input
                                                    type="text"
                                                    value={data[sec.titleIdKey]}
                                                    onChange={(e) => setData(sec.titleIdKey, e.target.value)}
                                                    placeholder={sec.titleIdPlaceholder}
                                                    className="h-9 text-sm bg-background"
                                                    required
                                                />
                                                {getError(sec.titleIdKey) && (
                                                    <p className="text-xs text-destructive">{getError(sec.titleIdKey)}</p>
                                                )}
                                            </div>

                                            <div className="space-y-1.5">
                                                <label className="text-xs font-semibold text-foreground">
                                                    Isi Kebijakan <span className="text-destructive">*</span>
                                                </label>
                                                <Textarea
                                                    rows={6}
                                                    value={data[sec.contentIdKey]}
                                                    onChange={(e) => setData(sec.contentIdKey, e.target.value)}
                                                    className="text-sm bg-background resize-y"
                                                    required
                                                />
                                                <p className="text-[11px] text-muted-foreground">{sec.helperText}</p>
                                                {getError(sec.contentIdKey) && (
                                                    <p className="text-xs text-destructive">{getError(sec.contentIdKey)}</p>
                                                )}
                                            </div>
                                        </div>

                                        <div className="space-y-4 p-4 rounded-xl border border-border/70 bg-muted/20">
                                            <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                                                English Version (Opsional)
                                            </div>

                                            <div className="space-y-1.5">
                                                <label className="text-xs font-semibold text-foreground">
                                                    Section Heading
                                                </label>
                                                <Input
                                                    type="text"
                                                    value={data[sec.titleEnKey]}
                                                    onChange={(e) => setData(sec.titleEnKey, e.target.value)}
                                                    placeholder={sec.titleEnPlaceholder}
                                                    className="h-9 text-sm bg-background"
                                                />
                                                {getError(sec.titleEnKey) && (
                                                    <p className="text-xs text-destructive">{getError(sec.titleEnKey)}</p>
                                                )}
                                            </div>

                                            <div className="space-y-1.5">
                                                <label className="text-xs font-semibold text-foreground">
                                                    Policy Content
                                                </label>
                                                <Textarea
                                                    rows={6}
                                                    value={data[sec.contentEnKey]}
                                                    onChange={(e) => setData(sec.contentEnKey, e.target.value)}
                                                    placeholder="Separate paragraphs using Enter..."
                                                    className="text-sm bg-background resize-y"
                                                />
                                                <p className="text-[11px] text-muted-foreground">
                                                    Separate paragraphs using Enter. Falls back to Indonesian if left blank.
                                                </p>
                                                {getError(sec.contentEnKey) && (
                                                    <p className="text-xs text-destructive">{getError(sec.contentEnKey)}</p>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                </TabsContent>
                            ))}
                        </Tabs>
                    </CardContent>
                </Card>

                {/* Bottom Submit Action */}
                <div className="flex items-center justify-end gap-3 pt-2">
                    <Button
                        type="submit"
                        disabled={processing}
                        size="lg"
                        className="bg-[#4A070B] hover:bg-[#380508] text-white shadow-xs gap-2 px-8 font-semibold rounded-xl cursor-pointer"
                    >
                        {processing ? (
                            <>
                                <Loader2 className="size-4 animate-spin" />
                                <span>Menyimpan Perubahan...</span>
                            </>
                        ) : (
                            <>
                                <Save className="size-4" />
                                <span>Simpan Semua Perubahan</span>
                            </>
                        )}
                    </Button>
                </div>
            </form>
        </AdminLayout>
    );
}
