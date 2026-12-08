import { mailer, MAIL_FROM, BRAND_BN } from '@/lib/mailer';
import { escapeHtml } from '@/lib/escape-html';

/** Site base URL for links in emails (no trailing slash). */
export function siteBaseUrl() {
    return (process.env.NEXTAUTH_URL || process.env.NEXT_PUBLIC_SITE_URL || '').replace(/\/+$/, '');
}

type NoticeOptions = {
    /** Button under the text; omit for no button */
    button?: { label: string; href: string };
    /** Extra HTML block after the lines (caller escapes its own values) */
    extraHtml?: string;
};

/**
 * Short Bangla notice email. `lines` are plain text and get escaped.
 * Never throws (a failed email must not undo the action that triggered it);
 * returns false and logs the SMTP error instead.
 */
export async function sendNoticeMail(to: string, subject: string, lines: string[], opts: NoticeOptions = {}): Promise<boolean> {
    const html = `
    <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; color: #333; line-height: 1.7;">
        <h2 style="color: #1B4332; margin-top: 0;">${escapeHtml(subject)}</h2>
        ${lines.map(l => `<p>${escapeHtml(l)}</p>`).join('')}
        ${opts.extraHtml || ''}
        ${opts.button ? `<p style="margin-top: 24px;"><a href="${escapeHtml(opts.button.href)}" style="background: #1B4332; color: #fff; padding: 10px 24px; border-radius: 6px; text-decoration: none; display: inline-block;">${escapeHtml(opts.button.label)}</a></p>
        <p style="font-size: 12px; color: #888; word-break: break-all;">${escapeHtml(opts.button.href)}</p>` : ''}
        <p style="font-size: 12px; color: #888;">${BRAND_BN}</p>
    </div>`;
    try {
        await mailer.sendMail({ from: MAIL_FROM, to, subject: `${subject} — ${BRAND_BN}`, html });
        return true;
    } catch (err) {
        const e = err as { code?: string; responseCode?: number; message?: string };
        console.error(`❌ Email "${subject}" to ${to} failed: ${e.code || ''} ${e.responseCode || ''} ${e.message || err}`);
        return false;
    }
}

/** Admin notice: a volunteer's blog post is waiting for review. */
export async function notifyPostSubmitted(post: { title: string; authorName: string; authorEmail: string; resubmitted?: boolean }) {
    return notifyAdmins(
        post.resubmitted ? 'সংশোধিত ব্লগ আবার রিভিউর জন্য জমা' : 'নতুন ব্লগ রিভিউর জন্য জমা',
        [`${post.authorName || post.authorEmail} একটি লেখা রিভিউর জন্য জমা দিয়েছেন। লগইন করে Events → "রিভিউর অপেক্ষায়" থেকে প্রকাশ করুন বা ফেরত পাঠান।`],
        [['শিরোনাম', post.title], ['লেখক', post.authorName], ['ইমেইল', post.authorEmail]],
        '/admin/dashboard?section=events'
    );
}

/** Inbox that hears about everything visitors and volunteers do. */
export function adminNotifyEmail() {
    return process.env.ADMIN_NOTIFY_EMAIL || process.env.VOLUNTEER_NOTIFY_EMAIL || 'aidnewmuslim@gmail.com';
}

/** HTML table of label → value rows for admin notices (values escaped, empty skipped). */
export function detailsTable(rows: [string, unknown][]) {
    const tr = rows
        .filter(([, v]) => v !== undefined && v !== null && String(v).trim() !== '')
        .map(([k, v]) => `<tr><td style="padding: 4px 12px 4px 0; color: #888; vertical-align: top; white-space: nowrap;">${escapeHtml(k)}</td><td style="padding: 4px 0;">${escapeHtml(String(v).slice(0, 500))}</td></tr>`)
        .join('');
    return `<table style="font-size: 14px; border-collapse: collapse;">${tr}</table>`;
}

/**
 * Notice to the admin inbox (ADMIN_NOTIFY_EMAIL). `target` is the admin page
 * to open after login, e.g. '/admin/dashboard?section=events'.
 */
export async function notifyAdmins(subject: string, lines: string[], details: [string, unknown][], target = '/admin/dashboard') {
    return sendNoticeMail(adminNotifyEmail(), subject, lines, {
        extraHtml: details.length ? detailsTable(details) : '',
        button: { label: 'লগইন করে দেখুন', href: `${siteBaseUrl()}/admin/login?callbackUrl=${encodeURIComponent(target)}` },
    });
}

/** Notice to a volunteer writer (permission given, post approved or sent back), with a login button. */
export async function sendWriterMail(to: string, subject: string, lines: string[]) {
    await sendNoticeMail(to, subject, lines, { button: { label: 'লগইন করুন', href: `${siteBaseUrl()}/admin/login` } });
}
