import { SignUpScreen } from "@/features/auth/sign-up-screen";

/**
 * `/sign-up`, the create account modal over the tabs; a route file only, its body in `features/auth/`
 * (spec 0040, AC-3; apps/mobile/AGENTS.md, Files).
 */
export default function SignUpRoute() {
  return <SignUpScreen />;
}
