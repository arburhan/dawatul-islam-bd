import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin-guard';
import connectDB from '@/lib/mongoose';
import { AdminInvite } from '@/lib/models';
import { INVITE_TTL_DAYS, hashInviteToken, newInviteToken } from '@/lib/admin-invite';

type InviteDoc = {
    _id: { toString(): string };
    note?: string;
    createdBy: string;
    createdAt: Date;
    expiresAt: Date;
    usedAt?: Date;
    usedByEmail?: string;
    revokedAt?: Date;
};

function statusOf(i: InviteDoc): 'active' | 'used' | 'revoked' | 'expired' {
    if (i.usedAt) return 'used';
    if (i.revokedAt) return 'revoked';
    if (new Date(i.expiresAt) <= new Date()) return 'expired';
    return 'active';
}

// GET /api/admin/invites — list invite links (newest first)
export async function GET() {
    const guard = await requireAdmin();
    if (guard.error) return guard.error;
    await connectDB();

    const rows = await AdminInvite.find().sort({ createdAt: -1 }).limit(100).lean() as unknown as InviteDoc[];
    return NextResponse.json({
        success: true,
        invites: rows.map(i => ({
            id: i._id.toString(),
            note: i.note || '',
            createdBy: i.createdBy,
            createdAt: i.createdAt,
            expiresAt: i.expiresAt,
            usedAt: i.usedAt || null,
            usedByEmail: i.usedByEmail || null,
            status: statusOf(i),
        })),
    });
}

// POST /api/admin/invites — create a one-time link. The raw token is returned
// only here; the DB keeps just its hash.
export async function POST(req: NextRequest) {
    const guard = await requireAdmin();
    if (guard.error) return guard.error;
    await connectDB();

    const body = await req.json().catch(() => ({}));
    const note = typeof body?.note === 'string' ? body.note.trim().slice(0, 100) : '';

    const token = newInviteToken();
    const invite = await AdminInvite.create({
        tokenHash: hashInviteToken(token),
        note,
        createdBy: guard.email,
        expiresAt: new Date(Date.now() + INVITE_TTL_DAYS * 24 * 60 * 60 * 1000),
    });

    return NextResponse.json({
        success: true,
        token,
        invite: { id: invite._id.toString(), expiresAt: invite.expiresAt },
    });
}

// DELETE /api/admin/invites?id=… — revoke an unused link
export async function DELETE(req: NextRequest) {
    const guard = await requireAdmin();
    if (guard.error) return guard.error;
    await connectDB();

    const id = new URL(req.url).searchParams.get('id') || '';
    if (!/^[0-9a-fA-F]{24}$/.test(id)) {
        return NextResponse.json({ success: false, message: 'Invalid id' }, { status: 400 });
    }
    const res = await AdminInvite.updateOne(
        { _id: id, usedAt: null, revokedAt: null },
        { $set: { revokedAt: new Date() } }
    );
    if (!res.modifiedCount) {
        return NextResponse.json({ success: false, message: 'Link already used or revoked' }, { status: 409 });
    }
    return NextResponse.json({ success: true });
}
