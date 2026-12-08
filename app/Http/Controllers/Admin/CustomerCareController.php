<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\CustomerCareContent;
use App\Models\CustomerCareFaq;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class CustomerCareController extends Controller
{
    /**
     * Display the Customer Care & Help CMS editor page backed by database tables.
     */
    public function index(): Response
    {
        $content = CustomerCareContent::query()->first();
        $faqs = CustomerCareFaq::query()
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get(['id', 'question_id', 'answer_id', 'question_en', 'answer_en', 'sort_order', 'is_active'])
            ->toArray();

        return Inertia::render('admin/customer-care/index', [
            'customerCare' => [
                'title_id' => $content?->title_id ?? 'Layanan Pelanggan & Bantuan',
                'title_en' => $content?->title_en ?? '',
                'subtitle_id' => $content?->subtitle_id ?? '',
                'subtitle_en' => $content?->subtitle_en ?? '',
                'shipping_title_id' => $content?->shipping_title_id ?? 'Kebijakan Pengiriman:',
                'shipping_title_en' => $content?->shipping_title_en ?? '',
                'shipping_content_id' => $content?->shipping_content_id ?? '',
                'shipping_content_en' => $content?->shipping_content_en ?? '',
                'returns_title_id' => $content?->returns_title_id ?? 'Garansi & Retur:',
                'returns_title_en' => $content?->returns_title_en ?? '',
                'returns_content_id' => $content?->returns_content_id ?? '',
                'returns_content_en' => $content?->returns_content_en ?? '',
                'terms_title_id' => $content?->terms_title_id ?? 'Syarat & Ketentuan:',
                'terms_title_en' => $content?->terms_title_en ?? '',
                'terms_content_id' => $content?->terms_content_id ?? '',
                'terms_content_en' => $content?->terms_content_en ?? '',
                'faqs' => $faqs,
            ],
        ]);
    }

    /**
     * Persist the Customer Care & Help content and FAQ records in the database.
     */
    public function update(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'title_id' => ['required', 'string', 'max:255'],
            'title_en' => ['nullable', 'string', 'max:255'],
            'subtitle_id' => ['required', 'string', 'max:1000'],
            'subtitle_en' => ['nullable', 'string', 'max:1000'],
            'faqs' => ['nullable', 'array', 'max:50'],
            'faqs.*.id' => ['nullable', 'integer', 'exists:customer_care_faqs,id'],
            'faqs.*.question_id' => ['required', 'string', 'max:500'],
            'faqs.*.answer_id' => ['required', 'string', 'max:3000'],
            'faqs.*.question_en' => ['nullable', 'string', 'max:500'],
            'faqs.*.answer_en' => ['nullable', 'string', 'max:3000'],
            'faqs.*.is_active' => ['nullable', 'boolean'],
            'shipping_title_id' => ['required', 'string', 'max:255'],
            'shipping_title_en' => ['nullable', 'string', 'max:255'],
            'shipping_content_id' => ['required', 'string', 'max:5000'],
            'shipping_content_en' => ['nullable', 'string', 'max:5000'],
            'returns_title_id' => ['required', 'string', 'max:255'],
            'returns_title_en' => ['nullable', 'string', 'max:255'],
            'returns_content_id' => ['required', 'string', 'max:5000'],
            'returns_content_en' => ['nullable', 'string', 'max:5000'],
            'terms_title_id' => ['required', 'string', 'max:255'],
            'terms_title_en' => ['nullable', 'string', 'max:255'],
            'terms_content_id' => ['required', 'string', 'max:5000'],
            'terms_content_en' => ['nullable', 'string', 'max:5000'],
        ], [
            'title_id.required' => 'Judul popup (Indonesia) wajib diisi.',
            'subtitle_id.required' => 'Deskripsi popup (Indonesia) wajib diisi.',
            'faqs.*.question_id.required' => 'Pertanyaan FAQ (Indonesia) wajib diisi.',
            'faqs.*.answer_id.required' => 'Jawaban FAQ (Indonesia) wajib diisi.',
            'shipping_title_id.required' => 'Judul bagian Pengiriman (Indonesia) wajib diisi.',
            'shipping_content_id.required' => 'Konten Pengiriman (Indonesia) wajib diisi.',
            'returns_title_id.required' => 'Judul bagian Garansi & Retur (Indonesia) wajib diisi.',
            'returns_content_id.required' => 'Konten Garansi & Retur (Indonesia) wajib diisi.',
            'terms_title_id.required' => 'Judul bagian Syarat & Ketentuan (Indonesia) wajib diisi.',
            'terms_content_id.required' => 'Konten Syarat & Ketentuan (Indonesia) wajib diisi.',
        ]);

        DB::transaction(function () use ($validated): void {
            $contentAttributes = [
                'title_id' => trim($validated['title_id']),
                'title_en' => trim((string) ($validated['title_en'] ?? '')) ?: null,
                'subtitle_id' => trim($validated['subtitle_id']),
                'subtitle_en' => trim((string) ($validated['subtitle_en'] ?? '')) ?: null,
                'shipping_title_id' => trim($validated['shipping_title_id']),
                'shipping_title_en' => trim((string) ($validated['shipping_title_en'] ?? '')) ?: null,
                'shipping_content_id' => trim($validated['shipping_content_id']),
                'shipping_content_en' => trim((string) ($validated['shipping_content_en'] ?? '')) ?: null,
                'returns_title_id' => trim($validated['returns_title_id']),
                'returns_title_en' => trim((string) ($validated['returns_title_en'] ?? '')) ?: null,
                'returns_content_id' => trim($validated['returns_content_id']),
                'returns_content_en' => trim((string) ($validated['returns_content_en'] ?? '')) ?: null,
                'terms_title_id' => trim($validated['terms_title_id']),
                'terms_title_en' => trim((string) ($validated['terms_title_en'] ?? '')) ?: null,
                'terms_content_id' => trim($validated['terms_content_id']),
                'terms_content_en' => trim((string) ($validated['terms_content_en'] ?? '')) ?: null,
            ];

            $existingContent = CustomerCareContent::query()->first();
            if ($existingContent) {
                $existingContent->update($contentAttributes);
            } else {
                CustomerCareContent::create($contentAttributes);
            }

            $keptIds = [];
            foreach ($validated['faqs'] ?? [] as $index => $faqInput) {
                $faqAttributes = [
                    'question_id' => trim($faqInput['question_id']),
                    'answer_id' => trim($faqInput['answer_id']),
                    'question_en' => trim((string) ($faqInput['question_en'] ?? '')) ?: null,
                    'answer_en' => trim((string) ($faqInput['answer_en'] ?? '')) ?: null,
                    'sort_order' => $index,
                    'is_active' => array_key_exists('is_active', $faqInput)
                        ? (bool) $faqInput['is_active']
                        : true,
                ];

                if (! empty($faqInput['id'])) {
                    $faq = CustomerCareFaq::query()->find($faqInput['id']);
                    if ($faq) {
                        $faq->update($faqAttributes);
                        $keptIds[] = $faq->id;

                        continue;
                    }
                }

                $created = CustomerCareFaq::create($faqAttributes);
                $keptIds[] = $created->id;
            }

            CustomerCareFaq::query()
                ->when(count($keptIds) > 0, fn ($q) => $q->whereNotIn('id', $keptIds))
                ->delete();
        });

        CustomerCareContent::clearCache();

        return back()->with('success', 'Konten Layanan Pelanggan & Bantuan berhasil disimpan ke database.');
    }
}
