import { NextRequest, NextResponse } from 'next/server';
import { requireWriter } from '@/lib/admin-guard';
import connectDB from '@/lib/mongoose';
import { Event } from '@/lib/models';
import { makeUniqueEventSlug } from '@/lib/event-slug';
import { pickWriterFields, WRITER_LIST_FIELDS } from '@/lib/writer-post';
import { notifyPostSubmitted } from '@/lib/writer-mail';

// GET /api/writer/posts — the signed-in writer's own posts
export async function GET() {
    const guard = await requireWriter();
    if (guard.error) return guard.error;
    await connectDB();
    const posts = await Event.find({ createdBy: guard.email, authorRole: 'writer' })
        .select(WRITER_LIST_FIELDS)
        .sort({ updatedAt: -1 })
        .lean();
    return NextResponse.json({ success: true, posts });
}

// POST /api/writer/posts — new post; { submit: true } sends it for review.
// Never published here: only an admin can publish.
export async function POST(req: NextRequest) {
    const guard = await requireWriter();
    if (guard.error) return guard.error;
    try {
        const f = pickWriterFields(await req.json().catch(() => ({})));
        if (!f.title || !f.content) {
            return NextResponse.json({ success: false, error: 'শিরোনাম এবং কন্টেন্ট আবশ্যক' }, { status: 400 });
        }
        await connectDB();
        const now = new Date();
        const post = await Event.create({
            title: f.title,
            slug: await makeUniqueEventSlug(undefined, f.title),
            content: f.content,
            excerpt: f.excerpt,
            location: f.location,
            image: f.image,
            eventDate: f.eventDate,
            published: false,
            createdBy: guard.email,
            authorRole: 'writer',
            authorName: guard.name,
            reviewStatus: f.submit ? 'pending' : 'draft',
            submittedAt: f.submit ? now : undefined,
            createdAt: now,
            updatedAt: now,
        });
        if (f.submit) await notifyPostSubmitted({ title: f.title, authorName: guard.name, authorEmail: guard.email });
        return NextResponse.json({ success: true, id: String(post._id) });
    } catch (error) {
        console.error('Writer create post error:', error);
        return NextResponse.json({ success: false, error: 'লেখা সেভ করা যায়নি' }, { status: 500 });
    }
}
