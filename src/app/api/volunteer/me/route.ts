import { NextResponse } from 'next/server';
import { getVolunteerEmail } from '@/lib/admin-guard';
import connectDB from '@/lib/mongoose';
import { Volunteer } from '@/lib/models';
import { emailFilter } from '@/lib/db';

// GET /api/volunteer/me — the signed-in volunteer's own profile + writing permission
export async function GET() {
    const email = await getVolunteerEmail();
    if (!email) return NextResponse.json({ success: false, message: 'Forbidden' }, { status: 403 });
    await connectDB();
    // Same email may have applied more than once: prefer the one that can write, then the newest
    const v = await Volunteer.findOne({ ...emailFilter(email), status: 'approved' })
        .sort({ canWrite: -1, _id: -1 })
        .lean() as {
            name?: string; email?: string; phone?: string; location?: string; profession?: string;
            skills?: string; availability?: string; approvedAt?: Date; canWrite?: boolean;
        } | null;
    if (!v) return NextResponse.json({ success: false, message: 'Forbidden' }, { status: 403 });
    return NextResponse.json({
        success: true,
        volunteer: {
            name: v.name || '',
            email: v.email || '',
            phone: v.phone || '',
            location: v.location || '',
            profession: v.profession || '',
            skills: v.skills || '',
            availability: v.availability || '',
            approvedAt: v.approvedAt || null,
            canWrite: !!v.canWrite,
        },
    });
}
