"use client";
import React, { useCallback, useEffect, useState } from "react";
import { useSession, signOut } from "next-auth/react";
import { useRouter } from "next/navigation";
import toast, { Toaster } from "react-hot-toast";
import { Plus, Edit2, Trash2, Eye, BadgeCheck, PenLine } from "lucide-react";
import EventForm from "../components/EventForm";
import { useConfirm } from "../components/ui/useConfirm";

type Post = {
    _id: string;
    title: string;
    slug: string;
    published: boolean;
    reviewStatus?: string;
    reviewNote?: string;
    updatedAt?: string;
};

const STATUS: Record<string, { label: string; cls: string }> = {
    draft: { label: "ড্রাফট", cls: "bg-gray-100 text-gray-700" },
    pending: { label: "রিভিউর অপেক্ষায়", cls: "bg-purple-100 text-purple-800" },
    approved: { label: "প্রকাশিত", cls: "bg-green-100 text-green-800" },
    rejected: { label: "সংশোধন দরকার", cls: "bg-red-100 text-red-800" },
};

type Me = {
    name: string; email: string; phone: string; location: string; profession: string;
    skills: string; availability: string; approvedAt: string | null; canWrite: boolean;
};

// Approved volunteer's panel (same login as admins; role 'volunteer').
// With writing permission: own posts — write, save drafts, submit for review.
// Published posts are locked; only an admin can change them.
export default function VolunteerPanelPage() {
    const router = useRouter();
    const { data: session, status } = useSession();
    const role = (session?.user as { role?: string })?.role;
    const [me, setMe] = useState<Me | null>(null);
    const [posts, setPosts] = useState<Post[]>([]);
    const [loading, setLoading] = useState(true);
    const [editing, setEditing] = useState<unknown | null>(null);
    const [showForm, setShowForm] = useState(false);
    const { confirm, dialog } = useConfirm();

    const load = useCallback(async () => {
        try {
            const meRes = await fetch("/api/volunteer/me", { cache: "no-store" });
            if (meRes.status === 401 || meRes.status === 403) {
                signOut({ callbackUrl: "/admin/login" });
                return;
            }
            const meData = await meRes.json();
            setMe(meData.volunteer);
            if (meData.volunteer?.canWrite) {
                const data = await fetch("/api/writer/posts", { cache: "no-store" }).then(r => r.json());
                setPosts(Array.isArray(data.posts) ? data.posts : []);
            }
        } catch {
            toast.error("তথ্য লোড করা যায়নি");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        if (status === "unauthenticated") {
            router.push("/admin/login");
            return;
        }
        if (status !== "authenticated") return;
        if (role !== "volunteer") {
            router.push("/admin/dashboard");
            return;
        }
        // eslint-disable-next-line react-hooks/set-state-in-effect -- initial data load
        load();
    }, [status, role, router, load]);

    const openEditor = async (id: string) => {
        const res = await fetch(`/api/writer/posts/${id}`, { cache: "no-store" });
        const data = await res.json().catch(() => ({}));
        if (!data.success) {
            toast.error(data.error || "লেখা খোলা যায়নি");
            return;
        }
        setEditing(data.post);
        setShowForm(true);
    };

    const remove = async (p: Post) => {
        const ok = await confirm({
            title: "লেখা মুছে ফেলবেন?",
            message: <><strong>{p.title}</strong> স্থায়ীভাবে মুছে যাবে।</>,
            confirmLabel: "মুছে ফেলুন",
            cancelLabel: "বাতিল",
            tone: "danger",
        });
        if (!ok) return;
        const res = await fetch(`/api/writer/posts/${p._id}`, { method: "DELETE" });
        const data = await res.json().catch(() => ({}));
        if (data.success) {
            toast.success("মুছে ফেলা হয়েছে");
            load();
        } else {
            toast.error(data.error || "মুছতে সমস্যা হয়েছে");
        }
    };

    if (status !== "authenticated" || role !== "volunteer" || loading || !me) {
        return (
            <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center bg-gray-50">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-green-700"></div>
            </div>
        );
    }

    return (
        <div className="max-w-5xl mx-auto px-4 lg:px-6 py-6">
            <Toaster />
            {dialog}
            {!showForm && (
                <section className="bg-white rounded-xl border border-gray-200 p-4 sm:p-6 mb-6">
                    <div className="flex items-center gap-4">
                        <span className="w-14 h-14 shrink-0 rounded-full bg-green-100 text-green-800 text-xl font-semibold flex items-center justify-center uppercase">
                            {(me.name || me.email).charAt(0)}
                        </span>
                        <div className="min-w-0">
                            <h1 className="text-xl font-bold text-gray-900 leading-tight">আসসালামু আলাইকুম, {me.name || "ভলান্টিয়ার"}</h1>
                            <p className="text-sm text-gray-500 break-all">{me.email}</p>
                            <div className="flex flex-wrap gap-2 mt-2">
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-green-100 text-green-800 text-xs font-medium">
                                    <BadgeCheck size={13} /> অনুমোদিত ভলান্টিয়ার
                                    {me.approvedAt && <> · {new Date(me.approvedAt).toLocaleDateString("bn-BD")}</>}
                                </span>
                                {me.canWrite && (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 text-xs font-medium">
                                        <PenLine size={13} /> ব্লগ লেখক
                                    </span>
                                )}
                            </div>
                        </div>
                    </div>
                    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 mt-5 text-sm">
                        {([["ফোন", me.phone], ["এলাকা", me.location], ["পেশা", me.profession], ["সময়", me.availability], ["দক্ষতা", me.skills]] as const)
                            .filter(([, val]) => val)
                            .map(([label, val]) => (
                                <div key={label}>
                                    <dt className="text-xs text-gray-400">{label}</dt>
                                    <dd className="text-gray-800 break-words">{val}</dd>
                                </div>
                            ))}
                    </dl>
                </section>
            )}

            {!me.canWrite ? (
                <section className="bg-white rounded-xl border border-gray-200 p-6 text-center">
                    <PenLine size={28} className="mx-auto text-gray-300 mb-2" />
                    <h2 className="font-semibold text-gray-800 leading-tight">ব্লগ লেখা</h2>
                    <p className="text-sm text-gray-500 mt-1">
                        এখনো আপনার ব্লগ লেখার অনুমতি নেই। অ্যাডমিন অনুমতি দিলে এখানে লিখতে পারবেন, আর ইমেইলে জানানো হবে।
                    </p>
                </section>
            ) : (
            <section className="bg-white rounded-xl border border-gray-200 p-4 sm:p-6">
                {showForm ? (
                    <EventForm
                        mode="writer"
                        event={editing}
                        onClose={() => {
                            setShowForm(false);
                            setEditing(null);
                            load();
                        }}
                    />
                ) : (
                    <>
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
                            <div>
                                <h2 className="text-2xl font-bold text-gray-800 leading-tight">আমার লেখা</h2>
                                <p className="text-gray-600 text-sm mt-1">
                                    লেখা জমা দিলে অ্যাডমিন রিভিউ করে প্রকাশ করবেন। প্রকাশের পর শুধু অ্যাডমিন পরিবর্তন করতে পারেন।
                                </p>
                            </div>
                            <button
                                onClick={() => { setEditing(null); setShowForm(true); }}
                                className="flex items-center gap-2 px-4 py-2 bg-green-700 hover:bg-green-800 text-white rounded-lg font-medium self-start"
                            >
                                <Plus size={20} />
                                নতুন লেখা
                            </button>
                        </div>

                        {posts.length === 0 ? (
                            <div className="text-center py-12 bg-gray-50 rounded-lg text-gray-500">
                                এখনও কোনো লেখা নেই
                            </div>
                        ) : (
                            <div className="space-y-3">
                                {posts.map(p => {
                                    const st = STATUS[p.reviewStatus || "draft"] || STATUS.draft;
                                    return (
                                        <div key={p._id} className="p-4 rounded-lg border border-gray-200">
                                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                                <div className="min-w-0">
                                                    <div className="font-medium text-gray-900">{p.title}</div>
                                                    <div className="flex items-center gap-2 mt-1 text-xs text-gray-500">
                                                        <span className={`px-2 py-0.5 rounded-full font-medium ${st.cls}`}>{st.label}</span>
                                                        {p.updatedAt && new Date(p.updatedAt).toLocaleDateString("bn-BD")}
                                                    </div>
                                                </div>
                                                <div className="flex gap-2 shrink-0">
                                                    {p.published ? (
                                                        <a
                                                            href={`/bn/events/${p.slug}`}
                                                            target="_blank"
                                                            rel="noreferrer"
                                                            className="flex items-center gap-1 px-3 py-1.5 text-sm text-green-700 hover:bg-green-50 rounded-lg"
                                                        >
                                                            <Eye size={16} /> দেখুন
                                                        </a>
                                                    ) : (
                                                        <>
                                                            <button
                                                                onClick={() => openEditor(p._id)}
                                                                className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg"
                                                                title="সম্পাদনা করুন"
                                                            >
                                                                <Edit2 size={16} />
                                                            </button>
                                                            <button
                                                                onClick={() => remove(p)}
                                                                className="p-2 text-red-600 hover:bg-red-50 rounded-lg"
                                                                title="মুছে ফেলুন"
                                                            >
                                                                <Trash2 size={16} />
                                                            </button>
                                                        </>
                                                    )}
                                                </div>
                                            </div>
                                            {p.reviewStatus === "rejected" && p.reviewNote && (
                                                <p className="mt-3 text-sm text-red-800 bg-red-50 rounded px-3 py-2">
                                                    <strong>অ্যাডমিনের মন্তব্য:</strong> {p.reviewNote}
                                                </p>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </>
                )}
            </section>
            )}
        </div>
    );
}
