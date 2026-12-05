import { ForgotPasswordScreen } from "@/features/auth/forgot-password-screen";

/**
 * `/forgot-password`, the reset link request; a route file only, its body in `features/auth/`
 * (spec 0040, AC-3; apps/mobile/AGENTS.md, Files).
 */
export default function ForgotPasswordRoute() {
  return <ForgotPasswordScreen />;
}
