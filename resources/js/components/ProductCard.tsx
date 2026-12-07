import { Link, usePage } from '@inertiajs/react';
import { Package } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { cn, formatProductName } from '@/lib/utils';
import { useTranslation, formatCategoryName } from '@/lib/i18n';

export interface ProductVariantItem {
    id: number;
    product_id: number;
    name: string;
    volume: number | string;
    price: string;
    raw_price?: number;
    original_price?: string | null;
    raw_original_price?: number | null;
    discount_percent?: number | null;
    discount_badge?: string | null;
    sku?: string;
    stock: number;
    in_stock: boolean;
}

export interface ProductItem {
    id: number;
    name: string;
    slug?: string;
    brand?: string;
    category?: string;
    price: string;
    raw_price?: number;
    originalPrice?: string;
    discountBadge?: string;
    isNew?: boolean;
    isPopular?: boolean;
    is_new_arrivals?: boolean;
    is_best_sellers?: boolean;
    is_special_offers?: boolean;
    is_bogo?: boolean;
    rating: number;
    reviewsCount?: number;
    reviews_count?: number;
    image?: string;
    volume?: string | number;
    concentration?: string;
    longevity?: string;
    sillage?: string;
    mood?: string;
    family?: string;
    in_stock?: boolean;
    tag?: string;
    notes?: {
        top: string;
        heart: string;
        base: string;
    };
    description?: string;
    description_en?: string;
    variants?: ProductVariantItem[];
    has_variants?: boolean;
}

interface ProductCardProps {
    product: ProductItem;
    isWishlisted?: boolean;
    onToggleWishlist?: (id: number, name: string) => void;
    onQuickView?: (product: ProductItem) => void;
    onAddToCart?: (product: ProductItem) => void;
    className?: string;
    darkTheme?: boolean;
}

