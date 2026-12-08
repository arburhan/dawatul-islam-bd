import React from "react";
import type { Metadata } from "next";
import { AdminSessionProvider } from "./SessionProvider";
import AdminHeader from "./AdminHeader";

export const metadata: Metadata = {
    title: "Admin - Dawatul Islam",
};

const AdminLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    return (
        <AdminSessionProvider>
            <AdminHeader />
            {/* Pages fill the area under the 4rem header themselves */}
            <main className="bg-gray-50">{children}</main>
        </AdminSessionProvider>
    );
};

export default AdminLayout;
