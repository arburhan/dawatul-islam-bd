"use client";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { Search, Phone, ChevronRight, MapPin, Users, PenLine, MessageSquare, Clock, BadgeCheck } from "lucide-react";
import VolunteerDetailModal from "./VolunteerDetailModal";
import { callVolunteer, fmtDate, type Volunteer } from "./volunteer-utils";

type Filter = "all" | "todo" | "done";

type Props = {
    /** Volunteer id to open once the list loads (link in the "new volunteer" email) */
    openOnLoad?: string | null;
};

const VolunteersTable: React.FC<Props> = ({ openOnLoad }) => {
    const [vols, setVols] = useState<Volunteer[]>([]);
    const [loading, setLoading] = useState(true);
    const [query, setQuery] = useState("");
    const [filter, setFilter] = useState<Filter>("todo");
    const [openId, setOpenId] = useState<string | null>(null);

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- open the volunteer from the email link
        if (openOnLoad) setOpenId(openOnLoad);
    }, [openOnLoad]);

    const load = useCallback(async () => {
        try {
            const v = await fetch("/api/admin/list-volunteers", { cache: "no-store" }).then(r => r.json());
            setVols(Array.isArray(v.volunteers) ? v.volunteers : []);
        } catch {
            toast.error("Could not load volunteers");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- initial data load
        load();
    }, [load]);

    const counts = useMemo(() => ({
        all: vols.length,
        todo: vols.filter(v => v.status !== "approved").length,
        done: vols.filter(v => v.status === "approved").length,
    }), [vols]);

    const shown = useMemo(() => {
        const q = query.trim().toLowerCase();
        return vols.filter(v => {
            if (filter === "todo" && v.status === "approved") return false;
            if (filter === "done" && v.status !== "approved") return false;
            if (!q) return true;
            return [v.name, v.phone, v.email, v.location, v.skills, v.profession]
                .some(f => f.toLowerCase().includes(q));
        });
    }, [vols, query, filter]);


    const TABS: { key: Filter; label: string; icon: React.ElementType; tone: string }[] = [
        { key: "todo", label: "Waiting approval", icon: Clock, tone: "text-amber-700" },
        { key: "done", label: "Approved", icon: BadgeCheck, tone: "text-green-700" },
        { key: "all", label: "All", icon: Users, tone: "text-gray-700" },
    ];

    return (
        <div>
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-5">
                <div>
                    <h3 className="text-xl font-semibold text-gray-900">Volunteers</h3>
                    <p className="text-sm text-gray-500">People who filled the volunteer form. Approve them (they get an email), call, keep notes, allow blog writing.</p>
                </div>
            </div>

            {/* Status tabs with counts */}
            <div className="grid grid-cols-3 gap-2 sm:gap-3 mb-4">
                {TABS.map(({ key, label, icon: Icon, tone }) => (
                    <button
                        key={key}
                        onClick={() => setFilter(key)}
                        className={`text-left rounded-xl border px-3 py-3 sm:px-4 transition ${filter === key
                            ? "border-green-600 bg-green-50 ring-1 ring-green-600"
                            : "border-gray-200 bg-white hover:border-gray-300"}`}
                    >
                        <div className={`flex items-center gap-1.5 text-xs sm:text-sm font-medium ${tone}`}>
                            <Icon size={16} className="shrink-0" />
                            <span className="truncate">{label}</span>
                        </div>
                        <div className="text-2xl font-semibold text-gray-900 mt-1">{loading ? "–" : counts[key]}</div>
                    </button>
                ))}
            </div>

            {/* Search */}
            <div className="relative mb-4">
                <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                    value={query}
                    onChange={e => setQuery(e.target.value)}
                    placeholder="Search name, phone, email, location, skills…"
                    className="w-full pl-10 pr-3 py-2.5 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-green-600 focus:border-green-600"
                />
            </div>

            {loading ? (
                <div className="space-y-2">
                    {[0, 1, 2, 3].map(i => <div key={i} className="h-16 rounded-lg bg-gray-100 animate-pulse" />)}
                </div>
            ) : shown.length === 0 ? (
                <div className="text-center py-12 rounded-lg bg-gray-50 text-gray-500 text-sm">
                    {vols.length === 0 ? "No volunteers yet" : "Nobody matches this filter"}
                </div>
            ) : (
                <div className="rounded-xl border border-gray-200 divide-y divide-gray-100 overflow-hidden">
                    {shown.map(v => (
                        <div key={v.id} className="flex items-center gap-3 px-3 sm:px-4 py-3 hover:bg-gray-50">
                            <span className={`w-10 h-10 shrink-0 rounded-full flex items-center justify-center text-sm font-semibold uppercase ${v.status === "approved" ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800"}`}>
                                {(v.name || "?").charAt(0)}
                            </span>

                            <button onClick={() => setOpenId(v.id)} className="flex-1 min-w-0 text-left">
                                <div className="flex items-center gap-2 min-w-0">
                                    <span className="font-medium text-gray-900 truncate">{v.name || "—"}</span>
                                    {v.canWrite && (
                                        <span className="shrink-0 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-purple-100 text-purple-800 text-[11px] font-medium">
                                            <PenLine size={11} /> Writer
                                        </span>
                                    )}
                                </div>
                                <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-gray-500 mt-0.5">
                                    {v.location && <span className="inline-flex items-center gap-1"><MapPin size={12} />{v.location}</span>}
                                    {v.skills && <span className="truncate max-w-[16rem]">{v.skills}</span>}
                                    {v.noteCount > 0 && <span className="inline-flex items-center gap-1"><MessageSquare size={12} />{v.noteCount}</span>}
                                    <span className="hidden sm:inline">{fmtDate(v.submittedAt)}</span>
                                </div>
                            </button>

                            <span className="hidden md:flex shrink-0 flex-col items-end gap-0.5">
                                <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${v.status === "approved" ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800"}`}>
                                    {v.status === "approved" ? "Approved" : "Waiting approval"}
                                </span>
                                <span className={`text-[11px] ${v.contacted ? "text-green-700" : "text-gray-400"}`}>
                                    {v.contacted ? "Contacted" : "Not contacted yet"}
                                </span>
                            </span>

                            {v.phone && (
                                <button
                                    onClick={() => callVolunteer(v).then(() => setTimeout(load, 800))}
                                    className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-300 text-sm text-gray-700 hover:bg-white hover:border-green-600 hover:text-green-700"
                                    title={`Call ${v.phone}`}
                                >
                                    <Phone size={15} />
                                    <span className="hidden sm:inline">Call</span>
                                </button>
                            )}
                            <button
                                onClick={() => setOpenId(v.id)}
                                className="shrink-0 p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100"
                                aria-label="Open details"
                            >
                                <ChevronRight size={18} />
                            </button>
                        </div>
                    ))}
                </div>
            )}

            <VolunteerDetailModal
                id={openId}
                onClose={() => setOpenId(null)}
                onChanged={load}
            />
        </div>
    );
};

export default VolunteersTable;