export default function ProductCard({
    product,
    isWishlisted = false,
    onToggleWishlist,
    onQuickView,
    className,
    darkTheme = false,
}: ProductCardProps) {
    const { t, isEn } = useTranslation();
    const { props } = usePage<any>();
    const isAdmin = Boolean(props?.auth?.is_admin || props?.auth?.user?.role === 'admin');

    const reviews = product.reviewsCount ?? product.reviews_count ?? 0;
    const productUrl = product.slug ? `/products/${product.slug}` : `/products/${product.id}`;
    const categoryDisplay = formatCategoryName(product.category || product.family || '', isEn);

    return (
        <Card className={cn('group overflow-hidden flex flex-col py-0 gap-0 border-0 border-none shadow-none rounded-lg bg-transparent', className)}>
            <div className="relative aspect-square bg-muted overflow-hidden rounded-lg">
                <Link
                    href={productUrl}
                    component="product-detail"
                    prefetch={['hover', 'click']}
                    cacheFor="2m"
                    className="block w-full h-full cursor-pointer"
                >
                    {product.image ? (
                        <img
                            src={product.image}
                            alt={product.name}
                            loading="lazy"
                            decoding="async"
                            onError={(e) => {
                                (e.currentTarget as HTMLElement).style.display = 'none';
                                const fallback = e.currentTarget.nextElementSibling as HTMLElement;
                                if (fallback) {
                                    fallback.style.display = 'flex';
                                }
                            }}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                    ) : null}
                    <div
                        className={cn(
                            'w-full h-full flex flex-col items-center justify-center bg-muted text-muted-foreground/35 select-none',
                            product.image ? 'hidden' : 'flex'
                        )}
                    >
                        <Package className="size-10 sm:size-12 stroke-[1.25]" />
                        <span className="text-[10px] mt-1.5 font-medium tracking-wider uppercase text-muted-foreground/40">
                            {isEn ? 'No Photo' : 'Tanpa Foto'}
                        </span>
                    </div>
                </Link>

                {/* Badges Container */}
                <div className="absolute top-2 left-2 flex flex-col gap-1 items-start pointer-events-none z-10">
                    {product.discountBadge && (
                        <Badge variant="destructive" className="text-[10px] shadow-xs">
                            {product.discountBadge}
                        </Badge>
                    )}
                    {(product.is_new_arrivals || product.isNew) && (
                        <Badge className="text-[9px] sm:text-[10px] bg-[#176b62] hover:bg-[#176b62] text-white font-medium border-0 shadow-xs px-1.5 sm:px-2 py-0 sm:py-0.5">
                            {isEn ? 'New Arrival' : 'Terbaru'}
                        </Badge>
                    )}
                    {product.is_best_sellers && (
                        <Badge className="text-[9px] sm:text-[10px] bg-[#c29a4a] hover:bg-[#c29a4a] text-white font-medium border-0 shadow-xs px-1.5 sm:px-2 py-0 sm:py-0.5">
                            {isEn ? 'Best Seller' : 'Terlaris'}
                        </Badge>
                    )}
                    {product.is_special_offers && (
                        <Badge className="text-[9px] sm:text-[10px] bg-[#8c263e] hover:bg-[#8c263e] text-white font-medium border-0 shadow-xs px-1.5 sm:px-2 py-0 sm:py-0.5">
                            {isEn ? 'Special Offer' : 'Promo Spesial'}
                        </Badge>
                    )}
                    {product.is_bogo && (
                        <Badge className="text-[9px] sm:text-[10px] bg-gradient-to-r from-[#4A070B] to-[#7A131A] text-[#F5DFA6] font-bold tracking-wide border border-[#C5A059]/60 shadow-xs px-1.5 sm:px-2 py-0 sm:py-0.5">
                            {isEn ? 'Buy 1 Get 1' : 'Beli 1 Gratis 1'}
                        </Badge>
                    )}
                </div>

                {/* Wishlist Button: Hidden for Admin */}
                {!isAdmin && onToggleWishlist && (
                    <Button
                        variant="secondary"
                        size="icon"
                        onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            onToggleWishlist(product.id, product.name);
                        }}
                        className={cn(
                            'absolute top-2 right-2 rounded-full h-7 w-7 transition-all',
                            isWishlisted
                                ? 'text-destructive bg-background'
                                : 'opacity-0 group-hover:opacity-100 bg-background/80'
                        )}
                        aria-label={isWishlisted ? (isEn ? 'Remove from Wishlist' : 'Hapus dari Wishlist') : (isEn ? 'Save to Wishlist' : 'Simpan ke Wishlist')}
                    >
                        <svg className={cn('w-3.5 h-3.5', isWishlisted ? 'fill-current' : '')} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                        </svg>
                    </Button>
                )}

                {/* Desktop Quick View Overlay Button */}
                {onQuickView && (
                    <div className="absolute inset-x-3 bottom-3 hidden sm:flex justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                        <Button
                            variant="secondary"
                            size="sm"
                            onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                onQuickView(product);
                            }}
                            className="w-full text-xs shadow-none cursor-pointer"
                        >
                            {t('common.quick_view')}
                        </Button>
                    </div>
                )}
            </div>

            <CardContent className="py-3 sm:py-4 px-0 space-y-1">
                {(product.brand || categoryDisplay) && (
                    <p className={cn('text-[11px] truncate', darkTheme ? 'text-white/70' : 'text-muted-foreground')}>
                        {product.brand ? product.brand : ''}
                        {product.brand && categoryDisplay ? ' • ' : ''}
                        {categoryDisplay}
                    </p>
                )}
                <h3
                    className={cn(
                        'font-semibold text-xs sm:text-sm line-clamp-1 transition-colors',
                        darkTheme ? 'text-white hover:text-white/80' : 'text-foreground group-hover:text-primary'
                    )}
                >
                    <Link
                        href={productUrl}
                        component="product-detail"
                        prefetch={['hover', 'click']}
                        cacheFor="2m"
                        className=""
                    >
                        {formatProductName(product.name)}
                    </Link>
                </h3>

                {/* Harga — tepat di bawah nama produk (mobile: atas-bawah, desktop: berdampingan) */}
                <div className="flex flex-col sm:flex-row sm:items-baseline gap-0.5 sm:gap-2 pt-0.5">
                    <span
                        className={cn(
                            'text-xs sm:text-sm leading-tight transition-colors',
                            product.originalPrice
                                ? 'text-red-600 dark:text-red-400 font-extrabold bg-red-50 dark:bg-red-950/50 px-1.5 py-0.5 rounded w-fit'
                                : cn('font-bold', darkTheme ? 'text-white' : 'text-foreground')
                        )}
                    >
                        {product.price}
                    </span>
                    {product.originalPrice && (
                        <span className={cn('text-[11px] line-through leading-tight', darkTheme ? 'text-white/60' : 'text-muted-foreground')}>
                            {product.originalPrice}
                        </span>
                    )}
                </div>

                {/* Rating & Ulasan — tepat di bawah harga */}
                <div className={cn('flex items-center gap-1 text-[11px]', darkTheme ? 'text-white/70' : 'text-muted-foreground')}>
                    <span className={Number(product.rating || 0) > 0 ? (darkTheme ? 'text-amber-400' : 'text-amber-500') : 'text-muted-foreground/40'}>★</span>
                    <span>{Number(product.rating || 0) > 0 ? Number(product.rating).toFixed(1) : '0'}</span>
                    <span>({reviews})</span>
                </div>
            </CardContent>
        </Card>
    );
}

export function ProductCardSkeleton({ className }: { className?: string }) {
    return (
        <div className={cn('flex flex-col py-0 gap-0 rounded-lg bg-transparent', className)}>
            <Skeleton className="aspect-square w-full rounded-lg" />
            <div className="py-3 sm:py-4 space-y-2">
                <Skeleton className="h-3 w-1/3" />
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-3 w-1/4" />
            </div>
        </div>
    );
}
