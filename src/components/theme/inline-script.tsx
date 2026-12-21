"use client";

/**
 * A script that runs as the browser parses the server's HTML. Rendered on
 * the client it is inert (`text/plain`), so React doesn't warn about a
 * script it would never run.
 */
export function InlineScript({ html }: { html: string }) {
  return (
    <script
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
