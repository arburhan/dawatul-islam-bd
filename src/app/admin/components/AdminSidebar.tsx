"use client";
import React from "react";
import { UserPlus, ShieldCheck, Link2, CalendarDays, HandHeart, Repeat, CalendarRange, PenLine, Mail } from "lucide-react";

const GROUPS = [
    {
        title: "Admins",
        items: [
            { key: "requested", label: "Requested Admin", icon: UserPlus },
            { key: "other", label: "Other Admin", icon: ShieldCheck },
            { key: "invites", label: "Invite Links", icon: Link2 },
            { key: "email", label: "Email", icon: Mail },
        ],
    },
    {
        title: "Content",
        items: [
            { key: "events", label: "Events", icon: CalendarDays },
            { key: "writers", label: "Writers", icon: PenLine },
        ],
    },
    {
        title: "People",
        items: [
            { key: "volunteers", label: "Volunteers", icon: HandHeart },
            { key: "monthly", label: "Monthly Donator", icon: Repeat },
            { key: "yearly", label: "Yearly Donator", icon: CalendarRange },
        ],
    },
];

const AdminSidebar: React.FC<{ current: string; onNavigate: (s: string) => void }> = ({ current, onNavigate }) => {
    const itemClass = (active: boolean) =>
        `flex items-center gap-2.5 rounded-lg text-sm font-medium transition whitespace-nowrap ${active
            ? "bg-green-50 text-green-800"
            : "text-gray-600 hover:bg-gray-100 hover:text-gray-900"
        }`;

    return (
        <>
            {/* Mobile / tablet: one horizontal scrolling row */}
            <nav className="lg:hidden -mx-4 px-4 overflow-x-auto">
                <div className="flex gap-2 pb-1">
                    {GROUPS.flatMap(g => g.items).map(({ key, label, icon: Icon }) => (
                        <button
                            key={key}
                            onClick={() => onNavigate(key)}
                            className={`${itemClass(current === key)} px-3 py-2 border ${current === key ? "border-green-200" : "border-gray-200 bg-white"}`}
                        >
                            <Icon size={16} />
                            {label}
                        </button>
                    ))}
                </div>
            </nav>

            {/* Desktop: grouped vertical list */}
            <nav className="hidden lg:block bg-white rounded-xl border border-gray-200 p-3 space-y-4">
                {GROUPS.map(group => (
                    <div key={group.title}>
                        <p className="px-3 mb-1 text-xs font-semibold uppercase tracking-wide text-gray-400">{group.title}</p>
                        <div className="space-y-0.5">
                            {group.items.map(({ key, label, icon: Icon }) => (
                                <button
                                    key={key}
                                    onClick={() => onNavigate(key)}
                                    className={`${itemClass(current === key)} w-full px-3 py-2`}
                                >
                                    <Icon size={18} />
                                    {label}
                                </button>
                            ))}
                        </div>
                    </div>
                ))}
            </nav>
        </>
    );
};

export default AdminSidebar;
