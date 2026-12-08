"use client";
import React, { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { useConfirm } from "./ui/useConfirm";

type ReqAdmin = { name: string; email: string; role?: string; invitedBy?: string };

const RequestedAdmin: React.FC = () => {
    const { confirm, dialog } = useConfirm();
    const [requested, setRequested] = useState<ReqAdmin[]>([]);
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState<string | null>(null);

    const load = useCallback(async () => {
        try {
            const res = await fetch("/api/admin/list-admins", { cache: "no-store" });
            const data = await res.json().catch(() => ({}));
            const list: ReqAdmin[] = Array.isArray(data.admins) ? data.admins : [];
            setRequested(list.filter(a => a.role === "requested"));
        } catch {
            toast.error("Could not load requests");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- initial data load
        load();
    }, [load]);

    const act = async (r: ReqAdmin, action: "approve" | "reject") => {
        const ok = await confirm(action === "approve"
            ? { title: "Approve admin?", message: <><strong>{r.email}</strong> will get full admin access and an email.</>, confirmLabel: "Approve" }
            : { title: "Reject request?", message: <>The request from <strong>{r.email}</strong> will be deleted.</>, confirmLabel: "Reject", tone: "danger" });
        if (!ok) return;

        setBusy(r.email);
        try {
            const res = await fetch(action === "approve" ? "/api/admin/approve-admin" : "/api/admin/remove-admin", {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ email: r.email }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok || data.success === false) throw new Error(data.message || "failed");
            toast.success(action === "approve" ? "Approved, an email was sent" : "Request rejected");
            load();
        } catch (e) {
            toast.error(e instanceof Error ? e.message : "Something went wrong");
        } finally {
            setBusy(null);
        }
    };

    return (
        <div>
            <h3 className="text-xl font-semibold mb-4">Requested Admins</h3>
            {dialog}
            <div className="space-y-3">
                {loading && <p className="text-gray-500">Loading...</p>}
                {!loading && requested.length === 0 && <p className="text-gray-500">No pending requests</p>}
                {requested.map(r => (
                    <div key={r.email} className="p-4 bg-gray-50 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="min-w-0">
                            <div className="font-semibold">{r.name || "—"}</div>
                            <div className="text-sm text-gray-500 break-all">{r.email}</div>
                            {r.invitedBy && <div className="text-xs text-gray-400 mt-1">Invited by {r.invitedBy}</div>}
                        </div>
                        <div className="flex items-center gap-2 self-start sm:self-auto">
                            <button
                                onClick={() => act(r, "reject")}
                                disabled={busy === r.email}
                                className="px-3 py-1.5 text-sm border border-gray-300 text-gray-700 hover:bg-gray-100 disabled:opacity-50 rounded-lg"
                            >
                                Reject
                            </button>
                            <button
                                onClick={() => act(r, "approve")}
                                disabled={busy === r.email}
                                className="px-4 py-1.5 text-sm bg-green-700 hover:bg-green-800 disabled:opacity-50 text-white rounded-lg font-medium"
                            >
                                {busy === r.email ? "Working..." : "Approve"}
                            </button>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};

export default RequestedAdmin;
