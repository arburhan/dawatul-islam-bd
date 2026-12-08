import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin-guard';
import connectDB from '@/lib/mongoose';
import { Admin } from '@/lib/models';

// POST /api/admin/remove-admin { email }
// Removes an admin (revoke) or a pending registration (reject). The person
// loses access on their next request; they can be invited again later.
export async function POST(req: Request) {
    const guard = await requireAdmin();
    if (guard.error) return guard.error;

    const body = await req.json().catch(() => ({}));
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    if (!email) {
        return NextResponse.json({ success: false, message: 'Missing email' }, { status: 400 });
    }
    if (email === guard.email.toLowerCase()) {
        return NextResponse.json({ success: false, message: 'You cannot remove yourself' }, { status: 400 });
    }

    await connectDB();
    const escaped = email.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const target = await Admin.findOne({ email: { $regex: new RegExp(`^${escaped}$`, 'i') } }).lean() as { _id: unknown; role?: string } | null;
    if (!target) {
        return NextResponse.json({ success: false, message: 'Not found' }, { status: 404 });
    }
    if (target.role === 'admin' && (await Admin.countDocuments({ role: 'admin' })) <= 1) {
        return NextResponse.json({ success: false, message: 'Cannot remove the last admin' }, { status: 400 });
    }

    await Admin.deleteOne({ _id: target._id });
    console.log(`Admin record removed: ${email} (role ${target.role}) by ${guard.email}`);
    return NextResponse.json({ success: true });
}
