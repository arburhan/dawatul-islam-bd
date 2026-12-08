// Turn a (Bangla or English) title into a short ASCII URL slug.
// Bangla is romanized phonetically, e.g.
//   "আমলে অগ্রসর নওমুসলিমদের বার্ষিক জোড় ২০২৫" → "amle-ogrosor-nomuslimder-barshik-jor-2025"
// Shared by the admin form (client) and the events API (server).

const VOWELS: Record<string, string> = {
    'অ': 'o', 'আ': 'a', 'ই': 'i', 'ঈ': 'i', 'উ': 'u', 'ঊ': 'u', 'ঋ': 'ri',
    'এ': 'e', 'ঐ': 'oi', 'ও': 'o', 'ঔ': 'ou',
};

const VOWEL_SIGNS: Record<string, string> = {
    'া': 'a', 'ি': 'i', 'ী': 'i', 'ু': 'u', 'ূ': 'u', 'ৃ': 'ri',
    'ে': 'e', 'ৈ': 'oi', 'ো': 'o', 'ৌ': 'ou',
};

const CONSONANTS: Record<string, string> = {
    'ক': 'k', 'খ': 'kh', 'গ': 'g', 'ঘ': 'gh', 'ঙ': 'ng',
    'চ': 'ch', 'ছ': 'chh', 'জ': 'j', 'ঝ': 'jh', 'ঞ': 'n',
    'ট': 't', 'ঠ': 'th', 'ড': 'd', 'ঢ': 'dh', 'ণ': 'n',
    'ত': 't', 'থ': 'th', 'দ': 'd', 'ধ': 'dh', 'ন': 'n',
    'প': 'p', 'ফ': 'f', 'ব': 'b', 'ভ': 'bh', 'ম': 'm',
    'য': 'j', 'র': 'r', 'ল': 'l', 'শ': 'sh', 'ষ': 'sh',
    'স': 's', 'হ': 'h',
    '\u09DC': 'r', '\u09DD': 'rh', '\u09DF': 'y', // ড় ঢ় য়
};

const SIGNS: Record<string, string> = { 'ং': 'ng', 'ঃ': 'h', 'ঁ': '', 'ৎ': 't' };

const HASANTA = '্';

function romanizeBangla(input: string): string {
    // ড়/ঢ়/য় are stored (and NFC-normalized) as base letter + nukta; fold them to one key.
    const text = input
        .normalize('NFC')
        .replace(/\u09A1\u09BC/g, '\u09DC')
        .replace(/\u09A2\u09BC/g, '\u09DD')
        .replace(/\u09AF\u09BC/g, '\u09DF')
        .replace(/[\u200C\u200D]/g, '');
    const chars = Array.from(text);
    let out = '';
    let prevWasVowel = false;

    for (let i = 0; i < chars.length; i++) {
        const c = chars[i];
        const next = chars[i + 1];

        if (c in CONSONANTS) {
            // য-ফলা (্য) is silent here: জন্য → "jon", not "jonj".
            const isJaPhala = c === 'য' && chars[i - 1] === HASANTA;
            out += isJaPhala ? '' : CONSONANTS[c];
            if (next && next in VOWEL_SIGNS) {
                out += VOWEL_SIGNS[next];
                i++;
                prevWasVowel = true;
            } else if (next === HASANTA) {
                i++;
                prevWasVowel = false;
            } else if (next === 'ং' || next === 'ঃ' || next === 'ঁ') {
                out += 'o';
                prevWasVowel = true;
            } else if (next && next in CONSONANTS) {
                // Inherent "o", dropped in the common V-C-C+vowel pattern
                // (আমলে → amle, মুসলিম → muslim).
                const afterNext = chars[i + 2];
                const drop: boolean = prevWasVowel && afterNext !== undefined && afterNext in VOWEL_SIGNS;
                if (!drop) out += 'o';
                prevWasVowel = !drop;
            } else {
                // Word end or before an independent vowel: no inherent vowel.
                prevWasVowel = false;
            }
        } else if (c in VOWELS) {
            out += VOWELS[c];
            prevWasVowel = true;
        } else if (c in VOWEL_SIGNS) {
            out += VOWEL_SIGNS[c];
            prevWasVowel = true;
        } else if (c in SIGNS) {
            out += SIGNS[c];
            prevWasVowel = false;
        } else if (c >= '০' && c <= '৯') {
            out += String(c.charCodeAt(0) - 0x09E6);
            prevWasVowel = false;
        } else if (c === HASANTA) {
            // stray hasanta: skip
        } else {
            out += c;
            prevWasVowel = false;
        }
    }
    return out;
}

export function slugify(input: string, maxLength = 80): string {
    const slug = romanizeBangla(input || '')
        .toLowerCase()
        .normalize('NFKD')
        .replace(/[̀-ͯ]/g, '') // strip Latin accents
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
    return slug.slice(0, maxLength).replace(/-+$/, '');
}

/** True if a slug is already clean ASCII (a-z, 0-9, single hyphens). */
export function isAsciiSlug(slug: string): boolean {
    return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug);
}
