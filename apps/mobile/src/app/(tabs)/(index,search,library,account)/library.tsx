import { LibraryScreen } from "@/features/library/library-screen";

/**
 * `/library`: the Library tab's root, every library page from core's
 * `libraryPages`, picked by its `type` and `path` params
 * (prompts/mobile-library-tabs.md at v0.0.105, decision 2).
 */
export default function LibraryTab() {
  return <LibraryScreen />;
}
