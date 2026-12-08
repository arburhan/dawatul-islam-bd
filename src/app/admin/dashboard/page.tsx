"use client";
import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useSession, signOut } from "next-auth/react";
import { useRouter } from "next/navigation";
import { Toaster } from 'react-hot-toast';
import AdminSidebar from "../components/AdminSidebar";
import RequestedAdmin from "../components/RequestedAdmin";
import OtherAdmin from "../components/OtherAdmin";
import AdminInvites from "../components/AdminInvites";
import VolunteersTable from "../components/VolunteersTable";
import DonatorsTable from "../components/DonatorsTable";
import EventsManager from "../components/EventsManager";
import WritersManager from "../components/WritersManager";
import EmailSettings from "../components/EmailSettings";

export default function DashboardPage() {
    const router = useRouter();
    const { data: session, status } = useSession();
    const [section, setSection] = useState<string>("requested");
    const [loading, setLoading] = useState(true);
    // Volunteer to open right away (?section=volunteers&volunteer=<id>, from the email link)
    const [focusVolunteer, setFocusVolunteer] = useState<string | null>(null);

    useEffect(() => {
        const q = new URLSearchParams(window.location.search);
        const s = q.get('section');
        // eslint-disable-next-line react-hooks/set-state-in-effect -- read the URL once on mount
        if (s) setSection(s);
        setFocusVolunteer(q.get('volunteer'));
    }, []);

    useEffect(() => {
        // ✅ Unauthenticated - login এ পাঠাবে
        if (status === 'unauthenticated') {
            router.push('/admin/login');
            return;
        }

        // ✅ যদি pending/requested role থাকে তাহলে pending page এ রিডাইরেক্ট করব
        if (status === 'authenticated') {
            const userRole = (session?.user as { role?: string })?.role;

            if (userRole === 'requested') {
                router.push('/admin/pending');
                return;
            }

            // 🤝 ভলান্টিয়ার নিজের প্যানেলে যাবে (একই লগইন, রোল ইমেইল থেকে)
            if (userRole === 'volunteer') {
                router.push('/admin/volunteer');
                return;
            }

            // ✅ Admin role থাকলে dashboard দেখাবে
            if (userRole === 'admin') {
                setLoading(false);
                return;
            }

            // ❌ Removed / unknown account: sign out instead of spinning forever
            signOut({ callbackUrl: '/admin/login' });
        }
    }, [status, router, session]);

    if (loading) {
        return (
            <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center bg-gray-50">
                <div className="text-center">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
                    <p className="text-gray-600">Dashboard লোড হচ্ছে...</p>
                </div>
            </div>
        );
    }

    // ✅ Role check - যদি pending/requested থাকে তাহলে pending page এ যাওয়ার মেসেজ
    const userRole = (session?.user as { role?: string })?.role;
    if (userRole === 'requested') {
        return (
            <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center bg-gradient-to-br from-amber-50 to-orange-50 p-6">
                <div className="w-full max-w-2xl bg-white rounded-2xl shadow-lg p-10 text-center">
                    <h1 className="text-3xl font-bold text-gray-800 mb-2">⏳ অনুমোদনের অপেক্ষায়</h1>
                    <p className="text-gray-600 mb-6">আপনার অ্যাডমিন অ্যাকাউন্ট এখনও অনুমোদনের জন্য অপেক্ষা করছে।</p>
                    <Link href="/admin/pending" className="px-6 py-3 bg-orange-600 hover:bg-orange-700 text-white rounded-lg font-medium inline-block">
                        অপেক্ষা পেজে যান →
                    </Link>
                </div>
            </div>
        );
    }

    return (
        <div className="max-w-7xl mx-auto px-4 lg:px-6 py-4 lg:py-6">
            <Toaster />
            <div className="grid grid-cols-1 lg:grid-cols-[240px_minmax(0,1fr)] gap-4 lg:gap-6 items-start">
                <aside className="lg:sticky lg:top-22">
                    <AdminSidebar current={section} onNavigate={(s: string) => { setSection(s); setFocusVolunteer(null); }} />
                </aside>
                <section className="min-w-0 bg-white rounded-xl border border-gray-200 p-4 sm:p-6">
                    {section === "requested" && <RequestedAdmin />}
                    {section === "other" && <OtherAdmin />}
                    {section === "invites" && <AdminInvites />}
                    {section === "events" && <EventsManager />}
                    {section === "writers" && <WritersManager />}
                    {section === "email" && <EmailSettings />}
                    {section === "volunteers" && <VolunteersTable openOnLoad={focusVolunteer} />}
                    {section === "monthly" && <DonatorsTable period="monthly" />}
                    {section === "yearly" && <DonatorsTable period="yearly" />}
                </section>
            </div>
        </div>
    );
}
