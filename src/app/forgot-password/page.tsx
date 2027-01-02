import { connection } from "next/server";
import { AuthCard } from "@/components/auth-card";
import { sendsEmail } from "@/platform/email";
import { EmailLinkForm } from "./email-link-form";
import { RecoveryCodeForm } from "./recovery-code-form";

export default async function ForgotPasswordPage() {
  await connection(); // Whether the site sends email is a setting of the running server, not of the build.
  const email = sendsEmail();
  return <AuthCard current="/forgot-password" title="Forgot your password?" description={email ? "Get a link by email, or use a saved recovery code." : "Use a saved recovery code to choose a new password."}>
    {email && <EmailLinkForm />}
    <RecoveryCodeForm />
  </AuthCard>;
}
