import crypto from 'crypto';
import { AdminInvite } from '@/lib/models';

export const INVITE_TTL_DAYS = 7;

export function newInviteToken(): string {
    return crypto.randomBytes(24).toString('base64url');
}

export function hashInviteToken(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
}

/** Filter matching an invite that can still be used right now. */
export function usableInviteFilter(token: string) {
    return {
        tokenHash: hashInviteToken(token),
        usedAt: null,
        revokedAt: null,
        expiresAt: { $gt: new Date() },
    };
}

/** Is this token valid right now? (does not consume it) — call after connectDB(). */
export async function isInviteUsable(token: string | null | undefined): Promise<boolean> {
    if (!token || token.length > 100) return false;
    return Boolean(await AdminInvite.exists(usableInviteFilter(token)));
}
