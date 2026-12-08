"use client";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useConfirm } from "./ui/useConfirm";

type Writer = { name: string; email: string; grantedBy: string; grantedAt?: string; pending: number; approved: number };
type Volunteer = { id: string; name: string; email?: string; phone?: string };

// Volunteers an admin allowed to write blog posts. Their posts are never
// published directly: they show up under Events → "রিভিউর অপেক্ষায়".
const WritersManager: React.FC = () => {
    const [writers, setWriters] = useState<Writer[]>([]);
    const [volunteers, setVolunteers] = useState<Volunteer[]>([]);
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState<string | null>(null);
    const [volunteerId, setVolunteerId] = useState("");
    const [email, setEmail] = useState("");
    const [name, setName] = useState("");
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

    // Volunteers with an email who are not writers yet
    const candidates = useMemo(() => {
        const taken = new Set(writers.map(w => w.email.toLowerCase()));
        return volunteers.filter(v => v.email && !taken.has(v.email.toLowerCase()));
    }, [volunteers, writers]);

    const grant = async (body: Record<string, string>) => {
        setBusy("grant");
        try {
            const res = await fetch("/api/admin/writers", {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify(body),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok || !data.success) throw new Error(data.message || "failed");
            toast.success(data.already ? "Already a writer" : "Permission given — they got an email");
            setVolunteerId("");
            setEmail("");
            setName("");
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
            message: <><strong>{w.name || w.email}</strong> will be signed out and can no longer write. Their posts stay.</>,
            confirmLabel: "Remove permission",
            tone: "danger",
        });
        if (!ok) return;
        setBusy(w.email);
        try {
            const res = await fetch(`/api/admin/writers?email=${encodeURIComponent(w.email)}`, { method: "DELETE" });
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
                Volunteers who may write blog posts. Their posts wait for admin review under Events before they are published.
            </p>

            <div className="grid gap-4 md:grid-cols-2 mb-8">
                <div className="p-4 rounded-lg border border-gray-200">
                    <p className="font-medium mb-2">From volunteer list</p>
                    <select
                        value={volunteerId}
                        onChange={e => setVolunteerId(e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg mb-3"
                    >
                        <option value="">Select a volunteer…</option>
                        {candidates.map(v => (
                            <option key={v.id} value={v.id}>{v.name} — {v.email}</option>
                        ))}
                    </select>
                    {!loading && candidates.length === 0 && (
                        <p className="text-xs text-gray-500 mb-3">No volunteer with an email left to add.</p>
                    )}
                    <button
                        onClick={() => grant({ volunteerId })}
                        disabled={!volunteerId || busy === "grant"}
                        className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg text-sm font-medium disabled:opacity-50"
                    >
                        Give permission
                    </button>
                </div>

                <div className="p-4 rounded-lg border border-gray-200">
                    <p className="font-medium mb-2">By email</p>
                    <input
                        value={name}
                        onChange={e => setName(e.target.value)}
                        placeholder="Name"
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg mb-2"
                    />
                    <input
                        value={email}
                        onChange={e => setEmail(e.target.value)}
                        placeholder="email@example.com"
                        type="email"
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg mb-3"
                    />
                    <button
                        onClick={() => grant({ email, name })}
                        disabled={!email || busy === "grant"}
                        className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg text-sm font-medium disabled:opacity-50"
                    >
                        Give permission
                    </button>
                </div>
            </div>

            <div className="space-y-3">
                {loading && <p className="text-gray-500">Loading...</p>}
                {!loading && writers.length === 0 && <p className="text-gray-500">No writers yet</p>}
                {writers.map(w => (
                    <div key={w.email} className="p-4 bg-gray-50 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3">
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
                            disabled={busy === w.email}
                            className="px-3 py-1.5 text-sm border border-red-300 text-red-600 hover:bg-red-50 disabled:opacity-50 rounded-lg self-start sm:self-auto"
                        >
                            {busy === w.email ? "Removing..." : "Remove permission"}
                        </button>
                    </div>
                ))}
            </div>
        </div>
    );
};

export default WritersManager;
