import type { ReactNode } from "react";
import { View, type ViewProps } from "react-native";

import { lengthToken, tokenColor } from "@/ui/theme/token-vars";

type Props = ViewProps & {
  /** Corner radius in points; defaults to `radius-panel`. */
  radius?: number;
  className?: string;
  children?: ReactNode;
};

/**
 * The flat grouped surface: an opaque `color-grouped` fill with no rim,
 * sheen, blur or shadow, the material of Account's native grouped list, for
 * content panels (Facts, notices, skeletons, the iOS 16 state panel). Glass
 * stays with `GlassPlate` for controls and anything over artwork, so the two
 * looks never mix (packages/core/AGENTS.md, Design rules;
 * prompts/mobile-grouped-surfaces.md, decisions 4 to 6). Opaque, so its text
 * contrast is the fill's alone (`tokens-contrast.test.ts`).
 */
export function GroupedSurface({
  radius = lengthToken("radius-panel"),
  style,
  children,
  ...rest
}: Props) {
  return (
    <View
      {...rest}
      style={[
        {
          backgroundColor: tokenColor("color-grouped"),
          borderRadius: radius,
          overflow: "hidden",
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}
