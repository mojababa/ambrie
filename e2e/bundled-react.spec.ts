import { readFileSync } from "node:fs";
import path from "node:path";

import { expect, test } from "@playwright/test";

/** The React that Next.js puts in the app, which isn't the one in `node_modules/react`. */
const bundledReact = path.resolve("node_modules/next/dist/compiled");

/** Its modules, by the name they require each other by. */
const modules = {
  react: "react/cjs/react.production.js",
  scheduler: "scheduler/cjs/scheduler.production.js",
  "react-dom": "react-dom/cjs/react-dom.production.js",
  "react-dom/client": "react-dom/cjs/react-dom-client.production.js",
};

// Next.js hides the page that's left in an <Activity>, and shows it again on
// the way back. React used to lose track of a list there, and draw it twice
// (#160). In the app it takes a page left within moments of a change, so this
// goes through the same steps on React alone, where they always line up. It's
// what the patch to Next.js in `patches/` fixes.
test("the bundled React shows a list once when its page is left and returned to", async ({
  page,
}) => {
  const sources = Object.fromEntries(
    Object.entries(modules).map(([name, file]) => [
      name,
      readFileSync(path.join(bundledReact, file), "utf8"),
    ]),
  );
  await page.setContent("<div></div>");
  await page.evaluate(async (sources) => {
    const loaded: Record<string, { exports: unknown }> = {};
    const load = (name: string) => {
      const known = Object.keys(sources).find(
        (key) => name === key || name.endsWith(`/compiled/${key}`),
      );
      if (!known) throw new Error(`Unexpected module: ${name}`);
      if (!loaded[known]) {
        loaded[known] = { exports: {} };
        new Function("require", "module", "exports", "process", sources[known])(
          load,
          loaded[known],
          loaded[known].exports,
          { env: { NODE_ENV: "production" } },
        );
      }
      return loaded[known].exports;
    };
    const React = load("react") as typeof import("react");
    const { flushSync } = load("react-dom") as typeof import("react-dom");
    const { createRoot } = load(
      "react-dom/client",
    ) as typeof import("react-dom/client");
    const { createElement: h, useState } = React;

    const setters = {} as {
      empty: (empty: boolean) => void;
      version: (version: number) => void;
      loading: (loading: boolean) => void;
      mode: (mode: "visible" | "hidden") => void;
    };
    const never = new Promise<never>(() => {});
    const settle = () => new Promise((done) => setTimeout(done, 100));

    // No element around these: the bug was in the component that has them as
    // its own children, and took one away.
    function List() {
      const [empty, setEmpty] = useState(true);
      const [version, setVersion] = useState(1);
      Object.assign(setters, { empty: setEmpty, version: setVersion });
      return h(
        React.Fragment,
        null,
        h("p", null, "Count"),
        empty
          ? h("p", { key: "empty" }, "Nothing here")
          : h("ul", { key: version }, h("li", null, "Mint")),
      );
    }
    function Slow({ loading }: { loading: boolean }) {
      if (loading) React.use(never);
      return null;
    }
    function Page({ children }: { children: React.ReactNode }) {
      const [loading, setLoading] = useState(false);
      setters.loading = setLoading;
      return h("main", null, children, h(Slow, { loading }));
    }
    function App() {
      const [mode, setMode] = useState<"visible" | "hidden">("visible");
      setters.mode = setMode;
      return h(React.Activity, { mode, children: h(Page, null, h(List)) });
    }

    flushSync(() => createRoot(document.querySelector("div")!).render(h(App)));
    await settle();
    // The empty state makes way for the list.
    flushSync(() => setters.empty(false));
    await settle();
    // Something else on the page starts to load, and the page is left
    // before that's done.
    React.startTransition(() => setters.loading(true));
    await settle();
    flushSync(() => setters.mode("hidden"));
    await settle();
    // Back on the page, with a list from the server that replaces it.
    flushSync(() => {
      setters.loading(false);
      setters.version(2);
      setters.mode("visible");
    });
    await settle();
  }, sources);

  await expect(page.getByRole("listitem")).toHaveText(["Mint"]);
});
