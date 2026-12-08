import { requireAdmin } from '@/lib/admin-guard';
import { NextResponse } from 'next/server';
import { logCall } from '../../../../lib/db';

export async function POST(req: Request) {
    const guard = await requireAdmin();
    if (guard.error) return guard.error;
    const body = await req.json();
    if (!body?.kind || !body?.refId) return NextResponse.json({ success: false, message: 'Missing fields' }, { status: 400 });
    const res = await logCall(body.kind, body.refId, body.phone || '', guard.email);
    return NextResponse.json(res);
}
