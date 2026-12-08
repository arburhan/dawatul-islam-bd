// Shared by VolunteersTable and VolunteerDetailModal

export type Volunteer = {
    id: string;
    name: string;
    email: string;
    phone: string;
    contacted: boolean;
    age: number | null;
    location: string;
    profession: string;
    skills: string;
    availability: string;
    experience: string;
    references: string;
    message: string;
    submittedAt: string | null;
    status: "pending" | "approved";
    approvedAt: string | null;
    approvedBy: string;
    /** May write blog posts (reviewed by an admin before publishing) */
    canWrite: boolean;
    note: string | null;
    noteCount: number;
};

export const fmtDate = (d?: string | null) =>
    d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—";

/** Log the call (marks contacted), then open the dialer. */
export async function callVolunteer(v: Pick<Volunteer, "id" | "phone">) {
    fetch("/api/admin/log-call", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ kind: "volunteer", refId: v.id, phone: v.phone }),
    }).catch(() => { });
    window.location.href = `tel:${v.phone}`;
}
