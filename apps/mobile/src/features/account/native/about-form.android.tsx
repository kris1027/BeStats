import {
  Card,
  Column,
  Host,
  LazyColumn,
  RNHostView,
  Row,
  Text,
  TextButton,
} from "@expo/ui/jetpack-compose";
import { fillMaxWidth, padding } from "@expo/ui/jetpack-compose/modifiers";

import { GROUPED_CARD_COLORS } from "@/ui/native/grouped-card";
import { tokenColor } from "@/ui/theme/token-vars";

import type { AboutCredit, AboutFormProps } from "./about-form-props";
import { Rows } from "./grouped-rows";

/**
 * About on Android as Material cards in a lazy column
 * (prompts/mobile-native-segmented-switch.md at v0.0.105, part 2, decision 11), the
 * logos and icon key React Native views inside `RNHostView`, as on iOS.
 *
 * Governed by apps/mobile/AGENTS.md, Styling.
 */
export function AboutForm(props: AboutFormProps) {
  return (
    <Host colorScheme="dark" style={{ flex: 1 }}>
      <LazyColumn
        verticalArrangement={{ spacedBy: 16 }}
        contentPadding={{ start: 16, top: 16, end: 16, bottom: 32 }}
      >
        <Card colors={GROUPED_CARD_COLORS} modifiers={[fillMaxWidth()]}>
          <Column modifiers={[padding(20, 20, 20, 20)]}>
            <Text style={{ typography: "headlineMedium", fontWeight: "bold" }}>
              BeStats
            </Text>
            <Text color={tokenColor("color-text-secondary")}>
              {`Version ${props.version}`}
            </Text>
          </Column>
        </Card>
        <Card colors={GROUPED_CARD_COLORS} modifiers={[fillMaxWidth()]}>
          <RNHostView matchContents modifiers={[padding(20, 20, 20, 20)]}>
            {props.iconKey}
          </RNHostView>
        </Card>
        <Credit credit={props.tmdb} />
        <Credit credit={props.igdb} />
        <Rows rows={props.legal} />
        <Row verticalAlignment="center">
          <Text color={tokenColor("color-muted-foreground")}>
            {props.credit.prefix}
          </Text>
          <TextButton onClick={props.credit.onPress}>
            <Text>{props.credit.handle}</Text>
          </TextButton>
        </Row>
      </LazyColumn>
    </Host>
  );
}

function Credit({ credit }: { credit: AboutCredit }) {
  return (
    <Card colors={GROUPED_CARD_COLORS} modifiers={[fillMaxWidth()]}>
      <Column
        verticalArrangement={{ spacedBy: 8 }}
        modifiers={[padding(20, 20, 20, 20)]}
      >
        <RNHostView matchContents>{credit.logo}</RNHostView>
        <Text color={tokenColor("color-muted-foreground")}>{credit.text}</Text>
      </Column>
    </Card>
  );
}
