import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/api-auth";
import { getSystemStatusSnapshot } from "@/lib/system-status";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
    try {
        await requireAdmin();
        const url = new URL(request.url);
        const forceFresh = url.searchParams.get("fresh") === "1";
        const snapshot = await getSystemStatusSnapshot({ forceFresh });
        return NextResponse.json(snapshot);
    } catch (error) {
        if (error instanceof Response) {
            return error;
        }

        console.error("Failed to fetch system status:", error);
        return NextResponse.json(
            {
                error: "Internal Server Error",
            },
            { status: 500 }
        );
    }
}
