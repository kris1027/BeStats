/**
 * Material Symbols drawn by Compose on Android, as vector drawables: Compose's
 * `Icon` and the native toolbar take an image source, not an SVG component,
 * so these sit beside the lucide set rather than in it, and screens still
 * reach every icon through `@/ui/icons` (apps/mobile/AGENTS.md, Styling;
 * spec 0041, AC-5 and AC-7). Each is mirrored for right to left.
 */
export const MATERIAL_ICONS = {
  /** arrow_back: the platforms view's Back to filters. */
  arrowBack: require("../../../assets/icons/arrow_back.xml"),
  /** chevron_right: the decorative chevron on the Platforms row. */
  chevronRight: require("../../../assets/icons/chevron_right.xml"),
  /** filter_list: Search's Filters toolbar button. */
  filterList: require("../../../assets/icons/filter_list.xml"),
  /** more_vert: the menu about a person, in the header and on a row. */
  moreVert: require("../../../assets/icons/more_vert.xml"),
} as const;
