import React, { useState, useMemo, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Head, Link, useForm, router } from '@inertiajs/react';
import Layout from '@/components/Layout';
import { useTranslation } from '@/lib/i18n';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { Textarea } from '@/components/ui/textarea';
import { Truck, Store as StoreIcon, MapPin, ExternalLink, Clock, ShieldCheck, Loader2, Plus, Edit2, Check, AlertCircle, Ticket } from 'lucide-react';
import type { UserAddress } from '@/types/address';
import AddressModal from '@/components/AddressModal';
import AddressSelectorModal from '@/components/AddressSelectorModal';
import VoucherSelectorModal, { AvailableVoucher } from '@/components/VoucherSelectorModal';
import { formatVoucherBadge } from '@/components/VoucherCard';
import { formatVolume, formatProductName } from '@/lib/utils';

interface CheckoutItem {
    id: number;
    product_id: number;
    variant_id: number | null;
    quantity: number;
    volume: string | number;
    variant_name?: string;
    unit_price: number;
    unit_price_formatted: string;
    total_price: number;
    total_price_formatted: string;
    is_bogo?: boolean;
    bogo_free_qty?: number;
    bogo_discount?: number;
    bogo_discount_formatted?: string;
    effective_total?: number;
    effective_total_formatted?: string;
    product: {
        id: number;
        name: string;
        slug: string;
        brand?: string;
        image?: string;
        category?: string;
    };
}

export interface StoreOption {
    id: number;
    name: string;
    description: string;
    thumbnail?: string | null;
    latitude: number;
    longitude: number;
    gmaps_link: string;
}

export interface PaymentMethodItem {
    id: string;
    code: string;
    name: string;
    type?: string;
    is_manual?: boolean;
    account_number?: string | null;
    account_name?: string | null;
    instructions?: string | null;
    min_amount?: number;
    min_amount_formatted?: string;
    max_amount?: number;
    max_amount_formatted?: string;
    icon?: string;
    description?: string;
}

interface ShippingRate {
    code: string;
    courier_code?: string;
    name?: string;
    service?: string;
    type?: string;
    price: number | string;
    cost?: number | string;
    price_formatted?: string;
    etd?: string;
    insurance?: number | string;
    logo?: string;
    courier_logo?: string;
}

export interface ParsedCourierOption {
    id: string;
    code: string;
    courierBrand: string;
    courierService: string;
    courierServiceType: string;
    name: string;
    fullName: string;
    type: string;
    price: number;
    priceFormatted: string;
    etd: string;
    logo?: string;
}

const parseShippingRate = (r: ShippingRate | any, idx: number): ParsedCourierOption => {
    // 1. Calculate price safely as integer number (handles 44000, "44000", "44.000", "Rp 44.000")
    let numericPrice = 0;
    if (typeof r?.price === 'number') {
        numericPrice = isNaN(r.price) ? 0 : r.price;
    } else if (typeof r?.price === 'string') {
        const cleaned = r.price.replace(/[^\d]/g, '');
        numericPrice = parseInt(cleaned, 10) || 0;
    } else if (typeof r?.cost === 'number') {
        numericPrice = isNaN(r.cost) ? 0 : r.cost;
    } else if (typeof r?.cost === 'string') {
        const cleaned = r.cost.replace(/[^\d]/g, '');
        numericPrice = parseInt(cleaned, 10) || 0;
    }

    // 2. Identify courier brand, service name, and service type
    // Format A (User's API response):
    // { code: "SAP", service: "SAP One Day Services", type: "UDRONS", price: "44000", price_formatted: "44.000", etd: "1-3" }
    // Format B (Alternate format):
    // { service: "SAP", name: "SAP One Day Services", code: "UDRONS", price: 44000, price_formatted: "44.000", etd: "1-3" }
    let courierBrand = '';
    let serviceName = '';
    let serviceType = '';

    if (r?.type) {
        courierBrand = (r.code || r.courier_code || '').toUpperCase();
        serviceName = r.service || r.name || '';
        serviceType = r.type;
    } else if (r?.name && r?.service && String(r.name).toLowerCase() !== String(r.service).toLowerCase()) {
        courierBrand = (r.service || r.code || '').toUpperCase();
        serviceName = r.name;
        serviceType = r.code || '';
    } else {
        courierBrand = (r?.code || r?.courier_code || r?.service || '').toUpperCase();
        serviceName = r?.service || r?.name || '';
        serviceType = r?.type || '';
    }

    // Don't show serviceType if it's identical to courierBrand or serviceName
    const displayType = (serviceType && serviceType.toUpperCase() !== courierBrand.toUpperCase() && serviceType.toUpperCase() !== serviceName.toUpperCase())
        ? serviceType
        : '';

    // 3. Format Price consistently as "Rp 44.000"
    let priceFormatted = '';
    if (r?.price_formatted) {
        const pf = String(r.price_formatted).trim();
        priceFormatted = pf.startsWith('Rp') ? pf : `Rp ${pf}`;
    } else {
        priceFormatted = `Rp ${numericPrice.toLocaleString('id-ID')}`;
    }

    // 4. Format ETD
    const rawEtd = r?.etd ? String(r.etd).trim() : '';
    const etdText = rawEtd
        ? (rawEtd.toLowerCase().includes('hari') || rawEtd.toLowerCase().includes('day') ? rawEtd : `${rawEtd} Hari`)
        : '';

    // 5. Full courier name for order payload & confirmation
    const fullName = courierBrand && serviceName
        ? (serviceName.toUpperCase().startsWith(courierBrand.toUpperCase()) ? serviceName : `${courierBrand} - ${serviceName}`)
        : (serviceName || courierBrand || '');

    const courierService = String(r?.service || r?.courier_code || r?.code || courierBrand || '').toLowerCase();
    const courierServiceType = String(serviceType || r?.code || '').trim();

    // Courier logo from backend or standard GCS bucket fallback
    const rawLogo = r?.logo || r?.courier_logo || '';
    const cleanBrandCode = courierBrand.toLowerCase().replace(/[^a-z0-9]/g, '');
    const normalizedCode = cleanBrandCode === 'jt' ? 'jnt' : cleanBrandCode;
    const courierLogo = rawLogo || (normalizedCode ? `https://storage.googleapis.com/tprt0ezsggqjornc7nf1wwluvgulhr/assets/courier-logo/${normalizedCode}.png` : '');

    return {
        id: `${courierBrand}-${serviceType || serviceName}-${idx}`,
        code: r?.code || courierBrand,
        courierBrand,
        courierService,
        courierServiceType,
        name: serviceName,
        fullName,
        type: displayType,
        price: numericPrice,
        priceFormatted,
        etd: etdText,
        logo: courierLogo,
    };
};

export const isShippingVoucher = (v?: AvailableVoucher | null): boolean => {
    if (!v) return false;
    return Boolean(
        v.is_shipping ||
        v.discount_target === 'shipping' ||
        v.voucher_type === 'ongkir' ||
        v.name?.toLowerCase().includes('ongkir') ||
        v.code?.toLowerCase().includes('ongkir')
    );
};

export const calcVoucherDiscount = (
    voucher: AvailableVoucher | null | undefined,
    subtotalAmt: number,
    shippingCostAmt: number,
    cartItems: { product_id: number; total_price: number; effective_total?: number }[] = []
): number => {
    if (!voucher) return 0;

    let applicableSubtotal = subtotalAmt;
    if (voucher.applicable_type === 'specific' && voucher.applicable_product_ids && voucher.applicable_product_ids.length > 0) {
        const matchingItems = cartItems.filter((it) => voucher.applicable_product_ids?.includes(it.product_id));
        if (matchingItems.length === 0) return 0;
        applicableSubtotal = matchingItems.reduce((acc, it) => acc + (it.effective_total ?? it.total_price), 0);
    }

    if (applicableSubtotal < voucher.min_order_amount) return 0;

    const shipping = isShippingVoucher(voucher);
    const baseAmt = shipping ? shippingCostAmt : applicableSubtotal;

    if (baseAmt <= 0) return 0;

    let disc = 0;
    if (voucher.type === 'fixed') {
        disc = Math.min(baseAmt, voucher.value);
    } else {
        disc = Math.round(baseAmt * (voucher.value / 100));
        if (voucher.max_discount_amount && voucher.max_discount_amount > 0) {
            disc = Math.min(disc, voucher.max_discount_amount);
        }
        disc = Math.min(disc, baseAmt);
    }

    return Math.max(0, disc);
};


interface CheckoutProps {
    items: CheckoutItem[];
    subtotal: number;
    subtotal_formatted: string;
    bogo_discount?: number;
    bogo_discount_formatted?: string;
    net_subtotal?: number;
    shipping_fee: number;
    shipping_fee_formatted: string;
    discount_amount: number;
    discount_amount_formatted: string;
    total: number;
    total_formatted: string;
    initial_voucher?: string;
    voucher_removed_reason?: string | null;
    available_vouchers?: AvailableVoucher[];
    stores?: StoreOption[];
    payment_methods?: PaymentMethodItem[];
    initial_shipping_rates?: ShippingRate[];
    initial_shipping_error?: string | null;
    user: {
        id?: number;
        name: string;
        email: string;
        phone?: string;
        address?: string;
        city?: string;
        postal_code?: string;
    };
    addresses?: UserAddress[];
    primary_address?: UserAddress | null;
}

const isPaymentIconImage = (icon?: string | null): boolean => {
    if (!icon) return false;
    const trimmed = icon.trim();
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://') || trimmed.startsWith('/') || trimmed.startsWith('data:image/')) {
        return true;
    }
    return /\.(png|jpe?g|webp|svg|gif)$/i.test(trimmed);
};

const formatPaymentImageUrl = (icon: string): string => {
    const trimmed = icon.trim();
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://') || trimmed.startsWith('/') || trimmed.startsWith('data:image/')) {
        return trimmed;
    }
    return `/storage/${trimmed}`;
};

const getPaymentMeta = (code: string, icon?: string) => {
    switch (code) {
        case 'qris':
            return {
                logo: 'QRIS',
                logoStyle: 'text-rose-700 bg-rose-50 dark:bg-rose-950/50 dark:text-rose-300 border border-rose-200 dark:border-rose-900',
            };
        case 'bri_va':
            return {
                logo: 'BRI',
                logoStyle: 'text-[#00529C] bg-blue-50 dark:bg-blue-950/50 dark:text-blue-300 border border-blue-200 dark:border-blue-900',
            };
        case 'bni_va':
            return {
                logo: 'BNI',
                logoStyle: 'text-[#F15A24] bg-orange-50 dark:bg-orange-950/50 dark:text-orange-300 border border-orange-200 dark:border-orange-900',
            };
        case 'cimb_niaga_va':
            return {
                logo: 'CIMB',
                logoStyle: 'text-[#ED1C24] bg-red-50 dark:bg-red-950/50 dark:text-red-300 border border-red-200 dark:border-red-900',
            };
        case 'maybank_va':
            return {
                logo: 'MAYBANK',
                logoStyle: 'text-amber-800 bg-amber-50 dark:bg-amber-950/50 dark:text-amber-300 border border-amber-200 dark:border-amber-900',
            };
        case 'danamon_va':
            return {
                logo: 'DANAMON',
                logoStyle: 'text-orange-600 bg-orange-50 dark:bg-orange-950/50 dark:text-orange-300 border border-orange-200 dark:border-orange-900',
            };
        case 'bnc_va':
            return {
                logo: 'BNC NEO',
                logoStyle: 'text-amber-900 bg-yellow-100 dark:bg-yellow-950/50 dark:text-yellow-300 border border-yellow-300 dark:border-yellow-800',
            };
        case 'bsi_va':
            return {
                logo: 'BSI',
                logoStyle: 'text-teal-700 bg-teal-50 dark:bg-teal-950/50 dark:text-teal-300 border border-teal-200 dark:border-teal-900',
            };
        case 'muamalat_va':
            return {
                logo: 'MUAMALAT',
                logoStyle: 'text-purple-700 bg-purple-50 dark:bg-purple-950/50 dark:text-purple-300 border border-purple-200 dark:border-purple-900',
            };
        case 'ocbc_va':
            return {
                logo: 'OCBC',
                logoStyle: 'text-rose-700 bg-red-50 dark:bg-red-950/50 dark:text-red-300 border border-red-200 dark:border-red-900',
            };
        case 'payment_link':
            return {
                logo: 'PORTAL',
                logoStyle: 'text-[#4A070B] bg-[#4A070B]/10 dark:text-[#E8D0BA] dark:bg-[#E8D0BA]/10 border border-[#4A070B]/20 dark:border-[#E8D0BA]/20',
            };
        case 'manual_bca':
            return {
                logo: 'BCA',
                logoStyle: 'text-[#005BAB] bg-blue-50 dark:bg-blue-950/50 dark:text-blue-300 border border-blue-200 dark:border-blue-900',
            };
        case 'manual_mandiri':
            return {
                logo: 'MANDIRI',
                logoStyle: 'text-[#002B66] bg-amber-50 dark:bg-amber-950/50 dark:text-amber-300 border border-amber-200 dark:border-amber-900',
            };
        default:
            return {
                logo: (icon || code.replace('_va', '')).toUpperCase(),
                logoStyle: 'text-muted-foreground bg-muted border border-border/80',
            };
    }
};

