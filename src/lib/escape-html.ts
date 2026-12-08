/** Escape user text before putting it into an HTML email. */
export const escapeHtml = (v: string) =>
    String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));
