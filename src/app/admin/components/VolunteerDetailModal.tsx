"use client";
import React, { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Phone, Mail, PenLine, Trash2, Check, RotateCcw, BadgeCheck, Ban } from "lucide-react";
import Modal from "./ui/Modal";
import { useConfirm } from "./ui/useConfirm";
import { callVolunteer, fmtDate, type Volunteer } from "./volunteer-utils";

type Detail = {
    volunteer: Omit<Volunteer, "note" | "noteCount">;
    notes: { id: string; note: string; author: string; createdAt: string }[];
    calls: { id: string; by: string; at: string }[];
};

type Props = {
    /** Volunteer to show; null = closed */
    id: string | null;
    onClose: () => void;
    /** Called after anything changed, so the list reloads */
    onChanged: () => void;
};

const Field: React.FC<{ label: string; value?: React.ReactNode; wide?: boolean }> = ({ label, value, wide }) =>
    value ? (
        <div className={wide ? "sm:col-span-2" : ""}>
            <dt className="text-xs font-medium uppercase tracking-wide text-gray-400">{label}</dt>
            <dd className="text-sm text-gray-800 mt-0.5 whitespace-pre-line break-words">{value}</dd>
        </div>
    ) : null;

export default function VolunteerDetailModal({ id, onClose, onChanged }: Props) {
    const [data, setData] = useState<Detail | null>(null);
    const [note, setNote] = useState("");
    const [busy, setBusy] = useState<string | null>(null);
    const { confirm, dialog } = useConfirm();

    const load = useCallback(async (vid: string) => {
        try {
            const res = await fetch(`/api/admin/volunteers/${vid}`, { cache: "no-store" });
            const json = await res.json();
            if (!json.success) throw new Error(json.message);
            setData(json);
        } catch {
            toast.error("Could not load volunteer");
            onClose();
        }
    }, [onClose]);

    useEffect(() => {
        if (!id) return;
        // eslint-disable-next-line react-hooks/set-state-in-effect -- reset when another volunteer opens
        setData(null);
        setNote("");
        load(id);
    }, [id, load]);

    const run = async (key: string, fn: () => Promise<Response>, ok: string) => {
        setBusy(key);
        try {
            const res = await fn();
            const json = await res.json().catch(() => ({}));
            if (!res.ok || json.success === false) throw new Error(json.message || "failed");
            toast.success(ok);
            onChanged();
            return true;
        } catch (e) {
            toast.error(e instanceof Error ? e.message : "Something went wrong");
            return false;
        } finally {
            setBusy(null);
        }
    };

    const v = data?.volunteer;
    const writer = !!v?.canWrite;

    const saveNote = async () => {
        if (!v || !note.trim()) return;
        const done = await run("note", () => fetch("/api/admin/add-note", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ kind: "volunteer", refId: v.id, note }),
        }), "Note saved");
        if (done) { setNote(""); load(v.id); }
    };

    const setContacted = async (contacted: boolean) => {
        if (!v) return;
        const done = await run("contacted", () => fetch(`/api/admin/volunteers/${v.id}`, {
            method: "PATCH",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ contacted }),
        }), contacted ? "Marked as contacted" : "Marked as not contacted");
        if (done) load(v.id);
    };

    const approve = async () => {
        if (!v) return;
        const ok = await confirm({
            title: "Approve volunteer?",
            message: v.email
                ? <><strong>{v.name}</strong> will get an email at <strong>{v.email}</strong> saying the application is approved. From then on they can sign in at the same login page as a volunteer.</>
                : <><strong>{v.name}</strong> has no email, so no email will be sent.</>,
            confirmLabel: "Approve",
        });
        if (!ok) return;
        const done = await run("approve", () => fetch(`/api/admin/volunteers/${v.id}`, {
            method: "PATCH",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ approve: true }),
        }), v.email ? "Approved — email sent" : "Approved");
        if (done) load(v.id);
    };

    const unapprove = async () => {
        if (!v) return;
        const ok = await confirm({
            title: "Cancel approval?",
            message: <><strong>{v.name}</strong> goes back to &quot;Waiting approval&quot; and can no longer sign in.{v.canWrite && " Their writing permission is removed too."} Their posts stay. No email is sent.</>,
            confirmLabel: "Cancel approval",
            cancelLabel: "Keep approved",
            tone: "danger",
        });
        if (!ok) return;
        const done = await run("approve", () => fetch(`/api/admin/volunteers/${v.id}`, {
            method: "PATCH",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ approve: false }),
        }), "Approval cancelled");
        if (done) load(v.id);
    };

    const removeWriting = async () => {
        if (!v) return;
        const ok = await confirm({
            title: "Remove writing permission?",
            message: <><strong>{v.name}</strong> can still sign in as a volunteer but can no longer write. Their posts stay.</>,
            confirmLabel: "Remove permission",
            tone: "danger",
        });
        if (!ok) return;
        if (await run("writer", () => fetch(`/api/admin/writers?id=${v.id}`, { method: "DELETE" }), "Writing permission removed")) load(v.id);
    };

    const allowWriting = async () => {
        if (!v) return;
        const ok = await confirm({
            title: "Allow blog writing?",
            message: <><strong>{v.name}</strong> will see &quot;আমার লেখা&quot; after signing in with <strong>{v.email}</strong>. Posts are published only after an admin reviews them. They will get an email.</>,
            confirmLabel: "Allow",
        });
        if (!ok) return;
        if (await run("writer", () => fetch("/api/admin/writers", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ volunteerId: v.id }),
        }), "Writing permission given")) load(v.id);
    };

    const remove = async () => {
        if (!v) return;
        const ok = await confirm({
            title: "Delete volunteer?",
            message: <><strong>{v.name}</strong>, their notes and call history will be deleted for good.{" "}They will no longer be able to sign in. Their blog posts stay.</>,
            confirmLabel: "Delete",
            tone: "danger",
        });
        if (!ok) return;
        if (await run("delete", () => fetch(`/api/admin/volunteers/${v.id}`, { method: "DELETE" }), "Volunteer deleted")) {
            onClose();
        }
    };

    return (
        <>
            <Modal
                open={!!id}
                onClose={onClose}
                size="lg"
                dismissible={!busy}
                title={v ? (
                    <span className="flex flex-wrap items-center gap-2">
                        {v.name || "—"}
                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${v.status === "approved" ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800"}`}>
                            {v.status === "approved" ? "Approved" : "Waiting approval"}
                        </span>
                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${v.contacted ? "bg-sky-100 text-sky-800" : "bg-gray-100 text-gray-600"}`}>
                            {v.contacted ? "Contacted" : "Not contacted"}
                        </span>
                        {writer && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 text-xs font-medium">
                                <PenLine size={12} /> Writer
                            </span>
                        )}
                    </span>
                ) : "Loading…"}
                subtitle={v ? <>
                    Submitted {fmtDate(v.submittedAt)}
                    {v.status === "approved" && <> · approved {fmtDate(v.approvedAt)}{v.approvedBy && <> by {v.approvedBy}</>}</>}
                </> : undefined}
                footer={v && (
                    <>
                        <button
                            onClick={remove}
                            disabled={!!busy}
                            className="mr-auto inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 rounded-lg disabled:opacity-50"
                        >
                            <Trash2 size={16} /> Delete
                        </button>
                        {v.status === "approved" && v.email && (
                            <button
                                onClick={writer ? removeWriting : allowWriting}
                                disabled={!!busy}
                                className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-purple-700 border border-purple-200 hover:bg-purple-50 rounded-lg disabled:opacity-50"
                            >
                                <PenLine size={16} /> {writer ? "Remove writing permission" : "Allow blog writing"}
                            </button>
                        )}
                        <button
                            onClick={() => setContacted(!v.contacted)}
                            disabled={!!busy}
                            className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium rounded-lg disabled:opacity-50 text-gray-700 border border-gray-300 bg-white hover:bg-gray-50"
                        >
                            {v.contacted ? <><RotateCcw size={16} /> Mark not contacted</> : <><Check size={16} /> Mark contacted</>}
                        </button>
                        {v.status === "approved" && (
                            <button
                                onClick={unapprove}
                                disabled={!!busy}
                                className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium rounded-lg disabled:opacity-50 text-red-700 border border-red-200 bg-white hover:bg-red-50"
                            >
                                <Ban size={16} /> {busy === "approve" ? "Cancelling…" : "Cancel approval"}
                            </button>
                        )}
                        {v.status !== "approved" && (
                            <button
                                onClick={approve}
                                disabled={!!busy}
                                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg disabled:opacity-50 text-white bg-green-700 hover:bg-green-800"
                            >
                                <BadgeCheck size={16} /> {busy === "approve" ? "Approving…" : "Approve"}
                            </button>
                        )}
                    </>
                )}
            >
                {!v ? (
                    <div className="space-y-3">
                        {[0, 1, 2].map(i => <div key={i} className="h-10 rounded bg-gray-100 animate-pulse" />)}
                    </div>
                ) : (
                    <div className="space-y-6">
                        {/* Contact */}
                        <div className="flex flex-wrap gap-2">
                            {v.phone && (
                                <button
                                    onClick={() => callVolunteer(v).then(() => setTimeout(() => { load(v.id); onChanged(); }, 800))}
                                    className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-green-50 text-green-800 text-sm font-medium hover:bg-green-100"
                                >
                                    <Phone size={16} /> {v.phone}
                                </button>
                            )}
                            {v.email && (
                                <a
                                    href={`mailto:${v.email}`}
                                    className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-gray-100 text-gray-800 text-sm hover:bg-gray-200 break-all"
                                >
                                    <Mail size={16} className="shrink-0" /> {v.email}
                                </a>
                            )}
                        </div>

                        {/* Form answers */}
                        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
                            <Field label="Location" value={v.location} />
                            <Field label="Age" value={v.age ?? undefined} />
                            <Field label="Profession" value={v.profession} />
                            <Field label="Availability" value={v.availability} />
                            <Field label="Skills" value={v.skills} wide />
                            <Field label="Experience" value={v.experience} wide />
                            <Field label="References" value={v.references} wide />
                            <Field label="Message" value={v.message} wide />
                        </dl>

                        {/* Notes */}
                        <section>
                            <h4 className="text-sm font-semibold text-gray-900 mb-2">Notes</h4>
                            <div className="flex flex-col sm:flex-row gap-2">
                                <textarea
                                    value={note}
                                    onChange={e => setNote(e.target.value)}
                                    rows={2}
                                    placeholder="Add a note (what you talked about, next step…)"
                                    className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-green-600 focus:border-green-600"
                                />
                                <button
                                    onClick={saveNote}
                                    disabled={!note.trim() || busy === "note"}
                                    className="sm:self-end px-4 py-2 text-sm font-medium text-white bg-green-700 hover:bg-green-800 rounded-lg disabled:opacity-50"
                                >
                                    {busy === "note" ? "Saving…" : "Save note"}
                                </button>
                            </div>
                            {data.notes.length > 0 && (
                                <ul className="mt-3 space-y-2">
                                    {data.notes.map(n => (
                                        <li key={n.id} className="rounded-lg bg-gray-50 px-3 py-2">
                                            <p className="text-sm text-gray-800 whitespace-pre-line break-words">{n.note}</p>
                                            <p className="text-xs text-gray-400 mt-1">{n.author} · {fmtDate(n.createdAt)}</p>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </section>

                        {/* Calls */}
                        {data.calls.length > 0 && (
                            <section>
                                <h4 className="text-sm font-semibold text-gray-900 mb-2">Call history</h4>
                                <ul className="text-sm text-gray-600 space-y-1">
                                    {data.calls.map(c => (
                                        <li key={c.id} className="flex items-center gap-2">
                                            <Phone size={13} className="text-gray-400" />
                                            {fmtDate(c.at)} {c.by && <span className="text-gray-400">· {c.by}</span>}
                                        </li>
                                    ))}
                                </ul>
                            </section>
                        )}
                    </div>
                )}
            </Modal>
            {dialog}
        </>
    );
}
