import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { requireAdmin } from '@/lib/admin-guard';
import connectDB from '@/lib/mongoose';
import { Volunteer, Note, Call } from '@/lib/models';
import { volunteerFields } from '@/lib/db';
import { sendNoticeMail, siteBaseUrl } from '@/lib/writer-mail';
import { BRAND_BN } from '@/lib/mailer';

type Params = { params: Promise<{ id: string }> };

const notFound = () => NextResponse.json({ success: false, message: 'Volunteer not found' }, { status: 404 });

// GET /api/admin/volunteers/[id] — full record + all notes + call history
export async function GET(_req: NextRequest, { params }: Params) {
    const guard = await requireAdmin();
    if (guard.error) return guard.error;
    const { id } = await params;
    if (!mongoose.isValidObjectId(id)) return notFound();
    await connectDB();
    const v = await Volunteer.findById(id).lean();
    if (!v) return notFound();
    const [notes, calls] = await Promise.all([
        Note.find({ kind: 'volunteer', refId: id }).sort({ createdAt: -1 }).limit(100).lean(),
        Call.find({ kind: 'volunteer', refId: id }).sort({ at: -1 }).limit(50).lean(),
    ]);
    return NextResponse.json({
        success: true,
        volunteer: volunteerFields(v as unknown as Parameters<typeof volunteerFields>[0]),
        notes: (notes as unknown as { _id: unknown; note?: string; author?: string; createdAt?: Date }[])
            .map(n => ({ id: String(n._id), note: n.note || '', author: n.author || '', createdAt: n.createdAt })),
        calls: (calls as unknown as { _id: unknown; by?: string; at?: Date }[])
            .map(c => ({ id: String(c._id), by: c.by || '', at: c.at })),
    });
}

// PATCH /api/admin/volunteers/[id] { contacted: boolean } | { approve: true } | { approve: false }
// Approving sends the volunteer an email (only the first time).
export async function PATCH(req: NextRequest, { params }: Params) {
    const guard = await requireAdmin();
    if (guard.error) return guard.error;
    const { id } = await params;
    if (!mongoose.isValidObjectId(id)) return notFound();
    const body = await req.json().catch(() => ({}));
    await connectDB();

    if (body?.approve === true) {
        // Atomic: only a not-yet-approved row changes, so a double click sends one email
        const v = await Volunteer.findOneAndUpdate(
            { _id: id, status: { $ne: 'approved' } },
            { $set: { status: 'approved', approvedAt: new Date(), approvedBy: guard.email } },
            { new: true }
        ).lean() as { name?: string; email?: string } | null;
        if (!v) {
            return (await Volunteer.exists({ _id: id }))
                ? NextResponse.json({ success: true, already: true })
                : notFound();
        }
        let emailed = false;
        if (v.email) {
            await sendNoticeMail(v.email, 'আপনার ভলান্টিয়ার আবেদন অনুমোদিত হয়েছে', [
                `আসসালামু আলাইকুম${v.name ? ` ${v.name}` : ''},`,
                `${BRAND_BN}-এর ভলান্টিয়ার হিসেবে আপনার আবেদন অনুমোদন করা হয়েছে। জাযাকাল্লাহু খাইরান।`,
                'শীঘ্রই আমাদের টিমের কেউ আপনার সাথে যোগাযোগ করবেন, ইনশাআল্লাহ।',
                'এখন থেকে এই ইমেইল দিয়ে আমাদের ওয়েবসাইটে ভলান্টিয়ার হিসেবে লগইন করতে পারবেন।',
            ], { button: { label: 'লগইন করুন', href: `${siteBaseUrl()}/admin/login` } });
            emailed = true;
        }
        console.log(`Volunteer ${id} approved by ${guard.email}`);
        return NextResponse.json({ success: true, emailed });
    }

    if (body?.approve === false) {
        // Cancel approval: back to pending, login stops on the next request,
        // writing permission is taken away too (posts stay). No email.
        const res = await Volunteer.updateOne(
            { _id: id },
            { $set: { status: 'pending', canWrite: false }, $unset: { approvedAt: 1, approvedBy: 1 } }
        );
        if (!res.matchedCount) return notFound();
        console.log(`Volunteer ${id} approval cancelled by ${guard.email}`);
        return NextResponse.json({ success: true });
    }

    if (typeof body?.contacted !== 'boolean') {
        return NextResponse.json({ success: false, message: 'Send { contacted: boolean } or { approve: true | false }' }, { status: 400 });
    }
    const res = await Volunteer.updateOne({ _id: id }, { $set: { contacted: body.contacted } });
    if (!res.matchedCount) return notFound();
    return NextResponse.json({ success: true });
}

// DELETE /api/admin/volunteers/[id] — the volunteer and their notes / call log.
// They can no longer sign in (role comes from the Volunteer row); their posts stay.
export async function DELETE(_req: NextRequest, { params }: Params) {
    const guard = await requireAdmin();
    if (guard.error) return guard.error;
    const { id } = await params;
    if (!mongoose.isValidObjectId(id)) return notFound();
    await connectDB();
    const res = await Volunteer.deleteOne({ _id: id });
    if (!res.deletedCount) return notFound();
    await Promise.all([
        Note.deleteMany({ kind: 'volunteer', refId: id }),
        Call.deleteMany({ kind: 'volunteer', refId: id }),
    ]);
    console.log(`Volunteer ${id} deleted by ${guard.email}`);
    return NextResponse.json({ success: true });
}
