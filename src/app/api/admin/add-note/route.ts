import { requireAdmin } from '@/lib/admin-guard';
import { NextResponse } from 'next/server';
import { appendNote } from '../../../../lib/db';

export async function POST(req: Request) {
    const guard = await requireAdmin();
    if (guard.error) return guard.error;
    const body = await req.json().catch(() => ({}));
    if (!['volunteer', 'donator', 'admin'].includes(body?.kind) || !body?.refId || typeof body?.note !== 'string' || !body.note.trim()) {
        return NextResponse.json({ success: false, message: 'Invalid fields' }, { status: 400 });
    }
    const res = await appendNote(body.kind, String(body.refId), body.note.trim().slice(0, 5000), guard.email);
    return NextResponse.json(res);
}
