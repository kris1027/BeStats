import { TMDB_APP_ATTRIBUTION } from "@bestats/core/legal/attribution";
import {
  CREDIT_LINE_PREFIX,
  IGDB_ATTRIBUTION,
  IGDB_HOME_URL,
  OPERATOR_GITHUB_URL,
  OPERATOR_HANDLE,
  PRIVACY_LABEL,
  PRIVACY_PATH,
  TERMS_LABEL,
  TERMS_PATH,
  TMDB_HOME_URL,
} from "@bestats/core/legal/operator";
import { Image } from "expo-image";
import { Pressable, View } from "react-native";
import { IconKey } from "@/features/account/icon-key";
import { AboutForm } from "@/features/account/native/about-form";
import { appVersion } from "@/lib/api";
import { getPublicEnv } from "@/lib/env";
import { useOpenLink } from "@/ui/open-link";

/**
 * The official logo files, copied byte for byte from the web's `public/`
 * (`lib/legal-logos.test.ts` checks the same hashes the web tests do), since
 * TMDB's and IGDB's terms forbid altering them.
 */
const TMDB_LOGO = require("../../../assets/legal/tmdb-logo.svg");
const IGDB_LOGO = require("../../../assets/legal/igdb-logo.svg");

/**
 * Logo heights: TMDB's smaller than the BeStats title, as TMDB's terms ask.
 * IGDB's file draws its letters inside a frame, only 23.9 of its 55 units
 * tall (y 12.3 to 36.2), so a box as tall as TMDB's left its letters under
 * half TMDB's height; the box is scaled so the letters match TMDB's instead.
 * Widths follow each file's viewBox (273.42 × 35.52 and 114 × 55).
 */
const LOGO_LETTER_HEIGHT = 14;
const TMDB_LOGO_SIZE = {
  height: LOGO_LETTER_HEIGHT,
  width: (LOGO_LETTER_HEIGHT * 273.42) / 35.52,
};
const IGDB_LOGO_HEIGHT = (LOGO_LETTER_HEIGHT * 55) / (36.2 - 12.3);
const IGDB_LOGO_SIZE = {
  height: IGDB_LOGO_HEIGHT,
  width: (IGDB_LOGO_HEIGHT * 114) / 55,
};

/**
 * About (spec 0033, AC-14; prompts/mobile-offline-about.md at v0.0.105, decisions 7 to
 * 9): the app name and version, then TMDB's logo and the notice its API
 * terms require (worded for an application), then IGDB's logo and credit,
 * all from core. Each logo opens its site. Below them, the Privacy Policy and
 * Terms of Service open in the phone's browser
 * (prompts/mobile-about-legal-links.md at v0.0.105). The icon key sits under the version
 * and the credit line at the end, as in the web's footer
 * (prompts/mobile-look-account.md at v0.0.105, decision 9), all in the platform's own
 * grouped list (`features/account/native/about-form.tsx`;
 * prompts/mobile-native-segmented-switch.md at v0.0.105, part 2, decision 11).
 * Public, like the catalog it credits, so it needs no session.
 */
export function AboutScreen() {
  const openLink = useOpenLink();
  const legal = (path: string, label: string) => ({
    label,
    role: "link" as const,
    hint: `Opens the ${label} in your browser`,
    // Built on press from the API's origin, which also serves the pages, so
    // a missing config fails only when tapped, never while rendering.
    onPress: () =>
      openLink(() => `${getPublicEnv().EXPO_PUBLIC_API_BASE_URL}${path}`),
  });
  return (
    <AboutForm
      version={appVersion()}
      iconKey={
        <View className="w-full">
          <IconKey />
        </View>
      }
      tmdb={{
        logo: (
          <LogoLink
            url={TMDB_HOME_URL}
            label="TMDB"
            source={TMDB_LOGO}
            size={TMDB_LOGO_SIZE}
          />
        ),
        text: TMDB_APP_ATTRIBUTION,
      }}
      igdb={{
        logo: (
          <LogoLink
            url={IGDB_HOME_URL}
            label="IGDB"
            source={IGDB_LOGO}
            size={IGDB_LOGO_SIZE}
          />
        ),
        text: IGDB_ATTRIBUTION,
      }}
      legal={[
        legal(PRIVACY_PATH, PRIVACY_LABEL),
        legal(TERMS_PATH, TERMS_LABEL),
      ]}
      credit={{
        prefix: CREDIT_LINE_PREFIX,
        handle: OPERATOR_HANDLE,
        hint: "Opens github.com in your browser",
        onPress: () => openLink(OPERATOR_GITHUB_URL),
      }}
    />
  );
}

/** A logo as a 44pt link to its site, read by screen readers by name. */
function LogoLink({
  url,
  label,
  source,
  size,
}: {
  url: string;
  label: string;
  source: number;
  size: { width: number; height: number };
}) {
  const openLink = useOpenLink();
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={label}
      accessibilityHint={`Opens ${url.replace("https://", "")}`}
      onPress={() => openLink(url)}
      className="min-h-11 self-start justify-center"
    >
      <Image
        source={source}
        style={size}
        contentFit="contain"
        accessible={false}
      />
    </Pressable>
  );
}
