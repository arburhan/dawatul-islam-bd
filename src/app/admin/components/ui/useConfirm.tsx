"use client";
import React, { useCallback, useRef, useState } from "react";
import Modal from "./Modal";

type BaseOptions = {
    title: React.ReactNode;
    message?: React.ReactNode;
    confirmLabel?: string;
    cancelLabel?: string;
    /** danger = red button (delete, remove, revoke) */
    tone?: "danger" | "primary";
};
type AskOptions = BaseOptions & {
    label?: string;
    placeholder?: string;
    initial?: string;
    /** Confirm stays disabled until something is typed */
    required?: boolean;
};

type State = (AskOptions & { kind: "confirm" | "ask" }) | null;

/**
 * Promise-based dialogs for the admin panel, in place of window.confirm / prompt:
 *   const { confirm, ask, dialog } = useConfirm();
 *   if (!(await confirm({ title: "Delete?", tone: "danger" }))) return;
 *   const note = await ask({ title: "Note" });   // string, or null if cancelled
 *   ...render {dialog} once in the component.
 */
export function useConfirm() {
    const [state, setState] = useState<State>(null);
    const [value, setValue] = useState("");
    const resolver = useRef<((v: boolean | string | null) => void) | null>(null);

    const open = useCallback((kind: "confirm" | "ask", o: AskOptions) => {
        setValue(o.initial || "");
        setState({ ...o, kind });
        return new Promise<boolean | string | null>(resolve => { resolver.current = resolve; });
    }, []);

    const confirm = useCallback((o: BaseOptions) => open("confirm", o) as Promise<boolean>, [open]);
    const ask = useCallback((o: AskOptions) => open("ask", o) as Promise<string | null>, [open]);

    const finish = (ok: boolean) => {
        const kind = state?.kind;
        setState(null);
        resolver.current?.(kind === "ask" ? (ok ? value : null) : ok);
        resolver.current = null;
    };

    const danger = state?.tone === "danger";
    const blocked = state?.kind === "ask" && state.required && !value.trim();

    const dialog = (
        <Modal
            open={!!state}
            onClose={() => finish(false)}
            title={state?.title}
            size="sm"
            footer={
                <>
                    <button
                        onClick={() => finish(false)}
                        className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 hover:bg-gray-50 rounded-lg"
                    >
                        {state?.cancelLabel || "Cancel"}
                    </button>
                    <button
                        data-autofocus={state?.kind === "confirm" ? "" : undefined}
                        onClick={() => finish(true)}
                        disabled={blocked}
                        className={`px-4 py-2 text-sm font-medium text-white rounded-lg disabled:opacity-50 ${danger ? "bg-red-600 hover:bg-red-700" : "bg-green-700 hover:bg-green-800"}`}
                    >
                        {state?.confirmLabel || "Confirm"}
                    </button>
                </>
            }
        >
            {state?.message && <div className="text-sm text-gray-600 leading-relaxed">{state.message}</div>}
            {state?.kind === "ask" && (
                <label className="block mt-3">
                    {state.label && <span className="block text-sm font-medium text-gray-700 mb-1">{state.label}</span>}
                    <textarea
                        value={value}
                        onChange={e => setValue(e.target.value)}
                        rows={4}
                        placeholder={state.placeholder}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-green-600 focus:border-green-600"
                    />
                </label>
            )}
        </Modal>
    );

    return { confirm, ask, dialog };
}
