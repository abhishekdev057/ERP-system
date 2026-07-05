import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma, runPrismaWithReconnect } from "@/lib/prisma";
import { enforceToolAccess, requireSession } from "@/lib/api-auth";
import { normalizeToolIds } from "@/lib/tool-registry";

export const dynamic = "force-dynamic";

const membersCache =
    (globalThis as typeof globalThis & {
        __membersApiCache?: Map<string, { value: unknown; expiresAt: number }>;
    }).__membersApiCache ?? new Map<string, { value: unknown; expiresAt: number }>();

if (!(globalThis as typeof globalThis & { __membersApiCache?: Map<string, { value: unknown; expiresAt: number }> }).__membersApiCache) {
    (globalThis as typeof globalThis & { __membersApiCache?: Map<string, { value: unknown; expiresAt: number }> }).__membersApiCache =
        membersCache;
}

const pendingMembersRequests =
    (globalThis as typeof globalThis & {
        __membersApiPending?: Map<string, Promise<unknown>>;
    }).__membersApiPending ?? new Map<string, Promise<unknown>>();

if (!(globalThis as typeof globalThis & { __membersApiPending?: Map<string, Promise<unknown>> }).__membersApiPending) {
    (globalThis as typeof globalThis & { __membersApiPending?: Map<string, Promise<unknown>> }).__membersApiPending =
        pendingMembersRequests;
}

const MEMBERS_CACHE_TTL_MS = 10_000;

export async function GET(request: NextRequest) {
    try {
        const auth = await enforceToolAccess("members");

        const cacheKey = auth.organizationId || "global";
        const cached = membersCache.get(cacheKey);
        if (cached && cached.expiresAt > Date.now()) {
            return NextResponse.json(cached.value);
        }

        const pending = pendingMembersRequests.get(cacheKey);
        if (pending) {
            const members = await pending;
            return NextResponse.json(members);
        }

        const requestPromise = runPrismaWithReconnect((client) =>
            client.user.findMany({
                where: {
                    organizationId: auth.organizationId,
                },
                select: {
                    id: true,
                    name: true,
                    email: true,
                    image: true,
                    role: true,
                    designation: true,
                    staffRole: true,
                    bio: true,
                    location: true,
                    allowedTools: true,
                    salaryMonthly: true,
                    dateOfJoining: true,
                    onboardingDone: true,
                    createdAt: true,
                    updatedAt: true,
                },
                orderBy: { createdAt: "desc" },
            })
        ).then((members) => {
            membersCache.set(cacheKey, {
                value: members,
                expiresAt: Date.now() + MEMBERS_CACHE_TTL_MS,
            });
            return members;
        });

        pendingMembersRequests.set(cacheKey, requestPromise);

        try {
            const members = await requestPromise;
            return NextResponse.json(members);
        } finally {
            if (pendingMembersRequests.get(cacheKey) === requestPromise) {
                pendingMembersRequests.delete(cacheKey);
            }
        }
    } catch (error: any) {
        if (error instanceof Response) return error;
        console.error("GET /api/members error:", error);
        return NextResponse.json({ error: "Failed to fetch members" }, { status: 500 });
    }
}

export async function POST(request: NextRequest) {
    try {
        const auth = await requireSession();
        if (auth.role !== "ORG_ADMIN" || !auth.organizationId) {
            return NextResponse.json({ error: "Only organization admins can add members" }, { status: 403 });
        }

        const body = await request.json().catch(() => ({}));
        const mode = body.mode === "credentials" ? "credentials" : "email";
        const name = String(body.name || "").trim();
        const designation = String(body.designation || "").trim() || null;
        const salaryRaw = body.salaryMonthly;
        const salaryMonthly =
            salaryRaw !== undefined && salaryRaw !== null && String(salaryRaw).trim() !== ""
                ? Number(salaryRaw)
                : null;
        const parsedDateOfJoining = body.dateOfJoining ? new Date(body.dateOfJoining) : null;
        const dateOfJoining =
            parsedDateOfJoining && !Number.isNaN(parsedDateOfJoining.getTime()) ? parsedDateOfJoining : null;

        const orgRecord = await prisma.organization.findUnique({
            where: { id: auth.organizationId },
            select: { allowedTools: true },
        });
        const allowedByOrg = normalizeToolIds(orgRecord?.allowedTools || []);
        const requestedTools = Array.isArray(body.tools) ? body.tools.map((tool: unknown) => String(tool)) : [];
        const validTools = normalizeToolIds(requestedTools).filter((tool) => allowedByOrg.includes(tool));

        const baseData = {
            name,
            organizationId: auth.organizationId,
            role: "MEMBER" as const,
            designation,
            salaryMonthly: salaryMonthly !== null && Number.isFinite(salaryMonthly) ? salaryMonthly : null,
            dateOfJoining,
            allowedTools: validTools,
            onboardingDone: false,
        };

        let created;
        if (mode === "credentials") {
            const username = String(body.username || "").trim();
            const rawPassword = String(body.password || "");
            if (!username || !rawPassword) {
                return NextResponse.json({ error: "Username and password are required" }, { status: 400 });
            }
            const hashedPassword = await bcrypt.hash(rawPassword, 10);
            created = await prisma.user.create({
                data: { ...baseData, username, password: hashedPassword, visiblePassword: rawPassword },
                select: { id: true },
            });
        } else {
            const email = String(body.email || "").trim();
            if (!email) {
                return NextResponse.json({ error: "Email is required" }, { status: 400 });
            }
            created = await prisma.user.create({
                data: { ...baseData, email },
                select: { id: true },
            });
        }

        membersCache.delete(auth.organizationId);
        return NextResponse.json({ id: created.id }, { status: 201 });
    } catch (error: any) {
        if (error instanceof Response) return error;
        console.error("POST /api/members error:", error);
        return NextResponse.json({ error: "Failed to add member" }, { status: 500 });
    }
}
