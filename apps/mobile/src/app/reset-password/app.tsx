import { ResetPasswordScreen } from "@/features/auth/reset-password-screen";

/**
 * `/reset-password/app`, where a password reset link lands; a route file only, its body in `features/auth/`
 * (spec 0040, AC-3; apps/mobile/AGENTS.md, Files).
 */
export default function ResetPasswordRoute() {
  return <ResetPasswordScreen />;
}
