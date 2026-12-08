import { NextRequest, NextResponse } from 'next/server';
import { getAdminEmail, requireAdmin } from '@/lib/admin-guard';
import connectDB from '@/lib/mongoose';
import { Event } from '@/lib/models';
import { makeUniqueEventSlug } from '@/lib/event-slug';
import { sendWriterMail } from '@/lib/writer-mail';

// GET /api/events/[id] - Fetch single event by ID or slug
export async function GET(
    req: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        await connectDB();

        const { id } = await params;
        const decodedId = decodeURIComponent(id);

        // Try to find by slug first
        let event = await Event.findOne({ slug: decodedId }).lean();
        if (!event && /^[0-9a-fA-F]{24}$/.test(decodedId)) {
            event = await Event.findById(decodedId).lean();
        }

        if (!event) {
            return NextResponse.json(
                { success: false, error: 'Event not found' },
                { status: 404 }
            );
        }

        // Check if user is admin
        const isAdmin = await getAdminEmail();

        // If not admin and event is not published, deny access
        if (!isAdmin && !(event as any).published) {
            return NextResponse.json(
                { success: false, error: 'Event not found' },
                { status: 404 }
            );
        }

        if (!isAdmin) {
            // Visitors never get author emails or review notes
            const e = event as Record<string, unknown>;
            delete e.createdBy;
            delete e.reviewNote;
            delete e.reviewedBy;
        }

        return NextResponse.json({
            success: true,
            event
        });
    } catch (error) {
        console.error('Error fetching event:', error);
        return NextResponse.json(
            { success: false, error: 'Failed to fetch event' },
            { status: 500 }
        );
    }
}

// PUT /api/events/[id] - Update event (admin only)
export async function PUT(
    req: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const guard = await requireAdmin();
        if (guard.error) return guard.error;

        await connectDB();

        const { id } = await params;
        const body = await req.json();
        const { title, slug, content, excerpt, eventDate, location, image } = body;
        // reject: send a writer's post back with a note (stays unpublished)
        const reject = body.reject === true;
        const published = reject ? false : Boolean(body.published);

        // Validate required fields (slug is optional: generated from title)
        if (!title || !content) {
            return NextResponse.json(
                { success: false, error: 'Title and content are required' },
                { status: 400 }
            );
        }

        const current = await Event.findById(id).select('slug authorRole reviewStatus createdBy title').lean() as
            { slug?: string; authorRole?: string; reviewStatus?: string; createdBy?: string; title?: string } | null;
        if (!current) {
            return NextResponse.json(
                { success: false, error: 'Event not found' },
                { status: 404 }
            );
        }

        // Always store a clean, unique ASCII slug
        const finalSlug = await makeUniqueEventSlug(slug, title, id);

        // Remember the previous slug so old links redirect to the new one
        const update: Record<string, unknown> = {
            $set: {
                title,
                slug: finalSlug,
                content,
                excerpt,
                eventDate,
                location,
                image,
                published,
                updatedAt: new Date()
            },
        };
        // Review state of a volunteer writer's post
        const isWriterPost = current.authorRole === 'writer';
        let notify: 'approved' | 'rejected' | null = null;
        if (isWriterPost) {
            const $set = update.$set as Record<string, unknown>;
            if (published) {
                $set.reviewStatus = 'approved';
                $set.reviewedBy = guard.email;
                if (current.reviewStatus !== 'approved') notify = 'approved';
            } else if (reject) {
                $set.reviewStatus = 'rejected';
                $set.reviewNote = typeof body.reviewNote === 'string' ? body.reviewNote.slice(0, 2000) : '';
                $set.reviewedBy = guard.email;
                notify = 'rejected';
            } else if (current.reviewStatus === 'approved') {
                // Admin unpublished it: back in the review queue
                $set.reviewStatus = 'pending';
            }
        }
        if (current.slug && current.slug !== finalSlug) {
            update.$addToSet = { oldSlugs: current.slug };
        }

        let event = await Event.findByIdAndUpdate(id, update, { new: true });
        // A slug that is current again should not also sit in oldSlugs
        if (event && current.slug !== finalSlug) {
            event = await Event.findByIdAndUpdate(id, { $pull: { oldSlugs: finalSlug } }, { new: true });
        }

        if (!event) {
            return NextResponse.json(
                { success: false, error: 'Event not found' },
                { status: 404 }
            );
        }

        if (notify && current.createdBy) {
            await sendWriterMail(
                current.createdBy,
                notify === 'approved' ? 'আপনার লেখা প্রকাশিত হয়েছে' : 'আপনার লেখা সংশোধনের জন্য ফেরত এসেছে',
                notify === 'approved'
                    ? [`"${title}" লেখাটি রিভিউ শেষে ওয়েবসাইটে প্রকাশ করা হয়েছে। জাযাকাল্লাহু খাইরান।`]
                    : [
                        `"${title}" লেখাটি অ্যাডমিন সংশোধনের জন্য ফেরত পাঠিয়েছেন।`,
                        ...(typeof body.reviewNote === 'string' && body.reviewNote.trim() ? [`মন্তব্য: ${body.reviewNote.trim()}`] : []),
                        'লগইন করে লেখাটি ঠিক করে আবার জমা দিন।',
                    ]
            );
        }

        return NextResponse.json({
            success: true,
            event
        });
    } catch (error) {
        console.error('Error updating event:', error);
        return NextResponse.json(
            { success: false, error: 'Failed to update event' },
            { status: 500 }
        );
    }
}

// DELETE /api/events/[id] - Delete event (admin only)
export async function DELETE(
    req: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const guard = await requireAdmin();
        if (guard.error) return guard.error;

        await connectDB();

        const { id } = await params;
        const event = await Event.findByIdAndDelete(id);

        if (!event) {
            return NextResponse.json(
                { success: false, error: 'Event not found' },
                { status: 404 }
            );
        }

        return NextResponse.json({
            success: true,
            message: 'Event deleted successfully'
        });
    } catch (error) {
        console.error('Error deleting event:', error);
        return NextResponse.json(
            { success: false, error: 'Failed to delete event' },
            { status: 500 }
        );
    }
}
