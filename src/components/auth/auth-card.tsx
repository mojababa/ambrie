import { PatternMain } from "@/components/public/pattern-main";

/**
 * The frame of every step on the way into the app: signing up, checking the
 * email, logging in, a new password, and the first login's setup.
 */
export function AuthCard({
  title,
  intro,
  children,
}: {
  title: string;
  intro?: string;
  children: React.ReactNode;
}) {
  return (
    <PatternMain className="max-w-md gap-space-6">
      <div className="flex flex-col gap-space-2">
        <h1 className="text-title-lg">{title}</h1>
        {intro && <p className="text-ink-muted">{intro}</p>}
      </div>
      {children}
    </PatternMain>
  );
}
