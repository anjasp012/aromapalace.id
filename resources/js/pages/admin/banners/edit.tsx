import React from 'react';
import { Head } from '@inertiajs/react';
import AdminLayout from '@/layouts/AdminLayout';
import BannerForm, {
    type ExistingBannerSlotInfo,
    type UnifiedBannerRecord,
} from './BannerForm';

interface AdminBannerEditProps {
    banner: UnifiedBannerRecord & { id: number };
    existingBannerItem?: ExistingBannerSlotInfo | null;
}

export default function AdminBannerEdit({
    banner,
    existingBannerItem = null,
}: AdminBannerEditProps) {
    return (
        <AdminLayout
            title="Edit Banner, Slider atau Popup"
            subtitle={`Perbarui materi promosi "${banner.title}" dan pengaturan penempatannya.`}
        >
            <Head title={`Edit ${banner.title} - Admin Panel`} />
            <BannerForm
                mode="edit"
                banner={banner}
                existingBannerItem={existingBannerItem}
            />
        </AdminLayout>
    );
}
