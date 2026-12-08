import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { requireAdmin } from '@/lib/admin-guard';
import connectDB from '@/lib/mongoose';
import { Volunteer, Note, Call } from '@/lib/models';
import { volunteerFields } from '@/lib/db';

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

// PATCH /api/admin/volunteers/[id] { contacted: boolean }
export async function PATCH(req: NextRequest, { params }: Params) {
    const guard = await requireAdmin();
    if (guard.error) return guard.error;
    const { id } = await params;
    if (!mongoose.isValidObjectId(id)) return notFound();
    const body = await req.json().catch(() => ({}));
    if (typeof body?.contacted !== 'boolean') {
        return NextResponse.json({ success: false, message: 'contacted must be true or false' }, { status: 400 });
    }
    await connectDB();
    const res = await Volunteer.updateOne({ _id: id }, { $set: { contacted: body.contacted } });
    if (!res.matchedCount) return notFound();
    return NextResponse.json({ success: true });
}

// DELETE /api/admin/volunteers/[id] — the volunteer and their notes / call log.
// A writing permission (Admin role 'writer') is separate and stays.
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
