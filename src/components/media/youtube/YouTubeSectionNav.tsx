"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, MessagesSquare, Vote } from "lucide-react";

const sections = [
    { href: "/content-studio/youtube", label: "Overview", icon: BarChart3 },
    { href: "/content-studio/youtube/polls", label: "Polls", icon: Vote },
    { href: "/content-studio/youtube/comments", label: "Comments", icon: MessagesSquare },
];

export function YouTubeSectionNav() {
    const pathname = usePathname();

    return (
        <nav className="nx-tabs" aria-label="YouTube sections">
            {sections.map((section) => {
                const active = pathname === section.href;
                return (
                    <Link key={section.href} href={section.href} aria-current={active ? "page" : undefined}>
                        <section.icon aria-hidden="true" />
                        {section.label}
                    </Link>
                );
            })}
        </nav>
    );
}
