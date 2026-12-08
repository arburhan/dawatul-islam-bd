import { Metadata } from 'next';
import Link from 'next/link';
import { Calendar, MapPin, ArrowLeft, Clock, PenLine } from 'lucide-react';
import { notFound, permanentRedirect } from 'next/navigation';
import LexicalRenderer from '@/components/LexicalRenderer';

import connectDB from '@/lib/mongoose';
import { Event } from '@/lib/models';
import { getAdminEmail } from '@/lib/admin-guard';

interface EventType {
    movedTo?: string;
    _id: string;
    title: string;
    slug: string;
    content: string;
    excerpt?: string;
    eventDate?: string;
    location?: string;
    image?: string;
    published: boolean;
    authorRole?: string;
    authorName?: string;
    createdAt: string;
    updatedAt: string;
}

async function getEvent(slug: string): Promise<EventType | null> {
    try {
        await connectDB();
        const decodedSlug = decodeURIComponent(slug);

        const event = await Event.findOne({ slug: decodedSlug }).lean() as any;

        if (!event) {
            // Old (e.g. Bangla) slug? Send visitors to the current URL.
            const moved = await Event.findOne({ oldSlugs: decodedSlug }).select('slug published').lean() as any;
            if (moved?.slug && (moved.published || (await getAdminEmail()))) return { movedTo: moved.slug } as unknown as EventType;
            return null;
        }

        // Drafts: only signed-in admins may preview them
        if (!event.published && !(await getAdminEmail())) return null;

        return {
            ...event,
            _id: event._id.toString(),
            createdAt: event.createdAt?.toISOString(),
            updatedAt: event.updatedAt?.toISOString(),
            eventDate: event.eventDate?.toISOString(),
        } as unknown as EventType;
    } catch (error) {
        console.error('Error fetching event:', error);
        return null;
    }
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string; slug: string }> }): Promise<Metadata> {
    const resolvedParams = await params;
    const event = await getEvent(resolvedParams.slug);

    if (!event || event.movedTo) {
        return {
            title: 'ইভেন্ট পাওয়া যায়নি',
        };
    }

    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL;
    const description = event.excerpt || `${event.title} - দাওয়াতুল ইসলাম বাংলাদেশ`;

    return {
        title: `${event.title} | দাওয়াতুল ইসলাম বাংলাদেশ`,
        // Admin-only draft preview must never be indexed
        ...(event.published ? {} : { robots: { index: false, follow: false } }),
        description,
        keywords: ['ইভেন্ট', 'দাওয়াতুল ইসলাম', 'বাংলাদেশ', event.title, event.location || ''].filter(Boolean),
        authors: [{ name: 'দাওয়াতুল ইসলাম বাংলাদেশ' }],
        openGraph: {
            title: event.title,
            description,
            url: `${baseUrl}/${resolvedParams.locale}/events/${event.slug}`,
            siteName: 'দাওয়াতুল ইসলাম বাংলাদেশ',
            images: event.image ? [
                {
                    url: event.image.startsWith('data:') ? `${baseUrl}/og-default.jpg` : event.image,
                    width: 1200,
                    height: 630,
                    alt: event.title,
                }
            ] : [],
            locale: 'bn_BD',
            type: 'article',
        },
        twitter: {
            card: 'summary_large_image',
            title: event.title,
            description,
            images: event.image && !event.image.startsWith('data:') ? [event.image] : [],
        },
    };
}

