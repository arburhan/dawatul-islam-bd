import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { requireAdmin } from '@/lib/admin-guard';
import connectDB from '@/lib/mongoose';
import { Event, Volunteer } from '@/lib/models';
import { emailFilter, migrateLegacyWriter } from '@/lib/db';
import { sendWriterMail } from '@/lib/writer-mail';

// Writing permission is a flag on an approved volunteer (Volunteer.canWrite).

// GET /api/admin/writers — volunteers who may write, with post counts
export async function GET() {
    const guard = await requireAdmin();
    if (guard.error) return guard.error;
    await connectDB();
    await migrateLegacyWriter(); // old Admin 'writer' docs → volunteers
    const writers = await Volunteer.find({ canWrite: true }).sort({ writeGrantedAt: -1 }).lean() as
        { _id: unknown; name?: string; email?: string; writeGrantedBy?: string; writeGrantedAt?: Date }[];
    const counts = await Event.aggregate([
        { $match: { authorRole: 'writer', reviewStatus: { $ne: 'draft' } } },
        { $group: { _id: { by: '$createdBy', st: '$reviewStatus' }, n: { $sum: 1 } } },
    ]) as { _id: { by: string; st: string }; n: number }[];
    const countFor = (email: string, st: string) =>
        counts.find(c => c._id.by === email.toLowerCase() && c._id.st === st)?.n || 0;
    return NextResponse.json({
        success: true,
        writers: writers.map(w => ({
            id: String(w._id),
            name: w.name || '',
            email: w.email || '',
            grantedBy: w.writeGrantedBy || '',
            grantedAt: w.writeGrantedAt,
            pending: countFor(w.email || '', 'pending'),
            approved: countFor(w.email || '', 'approved'),
        })),
    });
}

// POST /api/admin/writers { volunteerId } — give writing permission
export async function POST(req: NextRequest) {
    const guard = await requireAdmin();
    if (guard.error) return guard.error;
    const body = await req.json().catch(() => ({}));
    const id = typeof body?.volunteerId === 'string' ? body.volunteerId : '';
    if (!mongoose.isValidObjectId(id)) {
        return NextResponse.json({ success: false, message: 'Pick a volunteer' }, { status: 400 });
    }
    await connectDB();
    const v = await Volunteer.findById(id).lean() as { name?: string; email?: string; status?: string; canWrite?: boolean } | null;
    if (!v) return NextResponse.json({ success: false, message: 'Volunteer not found' }, { status: 404 });
    if (v.status !== 'approved') {
        return NextResponse.json({ success: false, message: 'Approve this volunteer first' }, { status: 400 });
    }
    if (!v.email) {
        return NextResponse.json({ success: false, message: 'This volunteer has no email, so they cannot sign in' }, { status: 400 });
    }
    if (v.canWrite) return NextResponse.json({ success: true, already: true });

    await Volunteer.updateOne({ _id: id }, { $set: { canWrite: true, writeGrantedBy: guard.email, writeGrantedAt: new Date() } });
    console.log(`Writing permission given: volunteer ${id} by ${guard.email}`);
    await sendWriterMail(v.email, 'ব্লগ লেখার অনুমতি দেওয়া হয়েছে', [
        `আসসালামু আলাইকুম${v.name ? ` ${v.name}` : ''},`,
        'আপনাকে আমাদের ওয়েবসাইটে ব্লগ লেখার অনুমতি দেওয়া হয়েছে।',
        'এই ইমেইল দিয়ে লগইন করে "আমার লেখা" থেকে লিখুন। জমা দিলে অ্যাডমিন রিভিউ করে প্রকাশ করবেন।',
    ]);
    return NextResponse.json({ success: true });
}

// DELETE /api/admin/writers?id=<volunteerId> (or ?email=) — take the permission back.
// They can still sign in as a volunteer; their posts stay.
export async function DELETE(req: NextRequest) {
    const guard = await requireAdmin();
    if (guard.error) return guard.error;
    const q = new URL(req.url).searchParams;
    const id = q.get('id') || '';
    const email = (q.get('email') || '').trim();
    const filter = mongoose.isValidObjectId(id) ? { _id: id } : email ? emailFilter(email) : null;
    if (!filter) return NextResponse.json({ success: false, message: 'Missing id' }, { status: 400 });
    await connectDB();
    const res = await Volunteer.updateMany({ ...filter, canWrite: true }, { $set: { canWrite: false } });
    if (!res.modifiedCount) return NextResponse.json({ success: false, message: 'Not found' }, { status: 404 });
    console.log(`Writing permission removed (${id || email}) by ${guard.email}`);
    return NextResponse.json({ success: true });
}
