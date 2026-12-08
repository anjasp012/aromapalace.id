import { Head, Link, usePage, router } from '@inertiajs/react';
import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import useEmblaCarousel from 'embla-carousel-react';
import Autoplay from 'embla-carousel-autoplay';
import Layout from '@/components/Layout';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
} from '@/components/ui/dialog';
import ProductCard, { type ProductItem } from '@/components/ProductCard';
import ProductQuickViewModal from '@/components/ProductQuickViewModal';
import CategoryCard, { type CategoryItem } from '@/components/CategoryCard';
import VoucherCard, { type VoucherItem, formatVoucherBadge } from '@/components/VoucherCard';
import ArticleCard, { type ArticleItem } from '@/components/ArticleCard';
import BrandCard, { type BrandItem } from '@/components/BrandCard';
import { useTranslation } from '@/lib/i18n';
import { isVideoUrl } from '@/lib/utils';
import { Loader2, ChevronLeft, ChevronRight, X } from 'lucide-react';

export interface SliderPromoItem {
    id: number;
    title: string;
    title_en?: string | null;
    description?: string | null;
    description_en?: string | null;
    link?: string | null;
    thumbnail: string;
}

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
}

interface HomeProps {
    popularProducts?: ProductItem[];
    discountedProducts?: ProductItem[];
    recommendedProducts?: ProductItem[];
    scents?: CategoryItem[];
    categories?: CategoryItem[];
    brands?: BrandItem[];
    vouchers?: VoucherItem[];
    articles?: ArticleItem[];
    sliderPromos?: SliderPromoItem[];
    banner?: BannerItem | null;
    promoPopups?: BannerItem[];
}