export default async function EventDetailPage({ params }: { params: Promise<{ locale: string; slug: string }> }) {
    const resolvedParams = await params;
    const { locale, slug } = resolvedParams;
    const event = await getEvent(slug);

    if (!event) {
        notFound();
    }
    if (event.movedTo) {
        permanentRedirect(`/${locale}/events/${event.movedTo}`);
    }

    const isUpcoming = event.eventDate && new Date(event.eventDate) >= new Date();
    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL;

    // JSON-LD structured data for SEO
    const jsonLd = {
        '@context': 'https://schema.org',
        '@type': 'Event',
        name: event.title,
        description: event.excerpt || event.title,
        startDate: event.eventDate,
        location: event.location ? {
            '@type': 'Place',
            name: event.location,
        } : undefined,
        image: event.image && !event.image.startsWith('data:') ? event.image : undefined,
        organizer: {
            '@type': 'Organization',
            name: 'দাওয়াতুল ইসলাম বাংলাদেশ',
            url: baseUrl,
        },
        eventStatus: 'https://schema.org/EventScheduled',
    };

    const dateLocale = locale === 'en' ? 'en-US' : 'bn-BD';
    const t = (en: string, bn: string) => (locale === 'en' ? en : bn);

    return (
        <article className="bg-gray-50">
            {/* JSON-LD for SEO */}
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
            />

            {/* Title band */}
            <header className="bg-gradient-to-br from-green-50 via-white to-blue-50 border-b border-gray-200">
                <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-8 pb-10 lg:pt-10 lg:pb-12">
                    <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
                        <Link
                            href={`/${locale}/events`}
                            className="inline-flex items-center gap-2 text-sm text-green-700 hover:text-green-800 font-medium group"
                        >
                            <ArrowLeft size={18} className="group-hover:-translate-x-1 transition" />
                            {t('All events', 'সকল ইভেন্ট')}
                        </Link>
                        {isUpcoming && (
                            <span className="bg-green-600 text-white px-3 py-1 rounded-full text-xs font-semibold">
                                {t('Upcoming', 'আসন্ন প্রোগ্রাম')}
                            </span>
                        )}
                    </div>

                    <h1 className="text-3xl md:text-4xl lg:text-5xl font-bold text-gray-900 leading-tight mb-6">
                        {event.title}
                    </h1>

                    <div className="flex flex-wrap gap-3">
                        {event.eventDate && (
                            <div className="inline-flex items-center gap-2 bg-white border border-gray-200 rounded-full px-4 py-2 text-sm text-gray-700">
                                <Calendar size={16} className="text-green-700" />
                                {new Date(event.eventDate).toLocaleDateString(dateLocale, {
                                    day: 'numeric',
                                    month: 'long',
                                    year: 'numeric'
                                })}
                            </div>
                        )}
                        {event.location && (
                            <div className="inline-flex items-center gap-2 bg-white border border-gray-200 rounded-full px-4 py-2 text-sm text-gray-700">
                                <MapPin size={16} className="text-green-700" />
                                {event.location}
                            </div>
                        )}
                        {event.authorRole === 'writer' && event.authorName && (
                            <div className="inline-flex items-center gap-2 bg-white border border-gray-200 rounded-full px-4 py-2 text-sm text-gray-700">
                                <PenLine size={16} className="text-green-700" />
                                {t('Written by', 'লেখক')}: {event.authorName}
                            </div>
                        )}
                        <div className="inline-flex items-center gap-2 bg-white border border-gray-200 rounded-full px-4 py-2 text-sm text-gray-500">
                            <Clock size={16} />
                            {t('Published', 'প্রকাশিত')}: {new Date(event.createdAt).toLocaleDateString(dateLocale)}
                        </div>
                    </div>
                </div>
            </header>

            <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 lg:py-12">
                {/* Cover image: full picture, not cropped */}
                {event.image && (
                    <figure className="mb-10 overflow-hidden rounded-2xl bg-gray-100 shadow-sm ring-1 ring-gray-200">
                        {/* eslint-disable-next-line @next/next/no-img-element -- images are stored as data URLs */}
                        <img
                            src={event.image}
                            alt={event.title}
                            className="w-full h-auto max-h-[560px] object-contain mx-auto"
                        />
                    </figure>
                )}

                {/* Excerpt */}
                {event.excerpt && (
                    <p className="text-lg md:text-xl text-gray-700 leading-relaxed border-l-4 border-green-600 pl-5 mb-10">
                        {event.excerpt}
                    </p>
                )}

                {/* Content */}
                <div className="prose prose-lg max-w-none mb-12">
                    <LexicalRenderer content={event.content} />
                </div>

                {/* Bottom CTA */}
                <div className="bg-gradient-to-r from-green-700 to-emerald-600 rounded-2xl p-6 lg:p-8 text-white text-center">
                    <h3 className="text-2xl font-bold mb-3 leading-snug">
                        {t('See more events', 'আরও ইভেন্ট দেখুন')}
                    </h3>
                    <p className="text-green-50 mb-6">
                        {t('Learn about other activities of Dawatul Islam Bangladesh', 'দাওয়াতুল ইসলাম বাংলাদেশ এর অন্যান্য কার্যক্রম সম্পর্কে জানুন')}
                    </p>
                    <Link
                        href={`/${locale}/events`}
                        className="inline-block bg-white text-green-700 px-8 py-3 rounded-lg font-semibold hover:bg-green-50 transition"
                    >
                        {t('View all events', 'সকল ইভেন্ট দেখুন')}
                    </Link>
                </div>
            </div>
        </article>
    );
}
