import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import connectMongoose from '@/lib/mongoose';
import { Event } from '@/lib/models';

// Daily Vercel Cron (see vercel.json). MongoDB Atlas pauses a Free cluster
// after 30 days with zero connections; this connects and runs a tiny query
// once a day so the cluster stays active even when nobody visits the site.
//
// Vercel sends "Authorization: Bearer <CRON_SECRET>"; anything else is refused.
export const dynamic = 'force-dynamic';

function authorized(req: NextRequest): boolean {
    const secret = process.env.CRON_SECRET || '';
    if (secret.length < 16) return false;
    const given = Buffer.from(req.headers.get('authorization') || '');
    const expected = Buffer.from(`Bearer ${secret}`);
    return given.length === expected.length && crypto.timingSafeEqual(given, expected);
}

export async function GET(req: NextRequest) {
    if (!process.env.CRON_SECRET) {
        return NextResponse.json({ ok: false, error: 'CRON_SECRET is not set' }, { status: 503 });
    }
    if (!authorized(req)) {
        return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
    }

    const started = Date.now();
    try {
        const conn = await connectMongoose();
        if (!conn) {
            return NextResponse.json({ ok: false, error: 'MONGODB_URI is not set' }, { status: 500 });
        }
        await conn.connection.db?.admin().ping();
        const events = await Event.estimatedDocumentCount();
        const ms = Date.now() - started;
        console.log(`[keep-alive] MongoDB ping ok in ${ms}ms (events: ${events})`);
        return NextResponse.json({ ok: true, ms, at: new Date().toISOString() });
    } catch (error) {
        // Shows up as a failed run in Vercel → Cron Jobs / logs
        console.error('[keep-alive] MongoDB ping failed:', error);
        return NextResponse.json({ ok: false, error: 'MongoDB ping failed' }, { status: 500 });
    }
}
