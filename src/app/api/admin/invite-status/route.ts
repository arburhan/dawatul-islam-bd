import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/mongoose';
import { isInviteUsable } from '@/lib/admin-invite';
import { rateLimit } from '@/lib/rate-limit';

// GET /api/admin/invite-status?token=… — public; lets the register page say
// whether an invite link is still usable. Reveals nothing else.
export async function GET(req: NextRequest) {
    const limited = await rateLimit(req, 'invite-status', 30, 600);
    if (limited) return limited;

    await connectDB();
    const token = new URL(req.url).searchParams.get('token');
    return NextResponse.json({ valid: await isInviteUsable(token) });
}
