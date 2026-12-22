import { cardStyle } from "@/components/ui/styles";
import { cn } from "@/lib/utils";

import tileDark from "./niche-repeat-tile-dark.svg";
import tile from "./niche-repeat-tile.svg";

/**
 * The main part of a public page that isn't for reading at length: its
 * content on a card, over the design system's Niche repeat pattern from edge
 * to edge. Text never sits on the pattern itself.
 */
export function PatternMain({
  className,
  children,
}: {
  /** The card's width and spacing. */
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <main
      className="flex flex-1 flex-col items-center justify-center bg-niche-repeat px-space-4 py-space-10"
      // Named here rather than in the stylesheet, because the service worker
      // finds what to keep for the offline page in the page's HTML.
      style={
        {
          "--niche-tile-light": `url(${tile.src})`,
          "--niche-tile-dark": `url(${tileDark.src})`,
        } as React.CSSProperties
      }
    >
      <div
        className={cn(
          cardStyle,
          "flex w-full flex-col rounded-panel p-space-6 sm:p-space-8",
          className,
        )}
      >
        {children}
      </div>
    </main>
  );
}
