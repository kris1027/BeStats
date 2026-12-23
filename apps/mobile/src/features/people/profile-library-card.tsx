import type { V1ProfileLibraryEntry } from "@bestats/core/api/v1/people";
import type { LibraryPageKey } from "@bestats/core/catalog/library-list";
import type { Href } from "expo-router";
import { View } from "react-native";
import { faceWords } from "@/features/cards/card-face";
import { CardLink } from "@/features/cards/card-link";
import { CardOverlay } from "@/features/cards/card-overlay";
import { PosterFrame } from "@/features/cards/poster-card";
import { CardCaption, CardLine } from "@/features/library/card-caption";
import { profileCardView } from "@/features/people/profile-card-view";

/**
 * One title on a profile's library page (spec 0044, AC-7), drawn from the
 * Library card's own pieces. It has no quick action and no menu, since the
 * title is on someone else's list, not the viewer's; a tap opens the title's
 * page, where the viewer's own controls are. A title the catalog no longer has
 * opens nothing.
 */
export function ProfileLibraryCard({
  entry,
  page,
  own,
  width,
}: {
  entry: V1ProfileLibraryEntry;
  page: LibraryPageKey;
  own: boolean;
  width: number;
}) {
  const view = profileCardView(entry, page, own);
  const label = [view.name, ...faceWords(view.face)].join(", ");
  const body = (
    <>
      <PosterFrame
        width={width}
        imageUrl={view.imageUrl}
        recyclingKey={`${entry.type}:${entry.id}`}
        name={view.name}
      >
        <CardOverlay face={view.face} width={width} fill />
      </PosterFrame>
      {view.kind === "title" ? (
        <CardCaption name={view.name} width={width}>
          {view.episodeLine ? <CardLine>{view.episodeLine}</CardLine> : null}
        </CardCaption>
      ) : null}
    </>
  );
  return view.kind === "missing" ? (
    <View
      accessible
      accessibilityLabel={label}
      style={{ width }}
      className="gap-2.5"
    >
      {body}
    </View>
  ) : (
    <CardLink
      href={entry.path as Href}
      title={view.name}
      label={label}
      width={width}
    >
      {body}
    </CardLink>
  );
}
