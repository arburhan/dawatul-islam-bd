import { mailer, MAIL_FROM, BRAND_BN } from '@/lib/mailer';
import { escapeHtml } from '@/lib/escape-html';

/**
 * Short Bangla notice to a volunteer writer (permission given, post approved
 * or sent back). `lines` are plain text and get escaped. Never throws:
 * a failed email must not undo the action that triggered it.
 */
export async function sendWriterMail(to: string, subject: string, lines: string[]) {
    const base = process.env.NEXTAUTH_URL || process.env.NEXT_PUBLIC_SITE_URL || '';
    const link = `${base}/admin/login`;
    const html = `
    <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; color: #333; line-height: 1.7;">
        <h2 style="color: #1B4332; margin-top: 0;">${escapeHtml(subject)}</h2>
        ${lines.map(l => `<p>${escapeHtml(l)}</p>`).join('')}
        <p><a href="${escapeHtml(link)}" style="background: #1B4332; color: #fff; padding: 10px 24px; border-radius: 6px; text-decoration: none; display: inline-block;">লগইন করুন</a></p>
        <p style="font-size: 12px; color: #888;">${BRAND_BN}</p>
    </div>`;
    try {
        await mailer.sendMail({ from: MAIL_FROM, to, subject: `${subject} — ${BRAND_BN}`, html });
    } catch (err) {
        console.error('Writer email failed:', err);
    }
}
