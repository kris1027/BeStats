import { SeasonScreen } from "@/features/titles/season-screen";

/**
 * `/shows/{id}/season/{number}`, the web's season path, inside every tab's
 * stack so a season opened from Search keeps Search's back stack
 * (prompts/mobile-title-tracking.md at v0.0.105, decision 7).
 */
export default function SeasonRoute() {
  return <SeasonScreen />;
}
