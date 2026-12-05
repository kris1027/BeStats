import {
  Button,
  Form,
  Host,
  HStack,
  RNHostView,
  Section,
  Text,
  VStack,
} from "@expo/ui/swift-ui";
import {
  accessibilityAddTraits,
  accessibilityHint,
  accessibilityLabel,
  buttonStyle,
  font,
  foregroundStyle,
  scrollContentBackground,
  tint,
} from "@expo/ui/swift-ui/modifiers";

import { tokenColor } from "@/ui/theme/token-vars";

import type { AboutCredit, AboutFormProps } from "./about-form-props";
import { Rows } from "./grouped-rows";

const SECONDARY = { type: "hierarchical", style: "secondary" } as const;

/**
 * About on iOS as SwiftUI's inset grouped `Form`
 * (prompts/mobile-native-segmented-switch.md at v0.0.105, part 2, decision 11): the
 * name and version, the icon key, TMDB's and IGDB's logos and notices, the
 * legal pages as rows, and the credit line under them. The logos and the
 * icon key stay React Native views (the byte for byte logo files and the
 * app's SVG marks) inside `RNHostView`.
 *
 * Governed by apps/mobile/AGENTS.md, Styling.
 */
export function AboutForm(props: AboutFormProps) {
  return (
    <Host colorScheme="dark" style={{ flex: 1 }}>
      <Form
        modifiers={[
          tint(tokenColor("color-primary")),
          // The stack's page background shows through, as on every screen.
          scrollContentBackground("hidden"),
        ]}
      >
        <Section>
          <Text
            modifiers={[
              font({ textStyle: "title", weight: "bold" }),
              accessibilityAddTraits(["isHeader"]),
            ]}
          >
            BeStats
          </Text>
          <Text modifiers={[foregroundStyle(SECONDARY)]}>
            {`Version ${props.version}`}
          </Text>
        </Section>
        <Section>
          <RNHostView matchContents>{props.iconKey}</RNHostView>
        </Section>
        <Credit credit={props.tmdb} />
        <Credit credit={props.igdb} />
        <Rows rows={props.legal} />
        <Section>
          <HStack spacing={4}>
            <Text modifiers={[foregroundStyle(SECONDARY)]}>
              {props.credit.prefix}
            </Text>
            <Button
              label={props.credit.handle}
              onPress={props.credit.onPress}
              modifiers={[
                buttonStyle("plain"),
                accessibilityLabel(props.credit.handle),
                accessibilityHint(props.credit.hint),
                accessibilityAddTraits(["isLink"]),
              ]}
            />
          </HStack>
        </Section>
      </Form>
    </Host>
  );
}

function Credit({ credit }: { credit: AboutCredit }) {
  return (
    <Section>
      <VStack alignment="leading" spacing={8}>
        <RNHostView matchContents>{credit.logo}</RNHostView>
        <Text modifiers={[foregroundStyle(SECONDARY)]}>{credit.text}</Text>
      </VStack>
    </Section>
  );
}
