"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import toast from "react-hot-toast";
import { INSTITUTE_SUITE_TOOL_IDS } from "@/lib/tool-registry";

type Command = {
    id: string;
    label: string;
    description: string;
    keywords: string[];
    hint?: string;
    permission?: string | string[];
    requiresInstituteSuiteAccess?: boolean;
    run: () => void;
};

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

export default function CommandPalette() {
    const router = useRouter();
    const pathname = usePathname();
    const { data: session } = useSession();
    const [isOpen, setIsOpen] = useState(false);
    const [query, setQuery] = useState("");
    const [selectedIndex, setSelectedIndex] = useState(0);
    const inputRef = useRef<HTMLInputElement>(null);
    const isDisabled = pathname.startsWith("/onboarding");
    const role = (session?.user as any)?.role || "MEMBER";
    const allowedTools = Array.isArray((session?.user as any)?.allowedTools)
        ? ((session?.user as any)?.allowedTools as string[])
        : [];
    const allowedToolsSet = useMemo(() => new Set(allowedTools), [allowedTools]);
    const hasInstituteSuiteAccess =
        role === "SYSTEM_ADMIN" ||
        INSTITUTE_SUITE_TOOL_IDS.some((toolId) => allowedToolsSet.has(toolId));
    const showProfileCommand = role !== "ORG_ADMIN";

    useEffect(() => {
        if (isDisabled && isOpen) {
            setIsOpen(false);
            setQuery("");
        }
    }, [isDisabled, isOpen]);

    const commands = useMemo<Command[]>(
        () => [
            {
                id: "go-dashboard",
                label: "Open Dashboard",
                description: "View workspace summary and recent activity",
                keywords: ["home", "dashboard", "overview"],
                hint: "Route",
                run: () => router.push("/"),
            },
            ...(showProfileCommand
                ? [{
                    id: "go-profile",
                    label: "Open Profile",
                    description: "View member profile and access settings",
                    keywords: ["profile", "member", "salary", "joining", "account"],
                    hint: "Route",
                    run: () => router.push("/profile"),
                } satisfies Command]
                : []),
            {
                id: "go-studio",
                label: "Open Institute Suite",
                description: "Convert raw PDFs/pages into structured outputs",
                keywords: ["studio", "content", "extract", "convert", "pdf", "question", "presentation"],
                hint: "Route",
                requiresInstituteSuiteAccess: true,
                run: () => router.push("/content-studio"),
            },
            {
                id: "go-slides",
                label: "Open Slides Workspace",
                description: "Load saved documents, preview decks, and tune slide templates",
                keywords: ["slides", "deck", "template", "preview", "pdf"],
                hint: "Route",
                permission: "pdf-to-pdf",
                run: () => router.push("/content-studio/slides"),
            },
            {
                id: "go-media",
                label: "Open Media Studio",
                description: "Generate institute visuals and video drafts",
                keywords: ["media", "image", "video", "creative", "ai"],
                hint: "Route",
                permission: "media-studio",
                run: () => router.push("/content-studio/media"),
            },
            {
                id: "go-media-scheduler",
                label: "Open Media Scheduler",
                description: "Plan posts and assets in a calendar view",
                keywords: ["media", "scheduler", "calendar", "plan", "publish"],
                hint: "Route",
                permission: "media-studio",
                run: () => router.push("/content-studio/media/scheduler"),
            },
            {
                id: "go-telegram",
                label: "Open Telegram Workspace",
                description: "Manage Telegram bot targets, activity, and outbound sends",
                keywords: ["telegram", "bot", "channel", "group", "publish"],
                hint: "Route",
                permission: "media-studio",
                run: () => router.push("/content-studio/telegram"),
            },
            {
                id: "go-instagram",
                label: "Open Instagram Workspace",
                description: "Publish generated assets to Instagram using Meta Graph APIs",
                keywords: ["instagram", "meta", "reels", "feed", "publish"],
                hint: "Route",
                permission: "media-studio",
                run: () => router.push("/content-studio/instagram"),
            },
            {
                id: "go-facebook",
                label: "Open Facebook Workspace",
                description: "Manage Facebook page publishing and recent posts",
                keywords: ["facebook", "meta", "page", "posts", "publish"],
                hint: "Route",
                permission: "media-studio",
                run: () => router.push("/content-studio/facebook"),
            },
            {
                id: "go-x",
                label: "Open X Workspace",
                description: "Publish posts and media-backed updates to X",
                keywords: ["x", "twitter", "tweets", "posts", "publish"],
                hint: "Route",
                permission: "media-studio",
                run: () => router.push("/content-studio/x"),
            },
            {
                id: "go-library",
                label: "Open Book Library",
                description: "Browse uploaded books and references",
                keywords: ["books", "library", "upload", "search"],
                hint: "Route",
                permission: "library",
                run: () => router.push("/books"),
            },
            {
                id: "go-students",
                label: "Open Students Hub",
                description: "Manage leads, students, fees, assets, and follow-ups",
                keywords: ["students", "leads", "fees", "parents", "crm"],
                hint: "Route",
                permission: "students",
                run: () => router.push("/content-studio/students"),
            },
            {
                id: "go-members",
                label: "Open Staff & Members",
                description: "Manage teachers, staff, parents, virtual app identities, and responsibilities",
                keywords: ["members", "staff", "teacher", "parent", "roles"],
                hint: "Route",
                permission: "members",
                run: () => router.push("/content-studio/members"),
            },
            {
                id: "copy-doc-api",
                label: "Copy Documents API Endpoint",
                description: "Copy `/api/documents` URL to clipboard",
                keywords: ["api", "documents", "copy", "endpoint"],
                hint: "Action",
                run: async () => {
                    await navigator.clipboard.writeText(`${window.location.origin}/api/documents`);
                    toast.success("Documents endpoint copied");
                },
            },
            {
                id: "copy-json-starter",
                label: "Copy Starter Payload",
                description: "Copy ready-to-edit template payload",
                keywords: ["starter", "payload", "template", "json", "clipboard"],
                hint: "Action",
                run: async () => {
                    await navigator.clipboard.writeText(starterPayload);
                    toast.success("Starter payload copied");
                },
            },
        ],
        [router, showProfileCommand]
    );

    const canAccessCommand = (command: Command) => {
        if (role === "SYSTEM_ADMIN") return true;
        if (command.requiresInstituteSuiteAccess) return hasInstituteSuiteAccess;
        if (!command.permission) return true;
        if (Array.isArray(command.permission)) {
            return command.permission.some((toolId) => allowedToolsSet.has(toolId));
        }
        return allowedToolsSet.has(command.permission);
    };

    const filteredCommands = useMemo(() => {
        const q = query.trim().toLowerCase();
        const visibleCommands = commands.filter(canAccessCommand);
        if (!q) return visibleCommands;
        return visibleCommands.filter((cmd) =>
            `${cmd.label} ${cmd.description} ${cmd.keywords.join(" ")}`.toLowerCase().includes(q)
        );
    }, [allowedToolsSet, commands, hasInstituteSuiteAccess, query, role]);

    useEffect(() => {
        setSelectedIndex(0);
    }, [query, isOpen]);

    useEffect(() => {
        if (!isOpen) return;
        inputRef.current?.focus();
    }, [isOpen]);

    useEffect(() => {
        const previousOverflow = document.body.style.overflow;
        if (isOpen) {
            document.body.style.overflow = "hidden";
        } else {
            document.body.style.overflow = previousOverflow;
        }

        return () => {
            document.body.style.overflow = previousOverflow;
        };
    }, [isOpen]);

    useEffect(() => {
        if (isDisabled) return;

        const onKeyDown = (event: KeyboardEvent) => {
            const isShortcut = (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k";
            if (isShortcut) {
                event.preventDefault();
                setIsOpen((prev) => !prev);
                return;
            }

            if (!isOpen) return;

            if (event.key === "Escape") {
                event.preventDefault();
                setIsOpen(false);
                return;
            }

            if (event.key === "ArrowDown") {
                event.preventDefault();
                setSelectedIndex((prev) => Math.min(prev + 1, filteredCommands.length - 1));
                return;
            }

            if (event.key === "ArrowUp") {
                event.preventDefault();
                setSelectedIndex((prev) => Math.max(prev - 1, 0));
                return;
            }

            if (event.key === "Enter") {
                event.preventDefault();
                const selected = filteredCommands[selectedIndex];
                if (!selected) return;

                Promise.resolve(selected.run())
                    .then(() => {
                        setIsOpen(false);
                        setQuery("");
                    })
                    .catch((err) => {
                        console.error(err);
                        toast.error("Command failed");
                    });
            }
        };

        const onOpenRequest = () => {
            setIsOpen(true);
        };

        window.addEventListener("keydown", onKeyDown);
        window.addEventListener("open-command-palette", onOpenRequest as EventListener);
        return () => {
            window.removeEventListener("keydown", onKeyDown);
            window.removeEventListener("open-command-palette", onOpenRequest as EventListener);
        };
    }, [filteredCommands, isDisabled, isOpen, selectedIndex]);

    if (isDisabled || !isOpen) return null;

    return (
        <div
            className="command-overlay"
            role="dialog"
            aria-modal="true"
            aria-label="Command palette"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget) {
                    setIsOpen(false);
                }
            }}
        >
            <div className="command-panel">
                <div className="command-input-wrap">
                    <span className="cmd-kbd">K</span>
                    <input
                        ref={inputRef}
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        className="command-input"
                        placeholder="Type a command or route..."
                    />
                    <button className="btn btn-ghost text-xs" onClick={() => setIsOpen(false)}>
                        Close
                    </button>
                </div>

                <div className="command-list">
                    {filteredCommands.length === 0 ? (
                        <div className="command-empty">No matching commands</div>
                    ) : (
                        filteredCommands.map((cmd, index) => (
                            <button
                                key={cmd.id}
                                className={`command-item ${selectedIndex === index ? "command-item-active" : ""}`}
                                onMouseEnter={() => setSelectedIndex(index)}
                                onClick={() => {
                                    Promise.resolve(cmd.run())
                                        .then(() => {
                                            setIsOpen(false);
                                            setQuery("");
                                        })
                                        .catch((err) => {
                                            console.error(err);
                                            toast.error("Command failed");
                                        });
                                }}
                            >
                                <div>
                                    <p className="command-item-title">{cmd.label}</p>
                                    <p className="command-item-desc">{cmd.description}</p>
                                </div>
                                <span className="cmd-kbd">{cmd.hint || "Run"}</span>
                            </button>
                        ))
                    )}
                </div>

                <div className="command-footer">
                    <span>
                        <span className="cmd-kbd">↑↓</span> navigate
                    </span>
                    <span>
                        <span className="cmd-kbd">Enter</span> run
                    </span>
                    <span>
                        <span className="cmd-kbd">Esc</span> close
                    </span>
                </div>
            </div>
        </div>
    );
}
