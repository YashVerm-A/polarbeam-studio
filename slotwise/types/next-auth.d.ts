import type { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      tenantId: string;
      role: string;
      sessionVersion: number;
    } & DefaultSession["user"];
  }

  interface User {
    tenantId: string;
    role: string;
    sessionVersion: number;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    tenantId: string;
    role: string;
    sessionVersion: number;
  }
}
