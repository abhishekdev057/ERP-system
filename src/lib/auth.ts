import { PrismaAdapter } from "@next-auth/prisma-adapter";
import { NextAuthOptions } from "next-auth";
import type { Adapter } from "next-auth/adapters";
import GoogleProvider from "next-auth/providers/google";
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { prisma, runPrismaWithReconnect } from "@/lib/prisma";
import { TOOL_IDS, normalizeToolIds } from "@/lib/tool-registry";
import { getRoleLabel, isAccountRole } from "@/lib/access-control";

const SYSTEM_ADMIN_EMAIL = "abhishekdev057@gmail.com";
const AUTH_STATE_REFRESH_MS = 15 * 60 * 1000;
// Bump when the token gains new DB-derived fields so existing sessions
// refresh once instead of waiting for AUTH_STATE_REFRESH_MS.
// v2: organizationLogo.
const AUTH_STATE_VERSION = 2;
const ALL_TOOLS = TOOL_IDS;

async function authDb<T>(operation: (client: typeof prisma) => Promise<T>) {
    return runPrismaWithReconnect(operation, {
        maxAttempts: 3,
        retryDelayMs: 700,
    });
}

function createResilientPrismaAdapter(): Adapter {
    const methodNames = [
        "createUser",
        "getUser",
        "getUserByEmail",
        "getUserByAccount",
        "updateUser",
        "deleteUser",
        "linkAccount",
        "unlinkAccount",
        "getSessionAndUser",
        "createSession",
        "updateSession",
        "deleteSession",
        "createVerificationToken",
        "useVerificationToken",
    ] as const;

    const adapter = {} as Record<(typeof methodNames)[number], (...args: any[]) => Promise<any>>;

    for (const methodName of methodNames) {
        adapter[methodName] = async (...args: any[]) =>
            authDb(async (client) => {
                const liveAdapter = PrismaAdapter(client) as Adapter & Record<string, (...innerArgs: any[]) => Promise<any>>;
                const method = liveAdapter[methodName];
                if (typeof method !== "function") {
                    throw new Error(`NextAuth adapter method is unavailable: ${methodName}`);
                }
                return (method as (...innerArgs: any[]) => Promise<any>)(...(args as any[]));
            });
    }

    return adapter as unknown as Adapter;
}

