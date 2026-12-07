import { AboutScreen } from "@/features/account/about-screen";

/**
 * `/account/about`, pushed on the Account tab's stack from its About row; a
 * route file only, its body in `features/account/` (apps/mobile/AGENTS.md, Files).
 */
export default function AboutRoute() {
  return <AboutScreen />;
}
