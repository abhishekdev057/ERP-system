"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export type SubnavItem = {
    href: string;
    label: string;
    match?: "exact" | "prefix";
};

type SubnavTabsProps = {
    className?: string;
    items: SubnavItem[];
};

function isItemActive(pathname: string, item: SubnavItem) {
    if (item.match === "exact") {
        return pathname === item.href;
    }

    return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

export function SubnavTabs({ className, items }: SubnavTabsProps) {
    const pathname = usePathname();

    return (
        <nav className={cn("app-subnav", className)} aria-label="Section navigation">
            {items.map((item) => {
                const active = isItemActive(pathname, item);

                return (
                    <Link
                        key={item.href}
                        href={item.href}
                        className={cn("app-subnav-link", active && "is-active")}
                    >
                        {item.label}
                    </Link>
                );
            })}
        </nav>
    );
}
