export const formatDateTime = (dateString: string) => {
    return new Date(dateString).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
};

export const downloadBlobAsFile = (blob: Blob, filename: string) => {
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
};

export const cn = (...classes: Array<string | false | null | undefined>) =>
    classes.filter(Boolean).join(" ");

/** Turns a stored code like "IN_PROGRESS" into words: "In progress". */
export function humanize(value?: string | null): string {
    const words = (value || "").replace(/[_-]+/g, " ").trim();
    if (!words) return "";
    const lower = words === words.toUpperCase() ? words.toLowerCase() : words;
    return lower.charAt(0).toUpperCase() + lower.slice(1);
}

/** "1 page", "4 pages". Pass the plural for irregular words. */
export function plural(count: number, word: string, many = `${word}s`): string {
    return `${count} ${count === 1 ? word : many}`;
}

/** Shows a stored "2026-12-25" as "25 Dec 2026"; other text is returned as it is. */
export function formatDay(value?: string | null): string {
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value || "");
    if (!match) return value || "";
    const month = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][Number(match[2]) - 1];
    return month ? `${Number(match[3])} ${month} ${match[1]}` : value || "";
}
