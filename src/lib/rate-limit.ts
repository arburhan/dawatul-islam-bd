import { NextResponse } from 'next/server';
import connectMongoose from '@/lib/mongoose';
import { RateLimit } from '@/lib/models';

/** Best-effort client IP (Vercel sets x-forwarded-for / x-real-ip). */
function clientIp(req: Request): string {
    const fwd = req.headers.get('x-forwarded-for');
    if (fwd) return fwd.split(',')[0].trim();
    return req.headers.get('x-real-ip') || 'unknown';
}

/**
 * Allow at most `limit` requests per IP per `windowSec` for one endpoint.
 * Returns a 429 response when over the limit, else null:
 *   const limited = await rateLimit(req, 'volunteer', 5, 600); if (limited) return limited;
 * Counters live in MongoDB so they hold across serverless instances. If the DB
 * is unreachable the request is allowed (the route will fail on its own).
 */
export async function rateLimit(req: Request, name: string, limit: number, windowSec: number): Promise<NextResponse | null> {
    try {
        const conn = await connectMongoose();
        if (!conn) return null;

        const windowMs = windowSec * 1000;
        const bucket = Math.floor(Date.now() / windowMs);
        const key = `${name}:${clientIp(req)}:${bucket}`;
        const expiresAt = new Date((bucket + 1) * windowMs);

        let doc: { count: number } | null = null;
        for (let attempt = 0; attempt < 2 && !doc; attempt++) {
            try {
                doc = await RateLimit.findOneAndUpdate(
                    { key },
                    { $inc: { count: 1 }, $setOnInsert: { expiresAt } },
                    { upsert: true, new: true }
                ).lean() as { count: number } | null;
            } catch (e) {
                // Two first requests at once can race on the unique key: retry once
                if ((e as { code?: number }).code !== 11000) throw e;
            }
        }

        if (doc && doc.count > limit) {
            const retryAfter = Math.max(1, Math.ceil((expiresAt.getTime() - Date.now()) / 1000));
            return NextResponse.json(
                {
                    success: false,
                    error: 'অনেকবার চেষ্টা করা হয়েছে। কিছুক্ষণ পরে আবার চেষ্টা করুন। (Too many requests, please try again later.)',
                    message: 'অনেকবার চেষ্টা করা হয়েছে। কিছুক্ষণ পরে আবার চেষ্টা করুন।',
                },
                { status: 429, headers: { 'Retry-After': String(retryAfter) } }
            );
        }
        return null;
    } catch (error) {
        console.error('rateLimit error (allowing request):', error);
        return null;
    }
}
