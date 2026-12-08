"use client";
import React, { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { useConfirm } from "./ui/useConfirm";

type Invite = {
    id: string;
    note: string;
    createdBy: string;
    createdAt: string;
    expiresAt: string;
    usedAt: string | null;
    usedByEmail: string | null;
    status: "active" | "used" | "revoked" | "expired";
};

const STATUS: Record<Invite["status"], { label: string; cls: string }> = {
    active: { label: "Active", cls: "bg-green-100 text-green-800" },
    used: { label: "Used", cls: "bg-blue-100 text-blue-800" },
    revoked: { label: "Revoked", cls: "bg-gray-200 text-gray-700" },
    expired: { label: "Expired", cls: "bg-amber-100 text-amber-800" },
};

const fmt = (d: string | null) => (d ? new Date(d).toLocaleString() : "");

const AdminInvites: React.FC = () => {
    const [invites, setInvites] = useState<Invite[]>([]);
    const { confirm, dialog } = useConfirm();
    const [loading, setLoading] = useState(true);
    const [note, setNote] = useState("");
    const [creating, setCreating] = useState(false);
    const [newLink, setNewLink] = useState<string | null>(null);

    const load = useCallback(async () => {
        try {
            const res = await fetch("/api/admin/invites", { cache: "no-store" });
            const data = await res.json();
            setInvites(Array.isArray(data.invites) ? data.invites : []);
        } catch {
            toast.error("Could not load invite links");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- initial data load
        load();
    }, [load]);

    const create = async () => {
        setCreating(true);
        try {
            const res = await fetch("/api/admin/invites", {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ note }),
            });
            const data = await res.json();
            if (!res.ok || !data.token) throw new Error(data.message || "failed");
            setNewLink(`${window.location.origin}/admin/register?invite=${data.token}`);
            setNote("");
            load();
        } catch {
            toast.error("Could not create invite link");
        } finally {
            setCreating(false);
        }
    };

    const copy = async (text: string) => {
        try {
            await navigator.clipboard.writeText(text);
            toast.success("Link copied");
        } catch {
            toast.error("Copy failed, select the link and copy it manually");
        }
    };

    const revoke = async (id: string) => {
        const ok = await confirm({
            title: "Revoke invite link?",
            message: "Nobody will be able to register with this link any more.",
            confirmLabel: "Revoke",
            tone: "danger",
        });
        if (!ok) return;
        const res = await fetch(`/api/admin/invites?id=${id}`, { method: "DELETE" });
        if (res.ok) toast.success("Link revoked");
        else toast.error("Could not revoke (already used or revoked?)");
        load();
    };

    return (
        <div className="space-y-6">
            {dialog}
            <div>
                <h3 className="text-xl font-semibold mb-1">Invite Links</h3>
                <p className="text-sm text-gray-500">
                    Create a one-time link to add a new admin. The link stops working after one person registers
                    with it (or after 7 days). The new person then appears under <strong>Requested Admin</strong>,
                    and an admin must approve them.
                </p>
            </div>

            <div className="p-4 bg-gray-50 rounded-lg border border-gray-200">
                <label className="block text-sm font-medium text-gray-700 mb-2" htmlFor="invite-note">
                    Who is this link for? (optional)
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                    <input
                        id="invite-note"
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        maxLength={100}
                        placeholder="e.g. Abdullah, Mirpur office"
                        className="flex-1 p-2 border border-gray-300 rounded-lg"
                    />
                    <button
                        onClick={create}
                        disabled={creating}
                        className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white rounded-lg font-medium"
                    >
                        {creating ? "Creating..." : "Create invite link"}
                    </button>
                </div>

                {newLink && (
                    <div className="mt-4 p-3 bg-green-50 border border-green-200 rounded-lg">
                        <p className="text-sm text-green-800 font-medium mb-2">
                            New link ready. Copy it now: for security it is shown only once.
                        </p>
                        <div className="flex flex-col sm:flex-row gap-2">
                            <input
                                readOnly
                                value={newLink}
                                onFocus={(e) => e.target.select()}
                                className="flex-1 p-2 border border-green-300 rounded-lg font-mono text-xs bg-white"
                            />
                            <button
                                onClick={() => copy(newLink)}
                                className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg font-medium"
                            >
                                Copy
                            </button>
                        </div>
                    </div>
                )}
            </div>

            <div className="space-y-3">
                {loading && <p className="text-gray-500">Loading...</p>}
                {!loading && invites.length === 0 && <p className="text-gray-500">No invite links yet</p>}
                {invites.map((i) => (
                    <div key={i.id} className="p-4 bg-gray-50 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                                <span className={`px-2 py-0.5 rounded text-xs font-medium ${STATUS[i.status].cls}`}>
                                    {STATUS[i.status].label}
                                </span>
                                <span className="font-semibold break-all">{i.note || "Invite link"}</span>
                            </div>
                            <div className="text-xs text-gray-500 mt-1">
                                Created by {i.createdBy} · {fmt(i.createdAt)}
                            </div>
                            <div className="text-xs text-gray-500">
                                {i.status === "used"
                                    ? `Used by ${i.usedByEmail} · ${fmt(i.usedAt)}`
                                    : `Expires ${fmt(i.expiresAt)}`}
                            </div>
                        </div>
                        {i.status === "active" && (
                            <button
                                onClick={() => revoke(i.id)}
                                className="px-3 py-1.5 text-sm border border-red-300 text-red-600 hover:bg-red-50 rounded-lg self-start sm:self-auto"
                            >
                                Revoke
                            </button>
                        )}
                    </div>
                ))}
            </div>
        </div>
    );
};

export default AdminInvites;
