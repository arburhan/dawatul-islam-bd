import { getServerSession } from 'next-auth';
import { NextResponse } from 'next/server';
import { authOptions } from '@/lib/auth';
import connectMongoose from '@/lib/mongoose';
import { Admin } from '@/lib/models';

/**
 * Returns the signed-in user's email if they are an approved admin, else null.
 * Role is read from the DB (not the JWT) so approvals/revocations apply immediately.
 */
export async function getAdminEmail(): Promise<string | null> {
    const session = await getServerSession(authOptions);
    const email = session?.user?.email;
    if (!email) return null;

    const conn = await connectMongoose();
    if (!conn) return null;

    const admin = await Admin.findOne({
        email: { $regex: new RegExp(`^${email.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') },
    }).lean() as { role?: string } | null;

    return admin?.role === 'admin' ? email : null;
}

/**
 * Use at the top of an admin-only route handler:
 *   const guard = await requireAdmin(); if (guard.error) return guard.error;
 */
export async function requireAdmin(): Promise<
    { email: string; error?: undefined } | { email?: undefined; error: NextResponse }
> {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
        return { error: NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 }) };
    }
    const email = await getAdminEmail();
    if (!email) {
        return { error: NextResponse.json({ success: false, message: 'Forbidden' }, { status: 403 }) };
    }
    return { email };
}

/**
 * Use at the top of a writer-only route (volunteers an admin allowed to write):
 *   const guard = await requireWriter(); if (guard.error) return guard.error;
 * Role is read from the DB, so a revoked writer is refused on the next request.
 * `email` is lowercase (posts store it in `createdBy`).
 */
export async function requireWriter(): Promise<
    { email: string; name: string; error?: undefined } | { email?: undefined; name?: undefined; error: NextResponse }
> {
    const session = await getServerSession(authOptions);
    const email = session?.user?.email?.toLowerCase();
    if (!email) {
        return { error: NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 }) };
    }
    const conn = await connectMongoose();
    const writer = conn ? await Admin.findOne({
        email: { $regex: new RegExp(`^${email.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') },
    }).lean() as { role?: string; name?: string } | null : null;
    if (writer?.role !== 'writer') {
        return { error: NextResponse.json({ success: false, message: 'Forbidden' }, { status: 403 }) };
    }
    return { email, name: writer.name || '' };
}
