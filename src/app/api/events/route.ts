import { NextRequest, NextResponse } from 'next/server';
import { getAdminEmail, requireAdmin } from '@/lib/admin-guard';
import connectDB from '@/lib/mongoose';
import { Event } from '@/lib/models';
import { makeUniqueEventSlug } from '@/lib/event-slug';

// GET /api/events - Fetch all events with pagination
export async function GET(req: NextRequest) {
    try {
        await connectDB();

        const { searchParams } = new URL(req.url);
        const publishedOnly = searchParams.get('published') !== 'false';
        const page = Math.max(parseInt(searchParams.get('page') || '1') || 1, 1);
        const limit = Math.min(Math.max(parseInt(searchParams.get('limit') || '30') || 30, 1), 50);

        const isAdmin = await getAdminEmail();

        // Drafts are visible only to admins who explicitly ask with published=false.
        // A writer's unsubmitted draft stays private to the writer.
        // review=pending → only writer posts waiting for review.
        const reviewPending = searchParams.get('review') === 'pending';
        const filter = (isAdmin && !publishedOnly)
            ? (reviewPending ? { reviewStatus: 'pending' } : { reviewStatus: { $ne: 'draft' } })
            : { published: true };

        // Get total count for pagination
        const total = await Event.countDocuments(filter);
        const totalPages = Math.ceil(total / limit);
        const skip = (page - 1) * limit;

        const events = await Event.find(filter)
            .sort({ eventDate: -1, createdAt: -1 })
            .skip(skip)
            .limit(limit)
            // Visitors never get author emails or review notes
            .select(isAdmin ? {} : { createdBy: 0, reviewNote: 0, reviewedBy: 0 })
            .lean();

        return NextResponse.json({
            success: true,
            events,
            pagination: {
                page,
                limit,
                total,
                totalPages,
                hasMore: page < totalPages
            }
        });
    } catch (error) {
        console.error('Error fetching events:', error);
        return NextResponse.json(
            { success: false, error: 'Failed to fetch events' },
            { status: 500 }
        );
    }
}

// POST /api/events - Create new event (admin only)
export async function POST(req: NextRequest) {
    try {
        const guard = await requireAdmin();
        if (guard.error) return guard.error;

        await connectDB();

        const body = await req.json();
        const { title, slug, content, excerpt, eventDate, location, image, published } = body;

        // Validate required fields (slug is optional: generated from title)
        if (!title || !content) {
            return NextResponse.json(
                { success: false, error: 'Title and content are required' },
                { status: 400 }
            );
        }

        // Always store a clean, unique ASCII slug
        const finalSlug = await makeUniqueEventSlug(slug, title);

        const event = await Event.create({
            title,
            slug: finalSlug,
            content,
            excerpt,
            eventDate,
            location,
            image,
            published: published || false,
            createdBy: guard.email,
            createdAt: new Date(),
            updatedAt: new Date()
        });

        return NextResponse.json({
            success: true,
            event
        });
    } catch (error) {
        console.error('Error creating event:', error);
        return NextResponse.json(
            { success: false, error: 'Failed to create event' },
            { status: 500 }
        );
    }
}
