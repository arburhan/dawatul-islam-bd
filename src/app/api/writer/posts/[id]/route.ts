import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { requireWriter } from '@/lib/admin-guard';
import connectDB from '@/lib/mongoose';
import { Event } from '@/lib/models';
import { makeUniqueEventSlug } from '@/lib/event-slug';
import { pickWriterFields } from '@/lib/writer-post';
import { notifyPostSubmitted } from '@/lib/writer-mail';

type Params = { params: Promise<{ id: string }> };

/** The writer's own post, or an error response. Published posts are locked. */
async function ownPost(id: string, email: string, forChange: boolean) {
    if (!mongoose.isValidObjectId(id)) {
        return { error: NextResponse.json({ success: false, error: 'পাওয়া যায়নি' }, { status: 404 }) };
    }
    await connectDB();
    const post = await Event.findOne({ _id: id, createdBy: email, authorRole: 'writer' }).lean() as
        { _id: unknown; slug: string; published?: boolean; title: string } | null;
    if (!post) {
        return { error: NextResponse.json({ success: false, error: 'পাওয়া যায়নি' }, { status: 404 }) };
    }
    if (forChange && post.published) {
        return { error: NextResponse.json({ success: false, error: 'প্রকাশিত লেখা শুধু অ্যাডমিন পরিবর্তন করতে পারেন' }, { status: 403 }) };
    }
    return { post };
}

// GET /api/writer/posts/[id] — full post for the editor
export async function GET(_req: NextRequest, { params }: Params) {
    const guard = await requireWriter();
    if (guard.error) return guard.error;
    const { id } = await params;
    const res = await ownPost(id, guard.email, false);
    if (res.error) return res.error;
    return NextResponse.json({ success: true, post: res.post });
}

// PUT /api/writer/posts/[id] — edit a draft / pending / sent-back post.
// { submit: true } (re)sends it for review; otherwise it stays as it was
// (a pending post stays pending, a sent-back one becomes a draft again).
export async function PUT(req: NextRequest, { params }: Params) {
    const guard = await requireWriter();
    if (guard.error) return guard.error;
    const { id } = await params;
    const res = await ownPost(id, guard.email, true);
    if (res.error) return res.error;
    try {
        const f = pickWriterFields(await req.json().catch(() => ({})));
        if (!f.title || !f.content) {
            return NextResponse.json({ success: false, error: 'শিরোনাম এবং কন্টেন্ট আবশ্যক' }, { status: 400 });
        }
        const current = res.post as { reviewStatus?: string };
        const now = new Date();
        const set: Record<string, unknown> = {
            title: f.title,
            content: f.content,
            excerpt: f.excerpt,
            location: f.location,
            image: f.image,
            eventDate: f.eventDate,
            authorName: guard.name,
            updatedAt: now,
        };
        if (f.submit) {
            set.reviewStatus = 'pending';
            set.submittedAt = now;
        } else if (current.reviewStatus !== 'pending') {
            set.reviewStatus = 'draft';
        }
        // Slug follows the title while the post is unpublished
        if (f.title !== res.post.title) set.slug = await makeUniqueEventSlug(undefined, f.title, id);

        // published:false in the filter: an admin may have published it meanwhile
        const updated = await Event.findOneAndUpdate(
            { _id: id, createdBy: guard.email, published: { $ne: true } },
            { $set: set },
            { new: true }
        );
        if (!updated) {
            return NextResponse.json({ success: false, error: 'প্রকাশিত লেখা শুধু অ্যাডমিন পরিবর্তন করতে পারেন' }, { status: 409 });
        }
        // Email the admins when it enters the review queue (not on every edit while pending)
        if (f.submit && current.reviewStatus !== 'pending') {
            await notifyPostSubmitted({
                title: f.title, authorName: guard.name, authorEmail: guard.email,
                resubmitted: current.reviewStatus === 'rejected',
            });
        }
        return NextResponse.json({ success: true });
    } catch (error) {
        console.error('Writer update post error:', error);
        return NextResponse.json({ success: false, error: 'লেখা সেভ করা যায়নি' }, { status: 500 });
    }
}

// DELETE /api/writer/posts/[id] — delete own unpublished post
export async function DELETE(_req: NextRequest, { params }: Params) {
    const guard = await requireWriter();
    if (guard.error) return guard.error;
    const { id } = await params;
    const res = await ownPost(id, guard.email, true);
    if (res.error) return res.error;
    await Event.deleteOne({ _id: id, createdBy: guard.email, published: { $ne: true } });
    return NextResponse.json({ success: true });
}
