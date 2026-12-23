import { ProfileScreen } from "@/features/people/profile-screen";

/**
 * `/users/{username}`, pushed on the current tab's stack from a People row or
 * Account's card (spec 0044, AC-4). The app's own address, never a web page or
 * a deep link, since profiles show inside the app only (AGENTS.md section 1).
 */
export default function UserRoute() {
  return <ProfileScreen />;
}
