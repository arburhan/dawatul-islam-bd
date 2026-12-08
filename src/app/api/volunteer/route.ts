import { NextRequest, NextResponse } from 'next/server';
import { submitVolunteerForm } from '@/lib/db';
import { rateLimit } from '@/lib/rate-limit';
import { notifyAdmins } from '@/lib/writer-mail';

export async function POST(req: NextRequest) {
    const limited = await rateLimit(req, 'volunteer', 5, 600);
    if (limited) return limited;

    let data: Record<string, unknown>;
    let id: string;
    try {
        data = await req.json();
        // Validate required fields
        if (
            !data.name ||
            !data.email ||
            !data.phone ||
            !data.age ||
            !data.location ||
            !data.profession ||
            !data.skills ||
            !data.availability ||
            !data.experience) {
            return NextResponse.json({ error: 'Missing required fields.' }, { status: 400 });
        }
        ({ id } = await submitVolunteerForm(data as Parameters<typeof submitVolunteerForm>[0]));
    } catch {
        return NextResponse.json({ error: 'Failed to submit volunteer form.' }, { status: 500 });
    }

    // Tell the team; the button opens login, then this volunteer in the dashboard.
    // Awaited (Vercel may stop the function after the response), never throws.
    await notifyAdmins('নতুন ভলান্টিয়ার আবেদন', [
        `${String(data.name).slice(0, 200)} ভলান্টিয়ার হওয়ার জন্য আবেদন করেছেন।`,
        'লগইন করে আবেদনটি দেখুন এবং অনুমোদন দিন।',
    ], [
        ['নাম', data.name], ['ফোন', data.phone], ['ইমেইল', data.email],
        ['এলাকা', data.location], ['পেশা', data.profession], ['দক্ষতা', data.skills],
    ], `/admin/dashboard?section=volunteers&volunteer=${id}`);

    return NextResponse.json({ success: true });
}
