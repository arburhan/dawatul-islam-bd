import { Event } from '@/lib/models';
import { slugify } from '@/lib/slug';

/**
 * Clean the requested slug (fallback: title) into ASCII and make it unique
 * among events, adding -2, -3 … if needed. Call after connectDB().
 */
export async function makeUniqueEventSlug(
    requested: string | undefined,
    title: string,
    excludeId?: string
): Promise<string> {
    const base = slugify(requested || '') || slugify(title) || `event-${Date.now()}`;
    let candidate = base;
    for (let n = 2; ; n++) {
        const filter: Record<string, unknown> = { slug: candidate };
        if (excludeId) filter._id = { $ne: excludeId };
        if (!(await Event.exists(filter))) return candidate;
        candidate = `${base}-${n}`;
    }
}