export default function Home({
    popularProducts: propPopularProducts = [],
    discountedProducts: propDiscountedProducts = [],
    recommendedProducts: propRecommendedProducts = [],
    scents: propScents = [],
    categories: propCategories = [],
    brands: propBrands = [],
    vouchers: propVouchers = [],
    articles: propArticles = [],
    sliderPromos: propSliderPromos = [],
    banner: propBanner = null,
    promoPopups: propPromoPopups = [],
}: HomeProps) {
    const { props } = usePage<any>();
    const user = props?.auth?.user;
    const isAdmin = Boolean(props?.auth?.is_admin || user?.role === 'admin');
    const { t, pickText, isEn } = useTranslation();

    const [cachedHome] = useState<any>(() => {
        if (typeof window === 'undefined') return null;
        try {
            const raw = localStorage.getItem('aromapalace_cached_home');
            return raw ? JSON.parse(raw) : null;
        } catch {
            return null;
        }
    });

    const sliderPromosList: SliderPromoItem[] = propSliderPromos.length > 0
        ? propSliderPromos
        : (cachedHome?.sliderPromos || []);

    const banners = sliderPromosList.map((item) => ({
        id: item.id,
        title: pickText(item.title, item.title_en),
        subtitle: pickText(item.description || '', item.description_en),
        image: item.thumbnail,
        link: item.link || '/products',
    }));

    // Ensure enough slide items so Embla Carousel loop never leaves empty gaps on the left on slide 0
    const displayBanners = useMemo(() => {
        if (banners.length === 0) return [];
        if (banners.length === 1) return banners;
        if (banners.length === 2) return [...banners, ...banners, ...banners];
        if (banners.length < 5) return [...banners, ...banners];
        return banners;
    }, [banners]);

    const midBanner: BannerItem | null = propBanner || cachedHome?.banner || null;
    const promoPopups: BannerItem[] = propPromoPopups.length > 0
        ? propPromoPopups
        : (propPopularProducts.length === 0 && propSliderPromos.length === 0 ? (cachedHome?.promoPopups || []) : []);

    const [promoPopupOpen, setPromoPopupOpen] = useState(false);
    const [activePopupIndex, setActivePopupIndex] = useState(0);

    const promoPopupSignature = useMemo(
        () => promoPopups.map((p) => p.id).join(','),
        [promoPopups]
    );

    useEffect(() => {
        if (typeof window === 'undefined' || promoPopups.length === 0) return;

        const seenSignature = sessionStorage.getItem('aromapalace_promo_popup_seen_v1');
        if (seenSignature === promoPopupSignature) return;

        const timer = window.setTimeout(() => {
            setActivePopupIndex(0);
            setPromoPopupOpen(true);
        }, 450);

        return () => window.clearTimeout(timer);
    }, [promoPopupSignature, promoPopups.length]);

    const handleClosePromoPopup = () => {
        setPromoPopupOpen(false);
        if (typeof window !== 'undefined' && promoPopupSignature) {
            sessionStorage.setItem('aromapalace_promo_popup_seen_v1', promoPopupSignature);
        }
    };

    const [activeSlide, setActiveSlide] = useState(0);
    const [heroRef, heroApi] = useEmblaCarousel(
        { loop: true, align: 'center', duration: 25 },
        [Autoplay({ delay: 5000, stopOnInteraction: false, stopOnMouseEnter: true })]
    );

    const onHeroSelect = useCallback(() => {
        if (!heroApi) return;
        setActiveSlide(heroApi.selectedScrollSnap());
    }, [heroApi]);

    useEffect(() => {
        if (!heroApi) return;
        heroApi.on('select', onHeroSelect);
        heroApi.on('reInit', onHeroSelect);
        return () => {
            heroApi.off('select', onHeroSelect);
            heroApi.off('reInit', onHeroSelect);
        };
    }, [heroApi, onHeroSelect]);

    // 2. Wishlist State
    const [wishlistedIds, setWishlistedIds] = useState<number[]>(props?.auth?.wishlist_ids ?? []);

    useEffect(() => {
        if (props?.auth?.wishlist_ids) {
            setWishlistedIds(props.auth.wishlist_ids);
        }
    }, [props?.auth?.wishlist_ids]);

    const toggleWishlist = (id: number, name: string) => {
        if (isAdmin) return;
        if (!user) {
            router.visit('/login?notice=' + encodeURIComponent('Silakan masuk untuk menyimpan wewangian ke wishlist Anda.'));
            return;
        }
        setWishlistedIds((prev) => {
            const isFav = prev.includes(id);
            return isFav ? prev.filter((item) => item !== id) : [...prev, id];
        });
        router.post(
            '/wishlist/toggle',
            { product_id: id },
            {
                preserveScroll: true,
                onError: () => {
                    if (props?.auth?.wishlist_ids) {
                        setWishlistedIds(props.auth.wishlist_ids);
                    }
                },
            }
        );
    };

    // 3. Voucher Copied & Modal State
    const [copiedCodes, setCopiedCodes] = useState<Record<string, boolean>>({});
    const [selectedVoucher, setSelectedVoucher] = useState<VoucherItem | null>(null);

    const handleCopyCode = (code: string) => {
        window.copyPromoCode?.(code);
        setCopiedCodes((prev) => ({ ...prev, [code]: true }));
        setTimeout(() => {
            setCopiedCodes((prev) => ({ ...prev, [code]: false }));
        }, 2500);
    };

    // 4. Quick View Product Modal State
    const [quickViewProduct, setQuickViewProduct] = useState<ProductItem | null>(null);

    const openQuickView = (product: ProductItem) => {
        setQuickViewProduct(product);
    };

    // 5. Embla Carousels for Vouchers & Discounts
    const [voucherRef, voucherApi] = useEmblaCarousel({
        align: 'start',
        containScroll: 'trimSnaps',
        dragFree: true,
    });

    const [discountRef, discountApi] = useEmblaCarousel({
        align: 'start',
        containScroll: 'trimSnaps',
        dragFree: true,
    });

    // Offline state & cache persistence for seamless offline experience
    const [isOnline, setIsOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
    useEffect(() => {
        const handleOnline = () => setIsOnline(true);
        const handleOffline = () => setIsOnline(false);
        window.addEventListener('online', handleOnline);
        window.addEventListener('offline', handleOffline);
        return () => {
            window.removeEventListener('online', handleOnline);
            window.removeEventListener('offline', handleOffline);
        };
    }, []);

    // Track clicked button ID so only the specifically clicked button shows a loading spinner
    const [loadingButtonId, setLoadingButtonId] = useState<string | null>(null);

    useEffect(() => {
        const removeFinish = router.on('finish', () => {
            setLoadingButtonId(null);
        });
        return () => {
            removeFinish();
        };
    }, []);

    useEffect(() => {
        if (propPopularProducts.length > 0 || propSliderPromos.length > 0) {
            try {
                localStorage.setItem('aromapalace_cached_home', JSON.stringify({
                    popularProducts: propPopularProducts,
                    discountedProducts: propDiscountedProducts,
                    recommendedProducts: propRecommendedProducts,
                    categories: propCategories,
                    brands: propBrands,
                    vouchers: propVouchers,
                    articles: propArticles,
                    sliderPromos: propSliderPromos,
                    banner: propBanner,
                    promoPopups: propPromoPopups,
                    cachedAt: Date.now(),
                }));
            } catch (e) { }
        }
    }, [propPopularProducts, propDiscountedProducts, propRecommendedProducts, propCategories, propBrands, propVouchers, propArticles, propSliderPromos, propBanner, propPromoPopups]);

    // Products Datasets from Database (enforcing limits: categories 9, popular 5, recommended 5, brands 5)
    const popularProducts: ProductItem[] = (propPopularProducts.length > 0
        ? propPopularProducts
        : (cachedHome?.popularProducts || [])).slice(0, 5);
    const recommendedProducts: ProductItem[] = (propRecommendedProducts.length > 0
        ? propRecommendedProducts
        : (cachedHome?.recommendedProducts?.length > 0 ? cachedHome.recommendedProducts : popularProducts)).slice(0, 5);
    const discountedProducts: ProductItem[] = propDiscountedProducts.length > 0
        ? propDiscountedProducts
        : (cachedHome?.discountedProducts || []);

    const categoriesList: CategoryItem[] = (propCategories.length > 0
        ? propCategories
        : (cachedHome?.categories || [])).slice(0, 9);
    const scentsList: CategoryItem[] = (propScents.length > 0
        ? propScents
        : (propCategories.length > 0 ? propCategories : (cachedHome?.scents || cachedHome?.categories || []))).slice(0, 7);
    const brandList: BrandItem[] = (propBrands.length > 0
        ? propBrands
        : (cachedHome?.brands || [])).slice(0, 6);
    const activeVouchers = propVouchers.length > 0
        ? propVouchers
        : (cachedHome?.vouchers || []);
    const articlesList: ArticleItem[] = propArticles.length > 0
        ? propArticles
        : (cachedHome?.articles || []);

    return (
        <Layout>
            <Head title="Aroma Palace - Koleksi Parfum Mewah" />

            {!isOnline && (
                <div className="bg-[#4A070B] text-amber-200 text-xs py-2 px-4 text-center font-medium flex items-center justify-center gap-2 border-b border-amber-500/20">
                    <span>📶</span>
                    <span>{isEn ? 'Offline Mode • Displaying saved fragrance catalog' : 'Mode Offline • Menampilkan katalog wewangian tersimpan'}</span>
                </div>
            )}

            <div className="py-6 sm:py-10 space-y-10 sm:space-y-16">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10 sm:space-y-16">
                    {/* 1. HERO CAROUSEL BANNER */}
                    {banners.length > 0 && (
                        <section className="-mx-4 md:mx-0 relative group">
                            {/* Slide Content with Embla Carousel Swipe */}
                            <div ref={heroRef} className="overflow-hidden cursor-grab active:cursor-grabbing select-none px-2 sm:px-4 md:px-0 lg:-mx-4">
                                <div className="flex">
                                    {displayBanners.map((banner, index) => (
                                        <div
                                            key={`${banner.id}-${index}`}
                                            className="min-w-0 shrink-0 grow-0 basis-[88%] sm:basis-[80%] md:basis-[70%] lg:basis-full px-2 sm:px-3 lg:px-4"
                                        >
                                            {/* Setiap Slide Adalah 1 Card Mandiri (1 Slider = 1 Card) */}
                                            <Card className="relative overflow-hidden border border-border/70 py-0 gap-0 shadow-none rounded-2xl transition-all duration-500 bg-card">
                                                <div className="grid grid-cols-1 lg:grid-cols-12 items-center">
                                                    {/* Left Column: Content (Desktop only, hidden on mobile & tablet) */}
                                                    <div className="hidden lg:flex lg:col-span-6 p-6 pb-12 sm:p-10 sm:pb-12 lg:p-14 lg:pb-14 flex-col justify-center">
                                                        <h1 className="text-2xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-foreground leading-[1.15]">
                                                            {banner.title}
                                                        </h1>
                                                        <p className="mt-3 sm:mt-4 text-xs sm:text-sm text-foreground/75 leading-relaxed max-w-md">
                                                            {banner.subtitle}
                                                        </p>

                                                        {/* Action Buttons using shadcn Button */}
                                                        <div className="mt-6 sm:mt-8 flex flex-wrap items-center gap-3">
                                                            <Button
                                                                asChild
                                                                size="default"
                                                                className="shadow-sm font-semibold hover:shadow-md transition-shadow cursor-pointer"
                                                            >
                                                                <Link href={banner.link} onClick={() => setLoadingButtonId(`hero_explore_${banner.id}`)}>
                                                                    {loadingButtonId === `hero_explore_${banner.id}` && <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />}
                                                                    <span>{isEn ? 'Explore Collection' : 'Jelajahi Koleksi'}</span>
                                                                </Link>
                                                            </Button>
                                                            <Button
                                                                asChild
                                                                variant="outline"
                                                                size="default"
                                                                className="bg-background/60 hover:bg-background/90 backdrop-blur-xs border-border/80 cursor-pointer"
                                                            >
                                                                <Link href="/products" onClick={() => setLoadingButtonId(`hero_shop_${banner.id}`)}>
                                                                    {loadingButtonId === `hero_shop_${banner.id}` && <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />}
                                                                    <span>{isEn ? 'Shop Now' : 'Belanja Sekarang'}</span>
                                                                </Link>
                                                            </Button>
                                                        </div>

                                                        {/* 4 Feature Points with subtle glass border */}
                                                        <div className="mt-8 sm:mt-12 pt-6 border-t border-border/70 grid grid-cols-2 lg:grid-cols-4 gap-4">
                                                            <div>
                                                                <p className="text-xs font-semibold text-foreground">Gratis Ongkir</p>
                                                                <p className="text-[10px] md:text-[11px] text-muted-foreground">Min. Rp 500rb</p>
                                                            </div>
                                                            <div>
                                                                <p className="text-xs font-semibold text-foreground">Pembayaran Aman</p>
                                                                <p className="text-[10px] md:text-[11px] text-muted-foreground">100% Terenkripsi</p>
                                                            </div>
                                                            <div>
                                                                <p className="text-xs font-semibold text-foreground">Layanan 24/7</p>
                                                                <p className="text-[10px] md:text-[11px] text-muted-foreground">Bantuan Ramah</p>
                                                            </div>
                                                            <div>
                                                                <p className="text-xs font-semibold text-foreground">Garansi Retur</p>
                                                                <p className="text-[10px] md:text-[11px] text-muted-foreground">100% Original</p>
                                                            </div>
                                                        </div>
                                                    </div>

                                                    {/* Right Column: Media Showcase (Banner Image / Video Card) */}
                                                    <div className="lg:col-span-6 relative w-full p-0 lg:p-10 flex items-center justify-center">
                                                        <Link
                                                            href={banner.link}
                                                            className="relative w-full max-w-[500px] flex items-center justify-center block cursor-pointer"
                                                        >
                                                            {/* Crisp Main Media Card with exact 5:4 ratio */}
                                                            <div className="relative z-10 w-full aspect-[5/4] rounded-2xl overflow-hidden border border-border/50 lg:border lg:border-white/60 dark:lg:border-white/10 bg-background shadow-none">
                                                                {isVideoUrl(banner.image) ? (
                                                                    <video
                                                                        src={banner.image}
                                                                        autoPlay
                                                                        loop
                                                                        muted
                                                                        playsInline
                                                                        preload="auto"
                                                                        onEnded={(e) => {
                                                                            e.currentTarget.currentTime = 0;
                                                                            e.currentTarget.play().catch(() => { });
                                                                        }}
                                                                        ref={(el) => {
                                                                            if (el) {
                                                                                el.defaultMuted = true;
                                                                                el.muted = true;
                                                                                el.loop = true;
                                                                                if (el.paused) {
                                                                                    el.play().catch(() => { });
                                                                                }
                                                                            }
                                                                        }}
                                                                        className="w-full h-full object-cover transition-transform duration-700 hover:scale-105"
                                                                    />
                                                                ) : (
                                                                    <img
                                                                        src={banner.image}
                                                                        alt={banner.title}
                                                                        className="w-full h-full object-cover transition-transform duration-700 hover:scale-105"
                                                                    />
                                                                )}
                                                                {/* Subtle gradient vignette on image bottom */}
                                                                <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent pointer-events-none" />
                                                            </div>
                                                        </Link>
                                                    </div>
                                                </div>
                                            </Card>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            {/* Prev / Next Slide Arrows (Desktop Interactive) */}
                            <button
                                type="button"
                                onClick={() => heroApi?.scrollPrev()}
                                aria-label="Slide Sebelumnya"
                                className="hidden lg:flex items-center justify-center absolute left-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-background/90 hover:bg-background text-[#4A070B] dark:text-[#E8D0BA] border border-border shadow-md backdrop-blur-xs opacity-0 group-hover:opacity-100 transition-opacity z-20 cursor-pointer"
                            >
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7" />
                                </svg>
                            </button>
                            <button
                                type="button"
                                onClick={() => heroApi?.scrollNext()}
                                aria-label="Slide Berikutnya"
                                className="hidden lg:flex items-center justify-center absolute right-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-background/90 hover:bg-background text-[#4A070B] dark:text-[#E8D0BA] border border-border shadow-md backdrop-blur-xs opacity-0 group-hover:opacity-100 transition-opacity z-20 cursor-pointer"
                            >
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7" />
                                </svg>
                            </button>
                        </section>
                    )}

                    {/* 2. CATEGORY SCENTS */}
                    {scentsList.length > 0 && (
                        <section id="scents">
                            <div className="flex items-center justify-between mb-4 sm:mb-6">
                                <h2 className="text-xl sm:text-2xl tracking-tight text-foreground">
                                    <span className="font-normal">{isEn ? 'Category' : 'Kategori'}</span>{' '}
                                    <span className="font-bold">{isEn ? 'Scents' : 'Aroma'}</span>
                                </h2>
                                <Button asChild variant="ghost" size="sm" className="text-xs">
                                    <Link href="/categories" onClick={() => setLoadingButtonId('scents_all')}>
                                        {loadingButtonId === 'scents_all' && <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />}
                                        <span>{t('common.see_all')} &rarr;</span>
                                    </Link>
                                </Button>
                            </div>

                            <div className="-mx-4 px-4 sm:mx-0 sm:px-0 scroll-pl-4 sm:scroll-pl-0 flex sm:grid overflow-x-auto sm:overflow-visible gap-3 sm:gap-5 pb-2 sm:pb-0 scrollbar-none snap-x snap-mandatory sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-7">
                                {scentsList.map((scent, idx) => (
                                    <CategoryCard
                                        key={scent.slug}
                                        category={scent}
                                        colorIndex={idx}
                                        className="w-[calc((100%-24px)/3.5)] sm:w-auto shrink-0 sm:shrink snap-start"
                                    />
                                ))}
                            </div>
                        </section>
                    )}

                    {/* 3. PRODUK POPULER (Slider 2.5 on Mobile, Grid on Desktop) */}
                    {popularProducts.length > 0 && (
                        <section id="best-sellers">
                            <div className="flex items-center justify-between mb-4 sm:mb-6">
                                <h2 className="text-xl sm:text-2xl tracking-tight text-foreground">
                                    <span className="font-normal">{isEn ? 'Popular' : 'Produk'}</span>{' '}
                                    <span className="font-bold">{isEn ? 'Fragrances' : 'Populer'}</span>
                                </h2>
                                <Button asChild variant="ghost" size="sm" className="text-xs">
                                    <Link href="/products?sort=popular" onClick={() => setLoadingButtonId('popular_all')}>
                                        {loadingButtonId === 'popular_all' && <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />}
                                        <span>{t('common.see_all')} &rarr;</span>
                                    </Link>
                                </Button>
                            </div>

                            <div className="-mx-4 px-4 sm:mx-0 sm:px-0 scroll-pl-4 sm:scroll-pl-0 flex sm:grid overflow-x-auto sm:overflow-visible gap-3 sm:gap-5 pb-3 sm:pb-0 snap-x snap-mandatory scrollbar-none sm:grid-cols-3 lg:grid-cols-5">
                                {popularProducts.map((p) => (
                                    <ProductCard
                                        key={p.id}
                                        product={p}
                                        isWishlisted={wishlistedIds.includes(p.id)}
                                        onToggleWishlist={toggleWishlist}
                                        onQuickView={openQuickView}
                                        className="w-[calc((100%-16px)/2.45)] sm:w-auto shrink-0 sm:shrink snap-start"
                                    />
                                ))}
                            </div>
                        </section>
                    )}

                    {/* 4. MID-BANNER PROMO DARI CMS */}
                    {midBanner && (
                        <section id="special-offers">
                            <Card className="bg-primary text-primary-foreground p-6 sm:p-10 lg:p-12 overflow-hidden border-none shadow-none rounded-lg">
                                <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
                                    <div className="md:col-span-7 space-y-3">
                                        {(midBanner.subtitle || midBanner.subtitle_en) && (
                                            <Badge variant="secondary" className="w-fit">
                                                {pickText(midBanner.subtitle || '', midBanner.subtitle_en)}
                                            </Badge>
                                        )}
                                        <h2 className="text-2xl sm:text-4xl tracking-tight font-bold">
                                            {pickText(midBanner.title, midBanner.title_en)}
                                        </h2>
                                        {(midBanner.description || midBanner.description_en) && (
                                            <p className="text-xs sm:text-sm opacity-90 max-w-md leading-relaxed">
                                                {pickText(midBanner.description || '', midBanner.description_en)}
                                            </p>
                                        )}
                                        <div className="pt-2 flex flex-wrap gap-2.5">
                                            {midBanner.button_link && (
                                                <Button asChild variant="secondary" size="default">
                                                    <Link href={midBanner.button_link} onClick={() => setLoadingButtonId('promo_shop')}>
                                                        {loadingButtonId === 'promo_shop' && <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />}
                                                        <span>{pickText(midBanner.button_text || 'Belanja Promo', midBanner.button_text_en)}</span>
                                                    </Link>
                                                </Button>
                                            )}
                                            {midBanner.secondary_button_link && (
                                                <Button asChild variant="outline" size="default" className="bg-transparent border-primary-foreground/30 hover:bg-primary-foreground/10 text-primary-foreground">
                                                    <Link href={midBanner.secondary_button_link} onClick={() => setLoadingButtonId('promo_cart')}>
                                                        {loadingButtonId === 'promo_cart' && <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />}
                                                        <span>{pickText(midBanner.secondary_button_text || 'Cek Keranjang', midBanner.secondary_button_text_en)}</span>
                                                    </Link>
                                                </Button>
                                            )}
                                        </div>
                                    </div>
                                    <div className="md:col-span-5 flex justify-center lg:justify-end">
                                        <div className="relative w-full h-44 sm:h-64 rounded-xl overflow-hidden border border-primary-foreground/20 bg-black/10 flex items-center justify-center">
                                            {midBanner.image ? (
                                                isVideoUrl(midBanner.image) ? (
                                                    <video
                                                        src={midBanner.image}
                                                        autoPlay
                                                        loop
                                                        muted
                                                        playsInline
                                                        className="w-full h-full object-cover"
                                                    />
                                                ) : (
                                                    <img
                                                        src={midBanner.image}
                                                        alt={pickText(midBanner.title, midBanner.title_en)}
                                                        className="w-full h-full object-cover"
                                                        onError={(e) => {
                                                            (e.target as HTMLElement).style.display = 'none';
                                                        }}
                                                    />
                                                )
                                            ) : (
                                                <div className="text-xs opacity-75">Tidak ada media</div>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </Card>
                        </section>
                    )}

                    {/* 5. VOUCHER & PROMO EKSKLUSIF */}
                    {activeVouchers.length > 0 && (
                        <section id="vouchers">
                            <div className="flex items-center justify-between mb-4 sm:mb-6">
                                <h2 className="text-xl sm:text-2xl tracking-tight text-foreground">
                                    <span className="font-normal">{isEn ? 'Vouchers &' : 'Voucher &'}</span>{' '}
                                    <span className="font-bold">{isEn ? 'Exclusive Deals' : 'Promo Eksklusif'}</span>
                                </h2>
                            </div>

                            <div className="relative group/voucher">
                                <Button
                                    variant="outline"
                                    size="icon"
                                    onClick={() => voucherApi?.scrollPrev()}
                                    aria-label="Scroll left"
                                    className="absolute -left-3.5 top-1/2 -translate-y-1/2 z-20 rounded-full shadow-md bg-background/90 hover:bg-background hover:scale-105 active:scale-95 transition-all duration-300 cursor-pointer opacity-0 pointer-events-none group-hover/voucher:opacity-100 group-hover/voucher:pointer-events-auto"
                                >
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7" />
                                    </svg>
                                </Button>

                                <div ref={voucherRef} className="-mx-4 px-4 sm:mx-0 sm:px-0 overflow-hidden pb-3">
                                    <div className="flex gap-3 sm:gap-4">
                                        {activeVouchers.map((vouch, idx) => (
                                            <div
                                                key={`${vouch.code}-${idx}`}
                                                className="w-[calc((100%-12px)/1.3)] sm:w-[calc((100%-24px)/2.2)] lg:w-[calc((100%-40px)/3.5)] shrink-0 min-w-0"
                                            >
                                                <VoucherCard
                                                    voucher={vouch}
                                                    isCopied={copiedCodes[vouch.code]}
                                                    onCopy={handleCopyCode}
                                                    onSelect={setSelectedVoucher}
                                                    className="w-full h-full"
                                                />
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                <Button
                                    variant="outline"
                                    size="icon"
                                    onClick={() => voucherApi?.scrollNext()}
                                    aria-label="Scroll right"
                                    className="absolute -right-3.5 top-1/2 -translate-y-1/2 z-20 rounded-full shadow-md bg-background/90 hover:bg-background hover:scale-105 active:scale-95 transition-all duration-300 cursor-pointer opacity-0 pointer-events-none group-hover/voucher:opacity-100 group-hover/voucher:pointer-events-auto"
                                >
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7" />
                                    </svg>
                                </Button>
                            </div>
                        </section>
                    )}

                    {/* 6. DIPILIH KHUSUS UNTUKMU (RECOMMENDED) */}
                    {recommendedProducts.length > 0 && (
                        <section>
                            <div className="flex items-center justify-between mb-4 sm:mb-6">
                                <h2 className="text-xl sm:text-2xl tracking-tight text-foreground">
                                    <span className="font-normal">{isEn ? 'Curated' : 'Dipilih'}</span>{' '}
                                    <span className="font-bold">{isEn ? 'Just For You' : 'Khusus Untukmu'}</span>
                                </h2>
                                <Button asChild variant="ghost" size="sm" className="text-xs">
                                    <Link href="/products" onClick={() => setLoadingButtonId('recommended_all')}>
                                        {loadingButtonId === 'recommended_all' && <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />}
                                        <span>{t('common.see_all')} &rarr;</span>
                                    </Link>
                                </Button>
                            </div>

                            <div className="-mx-4 px-4 sm:mx-0 sm:px-0 scroll-pl-4 sm:scroll-pl-0 flex sm:grid overflow-x-auto sm:overflow-visible gap-3 sm:gap-5 pb-3 sm:pb-0 snap-x snap-mandatory scrollbar-none sm:grid-cols-3 lg:grid-cols-5">
                                {recommendedProducts.map((p) => (
                                    <ProductCard
                                        key={p.id}
                                        product={p}
                                        isWishlisted={wishlistedIds.includes(p.id)}
                                        onToggleWishlist={toggleWishlist}
                                        onQuickView={openQuickView}
                                        className="w-[calc((100%-16px)/2.45)] sm:w-auto shrink-0 sm:shrink snap-start"
                                    />
                                ))}
                            </div>
                        </section>
                    )}
                </div>

                {/* 7. PRODUK DENGAN DISKON (FULL-WIDTH SECTION SLIDER) */}
                {discountedProducts.length > 0 && (
                    <section
                        id="discounts"
                        className="w-full bg-gradient-to-br from-[#4A070B] via-[#52090F] to-[#360407] border-y border-[#360407] py-8 sm:py-12"
                    >
                        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                            <div className="flex items-center justify-between mb-4 sm:mb-6">
                                <h2 className="text-xl sm:text-2xl tracking-tight text-white">
                                    <span className="font-normal text-white/90">{isEn ? 'Special' : 'Produk dengan'}</span>{' '}
                                    <span className="font-bold text-white">{isEn ? 'Discounts' : 'Diskon'}</span>
                                </h2>
                                <Button
                                    asChild
                                    variant="ghost"
                                    size="sm"
                                    className="text-xs text-white/90 hover:text-white hover:bg-white/10"
                                >
                                    <Link href="/products?discount=1" onClick={() => setLoadingButtonId('discount_all')}>
                                        {loadingButtonId === 'discount_all' && <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />}
                                        <span>{t('common.see_all')} &rarr;</span>
                                    </Link>
                                </Button>
                            </div>

                            <div className="relative group/deal">
                                <Button
                                    variant="outline"
                                    size="icon"
                                    onClick={() => discountApi?.scrollPrev()}
                                    aria-label="Scroll left"
                                    className="absolute -left-2 sm:-left-3.5 top-1/2 -translate-y-1/2 z-20 rounded-full shadow-md bg-white/95 text-neutral-900 hover:bg-white hover:scale-105 active:scale-95 transition-all duration-300 cursor-pointer opacity-0 pointer-events-none group-hover/deal:opacity-100 group-hover/deal:pointer-events-auto border-none"
                                >
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7" />
                                    </svg>
                                </Button>

                                <div ref={discountRef} className="-mx-4 px-4 sm:mx-0 sm:px-0 overflow-hidden pb-3">
                                    <div className="flex gap-4">
                                        {discountedProducts.map((p, idx) => (
                                            <div
                                                key={`${p.id}-${idx}`}
                                                className="w-[calc((100%-16px)/2.2)] sm:w-[calc((100%-32px)/3.5)] lg:w-[calc((100%-72px)/5.5)] shrink-0 min-w-0"
                                            >
                                                <ProductCard
                                                    product={p}
                                                    isWishlisted={wishlistedIds.includes(p.id)}
                                                    onToggleWishlist={toggleWishlist}
                                                    onQuickView={openQuickView}
                                                    darkTheme
                                                    className="w-full h-full"
                                                />
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                <Button
                                    variant="outline"
                                    size="icon"
                                    onClick={() => discountApi?.scrollNext()}
                                    aria-label="Scroll right"
                                    className="absolute -right-2 sm:-right-3.5 top-1/2 -translate-y-1/2 z-20 rounded-full shadow-md bg-white/95 text-neutral-900 hover:bg-white hover:scale-105 active:scale-95 transition-all duration-300 cursor-pointer opacity-0 pointer-events-none group-hover/deal:opacity-100 group-hover/deal:pointer-events-auto border-none"
                                >
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7" />
                                    </svg>
                                </Button>
                            </div>
                        </div>
                    </section>
                )}

                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10 sm:space-y-16">
                    {/* 8. BRAND PILIHAN */}
                    {brandList.length > 0 && (
                        <section id="brands">
                            <div className="flex items-center justify-between mb-4 sm:mb-6">
                                <h2 className="text-xl sm:text-2xl tracking-tight text-foreground">
                                    <span className="font-normal">{isEn ? 'Featured' : 'Brand'}</span>{' '}
                                    <span className="font-bold">{isEn ? 'Brands' : 'Pilihan'}</span>
                                </h2>
                                <Button asChild variant="ghost" size="sm" className="text-xs">
                                    <Link href="/brands" onClick={() => setLoadingButtonId('brands_all')}>
                                        {loadingButtonId === 'brands_all' && <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />}
                                        <span>{isEn ? 'Explore Brands' : 'Jelajahi Brand'} &rarr;</span>
                                    </Link>
                                </Button>
                            </div>

                            <div className="-mx-4 px-4 sm:mx-0 sm:px-0 scroll-pl-4 sm:scroll-pl-0 flex sm:grid overflow-x-auto sm:overflow-visible gap-3 sm:gap-4 pb-2 sm:pb-0 no-scrollbar scrollbar-none bg-transparent snap-x snap-mandatory grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
                                {brandList.map((b) => (
                                    <BrandCard
                                        key={b.slug}
                                        brand={b}
                                        className="w-[calc((100%-30px)/3.5)] sm:w-auto shrink-0 sm:shrink snap-start"
                                    />
                                ))}
                            </div>
                        </section>
                    )}

                    {/* 9. ARTIKEL TERBARU */}
                    {articlesList.length > 0 && (
                        <section id="articles">
                            <div className="flex items-center justify-between mb-4 sm:mb-6">
                                <h2 className="text-xl sm:text-2xl tracking-tight text-foreground">
                                    <span className="font-normal">{isEn ? 'Articles &' : 'Artikel &'}</span>{' '}
                                    <span className="font-bold">{isEn ? 'Fragrance Journal' : 'Jurnal Wewangian'}</span>
                                </h2>
                                <Button asChild variant="ghost" size="sm" className="text-xs">
                                    <Link href="/articles" onClick={() => setLoadingButtonId('articles_all')}>
                                        {loadingButtonId === 'articles_all' && <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />}
                                        <span>{isEn ? 'Read All' : 'Baca Semua'} &rarr;</span>
                                    </Link>
                                </Button>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
                                {articlesList.map((art) => (
                                    <ArticleCard key={art.slug} article={art} />
                                ))}
                            </div>
                        </section>
                    )}

                    {/* 10. VALUE PROPOSITIONS */}
                    {/* <Card className="bg-muted/40 p-6 sm:p-8 border-border shadow-none rounded-lg">
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                            <div className="flex items-start gap-3.5">
                                <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0 mt-0.5">
                                    <svg className="w-4.5 h-4.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z" />
                                    </svg>
                                </div>
                                <div className="space-y-1">
                                    <p className="text-xs font-bold text-foreground">
                                        {isEn ? 'Guaranteed Quality' : 'Kualitas Terjamin'}
                                    </p>
                                    <p className="text-[11px] text-muted-foreground leading-relaxed">
                                        {isEn
                                            ? 'Selected premium products from world master perfumers.'
                                            : 'Produk premium pilihan terpercaya dari master perfumer dunia.'}
                                    </p>
                                </div>
                            </div>

                            <div className="flex items-start gap-3.5">
                                <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0 mt-0.5">
                                    <svg className="w-4.5 h-4.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                                    </svg>
                                </div>
                                <div className="space-y-1">
                                    <p className="text-xs font-bold text-foreground">
                                        {isEn ? 'Long-Lasting Scent' : 'Aroma Tahan Lama'}
                                    </p>
                                    <p className="text-[11px] text-muted-foreground leading-relaxed">
                                        {isEn
                                            ? 'Pure fragrance oil concentration up to 35% for maximum sillage.'
                                            : 'Konsentrasi minyak wangi murni hingga 35% untuk sillage maksimal.'}
                                    </p>
                                </div>
                            </div>

                            <div className="flex items-start gap-3.5">
                                <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0 mt-0.5">
                                    <svg className="w-4.5 h-4.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                                    </svg>
                                </div>
                                <div className="space-y-1">
                                    <p className="text-xs font-bold text-foreground">
                                        {isEn ? '100% Authentic Guarantee' : 'Garansi 100% Asli'}
                                    </p>
                                    <p className="text-[11px] text-muted-foreground leading-relaxed">
                                        {isEn
                                            ? 'Full money-back guarantee if proven inauthentic.'
                                            : 'Jaminan uang kembali penuh bila terbukti tidak original.'}
                                    </p>
                                </div>
                            </div>

                            <div className="flex items-start gap-3.5">
                                <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0 mt-0.5">
                                    <svg className="w-4.5 h-4.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M13 16V6a1 1 0 00-1-1H4a1 1 0 00-1 1v10a1 1 0 001 1h1m8-1a1 1 0 01-1 1H9m4-1V8a1 1 0 011-1h2.586a1 1 0 01.707.293l3.414 3.414a1 1 0 01.293.707V16a1 1 0 01-1 1h-1m-6-1a2 2 0 11-4 0m10 0a2 2 0 11-4 0" />
                                    </svg>
                                </div>
                                <div className="space-y-1">
                                    <p className="text-xs font-bold text-foreground">
                                        {isEn ? 'Nationwide Delivery' : 'Pengiriman Seluruh Indonesia'}
                                    </p>
                                    <p className="text-[11px] text-muted-foreground leading-relaxed">
                                        {isEn
                                            ? 'Secure shatterproof packaging with extra thick bubble wrap.'
                                            : 'Kemasan aman anti pecah dengan bubble wrap berlapis tebal.'}
                                    </p>
                                </div>
                            </div>
                        </div>
                    </Card> */}
                </div>
            </div>

            {/* POPUP 1: QUICK VIEW PRODUCT (Unified Component) */}
            <ProductQuickViewModal
                product={quickViewProduct}
                open={!!quickViewProduct}
                onOpenChange={(open) => !open && setQuickViewProduct(null)}
            />

            {/* POPUP 2: VOUCHER CLAIM (shadcn Dialog) */}
            <Dialog open={!!selectedVoucher} onOpenChange={(open) => !open && setSelectedVoucher(null)}>
                {selectedVoucher && (
                    <DialogContent className="w-[calc(100vw-32px)] max-w-[calc(100vw-32px)] sm:w-full sm:max-w-md p-5 sm:p-6 rounded-2xl">
                        <DialogHeader className="text-left space-y-2">
                            <Badge variant="secondary" className="w-fit">
                                {formatVoucherBadge(selectedVoucher.badge, isEn, selectedVoucher.badge_en)}
                            </Badge>
                            <DialogTitle className="text-lg font-bold">
                                {pickText(selectedVoucher.title, (selectedVoucher as any).title_en)}
                            </DialogTitle>
                            <DialogDescription className="text-xs leading-relaxed">
                                {pickText(selectedVoucher.desc, (selectedVoucher as any).desc_en)}
                            </DialogDescription>
                        </DialogHeader>

                        <div className="my-3 p-3.5 rounded-lg bg-muted border border-border text-xs space-y-2">
                            <p className="font-semibold text-foreground">{isEn ? 'Terms & Conditions:' : 'Syarat & Ketentuan:'}</p>
                            <ul className="list-disc list-inside space-y-1 text-muted-foreground">
                                {((isEn && (selectedVoucher as any).terms_en?.length)
                                    ? (selectedVoucher as any).terms_en
                                    : selectedVoucher.terms.map((t: string) => {
                                        if (!isEn) return t;
                                        if (/Gunakan kode promo/i.test(t)) {
                                            return t.replace(/Gunakan kode promo\s+([^\s]+)\s+saat checkout\./i, 'Use promo code $1 at checkout.');
                                        }
                                        if (/Minimal belanja/i.test(t)) {
                                            return t.replace(/Minimal belanja\s+([^.]+)\./i, 'Minimum spend $1.');
                                        }
                                        if (/Tanpa minimal belanja/i.test(t)) {
                                            return 'No minimum spend.';
                                        }
                                        if (/Berlaku selama periode promosi aktif/i.test(t)) {
                                            return 'Valid during the active promotional period.';
                                        }
                                        return t;
                                    })
                                ).map((t: string, i: number) => (
                                    <li key={i}>{t}</li>
                                ))}
                            </ul>
                        </div>

                        <div className="flex gap-2">
                            <Button
                                onClick={() => {
                                    handleCopyCode(selectedVoucher.code);
                                    setSelectedVoucher(null);
                                }}
                                className="flex-1"
                                size="sm"
                            >
                                {isEn ? 'Copy Code' : 'Salin Kode'} ({selectedVoucher.code})
                            </Button>
                            <Button variant="outline" size="sm" onClick={() => setSelectedVoucher(null)}>
                                {isEn ? 'Close' : 'Tutup'}
                            </Button>
                        </div>
                    </DialogContent>
                )}
            </Dialog>

            {/* POPUP 3: PROMOTIONAL POPUP(S) FROM UNIFIED CMS */}
            {promoPopups.length > 0 && (() => {
                const currentPopup = promoPopups[activePopupIndex] || promoPopups[0];
                if (!currentPopup) return null;

                const hasMultiple = promoPopups.length > 1;
                const popupSubtitle = pickText(currentPopup.subtitle || '', currentPopup.subtitle_en);
                const popupTitle = pickText(currentPopup.title, currentPopup.title_en);
                const popupDescription = pickText(currentPopup.description || '', currentPopup.description_en);

                return (
                    <Dialog
                        open={promoPopupOpen}
                        onOpenChange={(open) => {
                            if (!open) {
                                handleClosePromoPopup();
                            }
                        }}
                    >
                        <DialogContent
                            showCloseButton={false}
                            className="w-[calc(100vw-28px)] max-w-[calc(100vw-28px)] sm:w-full sm:max-w-md p-0 gap-0 overflow-hidden rounded-2xl border border-[#E5A844]/30 bg-card shadow-2xl"
                        >
                            {/* Close button */}
                            <button
                                type="button"
                                onClick={handleClosePromoPopup}
                                aria-label={isEn ? 'Close promo popup' : 'Tutup popup promo'}
                                className="absolute top-3 right-3 z-30 size-8 rounded-full bg-black/55 hover:bg-black/75 text-white flex items-center justify-center backdrop-blur-xs transition cursor-pointer"
                            >
                                <X className="size-4" />
                            </button>

                            {/* Multi-popup counter */}
                            {hasMultiple && (
                                <div className="absolute top-3 left-3 z-30 px-2.5 py-0.5 rounded-full bg-black/55 text-white text-[11px] font-semibold backdrop-blur-xs">
                                    {activePopupIndex + 1} / {promoPopups.length}
                                </div>
                            )}

                            {/* Media Showcase */}
                            <div className="relative w-full bg-[#2B0305] flex items-center justify-center overflow-hidden">
                                {currentPopup.image ? (
                                    isVideoUrl(currentPopup.image) ? (
                                        <video
                                            src={currentPopup.image}
                                            autoPlay
                                            loop
                                            muted
                                            playsInline
                                            className="w-full max-h-[58vh] object-contain"
                                        />
                                    ) : (
                                        <img
                                            src={currentPopup.image}
                                            alt={popupTitle}
                                            className="w-full max-h-[58vh] object-contain"
                                        />
                                    )
                                ) : null}

                                {hasMultiple && (
                                    <>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setActivePopupIndex((prev) => (prev - 1 + promoPopups.length) % promoPopups.length)
                                            }
                                            aria-label={isEn ? 'Previous promo' : 'Promo sebelumnya'}
                                            className="absolute left-2.5 top-1/2 -translate-y-1/2 z-20 size-8 rounded-full bg-black/55 hover:bg-black/75 text-white flex items-center justify-center transition cursor-pointer"
                                        >
                                            <ChevronLeft className="size-4" />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setActivePopupIndex((prev) => (prev + 1) % promoPopups.length)
                                            }
                                            aria-label={isEn ? 'Next promo' : 'Promo berikutnya'}
                                            className="absolute right-2.5 top-1/2 -translate-y-1/2 z-20 size-8 rounded-full bg-black/55 hover:bg-black/75 text-white flex items-center justify-center transition cursor-pointer"
                                        >
                                            <ChevronRight className="size-4" />
                                        </button>
                                    </>
                                )}
                            </div>

                            {/* Content & CTA Footer */}
                            <div className="p-4 sm:p-5 space-y-3 bg-card text-card-foreground">
                                <DialogHeader className="text-left space-y-1">
                                    {popupSubtitle && (
                                        <Badge variant="secondary" className="w-fit text-[10px]">
                                            {popupSubtitle}
                                        </Badge>
                                    )}
                                    <DialogTitle className="text-base sm:text-lg font-bold leading-snug">
                                        {popupTitle}
                                    </DialogTitle>
                                    {popupDescription && (
                                        <DialogDescription className="text-xs text-muted-foreground leading-relaxed">
                                            {popupDescription}
                                        </DialogDescription>
                                    )}
                                </DialogHeader>

                                {hasMultiple && (
                                    <div className="flex items-center justify-center gap-1.5 pt-0.5">
                                        {promoPopups.map((item, idx) => (
                                            <button
                                                key={item.id}
                                                type="button"
                                                onClick={() => setActivePopupIndex(idx)}
                                                aria-label={`Popup ${idx + 1}`}
                                                className={`h-1.5 rounded-full transition-all cursor-pointer ${
                                                    idx === activePopupIndex
                                                        ? 'w-5 bg-[#4A070B] dark:bg-[#E5A844]'
                                                        : 'w-1.5 bg-muted-foreground/30 hover:bg-muted-foreground/50'
                                                }`}
                                            />
                                        ))}
                                    </div>
                                )}

                                <div className="flex flex-wrap gap-2 pt-1">
                                    {currentPopup.button_link && (
                                        <Button
                                            asChild
                                            size="sm"
                                            className="flex-1 bg-[#4A070B] hover:bg-[#360407] text-white cursor-pointer"
                                        >
                                            <Link href={currentPopup.button_link} onClick={handleClosePromoPopup}>
                                                {pickText(
                                                    currentPopup.button_text || (isEn ? 'View Promo' : 'Lihat Promo'),
                                                    currentPopup.button_text_en
                                                )}
                                            </Link>
                                        </Button>
                                    )}
                                    {currentPopup.secondary_button_link && (
                                        <Button
                                            asChild
                                            variant="outline"
                                            size="sm"
                                            className="cursor-pointer"
                                        >
                                            <Link href={currentPopup.secondary_button_link} onClick={handleClosePromoPopup}>
                                                {pickText(
                                                    currentPopup.secondary_button_text || (isEn ? 'Explore' : 'Jelajahi'),
                                                    currentPopup.secondary_button_text_en
                                                )}
                                            </Link>
                                        </Button>
                                    )}
                                    <Button variant="ghost" size="sm" onClick={handleClosePromoPopup} className="cursor-pointer">
                                        {isEn ? 'Close' : 'Tutup'}
                                    </Button>
                                </div>
                            </div>
                        </DialogContent>
                    </Dialog>
                );
            })()}
        </Layout>
    );
}
