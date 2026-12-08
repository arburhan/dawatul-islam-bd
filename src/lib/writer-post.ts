/** Fields a writer may set on their own post (everything else is server-side). */
export function pickWriterFields(body: Record<string, unknown>) {
    const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
    return {
        title: str(body.title, 300).trim(),
        content: str(body.content, 8_000_000),
        excerpt: str(body.excerpt, 1000),
        location: str(body.location, 300),
        image: str(body.image, 4_000_000),
        eventDate: typeof body.eventDate === 'string' && body.eventDate ? new Date(body.eventDate) : null,
        submit: body.submit === true,
    };
}

/** Fields sent back to the writer's own list (no admin-only data). */
export const WRITER_LIST_FIELDS = 'title slug excerpt eventDate location published reviewStatus reviewNote submittedAt createdAt updatedAt';
