import { requireAdmin } from '@/lib/admin-guard';
import { NextResponse } from 'next/server';
import { listAdmins } from '../../../../lib/db';

export async function GET() {
    const guard = await requireAdmin();
    if (guard.error) return guard.error;
    const admins = await listAdmins();
    return NextResponse.json({ admins });
}
