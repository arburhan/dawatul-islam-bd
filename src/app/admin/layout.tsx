import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { AdminSessionProvider } from "./SessionProvider";

export const metadata: Metadata = {
    title: "Admin - Dawatul Islam",
};

const AdminLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    return (
        <AdminSessionProvider>
            <header className="bg-white shadow-sm">
                <div className="max-w-7xl mx-auto px-4 py-4 flex items-center justify-between">
                    <Link href="/" className="text-xl font-bold text-blue-700">Dawatul Islam</Link>
                </div>
            </header>

            <main className="py-8 px-4">{children}</main>
        </AdminSessionProvider>
    );
};

export default AdminLayout;
