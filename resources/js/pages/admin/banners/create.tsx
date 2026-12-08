import React from 'react';
import { Head } from '@inertiajs/react';
import AdminLayout from '@/layouts/AdminLayout';
import BannerForm, { type ExistingBannerSlotInfo } from './BannerForm';

interface AdminBannerCreateProps {
    existingBannerItem?: ExistingBannerSlotInfo | null;
}

export default function AdminBannerCreate({ existingBannerItem = null }: AdminBannerCreateProps) {
    return (
        <AdminLayout
            title="Tambah Banner, Slider atau Popup"
            subtitle="Tambahkan materi promosi baru dan tentukan apakah tampil sebagai Banner, Hero Slider, atau Popup."
        >
            <Head title="Tambah Promosi - Admin Panel" />
            <BannerForm mode="create" existingBannerItem={existingBannerItem} />
        </AdminLayout>
    );
}
