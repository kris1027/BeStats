import type { ReactNode } from "react";
import { Text } from "@/ui/text";

/**
 * A title page section's heading (prompts/media-detail-redesign.md): 20pt
 * bold, inset to the page's side gutter, and a header for screen readers
 * so the rotor can jump between sections.
 */
export function SectionHeading({ children }: { children: ReactNode }) {
  return (
    <Text
      accessibilityRole="header"
      className="px-4 text-xl font-bold tracking-tight text-foreground"
    >
      {children}
    </Text>
  );
}
