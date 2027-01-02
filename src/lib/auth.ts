import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError } from "better-auth/api";
import { username } from "better-auth/plugins";
import { sql } from "drizzle-orm";

import { db } from "@/db";
import * as schema from "@/db/auth-schema";
import { userRole } from "@/db/authorization-schema";
import { memberProfile } from "@/db/administration-schema";
import { emailPasswordResetLink, finishPasswordRecovery, passwordResetIdentifier, PASSWORD_LINK_LIFETIME_SECONDS } from "@/features/authorization/password-recovery-service";
import { passwordRecovery } from "@/features/authorization/password-recovery-plugin";
import { sendsEmail } from "@/platform/email";

export const auth = betterAuth({
  // A callback extends Better Auth's base-URL trust instead of replacing it.
  trustedOrigins: () => (process.env.BETTER_AUTH_TRUSTED_ORIGINS ?? "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),

  // Render supplies this client-IP header; keep other hosts' defaults unchanged.
  advanced: process.env.RENDER === "true"
    ? { ipAddress: { ipAddressHeaders: ["cf-connecting-ip"] } }
    : undefined,

  database: drizzleAdapter(db, {
    provider: "pg",
    schema,
  }),

  // Better Auth no longer writes the issuer itself. Ours is required, and password recovery looks for it.
  account: { additionalFields: { issuer: { type: "string", required: true, input: false, returned: false } } },

  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
    resetPasswordTokenExpiresIn: PASSWORD_LINK_LIFETIME_SECONDS,
    // The answer doesn't wait for the email. Neither its words nor its speed tell whether an account exists.
    sendResetPassword: sendsEmail() ? async ({ user, token }) => {
      void emailPasswordResetLink(user, token).catch((error) => console.error("A password email was not sent.", error));
    } : undefined,
    revokeSessionsOnPasswordReset: true,
    onPasswordReset: async ({ user }) => finishPasswordRecovery(user.id),
  },

  verification: {
    storeIdentifier: {
      default: "plain",
      overrides: {
        "reset-password:": { hash: async (identifier) => passwordResetIdentifier(identifier) },
      },
    },
  },

  databaseHooks: {
    account: {
      create: {
        // Only a username and password sign someone in here. Another way to sign in must bring its own issuer first.
        before: async (account) => account.providerId === "credential" && { data: { ...account, issuer: "local:credential" } },
      },
    },
    session: {
      create: {
        before: async (session) => {
          const [profile] = await db.select({ status: memberProfile.status }).from(memberProfile)
            .where(sql`${memberProfile.userId} = ${session.userId}`);
          if (profile && profile.status !== "active") {
            throw new APIError("FORBIDDEN", { code: "ACCOUNT_SUSPENDED", message: "This account is suspended. Contact Serrian Tide support." });
          }
        },
        after: async (session) => {
          await db.insert(memberProfile).values({ userId: session.userId, lastSignInAt: new Date() })
            .onConflictDoUpdate({ target: memberProfile.userId, set: { lastSignInAt: new Date() } });
        },
      },
    },
    user: {
      create: {
        after: async (user) => {
          await db
            .insert(userRole)
            .values({
              userId: user.id,
              role: "player",
            })
            .onConflictDoNothing();
        },
      },
    },
  },

  plugins: [
    passwordRecovery(),
    username({
      immutableUsername: true,
    }),
  ],
  rateLimit: { enabled: true, customRules: { "/request-password-reset": { window: 15 * 60, max: 5 } } },
});
