"use client";

import React, { useState } from 'react';
import { X, Save, Eye, Upload, Image as ImageIcon } from 'lucide-react';
import toast from 'react-hot-toast';
import dynamic from 'next/dynamic';
import { slugify, isAsciiSlug } from '@/lib/slug';

// Dynamically import Lexical editor to avoid SSR issues
const LexicalEditor = dynamic(() => import('@/components/LexicalEditor'), { ssr: false });

/** True if a saved body (Lexical JSON or plain text) has any text or media. */
function hasBody(raw?: string): boolean {
    if (!raw || !raw.trim()) return false;
    try {
        const walk = (n: { text?: string; type?: string; children?: unknown[] }): boolean =>
            Boolean(n.text && n.text.trim()) ||
            ['image', 'video', 'audio'].includes(String(n.type)) ||
            (Array.isArray(n.children) && n.children.some(c => walk(c as typeof n)));
        const parsed = JSON.parse(raw);
        return parsed?.root ? walk(parsed.root) : true;
    } catch {
        return true; // plain text
    }
}

interface EventFormProps {
    event?: any;
    onClose: () => void;
}

export default function EventForm({ event, onClose }: EventFormProps) {
    const [title, setTitle] = useState(event?.title || '');
    const [slug, setSlug] = useState(event?.slug || '');
    const [excerpt, setExcerpt] = useState(event?.excerpt || '');
    const [eventDate, setEventDate] = useState(
        event?.eventDate ? new Date(event.eventDate).toISOString().split('T')[0] : ''
    );
    const [location, setLocation] = useState(event?.location || '');
    const [image, setImage] = useState(event?.image || '');
    const [content, setContent] = useState(event?.content || '');
    const [published, setPublished] = useState(event?.published || false);
    const [saving, setSaving] = useState(false);
    const [imageLoading, setImageLoading] = useState(false);

    // New events: slug follows the title until the admin edits it by hand
    const [slugTouched, setSlugTouched] = useState(Boolean(event?.slug));
    const hasOldBanglaSlug = Boolean(event?.slug) && !isAsciiSlug(event.slug);

    const handleTitleChange = (value: string) => {
        setTitle(value);
        if (!slugTouched) setSlug(slugify(value));
    };

    const handleSlugChange = (value: string) => {
        setSlugTouched(true);
        // Allow typing freely; only a-z, 0-9 and "-" survive
        setSlug(
            /[\u0980-\u09FF]/.test(value)
                ? slugify(value)
                : value.toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/-{2,}/g, '-')
        );
    };

    const regenerateSlug = () => {
        setSlug(slugify(title));
        setSlugTouched(false);
    };

    const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        // Validate file type
        if (!file.type.startsWith('image/')) {
            toast.error('শুধুমাত্র ছবি ফাইল নির্বাচন করুন');
            return;
        }

        // Validate file size (max 2MB)
        if (file.size > 2 * 1024 * 1024) {
            toast.error('ছবির সাইজ সর্বোচ্চ 2MB হতে হবে');
            return;
        }

        setImageLoading(true);

        const reader = new FileReader();
        reader.onloadend = () => {
            setImage(reader.result as string);
            setImageLoading(false);
            toast.success('ছবি আপলোড সফল হয়েছে');
        };
        reader.onerror = () => {
            toast.error('ছবি আপলোড করতে সমস্যা হয়েছে');
            setImageLoading(false);
        };
        reader.readAsDataURL(file);
    };

    const handleSave = async (shouldPublish: boolean) => {
        // Safety net: never silently replace an existing body with an empty one
        if (event && hasBody(event.content) && !hasBody(content)) {
            const ok = confirm('সতর্কতা: বিস্তারিত বিবরণ ফাঁকা হয়ে গেছে। সেভ করলে আগের লেখা মুছে যাবে। তবুও সেভ করবেন?');
            if (!ok) return;
        }

        if (!title || !content) {
            toast.error('শিরোনাম এবং কন্টেন্ট আবশ্যক');
            return;
        }

        setSaving(true);

        try {
            const payload = {
                title,
                slug: slugify(slug) || slugify(title),
                content,
                excerpt,
                eventDate: eventDate || null,
                location,
                image,
                published: shouldPublish
            };

            const url = event ? `/api/events/${event._id}` : '/api/events';
            const method = event ? 'PUT' : 'POST';

            const res = await fetch(url, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            const data = await res.json();

            if (data.success) {
                toast.success(event ? 'ইভেন্ট আপডেট হয়েছে' : 'ইভেন্ট তৈরি হয়েছে');
                onClose();
            } else {
                toast.error(data.error || 'সমস্যা হয়েছে');
            }
        } catch (error) {
            console.error('Error saving event:', error);
            toast.error('ইভেন্ট সেভ করতে সমস্যা হয়েছে');
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="bg-white rounded-lg">
            <div className="flex items-center justify-between mb-6 pb-4 border-b">
                <div>
                    <h2 className="text-2xl font-bold text-gray-800">
                        {event ? 'ইভেন্ট সম্পাদনা' : 'নতুন ইভেন্ট তৈরি'}
                    </h2>
                    <p className="text-gray-600 text-sm mt-1">
                        ইভেন্টের তথ্য পূরণ করুন
                    </p>
                </div>
                <button
                    onClick={onClose}
                    className="p-2 hover:bg-gray-100 rounded-lg transition"
                >
                    <X size={24} />
                </button>
            </div>

            <div className="space-y-6">
                {/* Title */}
                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                        শিরোনাম *
                    </label>
                    <input
                        type="text"
                        value={title}
                        onChange={(e) => handleTitleChange(e.target.value)}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        placeholder="ইভেন্টের শিরোনাম লিখুন"
                    />
                </div>

                {/* Slug */}
                <div>
                    <div className="flex items-center justify-between mb-2">
                        <label className="block text-sm font-medium text-gray-700">
                            স্লাগ (URL, ইংরেজিতে)
                        </label>
                        <button
                            type="button"
                            onClick={regenerateSlug}
                            disabled={!title}
                            className="text-xs font-medium text-blue-600 hover:text-blue-700 disabled:text-gray-400"
                        >
                            শিরোনাম থেকে তৈরি করুন
                        </button>
                    </div>
                    {hasOldBanglaSlug && (
                        <div className="mb-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                            এই ইভেন্টের পুরোনো স্লাগ বাংলায় (<span className="font-mono">{event.slug}</span>), লিংকে যা % চিহ্ন হয়ে দেখায়।
                            সেভ করলে নিচের ইংরেজি স্লাগে বদলে যাবে; পুরোনো লিংক নতুনটায় রিডাইরেক্ট হবে।
                        </div>
                    )}
                    <input
                        type="text"
                        value={slug}
                        onChange={(e) => handleSlugChange(e.target.value)}
                        onBlur={() => setSlug(slugify(slug))}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 font-mono text-sm"
                        placeholder="annual-meetup-2025"
                    />
                    <p className="text-xs text-gray-500 mt-1 break-all">
                        URL: /bn/events/{slugify(slug) || slugify(title) || 'event-slug'}
                        <span className="ml-1 text-gray-400">(একই স্লাগ থাকলে শেষে -2, -3 যোগ হবে)</span>
                    </p>
                </div>

                {/* Date and Location */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                            ইভেন্টের তারিখ
                        </label>
                        <input
                            type="date"
                            value={eventDate}
                            onChange={(e) => setEventDate(e.target.value)}
                            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                            স্থান
                        </label>
                        <input
                            type="text"
                            value={location}
                            onChange={(e) => setLocation(e.target.value)}
                            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                            placeholder="ইভেন্টের স্থান"
                        />
                    </div>
                </div>

                {/* Image Upload */}
                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                        কভার ইমেজ
                    </label>
                    <div className="flex items-center gap-4">
                        <label className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg cursor-pointer transition">
                            <Upload size={18} />
                            {imageLoading ? 'আপলোড হচ্ছে...' : 'ছবি আপলোড করুন'}
                            <input
                                type="file"
                                accept="image/*"
                                onChange={handleImageUpload}
                                className="hidden"
                                disabled={imageLoading}
                            />
                        </label>
                        {image && (
                            <button
                                type="button"
                                onClick={() => setImage('')}
                                className="px-4 py-2 text-red-600 hover:bg-red-50 rounded-lg transition"
                            >
                                ছবি মুছুন
                            </button>
                        )}
                    </div>
                    <p className="text-xs text-gray-500 mt-1">
                        সর্বোচ্চ সাইজ: 2MB | ফরম্যাট: JPG, PNG, GIF, WebP
                    </p>
                    {image && (
                        <img
                            src={image}
                            alt="Preview"
                            className="mt-4 max-w-md rounded-lg border shadow-sm"
                        />
                    )}
                </div>

                {/* Excerpt */}
                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                        সংক্ষিপ্ত বিবরণ
                    </label>
                    <textarea
                        value={excerpt}
                        onChange={(e) => setExcerpt(e.target.value)}
                        rows={3}
                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        placeholder="ইভেন্টের সংক্ষিপ্ত বিবরণ (তালিকায় দেখানো হবে)"
                    />
                </div>

                {/* Content Editor */}
                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                        বিস্তারিত বিবরণ *
                    </label>
                    <LexicalEditor
                        initialContent={content}
                        onChange={setContent}
                    />
                </div>

                {/* Actions */}
                <div className="flex items-center justify-between pt-6 border-t">
                    <button
                        onClick={onClose}
                        className="px-6 py-2 text-gray-700 hover:bg-gray-100 rounded-lg font-medium transition"
                    >
                        বাতিল
                    </button>
                    <div className="flex gap-3">
                        <button
                            onClick={() => handleSave(false)}
                            disabled={saving}
                            className="flex items-center gap-2 px-6 py-2 bg-gray-600 hover:bg-gray-700 text-white rounded-lg font-medium transition disabled:opacity-50"
                        >
                            <Save size={18} />
                            {saving ? 'সেভ হচ্ছে...' : 'ড্রাফট সেভ'}
                        </button>
                        <button
                            onClick={() => handleSave(true)}
                            disabled={saving}
                            className="flex items-center gap-2 px-6 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg font-medium transition disabled:opacity-50"
                        >
                            <Eye size={18} />
                            {saving ? 'প্রকাশ হচ্ছে...' : 'প্রকাশ করুন'}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
