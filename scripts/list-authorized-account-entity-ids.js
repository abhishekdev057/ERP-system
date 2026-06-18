#!/usr/bin/env node

const fs = require("fs");
const path = require("path");
const processModule = require("process");
const { PrismaClient } = require("@prisma/client");

function loadEnvFiles() {
    const candidates = [".env.local", ".env"];
    for (const filename of candidates) {
        const fullPath = path.join(process.cwd(), filename);
        if (!fs.existsSync(fullPath)) continue;
        if (typeof processModule.loadEnvFile === "function") {
            processModule.loadEnvFile(fullPath);
        }
    }
}

function parseArgs(argv) {
    const options = {
        provider: "",
        userId: "",
        email: "",
        organizationId: "",
        format: "table",
        output: "",
    };

    for (let index = 0; index < argv.length; index += 1) {
        const arg = argv[index];
        const nextValue = argv[index + 1];

        if (arg === "--help" || arg === "-h") {
            options.help = true;
            continue;
        }

        if (arg === "--json") {
            options.format = "json";
            continue;
        }

        if (arg.startsWith("--provider=")) {
            options.provider = arg.slice("--provider=".length).trim();
            continue;
        }
        if (arg === "--provider" && nextValue) {
            options.provider = String(nextValue).trim();
            index += 1;
            continue;
        }

        if (arg.startsWith("--user-id=")) {
            options.userId = arg.slice("--user-id=".length).trim();
            continue;
        }
        if (arg === "--user-id" && nextValue) {
            options.userId = String(nextValue).trim();
            index += 1;
            continue;
        }

        if (arg.startsWith("--email=")) {
            options.email = arg.slice("--email=".length).trim();
            continue;
        }
        if (arg === "--email" && nextValue) {
            options.email = String(nextValue).trim();
            index += 1;
            continue;
        }

        if (arg.startsWith("--organization-id=")) {
            options.organizationId = arg.slice("--organization-id=".length).trim();
            continue;
        }
        if (arg === "--organization-id" && nextValue) {
            options.organizationId = String(nextValue).trim();
            index += 1;
            continue;
        }

        if (arg.startsWith("--format=")) {
            options.format = arg.slice("--format=".length).trim().toLowerCase();
            continue;
        }
        if (arg === "--format" && nextValue) {
            options.format = String(nextValue).trim().toLowerCase();
            index += 1;
            continue;
        }

        if (arg.startsWith("--output=")) {
            options.output = arg.slice("--output=".length).trim();
            continue;
        }
        if (arg === "--output" && nextValue) {
            options.output = String(nextValue).trim();
            index += 1;
        }
    }

    if (options.format !== "table" && options.format !== "json") {
        throw new Error(`Unsupported format "${options.format}". Use "table" or "json".`);
    }

    return options;
}

function printHelp() {
    console.log(
        [
            "Usage:",
            "  node scripts/list-authorized-account-entity-ids.js [options]",
            "",
            "Options:",
            "  --provider <name>          Filter by OAuth provider, e.g. google or youtube",
            "  --user-id <id>             Filter by local user id",
            "  --email <email>            Filter by user email",
            "  --organization-id <id>     Filter by organization id",
            "  --format <table|json>      Output format (default: table)",
            "  --json                     Shortcut for --format json",
            "  --output <path>            Write JSON output to a file",
            "  --help                     Show this help",
            "",
            "Notes:",
            "  - This script treats Account.providerAccountId as the external entity id.",
            "  - It only lists user-linked OAuth accounts that already exist in the database.",
        ].join("\n")
    );
}

function normalizeAccountRow(account) {
    return {
        accountRecordId: account.id,
        provider: account.provider,
        entityId: account.providerAccountId,
        accountType: account.type,
        userId: account.user.id,
        userEmail: account.user.email || "",
        userName: account.user.name || "",
        role: account.user.role,
        organizationId: account.user.organizationId || "",
        organizationName: account.user.organization?.name || "",
        hasAccessToken: Boolean(account.access_token),
        hasRefreshToken: Boolean(account.refresh_token),
        hasIdToken: Boolean(account.id_token),
        expiresAt: account.expires_at ? new Date(account.expires_at * 1000).toISOString() : "",
    };
}

async function main() {
    loadEnvFiles();
    const options = parseArgs(process.argv.slice(2));

    if (options.help) {
        printHelp();
        return;
    }

    if (!process.env.DATABASE_URL && !process.env.DATABASE_URL_UNPOOLED) {
        throw new Error("DATABASE_URL is not configured. Load your environment first.");
    }

    const prisma = new PrismaClient();

    try {
        const where = {
            ...(options.provider ? { provider: options.provider } : {}),
            ...(options.userId ? { userId: options.userId } : {}),
            ...((options.email || options.organizationId)
                ? {
                    user: {
                        ...(options.email ? { email: options.email } : {}),
                        ...(options.organizationId ? { organizationId: options.organizationId } : {}),
                    },
                }
                : {}),
        };

        const accounts = await prisma.account.findMany({
            where,
            orderBy: [
                { provider: "asc" },
                { providerAccountId: "asc" },
            ],
            select: {
                id: true,
                provider: true,
                providerAccountId: true,
                type: true,
                access_token: true,
                refresh_token: true,
                id_token: true,
                expires_at: true,
                user: {
                    select: {
                        id: true,
                        email: true,
                        name: true,
                        role: true,
                        organizationId: true,
                        organization: {
                            select: {
                                id: true,
                                name: true,
                            },
                        },
                    },
                },
            },
        });

        const rows = accounts.map(normalizeAccountRow);

        if (options.output) {
            const outputPath = path.isAbsolute(options.output)
                ? options.output
                : path.join(process.cwd(), options.output);
            fs.writeFileSync(outputPath, `${JSON.stringify(rows, null, 2)}\n`, "utf8");
            console.error(`Wrote ${rows.length} account row(s) to ${outputPath}`);
        }

        if (options.format === "json") {
            console.log(JSON.stringify(rows, null, 2));
            return;
        }

        if (rows.length === 0) {
            console.log("No authorized accounts found for the given filters.");
            return;
        }

        console.log(`Authorized account rows: ${rows.length}`);
        console.table(
            rows.map((row) => ({
                provider: row.provider,
                entityId: row.entityId,
                userEmail: row.userEmail,
                role: row.role,
                organizationId: row.organizationId,
                organizationName: row.organizationName,
                hasAccessToken: row.hasAccessToken,
                hasRefreshToken: row.hasRefreshToken,
                expiresAt: row.expiresAt,
            }))
        );
    } finally {
        await prisma.$disconnect();
    }
}

main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
});
