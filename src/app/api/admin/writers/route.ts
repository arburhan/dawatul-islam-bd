import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin-guard';
import connectDB from '@/lib/mongoose';
import { Admin, Event, Volunteer } from '@/lib/models';
import { sendWriterMail } from '@/lib/writer-mail';

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const emailFilter = (email: string) => ({ email: { $regex: new RegExp(`^${escapeRe(email)}$`, 'i') } });

// GET /api/admin/writers — volunteers who may write blog posts, with post counts
export async function GET() {
    const guard = await requireAdmin();
    if (guard.error) return guard.error;
    await connectDB();
    const writers = await Admin.find({ role: 'writer' }).sort({ requestedAt: -1 }).lean() as
        { name?: string; email: string; grantedBy?: string; requestedAt?: Date }[];
    const counts = await Event.aggregate([
        { $match: { authorRole: 'writer', reviewStatus: { $ne: 'draft' } } },
        { $group: { _id: { by: '$createdBy', st: '$reviewStatus' }, n: { $sum: 1 } } },
    ]) as { _id: { by: string; st: string }; n: number }[];
    const countFor = (email: string, st: string) =>
        counts.find(c => c._id.by === email.toLowerCase() && c._id.st === st)?.n || 0;
    return NextResponse.json({
        success: true,
        writers: writers.map(w => ({
            name: w.name || '',
            email: w.email,
            grantedBy: w.grantedBy || '',
            grantedAt: w.requestedAt,
            pending: countFor(w.email, 'pending'),
            approved: countFor(w.email, 'approved'),
        })),
    });
}

// POST /api/admin/writers { volunteerId } or { email, name } — give permission
export async function POST(req: NextRequest) {
    const guard = await requireAdmin();
    if (guard.error) return guard.error;
    const body = await req.json().catch(() => ({}));
    await connectDB();

    let email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    let name = typeof body?.name === 'string' ? body.name.trim().slice(0, 100) : '';
    let volunteerId = '';
    if (typeof body?.volunteerId === 'string' && /^[0-9a-f]{24}$/i.test(body.volunteerId)) {
        const v = await Volunteer.findById(body.volunteerId).lean() as { name?: string; email?: string } | null;
        if (!v) return NextResponse.json({ success: false, message: 'Volunteer not found' }, { status: 404 });
        volunteerId = body.volunteerId;
        email = (v.email || '').trim().toLowerCase();
        name = name || v.name || '';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return NextResponse.json({ success: false, message: 'A valid email is required (this volunteer has none?)' }, { status: 400 });
    }

    const existing = await Admin.findOne(emailFilter(email)).lean() as { role?: string } | null;
    if (existing && existing.role !== 'writer') {
        return NextResponse.json({ success: false, message: `This email already has an account (${existing.role}).` }, { status: 409 });
    }
    if (existing) {
        return NextResponse.json({ success: true, already: true });
    }

    await Admin.create({ name, email, role: 'writer', grantedBy: guard.email, volunteerId, requestedAt: new Date() });
    console.log(`Writer permission given: ${email} by ${guard.email}`);

    await sendWriterMail(email, 'ব্লগ লেখার অনুমতি দেওয়া হয়েছে', [
        `আসসালামু আলাইকুম${name ? ` ${name}` : ''},`,
        'আপনাকে আমাদের ওয়েবসাইটে ব্লগ লেখার অনুমতি দেওয়া হয়েছে।',
        'নিচের বোতামে ক্লিক করে এই ইমেইল দিয়ে লগইন করুন। আপনার লেখা জমা দিলে অ্যাডমিন রিভিউ করে প্রকাশ করবেন।',
    ]);
    return NextResponse.json({ success: true });
}

// DELETE /api/admin/writers?email= — take the permission back.
// The person is signed out on their next request; their posts stay.
export async function DELETE(req: NextRequest) {
    const guard = await requireAdmin();
    if (guard.error) return guard.error;
    const email = (new URL(req.url).searchParams.get('email') || '').trim().toLowerCase();
    if (!email) return NextResponse.json({ success: false, message: 'Missing email' }, { status: 400 });
    await connectDB();
    const res = await Admin.deleteOne({ ...emailFilter(email), role: 'writer' });
    if (!res.deletedCount) return NextResponse.json({ success: false, message: 'Not found' }, { status: 404 });
    console.log(`Writer permission revoked: ${email} by ${guard.email}`);
    return NextResponse.json({ success: true });
}
