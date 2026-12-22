import { readFile } from "node:fs/promises";
import path from "node:path";

import { cacheLife } from "next/cache";
import { ImageResponse } from "next/og";

/** The size link previews are shown at (Open Graph's usual one). */
export const linkPreviewSize = { width: 1200, height: 630 };

// Drawn outside the page, where the stylesheet's tokens don't reach: these
// are their light values (`surface-card`, `pink`, `ink`, `ink-secondary`).
const colours = {
  card: "#fffdfc",
  pink: "#ec4f9c",
  ink: "#1c1a22",
  inkSecondary: "#3d3844",
};

const folder = path.join(process.cwd(), "src/components/public");

/**
 * The picture a shared link to Ambrie shows, as a PNG: the design system's
 * link preview (its Marketing templates), with the pattern on the left
 * third, and the logo, the tagline and one line on a card on the right.
 * Sizes are the template's, drawn there at 480 wide, times 2.5, but for the
 * last line's, a little smaller to stay on one line.
 */
export async function linkPreview({
  tagline,
  body,
}: {
  tagline: string;
  body: string;
}): Promise<ArrayBuffer> {
  // Lets the route be drawn at build time: it only changes with a deploy.
  "use cache";
  cacheLife("max");

  const [tile, outfitMedium, outfitSemiBold, dmSans] = await Promise.all(
    [
      "niche-repeat-tile.svg",
      "link-preview/fonts/Outfit-Medium.ttf",
      "link-preview/fonts/Outfit-SemiBold.ttf",
      "link-preview/fonts/DMSans-Regular.ttf",
    ].map((file) => readFile(path.join(folder, file))),
  );

  const image = new ImageResponse(
    <div
      style={{
        display: "flex",
        width: "100%",
        height: "100%",
        backgroundColor: colours.card,
        color: colours.ink,
      }}
    >
      <div
        style={{
          width: 400,
          height: "100%",
          backgroundImage: `url(data:image/svg+xml;base64,${tile.toString("base64")})`,
          backgroundSize: "100px 112.5px",
        }}
      />
      <div
        style={{
          display: "flex",
          flex: 1,
          flexDirection: "column",
          justifyContent: "center",
          gap: 25,
          padding: 70,
        }}
      >
        {/* The Logo lockup at 2.5 times its header size: see ui/logo.tsx. */}
        <div style={{ display: "flex", alignItems: "flex-end" }}>
          <svg viewBox="0 0 48 60" width={60} height={75} fill={colours.pink}>
            <path d="M0 60V24A24 24 0 0 1 48 24V60H34V26A10 10 0 0 0 14 26V60Z" />
            <circle cx="24" cy="47" r="5" />
          </svg>
          <div
            style={{
              marginLeft: 1.85,
              // Down to the bottom of the mark: its line box ends lower.
              marginBottom: -4,
              fontFamily: "Outfit",
              fontWeight: 600,
              fontSize: 77.5,
              lineHeight: 0.82,
              letterSpacing: -1.25,
            }}
          >
            mbrie
          </div>
        </div>
        <div
          style={{
            fontFamily: "Outfit",
            fontWeight: 500,
            fontSize: 65,
            lineHeight: 1.1,
            letterSpacing: -0.75,
          }}
        >
          {tagline}
        </div>
        <div
          style={{
            fontFamily: "DM Sans",
            fontSize: 30,
            lineHeight: 1.4,
            color: colours.inkSecondary,
          }}
        >
          {body}
        </div>
      </div>
    </div>,
    {
      ...linkPreviewSize,
      fonts: [
        { name: "Outfit", data: outfitMedium, weight: 500 },
        { name: "Outfit", data: outfitSemiBold, weight: 600 },
        { name: "DM Sans", data: dmSans, weight: 400 },
      ],
    },
  );
  return image.arrayBuffer();
}
