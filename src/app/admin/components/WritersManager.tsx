"use client";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useConfirm } from "./ui/useConfirm";
import type { Volunteer } from "./volunteer-utils";

type Writer = { id: string; name: string; email: string; grantedBy: string; grantedAt?: string; pending: number; approved: number };

// Approved volunteers an admin allowed to write blog posts (Volunteer.canWrite).
// Their posts are never published directly: they show up under Events → "রিভিউর অপেক্ষায়".
const WritersManager: React.FC = () => {
    const [writers, setWriters] = useState<Writer[]>([]);
    const [volunteers, setVolunteers] = useState<Volunteer[]>([]);
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState<string | null>(null);
    const [volunteerId, setVolunteerId] = useState("");
    const { confirm, dialog } = useConfirm();

    const load = useCallback(async () => {
        try {
            const [w, v] = await Promise.all([
                fetch("/api/admin/writers", { cache: "no-store" }).then(r => r.json()),
                fetch("/api/admin/list-volunteers", { cache: "no-store" }).then(r => r.json()),
            ]);
            setWriters(Array.isArray(w.writers) ? w.writers : []);
            setVolunteers(Array.isArray(v.volunteers) ? v.volunteers : []);
        } catch {
            toast.error("Could not load writers");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- initial data load
        load();
    }, [load]);

    // Approved volunteers with an email who can't write yet
    const candidates = useMemo(
        () => volunteers.filter(v => v.status === "approved" && v.email && !v.canWrite),
        [volunteers]
    );
    const waitingApproval = useMemo(() => volunteers.filter(v => v.status !== "approved").length, [volunteers]);

    const grant = async () => {
        const v = candidates.find(c => c.id === volunteerId);
        if (!v) return;
        const ok = await confirm({
            title: "Allow blog writing?",
            message: <><strong>{v.name}</strong> will see &quot;আমার লেখা&quot; after signing in with <strong>{v.email}</strong>. Posts are published only after an admin reviews them. They will get an email.</>,
            confirmLabel: "Allow",
        });
        if (!ok) return;
        setBusy("grant");
        try {
            const res = await fetch("/api/admin/writers", {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ volunteerId }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok || !data.success) throw new Error(data.message || "failed");
            toast.success(data.already ? "Already a writer" : "Permission given — they got an email");
            setVolunteerId("");
            load();
        } catch (e) {
            toast.error(e instanceof Error ? e.message : "Could not give permission");
        } finally {
            setBusy(null);
        }
    };

    const revoke = async (w: Writer) => {
        const ok = await confirm({
            title: "Remove writing permission?",
            message: <><strong>{w.name || w.email}</strong> can still sign in as a volunteer but can no longer write. Their posts stay.</>,
            confirmLabel: "Remove permission",
            tone: "danger",
        });
        if (!ok) return;
        setBusy(w.id);
        try {
            const res = await fetch(`/api/admin/writers?id=${encodeURIComponent(w.id)}`, { method: "DELETE" });
            const data = await res.json().catch(() => ({}));
            if (!res.ok || !data.success) throw new Error(data.message || "failed");
            toast.success("Permission removed");
            load();
        } catch (e) {
            toast.error(e instanceof Error ? e.message : "Could not remove permission");
        } finally {
            setBusy(null);
        }
    };

    return (
        <div>
            {dialog}
            <h3 className="text-xl font-semibold mb-1">Writers</h3>
            <p className="text-sm text-gray-500 mb-6">
                Approved volunteers who may write blog posts. They sign in at the same login page; their posts wait
                for admin review under Events before they are published.
            </p>

            <div className="p-4 rounded-lg border border-gray-200 mb-8">
                <p className="font-medium mb-2">Give permission to an approved volunteer</p>
                <div className="flex flex-col sm:flex-row gap-2">
                    <select
                        value={volunteerId}
                        onChange={e => setVolunteerId(e.target.value)}
                        className="flex-1 min-w-0 px-3 py-2 border border-gray-300 rounded-lg"
                    >
                        <option value="">Select a volunteer…</option>
                        {candidates.map(v => (
                            <option key={v.id} value={v.id}>{v.name} — {v.email}</option>
                        ))}
                    </select>
                    <button
                        onClick={grant}
                        disabled={!volunteerId || busy === "grant"}
                        className="px-4 py-2 bg-green-700 hover:bg-green-800 text-white rounded-lg text-sm font-medium disabled:opacity-50"
                    >
                        Give permission
                    </button>
                </div>
                {!loading && (
                    <p className="text-xs text-gray-500 mt-2">
                        {candidates.length === 0 && "No approved volunteer left to add. "}
                        {waitingApproval > 0 && `${waitingApproval} volunteer(s) are waiting for approval under Volunteers.`}
                    </p>
                )}
            </div>

            <div className="space-y-3">
                {loading && <p className="text-gray-500">Loading...</p>}
                {!loading && writers.length === 0 && <p className="text-gray-500">No writers yet</p>}
                {writers.map(w => (
                    <div key={w.id} className="p-4 bg-gray-50 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="min-w-0">
                            <div className="font-semibold">{w.name || "—"}</div>
                            <div className="text-sm text-gray-500 break-all">{w.email}</div>
                            <div className="text-xs text-gray-400 mt-1">
                                {w.approved} published · {w.pending} waiting for review
                                {w.grantedBy && <> · allowed by {w.grantedBy}</>}
                            </div>
                        </div>
                        <button
                            onClick={() => revoke(w)}
                            disabled={busy === w.id}
                            className="px-3 py-1.5 text-sm border border-red-300 text-red-600 hover:bg-red-50 disabled:opacity-50 rounded-lg self-start sm:self-auto"
                        >
                            {busy === w.id ? "Removing..." : "Remove permission"}
                        </button>
                    </div>
                ))}
            </div>
        </div>
    );
};

export default WritersManager;
