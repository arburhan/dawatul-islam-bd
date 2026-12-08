"use client";
import React, { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

type ModalProps = {
    open: boolean;
    onClose: () => void;
    title: React.ReactNode;
    /** Small line under the title */
    subtitle?: React.ReactNode;
    children: React.ReactNode;
    /** Buttons row at the bottom (right-aligned) */
    footer?: React.ReactNode;
    size?: "sm" | "md" | "lg";
    /** false while a request runs, so Esc / backdrop can't close it mid-way */
    dismissible?: boolean;
};

const WIDTH = { sm: "max-w-md", md: "max-w-lg", lg: "max-w-3xl" };

// Admin panel dialog: backdrop, Esc / backdrop click to close, body scroll
// locked, focus moved inside. Use this instead of window.confirm/prompt/alert.
export default function Modal({ open, onClose, title, subtitle, children, footer, size = "md", dismissible = true }: ModalProps) {
    const panelRef = useRef<HTMLDivElement>(null);
    const closeRef = useRef(onClose);
    const dismissRef = useRef(dismissible);
    useEffect(() => { closeRef.current = onClose; dismissRef.current = dismissible; });

    useEffect(() => {
        if (!open) return;
        const prevOverflow = document.body.style.overflow;
        const prevFocus = document.activeElement as HTMLElement | null;
        document.body.style.overflow = "hidden";

        // Focus the first field or the primary button ([data-autofocus]), else the panel
        const panel = panelRef.current;
        const target = panel?.querySelector<HTMLElement>("[data-autofocus], input, textarea, select") || panel;
        target?.focus();

        const onKey = (e: KeyboardEvent) => {
            // With a dialog opened on top of another, only the top one reacts
            const roots = document.querySelectorAll("[data-modal-root]");
            if (panel && roots[roots.length - 1] !== panel.parentElement) return;
            if (e.key === "Escape" && dismissRef.current) closeRef.current();
            if (e.key === "Tab" && panel) {
                // Keep Tab inside the dialog
                const items = panel.querySelectorAll<HTMLElement>(
                    'button:not([disabled]), a[href], input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
                );
                if (!items.length) return;
                const first = items[0], last = items[items.length - 1];
                if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
                else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
            }
        };
        document.addEventListener("keydown", onKey);
        return () => {
            document.removeEventListener("keydown", onKey);
            document.body.style.overflow = prevOverflow;
            prevFocus?.focus?.();
        };
    }, [open]);

    if (!open || typeof document === "undefined") return null;

    return createPortal(
        <div
            data-modal-root=""
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-gray-900/50 p-0 sm:p-4"
            onMouseDown={e => { if (e.target === e.currentTarget && dismissible) onClose(); }}
        >
            <div
                ref={panelRef}
                role="dialog"
                aria-modal="true"
                tabIndex={-1}
                className={`w-full ${WIDTH[size]} max-h-[92vh] flex flex-col bg-white rounded-t-2xl sm:rounded-2xl shadow-xl outline-none`}
            >
                <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-gray-100">
                    <div className="min-w-0">
                        <h2 className="text-lg font-semibold text-gray-900 leading-snug">{title}</h2>
                        {subtitle && <div className="text-sm text-gray-500 mt-0.5">{subtitle}</div>}
                    </div>
                    <button
                        onClick={onClose}
                        disabled={!dismissible}
                        className="p-1.5 -mr-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 disabled:opacity-40"
                        aria-label="Close"
                    >
                        <X size={20} />
                    </button>
                </div>
                <div className="px-5 py-4 overflow-y-auto">{children}</div>
                {footer && (
                    <div className="flex flex-wrap justify-end gap-2 px-5 py-3 border-t border-gray-100 bg-gray-50 rounded-b-2xl">
                        {footer}
                    </div>
                )}
            </div>
        </div>,
        document.body
    );
}
