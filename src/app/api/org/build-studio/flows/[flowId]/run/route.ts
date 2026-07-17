import type { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireBuildStudioAdmin } from "@/lib/build-studio-auth";
import { loadOrganizationResource, type BuildDataSource } from "@/lib/build-studio";
import { decryptConnectionConfig } from "@/lib/build-studio-vault";
import { fetchWithTimeout, joinConnectionUrl } from "@/lib/build-studio-network";

export async function POST(_request: Request, { params }: { params: { flowId: string } }) {
    let ownedFlowId: string | null = null;
    try {
        const auth = await requireBuildStudioAdmin();
        const flow = await prisma.syncFlow.findFirst({
            where: { id: params.flowId, organizationId: auth.organizationId },
            include: { connection: true, project: true },
        });
        if (!flow) return NextResponse.json({ error: "Flow not found." }, { status: 404 });
        ownedFlowId = flow.id;
        if (!flow.enabled) return NextResponse.json({ error: "Enable this flow before running it." }, { status: 400 });
        const config = decryptConnectionConfig(flow.connection.encryptedConfig);
        if (!config.baseUrl) throw new Error("The connected API does not have a base URL.");
        const url = joinConnectionUrl(config.baseUrl, flow.endpoint);
        const headers: Record<string, string> = { Accept: "application/json", ...(config.headers || {}) };
        if (config.apiKey && !headers.Authorization) headers.Authorization = `Bearer ${config.apiKey}`;

        let message = "";
        if (flow.direction === "PULL") {
            const response = await fetchWithTimeout(url, { method: "GET", headers }, 30_000);
            const raw = await response.text();
            if (!response.ok) throw new Error(`Source returned ${response.status}: ${raw.slice(0, 200)}`);
            if (raw.length > 2_000_000) throw new Error("Sync response is larger than the 2 MB safety limit.");
            const data = JSON.parse(raw) as Prisma.InputJsonValue;
            const existingData = flow.project.externalData && typeof flow.project.externalData === "object" && !Array.isArray(flow.project.externalData)
                ? flow.project.externalData as Record<string, Prisma.InputJsonValue>
                : {};
            await prisma.buildProject.update({ where: { id: flow.projectId }, data: { externalData: { ...existingData, [flow.id]: { syncedAt: new Date().toISOString(), data } } } });
            message = `Pulled ${raw.length.toLocaleString()} bytes into ${flow.project.name}.`;
        } else {
            const data = await loadOrganizationResource(auth.organizationId, flow.resource as BuildDataSource);
            const response = await fetchWithTimeout(url, { method: flow.method, headers: { ...headers, "Content-Type": "application/json" }, body: JSON.stringify({ source: flow.resource, organizationId: auth.organizationId, syncedAt: new Date().toISOString(), data }) }, 30_000);
            const raw = await response.text();
            if (!response.ok) throw new Error(`Destination returned ${response.status}: ${raw.slice(0, 200)}`);
            message = `Pushed ${flow.resource} to ${flow.connection.name}.`;
        }
        const updated = await prisma.syncFlow.update({ where: { id: flow.id }, data: { lastStatus: "SUCCESS", lastMessage: message, lastRunAt: new Date() } });
        return NextResponse.json({ flow: updated, message });
    } catch (error) {
        const message = error instanceof Error ? error.message : "Sync failed.";
        if (ownedFlowId) await prisma.syncFlow.update({ where: { id: ownedFlowId }, data: { lastStatus: "ERROR", lastMessage: message.slice(0, 1000), lastRunAt: new Date() } }).catch(() => undefined);
        if (error instanceof NextResponse) return error;
        return NextResponse.json({ error: message }, { status: 400 });
    }
}
