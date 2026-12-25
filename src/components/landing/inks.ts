import type { AppLaneId } from "@/lib/app-registry";

export const INK = "#17233F";
export const INK_SOFT = "#5F5843";
export const PARCHMENT = "#FAF5E9";
export const PARCHMENT_DEEP = "#F1E7D2";
export const PARCHMENT_LINE = "#E4D6B8";
export const CARD = "#FFFCF5";
export const MARIGOLD = "#C1861F";
export const SEAL = "#A6392C";

export type InkName = "marigold" | "seal" | "forest" | "iris" | "peacock" | "plum";

export const INKS: Record<InkName, { main: string; soft: string }> = {
    marigold: { main: "#8F6010", soft: "#F6ECD4" },
    seal: { main: "#A6392C", soft: "#F6E3DD" },
    forest: { main: "#2C5E3F", soft: "#E5EFE4" },
    iris: { main: "#41508F", soft: "#E8EAF5" },
    peacock: { main: "#16606A", soft: "#E0EEEC" },
    plum: { main: "#6C3D5F", soft: "#F1E5EE" },
};

export const LANE_INK: Record<AppLaneId, InkName> = {
    academic: "iris",
    operations: "forest",
    "create-publish": "plum",
};
