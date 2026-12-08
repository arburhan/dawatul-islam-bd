import mongoose from 'mongoose';

const { Schema } = mongoose;

export const AdminSchema = new Schema({
    name: String,
    email: { type: String, unique: true },
    role: { type: String, default: 'requested' },
    access: [String],
    requestedAt: { type: Date, default: Date.now },
    invitedBy: String, // email of the admin whose invite link was used
    // Legacy: role 'writer' docs (before writing became a Volunteer flag) are
    // turned into volunteers by migrateLegacyWriter() in db.ts
    grantedBy: String,
    volunteerId: String
});

// One-time admin invite links. Only a SHA-256 hash of the token is stored.
export const AdminInviteSchema = new Schema({
    tokenHash: { type: String, required: true, unique: true },
    note: String, // who it's for (optional label)
    createdBy: { type: String, required: true },
    createdAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, required: true },
    usedAt: Date,
    usedByEmail: String,
    revokedAt: Date
});

export const VolunteerSchema = new Schema({
    name: String,
    email: String,
    phone: String,
    contacted: { type: Boolean, default: false },
    age: Number,
    location: String,
    profession: String,
    skills: String,
    availability: String,
    experience: String,
    references: String,
    message: String,
    submittedAt: { type: Date, default: Date.now },
    // Admin approval of the application; missing = pending (older rows)
    status: { type: String, default: 'pending' }, // 'pending' | 'approved'
    approvedAt: Date,
    approvedBy: String,
    // Approved volunteers sign in at /admin/login (role 'volunteer').
    // canWrite: may write blog posts that an admin reviews before publishing
    canWrite: { type: Boolean, default: false },
    writeGrantedBy: String,
    writeGrantedAt: Date
});

export const DonatorSchema = new Schema({
    name: String,
    address: String,
    mobile: String,
    contacted: { type: Boolean, default: false },
    donationType: String,
    amount: Number,
    comment: String,
    submittedAt: { type: Date, default: Date.now }
});

export const NoteSchema = new Schema({
    kind: String,
    refId: String,
    note: String,
    author: String,
    createdAt: { type: Date, default: Date.now }
});

export const CallSchema = new Schema({
    kind: String,
    refId: String,
    phone: String,
    by: String,
    at: { type: Date, default: Date.now }
});

export const EventSchema = new Schema({
    title: { type: String, required: true },
    slug: { type: String, required: true, unique: true },
    // Previous slugs (e.g. old Bangla ones); detail page redirects them to `slug`
    oldSlugs: { type: [String], default: [], index: true },
    content: { type: String, required: true }, // Lexical editor JSON state
    excerpt: String,
    eventDate: Date,
    location: String,
    image: String, // Main event image URL
    published: { type: Boolean, default: false },
    createdBy: String, // Admin or writer email (lowercase for writers)
    // Volunteer-written posts: never published directly, an admin reviews them
    authorRole: { type: String, default: 'admin' }, // 'admin' | 'writer'
    authorName: String,
    reviewStatus: String, // writers only: 'draft' | 'pending' | 'approved' | 'rejected'
    reviewNote: String, // admin's note when sending a post back
    reviewedBy: String,
    submittedAt: Date,
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now }
});

// Fixed-window request counters for public endpoints (see src/lib/rate-limit.ts).
// MongoDB deletes each row once expiresAt passes (TTL index).
export const RateLimitSchema = new Schema({
    key: { type: String, required: true, unique: true },
    count: { type: Number, default: 0 },
    expiresAt: { type: Date, required: true }
});
RateLimitSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const Admin = mongoose.models.Admin || mongoose.model('Admin', AdminSchema);
export const Volunteer = mongoose.models.Volunteer || mongoose.model('Volunteer', VolunteerSchema);
export const Donator = mongoose.models.Donator || mongoose.model('Donator', DonatorSchema);
export const Note = mongoose.models.Note || mongoose.model('Note', NoteSchema);
export const Call = mongoose.models.Call || mongoose.model('Call', CallSchema);
export const AdminInvite = mongoose.models.AdminInvite || mongoose.model('AdminInvite', AdminInviteSchema);
export const RateLimit = mongoose.models.RateLimit || mongoose.model('RateLimit', RateLimitSchema);
export const Event = mongoose.models.Event || mongoose.model('Event', EventSchema);
