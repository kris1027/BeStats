import { Button, ContentUnavailableView, Host } from "@expo/ui/swift-ui";
import {
  buttonStyle,
  controlSize,
  dynamicTypeSize,
  tint,
} from "@expo/ui/swift-ui/modifiers";

import { tokenColor } from "@/ui/theme/token-vars";

import type { StatePanelTone, StatePanelViewProps } from "./state-panel-props";
import { buttonLook, contentUnavailableAvailable } from "./system-glass";

/** Each tone's SF Symbol, the twin of the web's Lucide icon. */
const SYMBOLS = {
  empty: "tray",
  error: "exclamationmark.triangle",
  "signed-out": "person.crop.circle",
} as const satisfies Record<StatePanelTone, string>;

/**
 * Whether `NativeStatePanel` can draw here: `ContentUnavailableView` needs
 * iOS 17, and the app supports 16.4, where `StatePanel` draws a
 * `GroupedSurface` panel (prompts/mobile-native-state-panel.md at v0.0.105;
 * prompts/mobile-grouped-surfaces.md, decision 4). The Android twin always
 * can, so the platform choice lives in the file suffix alone.
 *
 * Governed by apps/mobile/AGENTS.md, Styling.
 */
export function nativeStatePanelAvailable(): boolean {
  return contentUnavailableAvailable();
}

/**
 * An empty, error or signed out state as Apple's own `ContentUnavailableView`
 * on iOS 17 and later (prompts/mobile-native-state-panel.md at v0.0.105, decision 2): the
 * system symbol, title and description in the system's text styles, which
 * follow Dynamic Type, and the one way out as a native button, drawn as
 * `PlatformButton` draws its primary action (`controlSize("large")` for 44pt,
 * AGENTS.md section 3). No card: the page background shows through.
 */
export function NativeStatePanel({
  tone,
  title,
  description,
  action,
}: StatePanelViewProps) {
  return (
    <Host
      colorScheme="dark"
      matchContents={{ vertical: true }}
      style={{ width: "100%" }}
    >
      <ContentUnavailableView
        title={title}
        systemImage={SYMBOLS[tone]}
        // Never undefined: the native view skips a prop that goes away and
        // would keep the old words on screen ("Request sent" after a cancel).
        description={description ?? ""}
        actions={
          action ? (
            <Button
              label={action.label}
              onPress={action.onPress}
              modifiers={[
                buttonStyle(buttonLook(true)),
                tint(tokenColor("color-secondary")),
                controlSize("large"),
                dynamicTypeSize({ max: "accessibility1" }),
              ]}
            />
          ) : undefined
        }
      />
    </Host>
  );
}
