"use client";
import React, { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { CheckCircle2, XCircle, Send, RefreshCw } from "lucide-react";

type Status = {
    ok?: boolean;
    sender: string;
    notifyTo: string;
    server: string;
    passwordSet: boolean;
    error?: { raw: string; hint: string };
};

const EVENTS = [
    "নতুন ভলান্টিয়ার আবেদন",
    "নতুন অ্যাডমিন রেজিস্ট্রেশন",
    "ভলান্টিয়ারের ব্লগ রিভিউর জন্য জমা",
    "ডোনেশন ফর্ম পূরণ",
];

// Shows whether the site can send email (SMTP login) and sends a test notice.
const EmailSettings: React.FC = () => {
    const [status, setStatus] = useState<Status | null>(null);
    const [checking, setChecking] = useState(true);
    const [sending, setSending] = useState(false);

    const check = useCallback(async () => {
        setChecking(true);
        try {
            setStatus(await fetch("/api/admin/email-test", { cache: "no-store" }).then(r => r.json()));
        } catch {
            toast.error("Could not check email settings");
        } finally {
            setChecking(false);
        }
    }, []);

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- initial check
        check();
    }, [check]);

    const sendTest = async () => {
        setSending(true);
        try {
            const res = await fetch("/api/admin/email-test", { method: "POST" });
            const data = await res.json();
            setStatus(s => ({ ...(s || data), ...data, ok: data.success }));
            if (data.success) toast.success(`Test email sent to ${data.notifyTo}`);
            else toast.error("Email failed — see the reason below");
        } catch {
            toast.error("Could not send");
        } finally {
            setSending(false);
        }
    };

    return (
        <div>
            <h3 className="text-xl font-semibold mb-1">Email</h3>
            <p className="text-sm text-gray-500 mb-6">Notifications the site sends to the admin inbox, and whether sending works.</p>

            <div className={`rounded-xl border p-4 mb-6 ${checking ? "border-gray-200" : status?.ok ? "border-green-200 bg-green-50" : "border-red-200 bg-red-50"}`}>
                <div className="flex items-center gap-2 font-medium">
                    {checking ? (
                        <><RefreshCw size={18} className="animate-spin text-gray-400" /> Checking Gmail login…</>
                    ) : status?.ok ? (
                        <><CheckCircle2 size={18} className="text-green-700" /> <span className="text-green-800">Email sending works</span></>
                    ) : (
                        <><XCircle size={18} className="text-red-600" /> <span className="text-red-800">Email is NOT being sent</span></>
                    )}
                </div>
                {!checking && status?.error && (
                    <div className="mt-2 text-sm">
                        <p className="text-red-800 leading-relaxed">{status.error.hint}</p>
                        <p className="text-xs text-red-600/80 mt-1 font-mono break-all">{status.error.raw}</p>
                    </div>
                )}
            </div>

            {status && (
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm mb-6">
                    <div><dt className="text-xs uppercase tracking-wide text-gray-400">Notifications go to</dt><dd className="break-all">{status.notifyTo}</dd></div>
                    <div><dt className="text-xs uppercase tracking-wide text-gray-400">Sent from (Gmail account)</dt><dd className="break-all">{status.sender || "— not set (EMAIL_FROM)"}</dd></div>
                    <div><dt className="text-xs uppercase tracking-wide text-gray-400">SMTP server</dt><dd>{status.server}</dd></div>
                    <div><dt className="text-xs uppercase tracking-wide text-gray-400">App password</dt><dd>{status.passwordSet ? "set" : "— not set (APP_PASSWORD)"}</dd></div>
                </dl>
            )}

            <div className="flex flex-wrap gap-2 mb-8">
                <button
                    onClick={sendTest}
                    disabled={sending || checking}
                    className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-green-700 hover:bg-green-800 rounded-lg disabled:opacity-50"
                >
                    <Send size={16} /> {sending ? "Sending…" : "Send test email"}
                </button>
                <button
                    onClick={check}
                    disabled={checking}
                    className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-gray-700 border border-gray-300 hover:bg-gray-50 rounded-lg disabled:opacity-50"
                >
                    <RefreshCw size={16} /> Check again
                </button>
            </div>

            <h4 className="text-sm font-semibold text-gray-900 mb-2">The admin inbox gets an email when</h4>
            <ul className="text-sm text-gray-700 space-y-1 list-disc pl-5">
                {EVENTS.map(e => <li key={e}>{e}</li>)}
            </ul>
            <p className="text-xs text-gray-500 mt-3">
                Volunteers also get emails: approval, blog writing permission, post published / sent back.
                To send notifications elsewhere, set <code>ADMIN_NOTIFY_EMAIL</code>.
            </p>
        </div>
    );
};

export default EmailSettings;
