/**
 * When the Privacy Policy and Terms of Service last changed. Noon UTC, so the
 * date reads the same in every time zone.
 */
export const legalDocumentsUpdatedAt = new Date("2026-11-24T12:00:00Z");

type LegalDocumentProps = {
  title: string;
  lastUpdated: string;
  intro: string;
  sections: { id: string; title: string; body: string }[];
};

export function LegalDocument({
  title,
  lastUpdated,
  intro,
  sections,
}: LegalDocumentProps) {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-space-4 py-space-10 sm:px-space-6">
      <article className="flex flex-col gap-space-8">
        <header className="flex flex-col gap-space-2">
          <h1 className="text-title-lg">{title}</h1>
          <p className="text-small text-ink-muted">{lastUpdated}</p>
          <p className="text-body-lg text-ink-secondary">{intro}</p>
        </header>
        {sections.map((section) => (
          <section key={section.id} className="flex flex-col gap-space-2">
            <h2 className="text-title-md">{section.title}</h2>
            <p>{section.body}</p>
          </section>
        ))}
      </article>
    </main>
  );
}
