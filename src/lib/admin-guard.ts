import { getServerSession } from 'next-auth';
import { NextResponse } from 'next/server';
import { authOptions } from '@/lib/auth';
import connectMongoose from '@/lib/mongoose';
import { Admin, Volunteer } from '@/lib/models';
import { emailFilter, getUserRole } from '@/lib/db';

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
 * Use at the top of a blog-writing route: an approved volunteer whose
 * writing permission (Volunteer.canWrite) is on.
 *   const guard = await requireWriter(); if (guard.error) return guard.error;
 * Read from the DB, so a removed permission is refused on the next request.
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
    if (conn && (await getUserRole(email)) === 'volunteer') {
        const v = await Volunteer.findOne({ ...emailFilter(email), status: 'approved', canWrite: true }).lean() as { name?: string } | null;
        if (v) return { email, name: v.name || '' };
    }
    return { error: NextResponse.json({ success: false, message: 'Forbidden' }, { status: 403 }) };
}

/** Signed-in approved volunteer's email (lowercase), or null. */
export async function getVolunteerEmail(): Promise<string | null> {
    const session = await getServerSession(authOptions);
    const email = session?.user?.email?.toLowerCase();
    if (!email) return null;
    return (await getUserRole(email)) === 'volunteer' ? email : null;
}
