import { requireAdmin } from '@/lib/admin-guard';
import { NextResponse } from 'next/server';
import { listVolunteers } from '../../../../lib/db';

export async function GET() {
    const guard = await requireAdmin();
    if (guard.error) return guard.error;
    const vols = await listVolunteers();
    return NextResponse.json({ volunteers: vols });
}
