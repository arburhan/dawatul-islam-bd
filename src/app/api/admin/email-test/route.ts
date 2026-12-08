import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin-guard';
import { mailer } from '@/lib/mailer';
import { adminNotifyEmail, sendNoticeMail } from '@/lib/writer-mail';

/** Plain-Bangla reason + fix for common SMTP failures. */
function explain(err: unknown) {
    const e = err as { code?: string; responseCode?: number; message?: string };
    const raw = `${e.code || ''} ${e.responseCode || ''} ${e.message || String(err)}`.trim();
    if (e.code === 'EAUTH' || e.responseCode === 535) {
        return { raw, hint: 'Gmail ইউজার/পাসওয়ার্ড গ্রহণ করেনি। App Password বাতিল হয়ে গেছে বা ভুল। Google অ্যাকাউন্টে 2-Step Verification চালু রেখে নতুন App Password বানিয়ে APP_PASSWORD-এ বসান (লোকালে .env.local, লাইভে Vercel → Settings → Environment Variables), তারপর রিস্টার্ট/রিডিপ্লয় করুন।' };
    }
    if (['ECONNECTION', 'ETIMEDOUT', 'ESOCKET', 'EDNS'].includes(e.code || '')) {
        return { raw, hint: 'SMTP সার্ভারে সংযোগ হচ্ছে না। EMAIL_SERVER (smtp.gmail.com) আর EMAIL_PORT (587) ঠিক আছে কি না দেখুন।' };
    }
    return { raw, hint: 'ইমেইল সেটিংস (EMAIL_FROM, APP_PASSWORD, EMAIL_SERVER, EMAIL_PORT) পরীক্ষা করুন।' };
}

function config() {
    return {
        sender: process.env.EMAIL_FROM || '',
        notifyTo: adminNotifyEmail(),
        server: `${process.env.EMAIL_SERVER || 'smtp.gmail.com'}:${process.env.EMAIL_PORT || 587}`,
        passwordSet: Boolean(process.env.APP_PASSWORD || process.env.EMAIL_PASSWORD),
    };
}

// GET /api/admin/email-test — can we log in to SMTP? (sends nothing)
export async function GET() {
    const guard = await requireAdmin();
    if (guard.error) return guard.error;
    try {
        await mailer.verify();
        return NextResponse.json({ success: true, ok: true, ...config() });
    } catch (err) {
        return NextResponse.json({ success: true, ok: false, ...config(), error: explain(err) });
    }
}

// POST /api/admin/email-test — send a test notice to the admin inbox
export async function POST() {
    const guard = await requireAdmin();
    if (guard.error) return guard.error;
    try {
        await mailer.verify();
    } catch (err) {
        return NextResponse.json({ success: false, ...config(), error: explain(err) }, { status: 502 });
    }
    const sent = await sendNoticeMail(adminNotifyEmail(), 'পরীক্ষামূলক ইমেইল', [
        'এই ইমেইল পেয়ে থাকলে ওয়েবসাইটের ইমেইল নোটিফিকেশন ঠিকমতো কাজ করছে।',
        `পাঠানো হয়েছে অ্যাডমিন প্যানেল থেকে (${guard.email})।`,
    ]);
    return NextResponse.json({ success: sent, ...config(), ...(sent ? {} : { error: { raw: 'send failed', hint: 'সার্ভার লগ দেখুন।' } }) }, { status: sent ? 200 : 502 });
}
