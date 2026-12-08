"use client";
import React, { useCallback, useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import toast from "react-hot-toast";
import { useConfirm } from "./ui/useConfirm";

type Admin = { name: string; email: string; role?: string; invitedBy?: string };

const OtherAdmin: React.FC = () => {
    const { data: session } = useSession();
    const me = (session?.user?.email || "").toLowerCase();
    const [admins, setAdmins] = useState<Admin[]>([]);
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState<string | null>(null);
    const { confirm, dialog } = useConfirm();

    const load = useCallback(async () => {
        try {
            const res = await fetch("/api/admin/list-admins", { cache: "no-store" });
            const data = await res.json();
            const list: Admin[] = Array.isArray(data.admins) ? data.admins : [];
            setAdmins(list.filter(a => a.role === "admin"));
        } catch {
            toast.error("Could not load admins");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- initial data load
        load();
    }, [load]);

    const remove = async (a: Admin) => {
        const ok = await confirm({
            title: "Remove admin?",
            message: <><strong>{a.email}</strong> will lose admin access and be signed out of the admin panel.</>,
            confirmLabel: "Remove",
            tone: "danger",
        });
        if (!ok) return;
        setBusy(a.email);
        try {
            const res = await fetch("/api/admin/remove-admin", {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ email: a.email }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok || !data.success) throw new Error(data.message || "failed");
            toast.success("Admin removed");
            load();
        } catch (e) {
            toast.error(e instanceof Error ? e.message : "Could not remove admin");
        } finally {
            setBusy(null);
        }
    };

    return (
        <div>
            {dialog}
            <h3 className="text-xl font-semibold mb-4">Admins</h3>
            <div className="space-y-3">
                {loading && <p className="text-gray-500">Loading...</p>}
                {!loading && admins.length === 0 && <p className="text-gray-500">No admins</p>}
                {admins.map(a => {
                    const isMe = a.email.toLowerCase() === me;
                    return (
                        <div key={a.email} className="p-4 bg-gray-50 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="min-w-0">
                                <div className="font-semibold">
                                    {a.name || "—"} {isMe && <span className="ml-1 text-xs font-medium text-green-700">(you)</span>}
                                </div>
                                <div className="text-sm text-gray-500 break-all">{a.email}</div>
                                {a.invitedBy && <div className="text-xs text-gray-400 mt-1">Invited by {a.invitedBy}</div>}
                            </div>
                            {!isMe && (
                                <button
                                    onClick={() => remove(a)}
                                    disabled={busy === a.email}
                                    className="px-3 py-1.5 text-sm border border-red-300 text-red-600 hover:bg-red-50 disabled:opacity-50 rounded-lg self-start sm:self-auto"
                                >
                                    {busy === a.email ? "Removing..." : "Remove"}
                                </button>
                            )}
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

export default OtherAdmin;