export default function CheckoutPage({
    items = [],
    subtotal = 0,
    bogo_discount = 0,
    bogo_discount_formatted = 'Rp 0',
    net_subtotal,
    initial_voucher = '',
    voucher_removed_reason = null,
    available_vouchers = [],
    stores = [],
    payment_methods = [],
    initial_shipping_rates = [],
    initial_shipping_error = null,
    user,
    addresses = [],
    primary_address = null,
}: CheckoutProps) {
    const { t, pickText, isEn } = useTranslation();
    const [isMounted, setIsMounted] = useState(false);
    useEffect(() => {
        setIsMounted(true);
    }, []);


    // Delivery Type: delivery vs pickup
    const [deliveryType, setDeliveryType] = useState<'delivery' | 'pickup'>('delivery');

    // Default store
    const defaultStoreId = stores.length > 0 ? stores[0].id : null;

    // User Addresses & RajaOngkir Coverage Integration
    const [localAddresses, setLocalAddresses] = useState<UserAddress[]>(addresses || []);

    useEffect(() => {
        setLocalAddresses(addresses || []);
    }, [addresses]);

    const initialSelectedAddress = useMemo(() => {
        return primary_address || localAddresses.find((a) => a.is_primary) || localAddresses[0] || null;
    }, [primary_address, localAddresses]);

    const [selectedAddress, setSelectedAddress] = useState<UserAddress | null>(initialSelectedAddress);
    const [addressModalOpen, setAddressModalOpen] = useState(false);
    const [addressSelectorOpen, setAddressSelectorOpen] = useState(false);
    const [editingAddress, setEditingAddress] = useState<UserAddress | null>(null);

    // Shipping rates fetched from KurirAPI (initialized with live server rates if available)
    const [shippingRates, setShippingRates] = useState<ShippingRate[]>(initial_shipping_rates || []);
    const [shippingError, setShippingError] = useState<string | null>(initial_shipping_error || null);
    const [loadingRates, setLoadingRates] = useState(false);
    const initialAddressIdRef = useRef<number | null>(initialSelectedAddress?.id || null);
    const hasInitialRatesRef = useRef<boolean>((initial_shipping_rates && initial_shipping_rates.length > 0) ? true : false);

    // Build courier options strictly from real RajaOngkir live rates (no dummy/fallback couriers)
    const courierOptions = useMemo<ParsedCourierOption[]>(() => {
        if (shippingRates.length > 0) {
            return shippingRates.map((r, idx) => parseShippingRate(r, idx));
        }

        return [];
    }, [shippingRates]);

    // Keep selectedAddress and useForm data strictly synchronized with default/primary address
    useEffect(() => {
        const activeAddr = selectedAddress || initialSelectedAddress;
        if (activeAddr) {
            if (!selectedAddress) {
                setSelectedAddress(activeAddr);
            }
            setData((prev) => ({
                ...prev,
                address_id: activeAddr.id,
                recipient_name: prev.recipient_name || activeAddr.recipient_name || user?.name || '',
                recipient_phone: activeAddr.recipient_phone || prev.recipient_phone || user?.phone || '',
                address: activeAddr.formatted_address || activeAddr.address || prev.address,
                province_id: activeAddr.province_id || null,
                province_name: activeAddr.province_name || '',
                city_id: activeAddr.city_id || null,
                city_name: activeAddr.city_name || '',
                district_id: activeAddr.district_id || null,
                district_name: activeAddr.district_name || '',
                subdistrict_id: activeAddr.subdistrict_id || null,
                subdistrict_name: activeAddr.subdistrict_name || '',
                city: activeAddr.city_name || prev.city,
                postal_code: activeAddr.postal_code || prev.postal_code,
            }));
        }
    }, [initialSelectedAddress, selectedAddress]);

    // Courier selection
    const [selectedCourierIndex, setSelectedCourierIndex] = useState(0);
    const [showCourierModal, setShowCourierModal] = useState(false);
    const [showStoreModal, setShowStoreModal] = useState(false);

    // Calculate package weight (minimum 1000g / 1kg standard for RajaOngkir)
    const totalWeight = useMemo(() => {
        let w = 0;
        items.forEach((item) => {
            const volNum = typeof item.volume === 'number' ? item.volume : parseInt(String(item.volume || '100'), 10);
            const itemWeight = Math.max(250, (isNaN(volNum) ? 100 : volNum) * 3);
            w += itemWeight * (item.quantity || 1);
        });
        return Math.max(1000, w);
    }, [items]);

    // Fetch live shipping rates from KurirAPI whenever selected address changes
    useEffect(() => {
        const districtId = selectedAddress?.district_id ?? (selectedAddress as any)?.kecamatan_id ?? null;
        const subdistrictId = selectedAddress?.subdistrict_id ?? null;
        if ((!districtId && !subdistrictId) || deliveryType !== 'delivery') {
            setShippingRates([]);
            if (deliveryType === 'delivery' && selectedAddress && !districtId) {
                setShippingError(isEn ? 'Destination district is missing on this address.' : 'Kecamatan tujuan belum ditentukan pada alamat ini.');
            }
            setLoadingRates(false);
            return;
        }

        // If server already provided valid rates for initial selected address, skip redundant first fetch
        if (hasInitialRatesRef.current && selectedAddress?.id === initialAddressIdRef.current) {
            hasInitialRatesRef.current = false;
            return;
        }
        hasInitialRatesRef.current = false;

        let cancelled = false;
        setLoadingRates(true);
        setShippingRates([]);
        setShippingError(null);

        const csrfMeta = document.querySelector('meta[name="csrf-token"]');
        const csrfToken = csrfMeta ? (csrfMeta as HTMLMetaElement).content : '';

        fetch('/checkout/shipping-rates', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-CSRF-TOKEN': csrfToken,
                'X-Requested-With': 'XMLHttpRequest',
                'Accept': 'application/json',
            },
            body: JSON.stringify({
                destination_district_id: districtId,
                destination_subdistrict_id: subdistrictId,
                address_id: selectedAddress?.id ?? null,
                weight: totalWeight,
            }),
        })
            .then((res) => res.json())
            .then((json) => {
                if (!cancelled && json?.status && Array.isArray(json.rates) && json.rates.length > 0) {
                    setShippingRates(json.rates);
                    setShippingError(null);
                    setSelectedCourierIndex(0);
                    const firstCourier = parseShippingRate(json.rates[0], 0);
                    setData((prev) => ({
                        ...prev,
                        courier: firstCourier.fullName,
                        courier_service: firstCourier.courierService,
                        courier_service_type: firstCourier.courierServiceType,
                        shipping_cost: firstCourier.price,
                    }));
                } else if (!cancelled) {
                    setShippingRates([]);
                    const realError = json?.message || (isEn ? 'No courier delivery available for this address' : 'Tidak ada kurir pengiriman yang tersedia untuk wilayah ini');
                    setShippingError(realError);
                    setData((prev) => ({
                        ...prev,
                        courier: '',
                        courier_service: '',
                        courier_service_type: '',
                        shipping_cost: 0,
                    }));
                }
            })
            .catch((err) => {
                if (!cancelled) {
                    setShippingRates([]);
                    setShippingError(err?.message || (isEn ? 'Failed to connect to shipping service' : 'Gagal menghubungi layanan pengiriman kurir'));
                }
            })
            .finally(() => { if (!cancelled) setLoadingRates(false); });

        return () => { cancelled = true; };
    }, [selectedAddress?.id, selectedAddress?.district_id, selectedAddress?.subdistrict_id, deliveryType, totalWeight]);

    // Payment methods view toggle
    const [showAllPayments, setShowAllPayments] = useState(false);

    // Confirmation Modal
    const [showConfirmModal, setShowConfirmModal] = useState(false);

    const initialCourier = useMemo(() => {
        if (initial_shipping_rates && initial_shipping_rates.length > 0) {
            return parseShippingRate(initial_shipping_rates[0], 0);
        }
        return null;
    }, [initial_shipping_rates]);

    const selectedCourier = courierOptions[selectedCourierIndex] || courierOptions[0] || initialCourier;

    const { data, setData, post, processing, errors } = useForm({
        delivery_type: 'delivery' as 'delivery' | 'pickup',
        store_id: defaultStoreId as number | null,
        address_id: initialSelectedAddress?.id || null,
        recipient_name: initialSelectedAddress?.recipient_name || user?.name || '',
        recipient_phone: initialSelectedAddress?.recipient_phone || user?.phone || '',
        address: initialSelectedAddress?.formatted_address || initialSelectedAddress?.address || user?.address || '',
        province_id: initialSelectedAddress?.province_id || null,
        province_name: initialSelectedAddress?.province_name || '',
        city_id: initialSelectedAddress?.city_id || null,
        city_name: initialSelectedAddress?.city_name || '',
        district_id: initialSelectedAddress?.district_id || null,
        district_name: initialSelectedAddress?.district_name || '',
        subdistrict_id: initialSelectedAddress?.subdistrict_id || null,
        subdistrict_name: initialSelectedAddress?.subdistrict_name || '',
        city: initialSelectedAddress?.city_name || user?.city || '',
        postal_code: initialSelectedAddress?.postal_code || user?.postal_code || '',
        courier: initialCourier?.fullName || '',
        courier_service: initialCourier?.courierService || '',
        courier_service_type: initialCourier?.courierServiceType || '',
        shipping_cost: initialCourier?.price || 0,
        payment_method: (payment_methods && payment_methods.length > 0 ? payment_methods[0].code : ''),
        voucher_code: initial_voucher,
        notes: '',
        device_token: typeof window !== 'undefined' ? (localStorage.getItem('aromapalace_fcm_token') || '') : '',
    });

    const handleSelectAddress = (addr: UserAddress) => {
        setSelectedAddress(addr);
        setSelectedCourierIndex(0);
        setShippingError(null);
        setData((prev) => ({
            ...prev,
            address_id: addr.id,
            recipient_name: addr.recipient_name,
            recipient_phone: addr.recipient_phone,
            address: addr.formatted_address || addr.address,
            province_id: addr.province_id || null,
            province_name: addr.province_name || '',
            city_id: addr.city_id || null,
            city_name: addr.city_name || '',
            district_id: addr.district_id || null,
            district_name: addr.district_name || '',
            subdistrict_id: addr.subdistrict_id || null,
            subdistrict_name: addr.subdistrict_name || '',
            city: addr.city_name,
            postal_code: addr.postal_code,
            courier: '',
            courier_service: '',
            courier_service_type: '',
            shipping_cost: 0,
        }));
    };

    const handleAddressSaved = (savedAddr: UserAddress) => {
        setLocalAddresses((prev) => {
            const exists = prev.some((a) => a.id === savedAddr.id);
            if (exists) {
                return prev.map((a) => (a.id === savedAddr.id ? savedAddr : (savedAddr.is_primary ? { ...a, is_primary: false } : a)));
            }
            const updated = savedAddr.is_primary
                ? prev.map((a) => ({ ...a, is_primary: false }))
                : [...prev];
            return [savedAddr, ...updated];
        });
        handleSelectAddress(savedAddr);
        setAddressModalOpen(false);
        setEditingAddress(null);
    };

    const handleDeleteAddress = (id: number) => {
        if (!confirm(isEn ? 'Are you sure you want to delete this address?' : 'Apakah Anda yakin ingin menghapus alamat ini?')) {
            return;
        }

        router.delete(`/account/addresses/${id}`, {
            preserveScroll: true,
            onSuccess: () => {
                setLocalAddresses((prev) => {
                    const remaining = prev.filter((a) => a.id !== id);
                    if (selectedAddress?.id === id) {
                        const nextSelected = remaining.find((a) => a.is_primary) || remaining[0] || null;
                        if (nextSelected) {
                            handleSelectAddress(nextSelected);
                        } else {
                            setSelectedAddress(null);
                        }
                    }
                    return remaining;
                });
            },
        });
    };

    const handleSetPrimary = (id: number) => {
        router.post(`/account/addresses/${id}/primary`, {}, {
            preserveScroll: true,
            onSuccess: () => {
                setLocalAddresses((prev) =>
                    prev.map((a) => ({
                        ...a,
                        is_primary: a.id === id,
                    }))
                );
            },
        });
    };

    const handleSwitchDeliveryType = (type: 'delivery' | 'pickup') => {
        setDeliveryType(type);
        setData((prev) => ({
            ...prev,
            delivery_type: type,
            store_id: type === 'pickup' ? (prev.store_id || defaultStoreId) : prev.store_id,
            courier: type === 'pickup' ? '' : (selectedCourier?.fullName || prev.courier),
            courier_service: type === 'pickup' ? 'pickup' : (selectedCourier?.courierService || prev.courier_service),
            courier_service_type: type === 'pickup' ? 'pickup' : (selectedCourier?.courierServiceType || prev.courier_service_type),
            shipping_cost: type === 'pickup' ? 0 : (selectedCourier?.price || 0),
        }));
    };

    const selectedStore = useMemo(() => {
        if (!data.store_id) return stores[0] || null;
        return stores.find((s) => s.id === data.store_id) || stores[0] || null;
    }, [data.store_id, stores]);

    // Voucher handling
    const initialVoucherEffective = useMemo(() => {
        return (
            initial_voucher ||
            (typeof window !== 'undefined' ? localStorage.getItem('aromapalace_applied_voucher') || '' : '')
        ).toUpperCase().trim();
    }, [initial_voucher]);

    const [voucherCodeInput, setVoucherCodeInput] = useState(initialVoucherEffective);
    const [appliedVoucher, setAppliedVoucher] = useState(initialVoucherEffective);
    const [voucherError, setVoucherError] = useState<string | null>(null);
    const [voucherSuccess, setVoucherSuccess] = useState<string | null>(null);
    const [showVoucherModal, setShowVoucherModal] = useState(false);

    const numSubtotal = Number(subtotal) || 0;
    const numBogoDiscount = Number(bogo_discount) || 0;
    const numNetSubtotal = net_subtotal !== undefined ? Number(net_subtotal) : Math.max(0, numSubtotal - numBogoDiscount);
    const currentShippingCost = deliveryType === 'pickup' ? 0 : (Number(selectedCourier?.price) || 0);

    const appliedVoucherObj = useMemo(() => {
        if (!appliedVoucher) return null;
        return available_vouchers.find((v) => v.code.toUpperCase() === appliedVoucher.toUpperCase()) || null;
    }, [appliedVoucher, available_vouchers]);

    const isAppliedVoucherShipping = useMemo(() => {
        return isShippingVoucher(appliedVoucherObj);
    }, [appliedVoucherObj]);

    const voucherDiscount = useMemo(() => {
        return calcVoucherDiscount(appliedVoucherObj, numNetSubtotal, currentShippingCost, items);
    }, [appliedVoucherObj, numNetSubtotal, currentShippingCost, items]);

    const numVoucherDiscount = Number(voucherDiscount) || 0;
    const finalTotal = Math.max(0, numNetSubtotal - numVoucherDiscount + currentShippingCost);
    const finalTotalFormatted = 'Rp ' + finalTotal.toLocaleString('id-ID');

    const appliedVoucherLabel = useMemo(() => {
        if (!appliedVoucher) return '';
        if (appliedVoucherObj) {
            const discountText = formatVoucherBadge(appliedVoucherObj.formatted_discount || '', isEn, (appliedVoucherObj as any).formatted_discount_en);
            return `${appliedVoucher} • ${discountText}`;
        }
        return appliedVoucher;
    }, [appliedVoucher, appliedVoucherObj, isEn]);

    // Re-validate and sync applied voucher from props or localStorage when mounted / updated
    useEffect(() => {
        if (voucher_removed_reason) {
            setVoucherCodeInput('');
            setAppliedVoucher('');
            setData('voucher_code', '');
            setVoucherSuccess(null);
            setVoucherError(voucher_removed_reason);
            if (typeof window !== 'undefined') {
                localStorage.removeItem('aromapalace_applied_voucher');
            }
            return;
        }

        const codeToApply = (
            initial_voucher ||
            (typeof window !== 'undefined' ? localStorage.getItem('aromapalace_applied_voucher') || '' : '')
        ).toUpperCase().trim();

        if (!codeToApply) {
            return;
        }

        const clearCheckoutVoucher = (reason?: string | null) => {
            setVoucherCodeInput('');
            setAppliedVoucher('');
            setData('voucher_code', '');
            setVoucherSuccess(null);
            if (reason) {
                setVoucherError(reason);
            }
            if (typeof window !== 'undefined') {
                localStorage.removeItem('aromapalace_applied_voucher');
            }
        };

        const found = available_vouchers?.find((v) => v.code.toUpperCase() === codeToApply);
        if (!found) {
            clearCheckoutVoucher(
                isEn
                    ? `Voucher "${codeToApply}" was removed because it is no longer valid.`
                    : `Voucher "${codeToApply}" dilepas karena sudah tidak berlaku.`
            );
            return;
        }

        let applicableSubtotal = numNetSubtotal;
        if (found.applicable_type === 'specific' && found.applicable_product_ids && found.applicable_product_ids.length > 0) {
            const matchingItems = (items || []).filter((it) => found.applicable_product_ids?.includes(it.product_id));
            if (matchingItems.length === 0) {
                clearCheckoutVoucher(
                    isEn
                        ? `Voucher "${found.code}" was removed because the required product is not in your order.`
                        : `Voucher "${found.code}" dilepas otomatis karena produk yang disyaratkan tidak ada di pesanan.`
                );
                return;
            }
            applicableSubtotal = matchingItems.reduce((acc, it) => acc + (it.effective_total ?? it.total_price), 0);
        }

        if (applicableSubtotal < found.min_order_amount) {
            clearCheckoutVoucher(
                isEn
                    ? `Voucher "${found.code}" was removed because minimum spend of ${found.min_order_amount_formatted} is no longer met.`
                    : `Voucher "${found.code}" dilepas otomatis karena minimal belanja ${found.min_order_amount_formatted} belum terpenuhi.`
            );
            return;
        }

        setVoucherCodeInput(found.code);
        setAppliedVoucher(found.code);
        setData('voucher_code', found.code);
        setVoucherError(null);
        if (typeof window !== 'undefined') {
            localStorage.setItem('aromapalace_applied_voucher', found.code);
        }
    }, [initial_voucher, voucher_removed_reason, available_vouchers, subtotal, numNetSubtotal, items, isEn]);

    const handleApplyVoucher = (e?: React.FormEvent | React.KeyboardEvent, explicitCode?: string) => {
        if (e) {
            e.preventDefault();
        }
        setVoucherError(null);
        setVoucherSuccess(null);

        const code = (explicitCode || voucherCodeInput).toUpperCase().trim();
        if (!code) {
            setAppliedVoucher('');
            setData('voucher_code', '');
            setVoucherError(isEn ? 'Please enter a voucher code.' : 'Silakan masukkan kode voucher.');
            return;
        }

        const found = available_vouchers.find((v) => v.code.toUpperCase() === code);
        if (found) {
            let applicableSubtotal = numNetSubtotal;
            if (found.applicable_type === 'specific' && found.applicable_product_ids && found.applicable_product_ids.length > 0) {
                const matchingItems = (items || []).filter((it) => found.applicable_product_ids?.includes(it.product_id));
                if (matchingItems.length === 0) {
                    setAppliedVoucher('');
                    setData('voucher_code', '');
                    const errMsg = isEn
                        ? 'Voucher only applies to specific products that are not currently in your order.'
                        : `Voucher "${found.code}" hanya berlaku untuk produk tertentu yang belum ada di pesanan Anda.`;
                    setVoucherError(errMsg);
                    return;
                }
                applicableSubtotal = matchingItems.reduce((acc, it) => acc + (it.effective_total ?? it.total_price), 0);
            }

            if (applicableSubtotal < found.min_order_amount) {
                setAppliedVoucher('');
                setData('voucher_code', '');
                const errMsg = isEn
                    ? `Minimum spend for voucher ${found.code} is ${found.min_order_amount_formatted}.`
                    : `Minimal transaksi untuk voucher ${found.code} adalah ${found.min_order_amount_formatted}.`;
                setVoucherError(errMsg);
                return;
            }

            setVoucherCodeInput(code);
            setAppliedVoucher(code);
            setData('voucher_code', code);
            if (typeof window !== 'undefined') {
                localStorage.setItem('aromapalace_applied_voucher', code);
            }
            router.post('/cart/voucher', { code: code }, {
                preserveScroll: true,
                preserveState: true,
            });

            const isShipping = isShippingVoucher(found);
            const disc = calcVoucherDiscount(found, applicableSubtotal, currentShippingCost, items);
            let succMsg = '';
            if (isShipping) {
                if (currentShippingCost > 0 && disc > 0) {
                    succMsg = isEn
                        ? `Shipping voucher ${found.code} applied! You save Rp ${disc.toLocaleString('id-ID')} on shipping.`
                        : `Voucher ongkir ${found.code} berhasil dipasang! Potongan ongkir Rp ${disc.toLocaleString('id-ID')}.`;
                } else {
                    succMsg = isEn
                        ? `Shipping voucher ${found.code} applied! Discount will be calculated once courier is selected.`
                        : `Voucher ongkir ${found.code} berhasil dipasang! Potongan ongkir akan dihitung otomatis saat memilih kurir.`;
                }
            } else {
                succMsg = isEn
                    ? `Voucher ${found.code} applied! You save Rp ${disc.toLocaleString('id-ID')}.`
                    : `Voucher ${found.code} berhasil dipasang! Anda hemat Rp ${disc.toLocaleString('id-ID')}.`;
            }
            setVoucherSuccess(succMsg);
            return;
        }

        // Invalid code
        setAppliedVoucher('');
        setData('voucher_code', '');
        if (typeof window !== 'undefined') {
            localStorage.removeItem('aromapalace_applied_voucher');
        }
        const errMsg = isEn
            ? `Voucher code "${code}" is invalid or expired.`
            : `Kode voucher "${code}" tidak valid atau telah kedaluwarsa.`;
        setVoucherError(errMsg);
    };

    const handleRemoveVoucher = () => {
        setAppliedVoucher('');
        setVoucherCodeInput('');
        setData('voucher_code', '');
        setVoucherError(null);
        setVoucherSuccess(null);
        if (typeof window !== 'undefined') {
            localStorage.removeItem('aromapalace_applied_voucher');
        }
        router.delete('/cart/voucher', {
            preserveScroll: true,
            preserveState: true,
        });
    };

    const handleSelectCourier = (index: number) => {
        setSelectedCourierIndex(index);
        const chosen = courierOptions[index];
        if (chosen) {
            setData((prev) => ({
                ...prev,
                courier: chosen.fullName,
                courier_service: chosen.courierService,
                courier_service_type: chosen.courierServiceType,
                shipping_cost: chosen.price,
            }));
        }
        setShowCourierModal(false);
    };

    const handleOpenConfirm = (e: React.FormEvent) => {
        e.preventDefault();
        if (deliveryType === 'delivery') {
            const activeAddress = selectedAddress || initialSelectedAddress;
            const orderAddr = activeAddress?.formatted_address || activeAddress?.address || data.address;
            const recipientPhone = activeAddress?.recipient_phone || data.recipient_phone;

            if (!orderAddr?.trim() || !recipientPhone?.trim()) {
                setEditingAddress(null);
                setAddressModalOpen(true);
                alert(isEn
                    ? 'Please fill in your delivery address and phone number before placing your order.'
                    : 'Silahkan pilih atau isi alamat pengiriman terlebih dahulu sebelum melanjutkan pesanan.');
                return;
            }

            if (courierOptions.length === 0) {
                alert(shippingError || (isEn ? 'No courier delivery available for this address' : 'Tidak ada kurir pengiriman yang tersedia untuk wilayah ini'));
                return;
            }

            if (activeAddress) {
                setData((prev) => ({
                    ...prev,
                    address_id: activeAddress.id,
                    recipient_name: activeAddress.recipient_name || prev.recipient_name,
                    recipient_phone: recipientPhone,
                    address: orderAddr,
                    province_id: activeAddress.province_id || null,
                    province_name: activeAddress.province_name || '',
                    city_id: activeAddress.city_id || null,
                    city_name: activeAddress.city_name || '',
                    district_id: activeAddress.district_id || null,
                    district_name: activeAddress.district_name || '',
                    subdistrict_id: activeAddress.subdistrict_id || null,
                    subdistrict_name: activeAddress.subdistrict_name || '',
                    city: activeAddress.city_name || prev.city,
                    postal_code: activeAddress.postal_code || prev.postal_code,
                    courier: selectedCourier?.fullName || prev.courier || '',
                    courier_service: selectedCourier?.courierService || prev.courier_service || '',
                    courier_service_type: selectedCourier?.courierServiceType || prev.courier_service_type || '',
                    shipping_cost: currentShippingCost,
                }));
            }
        } else {
            setData((prev) => ({
                ...prev,
                shipping_cost: 0,
            }));
        }
        setShowConfirmModal(true);
    };

    const handleConfirmAndPay = () => {
        if (typeof window !== 'undefined') {
            const token = localStorage.getItem('aromapalace_fcm_token') || '';
            if (token) {
                setData('device_token', token);
            }
        }
        post('/checkout', {
            preserveScroll: true,
            onSuccess: () => {
                if (typeof window !== 'undefined') {
                    localStorage.removeItem('aromapalace_applied_voucher');
                }
            },
            onFinish: () => setShowConfirmModal(false),
        });
    };

    const activePaymentMethods = useMemo(() => {
        if (Array.isArray(payment_methods) && payment_methods.length > 0) {
            return payment_methods.map((pm) => {
                const meta = getPaymentMeta(pm.code, pm.icon || undefined);
                const isManual = Boolean(pm.is_manual ?? (pm.type === 'manual' || pm.code.startsWith('manual_')));
                return {
                    id: pm.code,
                    code: pm.code,
                    name: pm.name,
                    icon: pm.icon || null,
                    type: isManual ? (isEn ? 'Manual Bank Transfer' : 'Transfer Bank Manual') : (pm.type === 'qris' ? 'QRIS Instant' : pm.type === 'payment_link' ? 'Multi-Payment Portal' : (pm.type || 'Virtual Account')),
                    is_manual: isManual,
                    account_number: pm.account_number,
                    account_name: pm.account_name,
                    instructions: pm.instructions,
                    min_amount: pm.min_amount,
                    max_amount: pm.max_amount,
                    min_amount_formatted: pm.min_amount_formatted,
                    max_amount_formatted: pm.max_amount_formatted,
                    description: pm.description || (isManual && pm.account_number ? `Rek: ${pm.account_number} • a/n ${pm.account_name || 'Aroma Palace'}` : undefined),
                    freeFee: true,
                    logo: meta.logo,
                    logoStyle: meta.logoStyle,
                };
            });
        }
        return [];
    }, [payment_methods, isEn]);

    // Ensure selected payment method is valid among active payment methods
    useEffect(() => {
        if (activePaymentMethods.length > 0) {
            const exists = activePaymentMethods.some((pm) => pm.id === data.payment_method);
            if (!exists) {
                setData('payment_method', activePaymentMethods[0].id);
            }
        }
    }, [activePaymentMethods, data.payment_method]);

    const sortedPayments = useMemo(() => {
        const selected = activePaymentMethods.find((pm) => pm.id === data.payment_method);
        if (!selected) return activePaymentMethods;
        return [selected, ...activePaymentMethods.filter((pm) => pm.id !== data.payment_method)];
    }, [data.payment_method, activePaymentMethods]);

    const firstFour = sortedPayments.slice(0, 4);
    const selectedOutside = sortedPayments.find((pm) => pm.id === data.payment_method && !firstFour.some((f) => f.id === pm.id));
    const displayedPayments = selectedOutside ? [selectedOutside, ...firstFour.slice(0, 3)] : firstFour;
    const totalItemsCount = items?.length ?? 0;

    return (
        <Layout showFooter={false} showBottomNav={false}>
            <Head title={`${t('checkout.confirm_title')} & ${t('checkout.title')} • Aroma Palace`} />

            {/* PAGE HEADER BANNER (Exact match to cart.tsx) */}
            <div className="border-b border-border/70 bg-background py-10 sm:py-14">
                <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 text-center space-y-3">
                    <h1 className="text-3xl sm:text-4xl lg:text-5xl tracking-tight text-foreground">
                        <span className="font-light">{isEn ? 'Order' : 'Konfirmasi &'}</span>{' '}
                        <span className="font-bold text-[#4A070B] dark:text-[#E8D0BA]">{isEn ? 'Checkout' : 'Pembayaran'}</span>
                    </h1>
                    <p className="max-w-2xl mx-auto text-xs sm:text-sm text-muted-foreground leading-relaxed">
                        {t('checkout.subtitle')}
                    </p>
                </div>
            </div>

            {/* MAIN TWO-COLUMN CONTAINER (gap-6 & card styling consistent with cart.tsx) */}
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 sm:py-12 pb-36 sm:pb-40 lg:pb-12">
                <form id="checkout-form" onSubmit={handleOpenConfirm}>
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                        {/* ======================================================== */}
                        {/* LEFT COLUMN: ALAMAT PENGIRIMAN & PRODUK (8 COLS, space-y-4) */}
                        {/* ======================================================== */}
                        <div className="lg:col-span-8 space-y-4">
                            {/* CARD 1: OPSI PENGIRIMAN ATAU AMBIL DI BUTIK */}
                            <div className="rounded-lg border border-border/80 bg-card/60 backdrop-blur-xs p-5 sm:p-6 shadow-none space-y-5">
                                {/* TAB PILIHAN: KIRIM KE ALAMAT vs AMBIL DI BUTIK */}
                                <div>
                                    <div className="flex items-center justify-between pb-3 border-b border-border/80 mb-3.5">
                                        <h2 className="font-bold text-base text-foreground tracking-tight">
                                            {t('checkout.delivery_method')}
                                        </h2>
                                        <span className="text-xs text-muted-foreground hidden sm:inline">
                                            {t('checkout.delivery_method_desc')}
                                        </span>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <button
                                            type="button"
                                            onClick={() => handleSwitchDeliveryType('delivery')}
                                            className={`flex items-center gap-3 p-3.5 rounded-lg border text-left transition cursor-pointer ${deliveryType === 'delivery'
                                                ? 'border-[#4A070B] dark:border-[#E8D0BA] bg-[#4A070B]/5 dark:bg-[#E8D0BA]/5 ring-1 ring-[#4A070B] dark:ring-[#E8D0BA]'
                                                : 'border-border/80 hover:border-border bg-background/50 hover:bg-muted/40'
                                                }`}
                                        >
                                            <div
                                                className={`w-9 h-9 rounded-md flex items-center justify-center shrink-0 transition-colors ${deliveryType === 'delivery'
                                                    ? 'bg-[#4A070B] text-white dark:bg-[#E8D0BA] dark:text-[#4A070B]'
                                                    : 'bg-muted text-muted-foreground'
                                                    }`}
                                            >
                                                <Truck className="w-4 h-4 sm:w-5 sm:h-5" />
                                            </div>
                                            <div className="min-w-0">
                                                <div className="text-xs sm:text-sm font-bold text-foreground">
                                                    {t('checkout.courier_delivery')}
                                                </div>
                                                <div className="text-[11px] text-muted-foreground truncate">
                                                    {t('checkout.courier_delivery_sub')}
                                                </div>
                                            </div>
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() => handleSwitchDeliveryType('pickup')}
                                            className={`flex items-center gap-3 p-3.5 rounded-lg border text-left transition cursor-pointer ${deliveryType === 'pickup'
                                                ? 'border-[#4A070B] dark:border-[#E8D0BA] bg-[#4A070B]/5 dark:bg-[#E8D0BA]/5 ring-1 ring-[#4A070B] dark:ring-[#E8D0BA]'
                                                : 'border-border/80 hover:border-border bg-background/50 hover:bg-muted/40'
                                                }`}
                                        >
                                            <div
                                                className={`w-9 h-9 rounded-md flex items-center justify-center shrink-0 transition-colors ${deliveryType === 'pickup'
                                                    ? 'bg-[#4A070B] text-white dark:bg-[#E8D0BA] dark:text-[#4A070B]'
                                                    : 'bg-muted text-muted-foreground'
                                                    }`}
                                            >
                                                <StoreIcon className="w-4 h-4 sm:w-5 sm:h-5" />
                                            </div>
                                            <div className="min-w-0">
                                                <div className="text-xs sm:text-sm font-bold text-foreground">
                                                    {t('checkout.store_pickup')}
                                                </div>
                                                <div className="text-[11px] text-muted-foreground truncate">
                                                    {t('checkout.store_pickup_sub')}
                                                </div>
                                            </div>
                                        </button>
                                    </div>
                                </div>

                                {deliveryType === 'delivery' ? (
                                    /* TAMPILAN PENGIRIMAN ALAMAT */
                                    <div className="space-y-3 pt-2 border-t border-border/70">
                                        <div className="flex items-center justify-between">
                                            <h3 className="font-bold text-xs sm:text-sm text-foreground tracking-tight">
                                                {t('checkout.address_detail')}
                                            </h3>
                                            {selectedAddress && (
                                                <button
                                                    type="button"
                                                    onClick={() => setAddressSelectorOpen(true)}
                                                    className="text-xs font-semibold text-[#4A070B] dark:text-[#E8D0BA] hover:opacity-75 cursor-pointer transition-opacity"
                                                >
                                                    {isEn ? 'Change Address' : 'Ganti Alamat'}
                                                </button>
                                            )}
                                        </div>

                                        {selectedAddress ? (
                                            /* Selected Address Card */
                                            <div className="p-3.5 rounded-xl border border-border/80 bg-background/60 hover:border-[#4A070B]/40 transition space-y-2">
                                                <div className="flex items-center justify-between gap-2 flex-wrap">
                                                    <div className="flex items-center gap-2">
                                                        <span className="font-bold text-xs text-foreground">
                                                            {selectedAddress.recipient_name}
                                                        </span>
                                                        <span className="text-xs text-muted-foreground">•</span>
                                                        <span className="text-xs text-muted-foreground font-medium">
                                                            {selectedAddress.recipient_phone}
                                                        </span>
                                                        <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-muted text-muted-foreground border border-border/60">
                                                            {selectedAddress.label || (isEn ? 'Address' : 'Alamat')}
                                                        </span>
                                                        {selectedAddress.is_primary && (
                                                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#4A070B]/10 text-[#4A070B] dark:bg-[#E8D0BA]/15 dark:text-[#E8D0BA] border border-[#4A070B]/20">
                                                                {isEn ? 'Primary' : 'Utama'}
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>

                                                <p className="text-xs text-foreground/90 leading-relaxed">
                                                    {selectedAddress.address}
                                                </p>

                                                <p className="text-xs text-muted-foreground">
                                                    {[
                                                        selectedAddress.subdistrict_name,
                                                        selectedAddress.district_name,
                                                        selectedAddress.city_name,
                                                        selectedAddress.province_name,
                                                        selectedAddress.postal_code,
                                                    ].filter(Boolean).join(', ')}
                                                </p>
                                            </div>
                                        ) : (
                                            /* No Address State */
                                            <div className="p-4 rounded-xl border border-dashed border-amber-500/40 bg-amber-500/5 text-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                                                <div className="flex items-start sm:items-center gap-2.5 text-amber-800 dark:text-amber-200">
                                                    <MapPin className="w-4 h-4 text-amber-600 shrink-0 mt-0.5 sm:mt-0" />
                                                    <div>
                                                        <p className="font-semibold text-xs">
                                                            {isEn ? 'No delivery address saved yet' : 'Belum ada alamat pengiriman tersimpan'}
                                                        </p>
                                                        <p className="text-[11px] text-amber-700/80 dark:text-amber-300/80">
                                                            {isEn ? 'Add your address to calculate accurate shipping and proceed with checkout' : 'Tambahkan alamat pengiriman resmi agar pesanan dapat dikirim'}
                                                        </p>
                                                    </div>
                                                </div>
                                                <Button
                                                    type="button"
                                                    size="sm"
                                                    onClick={() => {
                                                        setEditingAddress(null);
                                                        setAddressModalOpen(true);
                                                    }}
                                                    className="h-8 px-3.5 text-xs bg-[#4A070B] hover:bg-[#360407] text-white shrink-0 cursor-pointer shadow-none flex items-center gap-1.5"
                                                >
                                                    <Plus className="w-3.5 h-3.5" />
                                                    <span>{isEn ? '+ Add Address' : '+ Tambah Alamat Sekarang'}</span>
                                                </Button>
                                            </div>
                                        )}

                                        {/* Pilih Pengiriman Section (Kurir Pengiriman) */}
                                        <div className="pt-3 border-t border-border/70 space-y-3">
                                            <div className="flex items-center justify-between">
                                                <h3 className="font-bold text-xs sm:text-sm text-foreground tracking-tight">
                                                    {t('checkout.shipping_option')}
                                                </h3>
                                                {loadingRates && (
                                                    <span className="text-xs text-muted-foreground flex items-center gap-1">
                                                        <Loader2 className="w-3 h-3 animate-spin" />
                                                        {isEn ? 'Calculating shipping...' : 'Menghitung ongkir...'}
                                                    </span>
                                                )}
                                            </div>

                                            {/* Clickable Courier Selector Box */}
                                            <div
                                                onClick={() => {
                                                    if (!selectedAddress) {
                                                        if (localAddresses.length > 0) {
                                                            setAddressSelectorOpen(true);
                                                        } else {
                                                            setEditingAddress(null);
                                                            setAddressModalOpen(true);
                                                        }
                                                        return;
                                                    }
                                                    if (courierOptions.length === 0) {
                                                        return;
                                                    }
                                                    setShowCourierModal(!showCourierModal);
                                                }}
                                                className={`rounded-md border p-3 transition flex items-center justify-between gap-3 ${!selectedAddress
                                                    ? 'border-dashed border-amber-500/40 bg-amber-500/5 cursor-pointer hover:border-amber-500'
                                                    : courierOptions.length === 0 && !loadingRates
                                                        ? 'border-destructive/40 bg-destructive/5'
                                                        : 'border-border/80 hover:border-border cursor-pointer bg-background/50'
                                                    }`}
                                            >
                                                {!selectedAddress ? (
                                                    <div className="flex items-center gap-2 text-xs text-amber-800 dark:text-amber-200">
                                                        <MapPin className="w-4 h-4 text-amber-600 shrink-0" />
                                                        <span className="font-medium">
                                                            {isEn ? 'Select or add a delivery address first to calculate shipping' : 'Tentukan alamat pengiriman terlebih dahulu untuk melihat opsi kurir & ongkir'}
                                                        </span>
                                                    </div>
                                                ) : loadingRates ? (
                                                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                                        <Loader2 className="w-4 h-4 animate-spin text-[#4A070B] dark:text-[#E8D0BA] shrink-0" />
                                                        <span className="font-medium">
                                                            {isEn ? 'Calculating shipping rates...' : 'Menghitung ongkos kirim ekspedisi...'}
                                                        </span>
                                                    </div>
                                                ) : courierOptions.length === 0 ? (
                                                    <div className="flex items-center gap-2 text-xs text-destructive">
                                                        <AlertCircle className="w-4 h-4 text-destructive shrink-0" />
                                                        <span className="font-semibold">
                                                            {shippingError || (isEn ? 'No courier delivery available for this address' : 'Tidak ada kurir pengiriman yang tersedia untuk wilayah ini')}
                                                        </span>
                                                    </div>
                                                ) : (
                                                    <div className="flex items-center gap-2.5 flex-wrap min-w-0 text-xs">
                                                        {selectedCourier?.logo ? (
                                                            <div className="w-16 h-8 sm:w-20 sm:h-9 px-1.5 py-1 rounded-md bg-white border border-border/80 shadow-xs flex items-center justify-center shrink-0">
                                                                <img
                                                                    src={selectedCourier.logo}
                                                                    alt={selectedCourier.courierBrand}
                                                                    className="h-full w-full object-contain"
                                                                    onError={(e) => {
                                                                        (e.currentTarget as HTMLElement).style.display = 'none';
                                                                    }}
                                                                />
                                                            </div>
                                                        ) : (
                                                            <span className="font-bold uppercase text-[10px] text-[#4A070B] dark:text-[#E8D0BA] bg-[#4A070B]/10 dark:bg-[#E8D0BA]/10 px-2 py-1 rounded-md">
                                                                {selectedCourier?.courierBrand || (isEn ? 'Courier' : 'Kurir')}
                                                            </span>
                                                        )}
                                                        <span className="font-bold text-foreground">
                                                            {selectedCourier?.name || (isEn ? 'Select Courier' : 'Pilih Kurir')}
                                                        </span>
                                                        {selectedCourier?.type && (
                                                            <>
                                                                <span className="text-muted-foreground">•</span>
                                                                <span className="text-muted-foreground">{selectedCourier.type}</span>
                                                            </>
                                                        )}
                                                        {selectedCourier?.etd && (
                                                            <span className="text-[11px] text-muted-foreground hidden sm:inline">{selectedCourier.etd}</span>
                                                        )}
                                                    </div>
                                                )}
                                                <div className="flex items-center gap-2 shrink-0">
                                                    <span className={`text-xs font-bold ${selectedCourier && selectedCourier.price > 0 ? 'text-[#4A070B] dark:text-[#E8D0BA]' : (selectedAddress && courierOptions.length === 0 ? 'text-destructive' : 'text-amber-700 dark:text-amber-300')}`}>
                                                        {!selectedAddress ? (isEn ? '+ Choose Address' : '+ Pilih Alamat') : (selectedCourier?.priceFormatted || (courierOptions.length === 0 ? (isEn ? 'Unavailable' : 'Tidak Tersedia') : (isEn ? 'Select Courier' : 'Pilih Kurir')))}
                                                    </span>
                                                    {courierOptions.length > 0 && (
                                                        <svg className="w-4 h-4 text-muted-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7" />
                                                        </svg>
                                                    )}
                                                </div>
                                            </div>

                                            {/* Dropdown Options for Couriers (only displayed if couriers are available) */}
                                            {showCourierModal && courierOptions.length > 0 && (
                                                <div className="rounded-md border border-border/80 p-2 space-y-1 bg-background/80 max-h-64 overflow-y-auto">
                                                    {courierOptions.map((c, idx) => (
                                                        <div
                                                            key={c.id}
                                                            onClick={() => handleSelectCourier(idx)}
                                                            className={`p-2.5 rounded-md flex items-center justify-between text-xs cursor-pointer transition ${selectedCourierIndex === idx
                                                                ? 'bg-[#4A070B]/10 dark:bg-[#E8D0BA]/10 border border-[#4A070B]/40 font-semibold text-foreground'
                                                                : 'hover:bg-muted text-muted-foreground'
                                                                }`}
                                                        >
                                                            <div className="flex items-center gap-3 min-w-0">
                                                                {c.logo ? (
                                                                    <div className="w-16 h-8 sm:w-20 sm:h-9 rounded-md bg-white border border-border/70 shadow-xs flex items-center justify-center shrink-0 p-1">
                                                                        <img
                                                                            src={c.logo}
                                                                            alt={c.courierBrand}
                                                                            className="h-full w-full object-contain"
                                                                            onError={(e) => {
                                                                                (e.currentTarget as HTMLElement).style.display = 'none';
                                                                            }}
                                                                        />
                                                                    </div>
                                                                ) : (
                                                                    <span className="font-bold text-[#4A070B] dark:text-[#E8D0BA] uppercase text-[10px] bg-[#4A070B]/10 dark:bg-[#E8D0BA]/10 px-2 py-1 rounded-md shrink-0">{c.courierBrand}</span>
                                                                )}
                                                                <div className="flex flex-col min-w-0">
                                                                    <div className="flex items-center gap-1.5 min-w-0">
                                                                        <span className="font-bold text-foreground truncate">{c.name}</span>
                                                                        {c.type && <span className="text-muted-foreground text-[10.5px] shrink-0">• {c.type}</span>}
                                                                    </div>
                                                                    <span className="text-[9.5px] text-muted-foreground uppercase tracking-wider font-mono">{c.courierBrand}</span>
                                                                </div>
                                                            </div>
                                                            <div className="flex flex-col items-end shrink-0 ml-2">
                                                                <span className={`text-[11px] font-bold ${c.price > 0 ? 'text-foreground' : 'text-muted-foreground'}`}>
                                                                    {c.priceFormatted}
                                                                </span>
                                                                {c.etd && <span className="text-[10px] text-muted-foreground">{c.etd}</span>}
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                ) : (
                                    /* TAMPILAN AMBIL DI BUTIK RESMI */
                                    <div className="space-y-4 pt-2 border-t border-border/70">
                                        <div className="space-y-3">
                                            <div className="flex items-center justify-between">
                                                <h3 className="font-bold text-xs sm:text-sm text-foreground tracking-tight">
                                                    {t('checkout.pickup_store')}
                                                </h3>
                                                <Link
                                                    href="/stores"
                                                    target="_blank"
                                                    className="text-xs font-semibold text-[#4A070B] dark:text-[#E8D0BA] hover:opacity-75 flex items-center gap-1 shrink-0 transition-opacity cursor-pointer"
                                                >
                                                    <span>{isEn ? 'Boutique Map' : 'Peta Gerai'}</span>
                                                    <ExternalLink className="w-3 h-3" />
                                                </Link>
                                            </div>

                                            {/* Clickable Store Selector Box (Tampilan persis Pilih Pengiriman) */}
                                            <div
                                                onClick={() => setShowStoreModal(!showStoreModal)}
                                                className="rounded-md border border-border/80 p-3 hover:border-border transition cursor-pointer flex items-center justify-between gap-3 bg-background/50"
                                            >
                                                <div className="flex items-center gap-2.5 flex-wrap min-w-0 text-xs">
                                                    <span className="font-bold text-foreground">
                                                        {selectedStore?.name || (isEn ? 'Select Boutique Store' : 'Pilih Gerai Butik')}
                                                    </span>
                                                    {selectedStore?.description && (
                                                        <>
                                                            <span className="text-muted-foreground">•</span>
                                                            <span className="text-foreground font-medium truncate max-w-[200px] sm:max-w-xs">
                                                                {selectedStore.description}
                                                            </span>
                                                        </>
                                                    )}
                                                </div>

                                                <div className="text-muted-foreground shrink-0">
                                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7" />
                                                    </svg>
                                                </div>
                                            </div>

                                            {/* Dropdown Options for Stores (Persis Dropdown Pengiriman) */}
                                            {showStoreModal && (
                                                <div className="rounded-md border border-border/80 p-2 space-y-1.5 bg-background/80">
                                                    {stores.map((store) => (
                                                        <div
                                                            key={store.id}
                                                            onClick={() => {
                                                                setData('store_id', store.id);
                                                                setShowStoreModal(false);
                                                            }}
                                                            className={`p-2.5 rounded-md flex items-center justify-between text-xs cursor-pointer transition ${selectedStore?.id === store.id
                                                                ? 'bg-[#4A070B]/10 dark:bg-[#E8D0BA]/10 border border-[#4A070B]/40 font-semibold text-foreground'
                                                                : 'hover:bg-muted text-muted-foreground'
                                                                }`}
                                                        >
                                                            <div className="flex items-center gap-2 min-w-0">
                                                                <span className="font-bold text-[#4A070B] dark:text-[#E8D0BA] shrink-0">
                                                                    {store.name}
                                                                </span>
                                                                {store.description && (
                                                                    <span className="text-muted-foreground truncate max-w-sm sm:max-w-md">
                                                                        ({store.description})
                                                                    </span>
                                                                )}
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            )}
                                        </div>

                                        {/* Contact info for store pickup */}
                                        <div className="pt-3 border-t border-border/70 space-y-3">
                                            <h3 className="font-bold text-xs sm:text-sm text-foreground tracking-tight">
                                                {isEn ? 'Pickup Person Identity at Boutique' : 'Identitas Pengambil Pesanan di Butik'}
                                            </h3>
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                                <div>
                                                    <label className="text-xs font-semibold text-foreground">
                                                        {isEn ? 'Pickup Person Name' : 'Nama Pengambil'}
                                                    </label>
                                                    <Input
                                                        type="text"
                                                        value={data.recipient_name}
                                                        onChange={(e) => setData('recipient_name', e.target.value)}
                                                        placeholder={isEn ? 'Name matching ID card' : 'Nama sesuai KTP / Identitas'}
                                                        className="h-9 text-xs mt-1 rounded-md border-border/80 bg-background/80 focus:border-[#4A070B]"
                                                    />
                                                </div>
                                                <div>
                                                    <label className="text-xs font-semibold text-foreground">
                                                        {isEn ? 'Pickup Person WhatsApp Number' : 'Nomor WhatsApp Pengambil'}
                                                    </label>
                                                    <Input
                                                        type="tel"
                                                        value={data.recipient_phone}
                                                        onChange={(e) => setData('recipient_phone', e.target.value)}
                                                        placeholder="08xxxxxxxxxx"
                                                        className="h-9 text-xs mt-1 rounded-md border-border/80 bg-background/80 focus:border-[#4A070B]"
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* CARD 2: DAFTAR PESANAN & PRODUK */}
                            <div className="rounded-lg border border-border/80 bg-card/60 backdrop-blur-xs p-5 sm:p-6 shadow-none space-y-4">
                                {/* Products Item List (Styling tokens matching cart.tsx) */}
                                <div className="divide-y divide-border/60">
                                    {items?.map((item) => (
                                        <div
                                            key={item.id}
                                            className="flex items-start sm:items-center gap-3 sm:gap-4 py-3 first:pt-0 last:pb-0 transition-colors"
                                        >
                                            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-md border border-border/80 bg-muted/30 overflow-hidden shrink-0 mt-0.5 sm:mt-0">
                                                {item.product?.image ? (
                                                    <img
                                                        src={item.product.image}
                                                        alt={item.product.name}
                                                        className="w-full h-full object-cover"
                                                    />
                                                ) : (
                                                    <div className="w-full h-full flex items-center justify-center text-[10px] text-muted-foreground">
                                                        No Pic
                                                    </div>
                                                )}
                                            </div>
                                            <div className="space-y-1.5 min-w-0 flex-1">
                                                <div className="flex items-center gap-1.5 flex-wrap">
                                                    <h3 className="font-semibold text-xs sm:text-sm text-foreground">
                                                        {formatProductName(item.product?.name)}
                                                    </h3>
                                                    {item.is_bogo && (
                                                        <span className="inline-flex items-center text-[10px] font-medium bg-yellow-400 text-neutral-950 px-2 py-0.5 rounded-md">
                                                            🎁 {isEn ? 'Buy 1 Get 1' : 'Beli 1 Gratis 1'}
                                                        </span>
                                                    )}
                                                </div>
                                                <div className="flex items-center gap-1.5 flex-wrap">
                                                    <span className="text-[11px] text-muted-foreground">{isEn ? 'Size:' : 'Ukuran:'}</span>
                                                    <span className="inline-flex items-center text-[11px] font-semibold bg-muted/80 text-foreground border border-border/70 px-2 py-0.5 rounded-md">
                                                        {formatVolume(item.volume)}
                                                    </span>
                                                </div>
                                                <div className="flex items-center gap-2 flex-wrap text-xs">
                                                    <span className="text-[11px] text-muted-foreground">
                                                        {isEn ? 'Qty:' : 'Jumlah:'} <strong className="text-foreground">{item.quantity}</strong>
                                                    </span>
                                                    <span className="text-muted-foreground/60 text-[10px]">•</span>
                                                    <span className="font-bold text-[#4A070B] dark:text-[#E8D0BA] text-xs sm:text-sm">
                                                        {item.total_price_formatted}
                                                    </span>
                                                    {item.quantity > 1 && (
                                                        <span className="text-[10.5px] text-muted-foreground">
                                                            ({item.unit_price_formatted} / unit)
                                                        </span>
                                                    )}
                                                </div>
                                                {item.is_bogo && (item.bogo_free_qty ?? 0) > 0 && (
                                                    <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                                                        ✓ {isEn ? `Free ${item.bogo_free_qty} pcs (-${item.bogo_discount_formatted})` : `Gratis ${item.bogo_free_qty} pcs (-${item.bogo_discount_formatted})`}
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                </div>

                                <div className="border-t border-border/80 pt-4 space-y-1.5">
                                    {/* Tambah Catatan Section */}
                                    <div className="flex items-center justify-between">
                                        <h3 className="font-bold text-xs sm:text-sm text-foreground tracking-tight">
                                            {isEn ? 'Add Notes' : 'Tambah Catatan'}
                                        </h3>
                                        <span className="text-muted-foreground font-normal text-xs">
                                            {data.notes.length}/100
                                        </span>
                                    </div>
                                    <Input
                                        type="text"
                                        maxLength={100}
                                        value={data.notes}
                                        onChange={(e) => setData('notes', e.target.value)}
                                        placeholder={isEn ? 'Add special instructions for this order...' : 'Berikan catatan untuk pesanan ini...'}
                                        className="h-10 text-xs rounded-md border border-border/80 bg-background/80 focus:border-[#4A070B]"
                                    />
                                </div>
                            </div>

                            {/* Desktop only: Back to Cart Link */}
                            <div className="hidden lg:flex pt-4 pb-8 justify-start">
                                <Link
                                    href="/cart"
                                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4A070B] dark:text-[#E8D0BA] hover:text-[#360407] transition-colors"
                                >
                                    <span>←</span> {isEn ? 'Back to Cart' : 'Kembali ke Keranjang'}
                                </Link>
                            </div>
                        </div>

                        {/* ======================================================== */}
                        {/* RIGHT COLUMN: METODE PEMBAYARAN & RINGKASAN BELANJA (4 COLS, desktop sticky top-28) */}
                        {/* ======================================================== */}
                        <div className="lg:col-span-4 space-y-4 lg:sticky lg:top-28">
                            {/* CARD: PILIH METODE PEMBAYARAN */}
                            <div className="rounded-lg border border-border/80 bg-card/60 backdrop-blur-xs p-5 sm:p-6 shadow-none space-y-4">
                                <div className="flex items-center justify-between pb-3 border-b border-border/80">
                                    <h2 className="font-bold text-base text-foreground tracking-tight">
                                        {t('checkout.payment_method')}
                                    </h2>
                                    <button
                                        type="button"
                                        onClick={() => setShowAllPayments(true)}
                                        className="text-xs font-semibold text-[#4A070B] dark:text-[#E8D0BA] flex items-center gap-0.5 cursor-pointer"
                                    >
                                        {t('checkout.see_all_payment')}
                                    </button>
                                </div>

                                {/* Payment Method Radio Cards */}
                                <div className="space-y-2.5">
                                    {displayedPayments.length === 0 ? (
                                        <div className="rounded-md p-4 text-center text-xs text-muted-foreground border border-dashed">
                                            {isEn ? 'No active payment methods currently available.' : 'Tidak ada metode pembayaran aktif yang tersedia saat ini.'}
                                        </div>
                                    ) : (
                                        displayedPayments.map((pm) => {
                                            const isSelected = data.payment_method === pm.id;
                                            return (
                                                <div
                                                    key={pm.id}
                                                    onClick={() => setData('payment_method', pm.id)}
                                                    className={`rounded-md p-3 flex items-center justify-between gap-2.5 cursor-pointer transition select-none ${isSelected
                                                        ? 'border-2 border-[#4A070B] dark:border-[#E8D0BA] bg-[#4A070B]/5 dark:bg-[#E8D0BA]/5'
                                                        : 'border border-border/80 hover:border-border bg-background/50'
                                                        }`}
                                                >
                                                    <div className="flex items-center gap-2.5 min-w-0">
                                                        {isPaymentIconImage(pm.icon) ? (
                                                            <div className="w-12 h-7 rounded border border-border/60 bg-white dark:bg-muted p-0.5 flex items-center justify-center shrink-0 overflow-hidden">
                                                                <img
                                                                    src={formatPaymentImageUrl(pm.icon!)}
                                                                    alt={pm.name}
                                                                    className="max-h-full max-w-full object-contain"
                                                                    onError={(e) => {
                                                                        const target = e.currentTarget;
                                                                        if (target.parentElement) {
                                                                            target.parentElement.style.display = 'none';
                                                                            const fallback = target.parentElement.nextElementSibling;
                                                                            if (fallback) (fallback as HTMLElement).style.display = 'inline-flex';
                                                                        }
                                                                    }}
                                                                />
                                                            </div>
                                                        ) : null}
                                                        <span
                                                            style={{ display: isPaymentIconImage(pm.icon) ? 'none' : 'inline-flex' }}
                                                            className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded-sm shrink-0 tracking-tight ${pm.logoStyle}`}
                                                        >
                                                            {pm.logo}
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

                                                    <div className="flex items-center gap-2 shrink-0">
                                                        <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                                                            Bebas Biaya
                                                        </span>
                                                        {/* Radio Button */}
                                                        <div className={`w-4 h-4 rounded-full flex items-center justify-center transition border ${isSelected ? 'border-[#4A070B] dark:border-[#E8D0BA] bg-background' : 'border-border/80'
                                                            }`}>
                                                            {isSelected && (
                                                                <div className="w-2.5 h-2.5 rounded-full bg-[#4A070B] dark:bg-[#E8D0BA]"></div>
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>
                                            );
                                        }))}
                                    {errors.payment_method && (
                                        <p className="text-xs text-destructive font-medium mt-1">
                                            {errors.payment_method}
                                        </p>
                                    )}

                                    {(() => {
                                        const selectedPM = activePaymentMethods.find((p) => p.id === data.payment_method);
                                        if (!selectedPM?.is_manual) return null;
                                        return (
                                            <div className="p-3 rounded-md border border-amber-500/30 bg-amber-500/5 text-xs space-y-1.5">
                                                <div className="flex items-center gap-1.5 font-bold text-amber-800 dark:text-amber-300">
                                                    <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                                                    <span>{isEn ? 'Manual Transfer Confirmation' : 'Metode Transfer Konfirmasi Manual'}</span>
                                                </div>
                                                <p className="text-muted-foreground text-[11px] leading-relaxed">
                                                    {isEn
                                                        ? 'Official bank account details and instructions will appear on the next page. Simply make the transfer and upload your receipt.'
                                                        : 'Nomor rekening butik resmi Aroma Palace dan panduan transfer akan ditampilkan di halaman berikutnya. Anda cukup melakukan transfer dan mengunggah bukti transfer untuk verifikasi.'}
                                                </p>
                                            </div>
                                        );
                                    })()}
                                </div>
                            </div>

                            {/* CARD: RINGKASAN BELANJA */}
                            <div className="rounded-lg border border-border/80 bg-card/60 backdrop-blur-xs p-5 sm:p-6 shadow-none space-y-4">
                                <h2 className="font-bold text-base text-foreground tracking-tight pb-3 border-b border-border/80">
                                    {t('checkout.order_summary')}
                                </h2>

                                {/* Line items */}
                                <div className="space-y-2.5 text-xs">
                                    <div className="flex items-center justify-between text-muted-foreground">
                                        <span>{isEn ? `Subtotal (${totalItemsCount} items)` : `Subtotal (${totalItemsCount} barang)`}</span>
                                        <span className="font-bold text-foreground">
                                            Rp {subtotal.toLocaleString('id-ID')}
                                        </span>
                                    </div>

                                    {numBogoDiscount > 0 && (
                                        <div className="flex items-center justify-between text-emerald-700 dark:text-emerald-400">
                                            <span>🎁 {isEn ? 'Buy 1 Get 1 Promo' : 'Promo Buy 1 Get 1'}</span>
                                            <span className="font-bold">
                                                - {bogo_discount_formatted}
                                            </span>
                                        </div>
                                    )}

                                    <div className="flex items-center justify-between text-muted-foreground">
                                        <span>{isEn ? 'Shipping Fee' : 'Total Ongkos Kirim'}</span>
                                        {deliveryType === 'pickup' ? (
                                            <span className="font-semibold text-emerald-700 dark:text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-md text-[10.5px]">
                                                {isEn ? 'Free (Store Pickup)' : 'Gratis (Ambil di Butik)'}
                                            </span>
                                        ) : selectedCourier && selectedCourier.price > 0 ? (
                                            <span className="font-bold text-foreground text-xs">
                                                {selectedCourier.priceFormatted}
                                            </span>
                                        ) : loadingRates ? (
                                            <span className="text-xs text-muted-foreground flex items-center gap-1 font-medium">
                                                <Loader2 className="w-3 h-3 animate-spin text-[#4A070B] dark:text-[#E8D0BA]" />
                                                {isEn ? 'Calculating...' : 'Menghitung...'}
                                            </span>
                                        ) : courierOptions.length === 0 ? (
                                            <span className="text-xs text-destructive font-medium">
                                                {selectedAddress ? (isEn ? 'Unavailable' : 'Tidak tersedia') : '-'}
                                            </span>
                                        ) : (
                                            <span className="text-xs text-muted-foreground font-medium">
                                                {isEn ? 'Not selected' : 'Belum dipilih'}
                                            </span>
                                        )}
                                    </div>

                                    {/* Diskon Voucher (ditaruh bareng Subtotal & Total Ongkos Kirim) */}
                                    {appliedVoucher && voucherDiscount > 0 && (
                                        <div className="flex items-center justify-between text-emerald-700 dark:text-emerald-400">
                                            <span>
                                                {isAppliedVoucherShipping
                                                    ? (isEn ? 'Shipping Discount' : 'Diskon Ongkir')
                                                    : (isEn ? 'Order Discount' : 'Diskon Belanja')}
                                            </span>
                                            <span className="font-bold">
                                                - Rp {voucherDiscount.toLocaleString('id-ID')}
                                            </span>
                                        </div>
                                    )}
                                </div>

                                {/* Applied Voucher Badge (hanya tampil di desktop, di mode mobile voucher sudah ada di floating bar bawah) */}
                                {appliedVoucher && (
                                    <div className="hidden lg:block pt-1">
                                        <div className="flex items-center justify-between text-xs bg-emerald-500/10 border border-emerald-500/20 px-3 py-2 rounded-md">
                                            <div className="flex items-center gap-2 min-w-0">
                                                {isAppliedVoucherShipping ? (
                                                    <Truck className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-300 shrink-0" />
                                                ) : (
                                                    <Ticket className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-300 shrink-0" />
                                                )}
                                                <span className="font-semibold text-emerald-800 dark:text-emerald-300 truncate">
                                                    {isAppliedVoucherShipping ? (isEn ? 'Shipping Discount' : 'Diskon Ongkir') : (isEn ? 'Order Discount' : 'Diskon Belanja')} ({appliedVoucherLabel})
                                                </span>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={handleRemoveVoucher}
                                                className="text-[11px] text-destructive hover:underline cursor-pointer font-semibold shrink-0 ml-2"
                                                title={isEn ? 'Remove voucher' : 'Hapus voucher'}
                                            >
                                                ({isEn ? 'Remove' : 'Hapus'})
                                            </button>
                                        </div>
                                    </div>
                                )}

                                {/* Desktop only: Voucher input form */}
                                {!appliedVoucher && (
                                    <div className="hidden lg:block pt-3 border-t border-border/70 space-y-1.5">
                                        <div className="flex gap-2">
                                            <div
                                                onClick={() => setShowVoucherModal(true)}
                                                className="relative flex-1 cursor-pointer"
                                            >
                                                <Input
                                                    type="text"
                                                    placeholder={isEn ? 'Choose Promo / Reward Voucher' : 'Pilih Voucher Promo / Reward'}
                                                    value={voucherCodeInput}
                                                    readOnly
                                                    className="h-9 pr-8 rounded-md border border-border/80 bg-background/80 text-xs uppercase tracking-wider focus:border-[#4A070B] focus:ring-1 focus:ring-[#4A070B]/25 shadow-none cursor-pointer"
                                                />
                                                <Ticket className="w-4 h-4 text-[#4A070B] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                            </div>
                                            <Button
                                                type="button"
                                                onClick={() => setShowVoucherModal(true)}
                                                variant="outline"
                                                className="h-9 px-3 rounded-md border border-[#4A070B] text-[#4A070B] hover:bg-[#4A070B] hover:text-white text-xs font-semibold shadow-none cursor-pointer shrink-0 transition-colors"
                                            >
                                                {isEn ? 'Choose Voucher' : 'Pilih Voucher'}
                                            </Button>
                                        </div>
                                        {voucherError && (
                                            <p className="text-[11px] text-destructive font-medium flex items-center gap-1 animate-in fade-in duration-150">
                                                <span>⚠</span> {voucherError}
                                            </p>
                                        )}
                                        {voucherSuccess && (
                                            <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-1 animate-in fade-in duration-150">
                                                <span>✓</span> {voucherSuccess}
                                            </p>
                                        )}
                                    </div>
                                )}

                                {/* Desktop only: Separator, Total Pembayaran, and Primary Button */}
                                <div className="hidden lg:block space-y-4">
                                    <Separator className="bg-border/80" />

                                    {/* Total Belanja */}
                                    <div className="flex items-baseline justify-between pt-1">
                                        <div>
                                            <div className="text-xs uppercase font-bold tracking-wider text-muted-foreground">
                                                Total Pembayaran
                                            </div>
                                            <div className="text-[10px] text-emerald-600 font-medium">
                                                Sudah termasuk PPN &amp; garansi aman
                                            </div>
                                        </div>
                                        <div className="text-2xl font-extrabold text-[#4A070B] dark:text-[#E8D0BA]">
                                            {finalTotalFormatted}
                                        </div>
                                    </div>

                                    {/* Checkout Primary Button */}
                                    <Button
                                        type="submit"
                                        size="lg"
                                        disabled={processing}
                                        className="w-full bg-[#4A070B] hover:bg-[#360407] text-white font-semibold rounded-md h-11 text-xs sm:text-sm shadow-none transition active:scale-[0.98] cursor-pointer flex items-center justify-center gap-2 disabled:opacity-80"
                                    >
                                        {processing ? (
                                            <Loader2 className="w-4 h-4 animate-spin text-[#E5A844]" />
                                        ) : (
                                            <svg
                                                className="w-4 h-4 text-[#E5A844]"
                                                fill="none"
                                                stroke="currentColor"
                                                viewBox="0 0 24 24"
                                            >
                                                <path
                                                    strokeLinecap="round"
                                                    strokeLinejoin="round"
                                                    strokeWidth="2"
                                                    d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                                                />
                                            </svg>
                                        )}
                                        <span>{processing ? (isEn ? 'Processing Order...' : 'Memproses Pesanan...') : (isEn ? `Buy (${totalItemsCount}) and Pay` : `Beli (${totalItemsCount}) dan Bayar`)}</span>
                                    </Button>
                                </div>
                            </div>

                            {/* Mobile only: Back to Cart Link (placed at the very bottom, below ringkasan pembayaran) */}
                            <div className="lg:hidden pt-2 pb-6 flex justify-center">
                                <Link
                                    href="/cart"
                                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4A070B] dark:text-[#E8D0BA] hover:text-[#360407] transition-colors"
                                >
                                    <span>←</span> {isEn ? 'Back to Cart' : 'Kembali ke Keranjang'}
                                </Link>
                            </div>
                        </div>
                    </div>

                    {/* MOBILE FLOATING BOTTOM SUMMARY BAR (Voucher + Sticky Pay Button, portaled to document.body) */}
                    {(() => {
                        const mobileBarContent = (
                            <div className="lg:hidden fixed bottom-0 left-0 right-0 z-50 bg-background/95 backdrop-blur-md border-t border-border shadow-[0_-8px_30px_rgba(0,0,0,0.12)] pb-[max(env(safe-area-inset-bottom),0px)]">
                                {/* Attached Voucher Bar (Identical to cart.tsx) */}
                                <div className="px-4 py-2 border-b border-border/60 bg-muted/20">
                                    {appliedVoucher ? (
                                        <div className="flex items-center justify-between text-xs">
                                            <div className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-medium truncate">
                                                {isAppliedVoucherShipping ? (
                                                    <Truck className="w-3.5 h-3.5 shrink-0 text-emerald-600" />
                                                ) : (
                                                    <Ticket className="w-3.5 h-3.5 shrink-0 text-emerald-600" />
                                                )}
                                                <span className="truncate">
                                                    {isAppliedVoucherShipping ? 'Voucher Ongkir' : 'Voucher'}{' '}
                                                    <strong className="font-bold">{appliedVoucher.toUpperCase()}</strong>:{' '}
                                                    {voucherDiscount > 0
                                                        ? `-Rp ${voucherDiscount.toLocaleString('id-ID')}`
                                                        : isAppliedVoucherShipping
                                                            ? (isEn ? 'Calculated on shipping' : 'Dihitung dari ongkir')
                                                            : (isEn ? 'Active' : 'Aktif')}
                                                </span>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={handleRemoveVoucher}
                                                className="text-[11px] text-destructive hover:underline font-semibold cursor-pointer shrink-0 ml-2"
                                            >
                                                {isEn ? 'Remove' : 'Hapus'}
                                            </button>
                                        </div>
                                    ) : (
                                        <div className="space-y-1">
                                            <div
                                                onClick={() => setShowVoucherModal(true)}
                                                className="flex items-center gap-2 cursor-pointer"
                                            >
                                                <div className="relative flex-1">
                                                    <Ticket className="w-3.5 h-3.5 text-[#E5A844] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                                    <Input
                                                        type="text"
                                                        placeholder={isEn ? 'Choose Promo / Reward Voucher' : 'Pilih Voucher Promo / Reward'}
                                                        value={voucherCodeInput}
                                                        readOnly
                                                        className="h-8.5 pl-8 pr-2.5 rounded-md border border-border/80 bg-background text-xs uppercase tracking-wider focus:border-[#4A070B] focus:ring-1 focus:ring-[#4A070B]/25 shadow-none cursor-pointer"
                                                    />
                                                </div>
                                                <Button
                                                    type="button"
                                                    onClick={() => setShowVoucherModal(true)}
                                                    variant="outline"
                                                    size="sm"
                                                    className="h-8.5 px-3 rounded-md border border-[#4A070B] text-[#4A070B] hover:bg-[#4A070B] hover:text-white text-xs font-semibold shadow-none cursor-pointer shrink-0 transition-colors"
                                                >
                                                    {isEn ? 'Choose' : 'Pilih'}
                                                </Button>
                                            </div>
                                            {voucherError && (
                                                <p className="text-[10.5px] text-destructive font-medium flex items-center gap-1 animate-in fade-in duration-150">
                                                    <span>⚠</span> {voucherError}
                                                </p>
                                            )}
                                            {voucherSuccess && (
                                                <p className="text-[10.5px] text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-1 animate-in fade-in duration-150">
                                                    <span>✓</span> {voucherSuccess}
                                                </p>
                                            )}
                                        </div>
                                    )}
                                </div>

                                {/* Primary Bottom Bar */}
                                <div className="mx-auto max-w-7xl px-4 py-2.5 sm:px-6 flex items-center justify-between gap-3">
                                    {/* Summary info: Total Pembayaran */}
                                    <div className="flex flex-col min-w-0">
                                        <span className="text-[10.5px] font-medium text-muted-foreground truncate">
                                            Total ({totalItemsCount} produk)
                                        </span>
                                        <div className="flex items-baseline gap-1.5 flex-wrap">
                                            <span className="text-lg font-black text-[#4A070B] dark:text-[#E8D0BA] tracking-tight">
                                                {finalTotalFormatted}
                                            </span>
                                        </div>
                                    </div>

                                    {/* Pay Action Button */}
                                    <Button
                                        type="button"
                                        onClick={handleOpenConfirm}
                                        disabled={processing}
                                        size="default"
                                        className="h-10.5 px-5 sm:px-6 bg-[#4A070B] hover:bg-[#360407] text-white font-semibold rounded-md text-xs sm:text-sm shadow-none transition active:scale-[0.98] cursor-pointer flex items-center gap-2 shrink-0 disabled:opacity-80"
                                    >
                                        {processing ? (
                                            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#E5A844]" />
                                        ) : (
                                            <svg
                                                className="w-3.5 h-3.5 text-[#E5A844]"
                                                fill="none"
                                                stroke="currentColor"
                                                viewBox="0 0 24 24"
                                            >
                                                <path
                                                    strokeLinecap="round"
                                                    strokeLinejoin="round"
                                                    strokeWidth="2"
                                                    d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                                                />
                                            </svg>
                                        )}
                                        <span>{processing ? (isEn ? 'Processing...' : 'Memproses...') : (isEn ? `Pay (${totalItemsCount})` : `Bayar (${totalItemsCount})`)}</span>
                                    </Button>
                                </div>
                            </div>
                        );
                        return isMounted && typeof document !== 'undefined'
                            ? createPortal(mobileBarContent, document.body)
                            : mobileBarContent;
                    })()}
                </form>
            </div>


            {/* CONFIRMATION POPUP MODAL */}
            {showConfirmModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
                    <div
                        className="w-full max-w-md bg-background border border-border/80 rounded-xl p-5 sm:p-6 shadow-2xl space-y-4 animate-in zoom-in-95 duration-150"
                        role="dialog"
                        aria-modal="true"
                    >
                        <div className="flex items-center justify-between pb-3 border-b border-border/80">
                            <div>
                                <h3 className="font-bold text-sm sm:text-base text-foreground">
                                    {t('checkout.confirm_title')}
                                </h3>
                                <p className="text-[11px] text-muted-foreground">
                                    {t('checkout.confirm_desc')}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowConfirmModal(false)}
                                className="text-muted-foreground hover:text-foreground p-1 rounded-md cursor-pointer"
                            >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                                </svg>
                            </button>
                        </div>

                        {/* Order Brief Summary */}
                        <div className="space-y-2.5 bg-muted/40 border border-border/70 rounded-lg p-3.5 text-xs">
                            <div className="flex items-start justify-between gap-2">
                                <span className="text-muted-foreground shrink-0">{isEn ? 'Method' : 'Metode'}</span>
                                <span className="font-bold text-foreground text-right">
                                    {deliveryType === 'pickup' ? (isEn ? 'Store Pickup' : 'Ambil Sendiri di Butik') : (isEn ? 'Courier Delivery' : 'Kirim via Kurir')}
                                </span>
                            </div>
                            <div className="flex items-start justify-between gap-2">
                                <span className="text-muted-foreground shrink-0">
                                    {deliveryType === 'pickup' ? (isEn ? 'Pickup Person' : 'Pengambil') : (isEn ? 'Recipient' : 'Penerima')}
                                </span>
                                <span className="font-semibold text-foreground text-right truncate">
                                    {data.recipient_name} ({data.recipient_phone})
                                </span>
                            </div>
                            {deliveryType === 'pickup' ? (
                                <div className="flex items-start justify-between gap-2">
                                    <span className="text-muted-foreground shrink-0">{isEn ? 'Boutique Location' : 'Lokasi Butik'}</span>
                                    <span className="font-medium text-foreground text-right max-w-[220px] truncate" title={selectedStore?.name}>
                                        {selectedStore?.name || '-'}
                                    </span>
                                </div>
                            ) : (
                                <>
                                    <div className="flex items-start justify-between gap-2">
                                        <span className="text-muted-foreground shrink-0">{isEn ? 'Address' : 'Alamat'}</span>
                                        <span className="font-medium text-foreground text-right max-w-[220px] truncate" title={data.address}>
                                            {data.address}
                                        </span>
                                    </div>
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="text-muted-foreground shrink-0">{isEn ? 'Courier' : 'Kurir'}</span>
                                        <span className="font-semibold text-foreground text-right flex items-center gap-1.5 justify-end">
                                            {selectedCourier?.logo && (
                                                <span className="h-5 px-1 py-0.5 rounded bg-white border border-border/70 flex items-center justify-center shrink-0">
                                                    <img src={selectedCourier.logo} alt="" className="h-3.5 w-auto max-w-[36px] object-contain" />
                                                </span>
                                            )}
                                            <span>{selectedCourier ? `${selectedCourier.fullName} (${selectedCourier.priceFormatted})` : (isEn ? 'Not selected' : 'Belum dipilih')}</span>
                                        </span>
                                    </div>
                                </>
                            )}
                            <div className="flex items-start justify-between gap-2">
                                <span className="text-muted-foreground shrink-0">{isEn ? 'Payment' : 'Pembayaran'}</span>
                                <span className="font-semibold text-[#4A070B] dark:text-[#E8D0BA] text-right">
                                    {activePaymentMethods.find((p) => p.id === data.payment_method)?.name || data.payment_method}
                                </span>
                            </div>

                            {/* Payment Breakdown */}
                            <div className="border-t border-border/60 pt-2 space-y-1.5">
                                <div className="flex items-center justify-between text-muted-foreground text-[11px]">
                                    <span>{isEn ? 'Products Subtotal' : 'Subtotal Produk'}</span>
                                    <span>Rp {subtotal.toLocaleString('id-ID')}</span>
                                </div>
                                {numBogoDiscount > 0 && (
                                    <div className="flex items-center justify-between text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold">
                                        <span>🎁 {isEn ? 'Buy 1 Get 1 Promo' : 'Promo Buy 1 Get 1'}</span>
                                        <span className="font-bold">- {bogo_discount_formatted}</span>
                                    </div>
                                )}
                                <div className="flex items-center justify-between text-muted-foreground text-[11px]">
                                    <span>{isEn ? 'Shipping Fee' : 'Ongkos Kirim'}</span>
                                    <span>{deliveryType === 'pickup' ? (isEn ? 'Free (Store Pickup)' : 'Gratis (Ambil di Butik)') : (selectedCourier ? selectedCourier.priceFormatted : '-')}</span>
                                </div>
                                {appliedVoucher && voucherDiscount > 0 && (
                                    <div className="flex items-center justify-between text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold bg-emerald-500/10 border border-emerald-500/20 px-2 py-1 rounded">
                                        <span className="flex items-center gap-1 truncate">
                                            {isAppliedVoucherShipping ? (
                                                <Truck className="w-3 h-3 shrink-0" />
                                            ) : (
                                                <Ticket className="w-3 h-3 shrink-0" />
                                            )}
                                            <span className="truncate">
                                                {isAppliedVoucherShipping ? (isEn ? 'Shipping Discount' : 'Potongan Ongkir') : (isEn ? 'Voucher Discount' : 'Potongan Voucher')} ({appliedVoucher.toUpperCase()})
                                            </span>
                                        </span>
                                        <span className="shrink-0 font-bold">
                                            - Rp {voucherDiscount.toLocaleString('id-ID')}
                                        </span>
                                    </div>
                                )}
                            </div>

                            <div className="border-t border-border/70 pt-2 flex items-center justify-between">
                                <span className="font-bold text-foreground">{isEn ? `Total Bill (${totalItemsCount} items)` : `Total Tagihan (${totalItemsCount} item)`}</span>
                                <span className="font-extrabold text-sm text-[#4A070B] dark:text-[#E8D0BA]">
                                    {finalTotalFormatted}
                                </span>
                            </div>
                        </div>

                        {/* Actions */}
                        {processing ? (
                            <div className="py-3 px-3 rounded-xl bg-muted/40 border border-[#4A070B]/20 dark:border-[#E8D0BA]/20 flex flex-col items-center justify-center space-y-2 text-center">
                                <div className="w-7 h-7 rounded-full border-2 border-[#4A070B]/20 border-t-[#4A070B] dark:border-[#E8D0BA]/20 dark:border-t-[#E8D0BA] animate-spin" />
                                <div className="space-y-0.5">
                                    <p className="text-xs font-bold text-[#4A070B] dark:text-[#E8D0BA]">
                                        {isEn ? 'Preparing Payment Transaction...' : 'Menyiapkan Transaksi Pembayaran...'}
                                    </p>
                                    <p className="text-[11px] text-muted-foreground">
                                        {isEn ? 'Please do not close this page, you will be redirected shortly.' : 'Mohon jangan tutup halaman, Anda akan segera dialihkan ke halaman transaksi.'}
                                    </p>
                                </div>
                            </div>
                        ) : (
                            <div className="grid grid-cols-2 gap-3 pt-1">
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => setShowConfirmModal(false)}
                                    disabled={processing}
                                    className="h-10 rounded-md text-xs font-semibold border-border/80 hover:bg-muted cursor-pointer shadow-none"
                                >
                                    {isEn ? 'Cancel' : 'Batal'}
                                </Button>
                                <Button
                                    type="button"
                                    onClick={handleConfirmAndPay}
                                    disabled={processing}
                                    className="h-10 rounded-md text-xs font-bold bg-[#4A070B] hover:bg-[#360407] text-white cursor-pointer shadow-none flex items-center justify-center gap-1.5"
                                >
                                    <span>{isEn ? 'Yes, Pay Now' : 'Ya, Bayar Sekarang'}</span>
                                    <span>→</span>
                                </Button>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* ADDRESS SELECTOR MODAL */}
            <AddressSelectorModal
                open={addressSelectorOpen}
                onOpenChange={setAddressSelectorOpen}
                addresses={localAddresses}
                selectedAddressId={selectedAddress?.id}
                onSelectAddress={(addr) => {
                    handleSelectAddress(addr);
                    setAddressSelectorOpen(false);
                }}
                onAddNewAddress={() => {
                    setAddressSelectorOpen(false);
                    setEditingAddress(null);
                    setAddressModalOpen(true);
                }}
                onEditAddress={(addr) => {
                    setAddressSelectorOpen(false);
                    setEditingAddress(addr);
                    setAddressModalOpen(true);
                }}
                onSetPrimary={handleSetPrimary}
                onDeleteAddress={handleDeleteAddress}
            />

            {/* ADDRESS ADD / EDIT MODAL */}
            <AddressModal
                open={addressModalOpen}
                onOpenChange={(open) => {
                    setAddressModalOpen(open);
                    if (!open) setEditingAddress(null);
                }}
                addressToEdit={editingAddress}
                onSuccess={handleAddressSaved}
            />

            {/* VOUCHER SELECTOR MODAL */}
            <VoucherSelectorModal
                open={showVoucherModal}
                onOpenChange={setShowVoucherModal}
                vouchers={available_vouchers}
                appliedVoucherCode={appliedVoucher}
                onSelectVoucher={(code) => {
                    handleApplyVoucher(undefined, code);
                }}
                onApplyManualCode={(code) => {
                    handleApplyVoucher(undefined, code);
                }}
                subtotal={numNetSubtotal}
            />
            {/* Modal: Semua Metode Pembayaran */}
            <Dialog open={showAllPayments} onOpenChange={setShowAllPayments}>
                <DialogContent className="sm:max-w-lg max-h-[85vh] flex flex-col p-0 overflow-hidden">
                    <DialogHeader className="px-5 py-4 border-b border-border/80">
                        <DialogTitle className="text-base font-bold">{t('checkout.payment_method')}</DialogTitle>
                        <DialogDescription className="text-xs">
                            {isEn ? 'Choose your preferred payment method.' : 'Pilih metode pembayaran yang ingin Anda gunakan.'}
                        </DialogDescription>
                    </DialogHeader>
                    <div className="p-4 overflow-y-auto space-y-2.5">
                        {sortedPayments.map((pm) => {
                            const isSelected = data.payment_method === pm.id;
                            return (
                                <div
                                    key={pm.id}
                                    onClick={() => {
                                        setData('payment_method', pm.id);
                                        setShowAllPayments(false);
                                    }}
                                    className={`rounded-md p-3 flex items-center justify-between gap-2.5 cursor-pointer transition select-none ${isSelected
                                        ? 'border-2 border-[#4A070B] dark:border-[#E8D0BA] bg-[#4A070B]/5 dark:bg-[#E8D0BA]/5'
                                        : 'border border-border/80 hover:border-border bg-background/50'
                                    }`}
                                >
                                    <div className="flex items-center gap-2.5 min-w-0">
                                        {isPaymentIconImage(pm.icon) ? (
                                            <div className="w-12 h-7 rounded border border-border/60 bg-white dark:bg-muted p-0.5 flex items-center justify-center shrink-0 overflow-hidden">
                                                <img
                                                    src={formatPaymentImageUrl(pm.icon!)}
                                                    alt={pm.name}
                                                    className="max-h-full max-w-full object-contain"
                                                />
                                            </div>
                                        ) : null}
                                        <span
                                            style={{ display: isPaymentIconImage(pm.icon) ? 'none' : 'inline-flex' }}
                                            className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded-sm shrink-0 tracking-tight ${pm.logoStyle}`}
                                        >
                                            {pm.logo}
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
                                    <div className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${isSelected ? 'border-[#4A070B] dark:border-[#E8D0BA]' : 'border-muted-foreground/40'}`}>
                                        {isSelected && <div className="w-2 h-2 rounded-full bg-[#4A070B] dark:bg-[#E8D0BA]" />}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </DialogContent>
            </Dialog>
        </Layout>
    );
}
