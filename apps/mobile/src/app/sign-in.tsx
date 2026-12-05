import { SignInScreen } from "@/features/auth/sign-in-screen";

/**
 * `/sign-in`, the sign in modal over the tabs; a route file only, its body in `features/auth/`
 * (spec 0040, AC-3; apps/mobile/AGENTS.md, Files).
 */
export default function SignInRoute() {
  return <SignInScreen />;
}
