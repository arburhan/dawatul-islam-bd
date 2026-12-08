import { requireAdmin } from '@/lib/admin-guard';
import { NextResponse } from 'next/server';
import { appendNote } from '../../../../lib/db';

export async function POST(req: Request) {
    const guard = await requireAdmin();
    if (guard.error) return guard.error;
    const body = await req.json();
    if (!body?.kind || !body?.refId || !body?.note) return NextResponse.json({ success: false, message: 'Missing fields' }, { status: 400 });
    const res = await appendNote(body.kind, body.refId, body.note, guard.email);
    return NextResponse.json(res);
}
