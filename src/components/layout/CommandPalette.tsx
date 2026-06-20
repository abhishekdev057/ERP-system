"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import toast from "react-hot-toast";
import { INSTITUTE_SUITE_TOOL_IDS } from "@/lib/tool-registry";
import { ACTION_REGISTRY, CATEGORY_LABELS, type ActionCategory, type NexoraAction } from "@/lib/action-registry";

const starterPayload = `{
  "title": "Starter Nexora Set",
  "date": "23 Feb 2026",
  "instituteName": "Nexora by Sigma Fusion",
  "questions": [
    {
      "number": "1",
      "questionHindi": "उचित सिंचाई समय क्या है?",
      "questionEnglish": "What is the right irrigation timing?",
      "options": [
        { "hindi": "सुबह", "english": "Morning" },
        { "hindi": "दोपहर", "english": "Afternoon" },
        { "hindi": "शाम", "english": "Evening" },
        { "hindi": "रात", "english": "Night" }
      ]
    }
  ],
  "templateId": "professional"
}`;

const CATEGORY_ORDER: ActionCategory[] = [
    "navigate",
    "student",
    "staff",
    "content",
    "media",
    "library",
    "settings",
    "system",
];

type ResolvedAction = NexoraAction & { run: () => void | Promise<void> };

export default function CommandPalette() {
    const router = useRouter();
    const pathname = usePathname();
    const { data: session } = useSession();
    const [isOpen, setIsOpen] = useState(false);
    const [query, setQuery] = useState("");
    const [selectedIndex, setSelectedIndex] = useState(0);
    const inputRef = useRef<HTMLInputElement>(null);
    const listRef = useRef<HTMLDivElement>(null);
    const isDisabled = pathname.startsWith("/onboarding");

    const role = (session?.user as any)?.role || "MEMBER";
    const allowedTools = Array.isArray((session?.user as any)?.allowedTools)
        ? ((session?.user as any)?.allowedTools as string[])
        : [];
    const allowedToolsSet = useMemo(() => new Set(allowedTools), [allowedTools]);
    const hasInstituteSuiteAccess =
        role === "SYSTEM_ADMIN" ||
        INSTITUTE_SUITE_TOOL_IDS.some((toolId) => allowedToolsSet.has(toolId));

    useEffect(() => {
        if (isDisabled && isOpen) { setIsOpen(false); setQuery(""); }
    }, [isDisabled, isOpen]);

    const canAccess = (action: NexoraAction): boolean => {
        if (role === "SYSTEM_ADMIN") return true;
        if (action.requiresInstituteSuiteAccess) return hasInstituteSuiteAccess;
        if (action.id === "go-profile" && role === "ORG_ADMIN") return false;
        if (!action.permission) return true;
        if (Array.isArray(action.permission)) {
            return action.permission.some((t) => allowedToolsSet.has(t));
        }
        return allowedToolsSet.has(action.permission);
    };

    const resolveRun = (action: NexoraAction): () => void | Promise<void> => {
        if (action.id === "copy-doc-api") {
            return async () => {
                await navigator.clipboard.writeText(`${window.location.origin}/api/documents`);
                toast.success("Documents endpoint copied");
            };
        }
        if (action.id === "copy-json-starter") {
            return async () => {
                await navigator.clipboard.writeText(starterPayload);
                toast.success("Starter payload copied");
            };
        }
        if (action.route) {
            return () => router.push(action.route!);
        }
        return () => { toast("Coming soon"); };
    };

    const resolvedActions = useMemo<ResolvedAction[]>(
        () =>
            ACTION_REGISTRY.filter(canAccess).map((a) => ({
                ...a,
                run: resolveRun(a),
            })),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [allowedToolsSet, hasInstituteSuiteAccess, role]
    );

    const filtered = useMemo(() => {
        const q = query.trim().toLowerCase();
        if (!q) return resolvedActions;
        return resolvedActions.filter((a) =>
            `${a.label} ${a.description} ${a.keywords.join(" ")}`.toLowerCase().includes(q)
        );
    }, [resolvedActions, query]);

    const grouped = useMemo(() => {
        const q = query.trim().toLowerCase();
        if (q) return null;
        const map = new Map<ActionCategory, ResolvedAction[]>();
        for (const action of resolvedActions) {
            const list = map.get(action.category) ?? [];
            list.push(action);
            map.set(action.category, list);
        }
        return map;
    }, [resolvedActions, query]);

    useEffect(() => { setSelectedIndex(0); }, [query, isOpen]);

    useEffect(() => {
        if (isOpen) inputRef.current?.focus();
    }, [isOpen]);

    useEffect(() => {
        const prev = document.body.style.overflow;
        if (isOpen) document.body.style.overflow = "hidden";
        else document.body.style.overflow = prev;
        return () => { document.body.style.overflow = prev; };
    }, [isOpen]);

    useEffect(() => {
        if (isDisabled) return;

        const onKeyDown = (e: KeyboardEvent) => {
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
                e.preventDefault();
                setIsOpen((prev) => !prev);
                return;
            }
            if (!isOpen) return;
            if (e.key === "Escape") { e.preventDefault(); setIsOpen(false); return; }
            if (e.key === "ArrowDown") {
                e.preventDefault();
                setSelectedIndex((prev) => Math.min(prev + 1, filtered.length - 1));
                return;
            }
            if (e.key === "ArrowUp") {
                e.preventDefault();
                setSelectedIndex((prev) => Math.max(prev - 1, 0));
                return;
            }
            if (e.key === "Enter") {
                e.preventDefault();
                const selected = filtered[selectedIndex];
                if (!selected) return;
                Promise.resolve(selected.run()).then(() => { setIsOpen(false); setQuery(""); }).catch(() => toast.error("Command failed"));
            }
        };

        const onOpen = () => setIsOpen(true);
        window.addEventListener("keydown", onKeyDown);
        window.addEventListener("open-command-palette", onOpen as EventListener);
        return () => {
            window.removeEventListener("keydown", onKeyDown);
            window.removeEventListener("open-command-palette", onOpen as EventListener);
        };
    }, [filtered, isDisabled, isOpen, selectedIndex]);

    const runAndClose = (action: ResolvedAction) => {
        Promise.resolve(action.run())
            .then(() => { setIsOpen(false); setQuery(""); })
            .catch(() => toast.error("Command failed"));
    };

    if (isDisabled || !isOpen) return null;

    const renderAction = (action: ResolvedAction, index: number) => (
        <button
            key={action.id}
            className={`command-item ${selectedIndex === index ? "command-item-active" : ""}`}
            onMouseEnter={() => setSelectedIndex(index)}
            onClick={() => runAndClose(action)}
        >
            <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                    <p className="command-item-title">{action.label}</p>
                    {action.status === "coming-soon" && (
                        <span className="text-[10px] font-semibold bg-slate-100 text-slate-400 px-1.5 py-0.5 rounded-full uppercase tracking-wide flex-none">
                            Soon
                        </span>
                    )}
                    {action.status === "beta" && (
                        <span className="text-[10px] font-semibold bg-blue-100 text-blue-500 px-1.5 py-0.5 rounded-full uppercase tracking-wide flex-none">
                            Beta
                        </span>
                    )}
                </div>
                <p className="command-item-desc">{action.description}</p>
            </div>
            <span className="cmd-kbd flex-none">{action.hint || "Run"}</span>
        </button>
    );

    return (
        <div
            className="command-overlay"
            role="dialog"
            aria-modal="true"
            aria-label="Command palette"
            onMouseDown={(e) => { if (e.target === e.currentTarget) setIsOpen(false); }}
        >
            <div className="command-panel">
                <div className="command-input-wrap">
                    <span className="cmd-kbd">K</span>
                    <input
                        ref={inputRef}
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        className="command-input"
                        placeholder="Type an action — add student, generate PDF, schedule post…"
                    />
                    <button className="btn btn-ghost text-xs" onClick={() => setIsOpen(false)}>
                        Close
                    </button>
                </div>

                <div className="command-list" ref={listRef}>
                    {filtered.length === 0 && (
                        <div className="command-empty">No matching actions</div>
                    )}

                    {query.trim()
                        ? filtered.map((action, i) => renderAction(action, i))
                        : CATEGORY_ORDER.filter((cat) => grouped?.has(cat)).map((cat) => {
                            const items = grouped?.get(cat) ?? [];
                            const startIndex = resolvedActions.indexOf(items[0]);
                            return (
                                <div key={cat}>
                                    <div className="command-group-label">
                                        {CATEGORY_LABELS[cat]}
                                    </div>
                                    {items.map((action, i) =>
                                        renderAction(action, startIndex + i)
                                    )}
                                </div>
                            );
                        })}
                </div>

                <div className="command-footer">
                    <span><span className="cmd-kbd">↑↓</span> navigate</span>
                    <span><span className="cmd-kbd">Enter</span> run</span>
                    <span><span className="cmd-kbd">Esc</span> close</span>
                    <span className="ml-auto text-slate-400">{filtered.length} actions</span>
                </div>
            </div>
        </div>
    );
}
