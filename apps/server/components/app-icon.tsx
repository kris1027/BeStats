import { cn } from "cn";

/**
 * The app icon (`public/app-icon.png`), drawn by the home page and the slim
 * header (spec 0038, AC-2, AC-4), with the iOS corner radius.
 *
 * A plain `<img>`: the image optimizer is closed (`app/AGENTS.md`, Images),
 * and a 9KB PNG gains nothing from one. `alt` is empty because every place
 * that draws it names the app in text beside it (AGENTS.md section 3).
 *
 * @param size The rendered size in CSS pixels, also the intrinsic size the
 *   browser reserves before the file loads.
 */
export function AppIcon({
  size,
  className,
}: {
  size: number;
  className?: string;
}) {
  return (
    // biome-ignore lint/performance/noImgElement: a static local icon, see the JSDoc above
    <img
      src="/app-icon.png"
      alt=""
      width={size}
      height={size}
      className={cn("rounded-[22%]", className)}
    />
  );
}
