import { ChangePasswordScreen } from "@/features/account/change-password-screen";

/**
 * `/account/password`, pushed on the Account tab's stack from its Change
 * password row; a route file only, its body in `features/account/`
 * (apps/mobile/AGENTS.md, Files; prompts/mobile-look-account.md at v0.0.105, decision 3),
 * so the private screen rechecks the session itself (AGENTS.md section 11).
 */
export default function ChangePasswordRoute() {
  return <ChangePasswordScreen />;
}
