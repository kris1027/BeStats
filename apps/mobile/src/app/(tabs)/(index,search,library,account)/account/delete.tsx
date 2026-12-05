import { DeleteAccountScreen } from "@/features/account/delete-account-screen";

/**
 * `/account/delete`, pushed on the Account tab's stack from its Delete row; a
 * route file only, its body in `features/account/` (apps/mobile/AGENTS.md, Files), so
 * the store's deletion requirement has one screen (AGENTS.md section 1).
 */
export default function DeleteAccountRoute() {
  return <DeleteAccountScreen />;
}
