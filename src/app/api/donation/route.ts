import { NextRequest, NextResponse } from 'next/server';
import { appendDonationToSheet } from '@/lib/db';
import { rateLimit } from '@/lib/rate-limit';
import { notifyAdmins } from '@/lib/writer-mail';

export async function POST(req: NextRequest) {
    const limited = await rateLimit(req, 'donation', 5, 600);
    if (limited) return limited;

    let data: Record<string, unknown>;
    try {
        data = await req.json();
        // Validate required fields
        if (!data.name || !data.address || !data.mobile || !data.donationType || !data.amount) {
            return NextResponse.json({ error: 'Missing required fields.' }, { status: 400 });
        }
        // Saves to MongoDB (legacy function name)
        await appendDonationToSheet(data as unknown as Parameters<typeof appendDonationToSheet>[0]);
    } catch {
        return NextResponse.json({ error: 'Failed to submit donation.' }, { status: 500 });
    }

    // Tell the team (awaited so Vercel doesn't cut it off; never throws)
    const type = String(data.donationType);
    const section = /year/i.test(type) ? 'yearly' : 'monthly';
    await notifyAdmins('নতুন ডোনেশন ফর্ম', [
        `${String(data.name).slice(0, 200)} ডোনেশনের ফর্ম পূরণ করেছেন। যোগাযোগ করে নিশ্চিত করুন।`,
    ], [
        ['নাম', data.name], ['মোবাইল', data.mobile], ['ঠিকানা', data.address],
        ['ধরন', type], ['পরিমাণ', `${data.amount} টাকা`], ['মন্তব্য', data.comment],
    ], `/admin/dashboard?section=${section}`);

    return NextResponse.json({ success: true });
}
