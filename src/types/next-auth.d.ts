import { DefaultSession, DefaultUser } from "next-auth";
import { JWT, DefaultJWT } from "next-auth/jwt";

type NexoraRole = "SYSTEM_ADMIN" | "ORG_ADMIN" | "MEMBER";

declare module "next-auth" {
    interface Session {
        user: {
            id: string;
            role: NexoraRole;
            organizationId: string | null;
            organizationName?: string | null;
            organizationLogo?: string | null;
            designation?: string | null;
            allowedTools: string[];
            onboardingDone?: boolean;
        } & DefaultSession["user"];
    }

    interface User extends DefaultUser {
        role: NexoraRole;
        organizationId: string | null;
        designation?: string | null;
    }
}

declare module "next-auth/jwt" {
    interface JWT extends DefaultJWT {
        sub: string;
        role: NexoraRole;
        organizationId: string | null;
        organizationName?: string | null;
        organizationLogo?: string | null;
        designation?: string | null;
        allowedTools?: string[];
        onboardingDone?: boolean;
    }
}