export const authOptions: NextAuthOptions = {
    adapter: createResilientPrismaAdapter() as any,
    session: {
        strategy: "jwt",
    },
    pages: {
        signIn: "/auth/signin",
    },
    providers: [
        GoogleProvider({
            clientId: process.env.GOOGLE_CLIENT_ID!,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
            // Auto-promote system admin on sign in if not already
            profile(profile) {
                return {
                    id: profile.sub,
                    name: profile.name,
                    email: profile.email,
                    image: profile.picture,
                    role: profile.email === SYSTEM_ADMIN_EMAIL ? "SYSTEM_ADMIN" : "MEMBER",
                    organizationId: null,
                };
            },
        }),
        CredentialsProvider({
            name: "Organization Credentials",
            credentials: {
                organizationId: { label: "Organization ID", type: "text" },
                username: { label: "Username / Email", type: "text" },
                password: { label: "Password", type: "password" },
                accessRole: { label: "Access role", type: "text" },
            },
            async authorize(credentials) {
                if (!credentials?.organizationId || !credentials?.username || !credentials?.password) {
                    throw new Error("Missing credentials");
                }

                // Verify the organization exists
                const org = await authDb((client) =>
                    client.organization.findUnique({
                        where: { id: credentials.organizationId },
                    })
                );

                if (!org) {
                    throw new Error("Invalid Organization ID");
                }

                // Find user by username AND organizationId
                const user = await authDb((client) =>
                    client.user.findFirst({
                        where: {
                            organizationId: credentials.organizationId,
                            OR: [
                                { username: credentials.username },
                                { email: credentials.username },
                            ],
                        },
                    })
                );

                if (!user || !user.password) {
                    throw new Error("Invalid username or password");
                }

                // Verify password
                const isValid = await bcrypt.compare(credentials.password, user.password);

                if (!isValid) {
                    throw new Error("Invalid username or password");
                }

                if (
                    isAccountRole(credentials.accessRole) &&
                    credentials.accessRole !== "SYSTEM_ADMIN" &&
                    user.role !== credentials.accessRole
                ) {
                    throw new Error(`This account is registered as ${getRoleLabel(user.role)}.`);
                }

                return {
                    id: user.id,
                    name: user.name,
                    email: user.email,
                    role: user.role,
                    organizationId: user.organizationId,
                    designation: user.designation,
                };
            },
        }),
    ],
    callbacks: {
        async signIn({ user, account, profile }) {
            // Strict invite-only for OAuth (Google)
            const userEmail = user.email ?? null;
            if (account?.provider === "google" && userEmail) {
                if (userEmail === SYSTEM_ADMIN_EMAIL) {
                    // Ensure system admin account is linked
                    const adminUser = await authDb((client) =>
                        client.user.findUnique({ where: { email: userEmail } })
                    );
                    if (adminUser) {
                        const existingAccount = await authDb((client) =>
                            client.account.findFirst({
                                where: { userId: adminUser.id, provider: "google" }
                            })
                        );
                        if (!existingAccount && account.providerAccountId) {
                            await authDb((client) =>
                                client.account.create({
                                    data: {
                                        userId: adminUser.id,
                                        type: account.type,
                                        provider: account.provider,
                                        providerAccountId: account.providerAccountId,
                                        refresh_token: account.refresh_token,
                                        access_token: account.access_token,
                                        expires_at: account.expires_at,
                                        token_type: account.token_type,
                                        scope: account.scope,
                                        id_token: account.id_token,
                                    }
                                })
                            );
                        }
                    }
                    return true;
                }

                // Check if the user email was pre-registered in the DB by an admin
                const existingUser = await authDb((client) =>
                    client.user.findUnique({
                        where: { email: userEmail },
                        include: { accounts: { where: { provider: "google" } } }
                    })
                );

                if (!existingUser) {
                    // Email not invited — block access
                    return "/auth/signin?error=AccessDenied";
                }

                // Email exists but no Google account linked yet (invited via email, first Google login)
                // Auto-link the Google account to the existing user
                if (existingUser.accounts.length === 0 && account.providerAccountId) {
                    await authDb((client) =>
                        client.account.create({
                            data: {
                                userId: existingUser.id,
                                type: account.type,
                                provider: account.provider,
                                providerAccountId: account.providerAccountId,
                                refresh_token: account.refresh_token,
                                access_token: account.access_token,
                                expires_at: account.expires_at,
                                token_type: account.token_type,
                                scope: account.scope,
                                id_token: account.id_token,
                            }
                        })
                    );
                    // Update user's token.sub to the existing user's ID
                    user.id = existingUser.id;
                }
            }
            return true;
        },
        async jwt({ token, user, trigger, session }) {
            // Initial sign in
            if (user) {
                token.role = user.role;
                token.organizationId = (user as any).organizationId || null;
                token.designation = (user as any).designation || null;
            }

            if (typeof (token as any).organizationName === "undefined") {
                (token as any).organizationName = null;
            }

            if (typeof token.organizationLogo === "undefined") {
                token.organizationLogo = null;
            }
            const isStaleStateVersion = (token as any).stateVersion !== AUTH_STATE_VERSION;

            if (typeof token.onboardingDone === "undefined") {
                token.onboardingDone = token.role === "SYSTEM_ADMIN" ? true : false;
            }

            if (!Array.isArray((token as any).allowedTools)) {
                token.allowedTools = token.role === "SYSTEM_ADMIN" ? [...ALL_TOOLS] : [];
            }

            const cachedRole = typeof token.role === "string" && token.role.length > 0;
            const cachedTools = Array.isArray((token as any).allowedTools);
            const cachedOrgState = typeof token.organizationId !== "undefined";

            if (!(token as any).userStateSyncedAt && cachedRole && cachedTools && cachedOrgState) {
                (token as any).userStateSyncedAt = Date.now();
            }

            // Sync with DB on sign-in and then only periodically to avoid
            // exhausting the database pool during frequent session checks.
            const lastSyncedAt = Number((token as any).userStateSyncedAt || 0);
            const shouldRefreshFromDb =
                Boolean(token.sub) && (
                    Boolean(user) ||
                    trigger === "update" ||
                    !token.role ||
                    !Array.isArray((token as any).allowedTools) ||
                    !lastSyncedAt ||
                    isStaleStateVersion ||
                    Date.now() - lastSyncedAt > AUTH_STATE_REFRESH_MS
                );

            if (shouldRefreshFromDb && token.sub) {
                const dbUser = await authDb((client) =>
                    client.user.findUnique({
                        where: { id: token.sub },
                        select: {
                            role: true,
                            organizationId: true,
                            designation: true,
                            onboardingDone: true,
                            allowedTools: true,
                            organization: {
                                select: {
                                    allowedTools: true,
                                    name: true,
                                    logo: true,
                                }
                            }
                        },
                    })
                );

                // Auto-promote system admin if they somehow lose the role
                if (token.email === SYSTEM_ADMIN_EMAIL && dbUser?.role !== "SYSTEM_ADMIN") {
                    await authDb((client) =>
                        client.user.update({
                            where: { id: token.sub },
                            data: { role: "SYSTEM_ADMIN" },
                        })
                    );
                    token.role = "SYSTEM_ADMIN";
                    token.allowedTools = [...ALL_TOOLS];
                    token.organizationId = null;
                    token.designation = null;
                    (token as any).organizationName = null;
                    token.organizationLogo = null;
                    token.onboardingDone = true; // System admin skips onboarding
                } else if (dbUser) {
                    token.role = dbUser.role;
                    token.organizationId = dbUser.organizationId;
                    token.designation = dbUser.designation;
                    (token as any).organizationName = dbUser.organization?.name || null;
                    token.organizationLogo = dbUser.organization?.logo || null;
                    token.onboardingDone = dbUser.onboardingDone;

                    const orgTools = normalizeToolIds(dbUser.organization?.allowedTools || []);

                    if (dbUser.role === "SYSTEM_ADMIN") {
                        token.allowedTools = [...ALL_TOOLS];
                    } else if (dbUser.role === "ORG_ADMIN") {
                        token.allowedTools = orgTools;
                    } else {
                        const userTools = normalizeToolIds(dbUser.allowedTools);
                        token.allowedTools = orgTools.filter((tool) => userTools.includes(tool));
                    }
                }

                (token as any).userStateSyncedAt = Date.now();
                (token as any).stateVersion = AUTH_STATE_VERSION;
            }
            return token;
        },
        async session({ session, token }) {
            if (session.user) {
                session.user.id = token.sub as string;
                (session.user as any).role = token.role;
                (session.user as any).organizationId = token.organizationId;
                (session.user as any).organizationName = (token as any).organizationName || null;
                session.user.organizationLogo = token.organizationLogo || null;
                (session.user as any).designation = token.designation || null;
                (session.user as any).allowedTools = token.allowedTools;
                (session.user as any).onboardingDone = token.onboardingDone;
            }
            return session;
        },
    },
};
