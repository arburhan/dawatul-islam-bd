import connectMongoose from './mongoose';
import { Admin, Volunteer, Donator, Note, Call } from './models';

export async function addAdminRequest(admin: { name: string; email: string; invitedBy?: string }) {
    const conn = await connectMongoose();
    if (!conn) throw new Error('MONGO_URI not configured');
    await Admin.create({ name: admin.name, email: admin.email, role: 'requested', access: [], requestedAt: new Date(), invitedBy: admin.invitedBy });
    return { success: true };
}

export async function listAdmins() {
    const conn = await connectMongoose();
    if (!conn) return [];
    const rows = await Admin.find().lean();
    return rows.map(r => ({ name: r.name || '', email: r.email || '', role: r.role || '', access: r.access || [], invitedBy: r.invitedBy || '' }));
}

/** Current role for an email straight from the DB ('' if unknown). */
export async function getAdminRole(email: string): Promise<string> {
    const conn = await connectMongoose();
    if (!conn || !email) return '';
    const escaped = email.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const doc = await Admin.findOne({ email: { $regex: new RegExp(`^${escaped}$`, 'i') } }).select('role').lean() as { role?: string } | null;
    return doc?.role || '';
}

export async function approveAdmin(email: string, access: string[] = []) {
    const conn = await connectMongoose();
    if (!conn) throw new Error('MONGO_URI not configured');
    // No upsert: only an existing registration can be approved
    const res = await Admin.updateOne({ email }, { $set: { role: 'admin', access, requestedAt: new Date() } });
    return { success: res.matchedCount > 0 };
}

export async function appendNote(kind: 'volunteer' | 'donator' | 'admin', refId: string, note: string, author: string) {
    const conn = await connectMongoose();
    if (!conn) throw new Error('MONGO_URI not configured');
    const rec = await Note.create({ kind, refId, note, author, createdAt: new Date() });
    return { success: true, id: String(rec._id) };
}

export async function logCall(kind: 'volunteer' | 'donator', refId: string, phone: string, by: string) {
    const conn = await connectMongoose();
    if (!conn) throw new Error('MONGO_URI not configured');
    // Create call record
    await Call.create({ kind, refId, phone, by, at: new Date() });
    // If phone provided, mark contacted true. If phone empty, toggle contacted.
    if (kind === 'donator') {
        if (phone) {
            await Donator.updateOne({ _id: refId }, { $set: { contacted: true } });
        } else {
            const doc = await Donator.findById(refId).lean() as unknown as { contacted?: boolean } | null;
            const cur = doc?.contacted ? true : false;
            await Donator.updateOne({ _id: refId }, { $set: { contacted: !cur } });
        }
    } else if (kind === 'volunteer') {
        if (phone) {
            await Volunteer.updateOne({ _id: refId }, { $set: { contacted: true } });
        } else {
            const doc = await Volunteer.findById(refId).lean() as unknown as { contacted?: boolean } | null;
            const cur = doc?.contacted ? true : false;
            await Volunteer.updateOne({ _id: refId }, { $set: { contacted: !cur } });
        }
    }
    return { success: true };
}

export type VolunteerFormData = {
    name: string; email: string; phone: string; age?: number; location?: string; profession?: string; skills?: string; availability?: string; experience?: string; references?: string; message?: string; submittedAt?: string
}

export async function submitVolunteerForm(data: VolunteerFormData) {
    const conn = await connectMongoose();
    if (!conn) throw new Error('MONGO_URI not configured');
    // Only form fields; admin-side fields (contacted, …) can't be set from outside
    const str = (v: unknown, max = 1000) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
    const rec = await Volunteer.create({
        name: str(data.name, 200),
        email: str(data.email, 200),
        phone: str(data.phone, 50),
        age: Number(data.age) || undefined,
        location: str(data.location, 300),
        profession: str(data.profession, 200),
        skills: str(data.skills),
        availability: str(data.availability, 300),
        experience: str(data.experience, 3000),
        references: str(data.references),
        message: str(data.message, 3000),
        submittedAt: new Date(),
    });
    return { success: true, id: String(rec._id) };
}

export type DonatorFormData = { name: string; address: string; mobile: string; donationType: string; amount: number | string; comment?: string; submittedAt?: string }

export async function appendDonationToSheet(data: DonatorFormData) {
    const conn = await connectMongoose();
    if (!conn) throw new Error('MONGO_URI not configured');
    // Only form fields; admin-side fields (contacted, …) can't be set from outside
    const str = (v: unknown, max = 1000) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
    const rec = await Donator.create({
        name: str(data.name, 200),
        address: str(data.address, 500),
        mobile: str(data.mobile, 50),
        donationType: str(data.donationType, 50),
        amount: Number(data.amount) || 0,
        comment: str(data.comment, 2000),
        submittedAt: new Date(),
    });
    return { success: true, id: String(rec._id) };
}

export async function listVolunteers() {
    const conn = await connectMongoose();
    if (!conn) return [];
    // not-contacted first, then most recent
    const rows = await Volunteer.find().sort({ contacted: 1, _id: -1 }).lean() as unknown as VolunteerDoc[];
    // latest note + note count per volunteer in one query
    const notes = await Note.aggregate([
        { $match: { kind: 'volunteer' } },
        { $sort: { createdAt: -1 } },
        { $group: { _id: '$refId', note: { $first: '$note' }, count: { $sum: 1 } } },
    ]) as { _id: string; note: string; count: number }[];
    const noteBy = new Map(notes.map(n => [n._id, n]));
    return rows.map(r => {
        const id = String(r._id);
        return {
            ...volunteerFields(r),
            note: noteBy.get(id)?.note ?? null,
            noteCount: noteBy.get(id)?.count ?? 0,
        };
    });
}

type VolunteerDoc = {
    _id: { toString(): string; getTimestamp?: () => Date };
    name?: string; email?: string; phone?: string; contacted?: boolean; age?: number;
    location?: string; profession?: string; skills?: string; availability?: string;
    experience?: string; references?: string; message?: string; submittedAt?: Date;
};

/** Volunteer as the admin panel sees it (old rows without submittedAt use the _id time). */
export function volunteerFields(r: VolunteerDoc) {
    return {
        id: String(r._id),
        name: r.name || '',
        email: r.email || '',
        phone: r.phone || '',
        contacted: !!r.contacted,
        age: r.age ?? null,
        location: r.location || '',
        profession: r.profession || '',
        skills: r.skills || '',
        availability: r.availability || '',
        experience: r.experience || '',
        references: r.references || '',
        message: r.message || '',
        submittedAt: r.submittedAt || r._id.getTimestamp?.() || null,
    };
}

export async function listDonators(period: 'monthly' | 'yearly') {
    const conn = await connectMongoose();
    if (!conn) return [];
    // sort so that not-contacted (false) come first, then most recent
    const rows = await Donator.find({ donationType: { $regex: new RegExp(period, 'i') } }).sort({ contacted: 1, _id: -1 }).lean();
    const list = await Promise.all(rows.map(async (r) => {
        const note = await Note.findOne({ kind: 'donator', refId: String(r._id) }).sort({ createdAt: -1 }).lean();
        const noteText = (note as { note?: string } | null)?.note ?? null;
        return { id: String(r._id), name: r.name || '', amount: r.amount || 0, phone: r.mobile || '', period, contacted: !!r.contacted, note: noteText };
    }));
    return list;
}
