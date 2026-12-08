"use client";
import React from "react";
import Link from "next/link";
import Image from "next/image";
import { useSession, signOut } from "next-auth/react";
import { LogOut, ExternalLink } from "lucide-react";
import DIBLogo from "../../../public/images/DIBLogo.png";

// One top bar for every admin page: brand on the left; signed-in user,
// "View site" and Logout on the right.
export default function AdminHeader() {
    const { data: session, status } = useSession();
    const user = session?.user;

    return (
        <header className="sticky top-0 z-40 h-16 bg-white border-b border-gray-200">
            <div className="max-w-7xl mx-auto h-full px-4 lg:px-6 flex items-center justify-between gap-4">
                <Link href="/admin/dashboard" className="flex items-center gap-3 min-w-0">
                    <span className="w-10 h-10 shrink-0">
                        <Image src={DIBLogo} alt="Dawatul Islam Bangladesh" className="w-full h-full object-contain" priority />
                    </span>
                    <span className="min-w-0">
                        <span className="block font-bold text-gray-900 leading-tight truncate">Dawatul Islam</span>
                        <span className="block text-xs text-gray-500 leading-tight">
                            {(user as { role?: string } | undefined)?.role === "volunteer" ? "ভলান্টিয়ার প্যানেল" : "Admin Panel"}
                        </span>
                    </span>
                </Link>

                <div className="flex items-center gap-2 sm:gap-3">
                    <Link
                        href="/bn"
                        className="hidden sm:inline-flex items-center gap-1.5 text-sm text-gray-600 hover:text-green-700 px-2 py-1.5"
                    >
                        <ExternalLink size={16} />
                        View site
                    </Link>

                    {status === "authenticated" && user && (
                        <>
                            <div className="hidden md:flex items-center gap-2 pl-3 border-l border-gray-200">
                                <span className="w-8 h-8 rounded-full bg-green-100 text-green-800 text-sm font-semibold flex items-center justify-center uppercase">
                                    {(user.name || user.email || "?").charAt(0)}
                                </span>
                                <span className="text-sm text-gray-700 max-w-[200px] truncate">
                                    {user.name || user.email}
                                </span>
                            </div>
                            <button
                                onClick={() => signOut({ callbackUrl: "/admin/login" })}
                                className="inline-flex items-center gap-1.5 text-sm font-medium text-red-600 border border-red-200 hover:bg-red-50 px-3 py-1.5 rounded-lg transition"
                            >
                                <LogOut size={16} />
                                Logout
                            </button>
                        </>
                    )}
                </div>
            </div>
        </header>
    );
}
