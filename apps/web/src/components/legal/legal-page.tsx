import Link from "next/link";
import { PageShell } from "@/components/layout/page-shell";

/** When the privacy policy and terms last changed. Update it with every change to either. */
export const LEGAL_UPDATED = "December 18, 2026";

/**
 * Where people reach the people running Servo about their data or these terms. Set
 * NEXT_PUBLIC_CONTACT_EMAIL at build time (it's compiled into the page).
 */
const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim() || null;

export function ContactLine({ purpose }: { purpose: string }) {
  return CONTACT_EMAIL ? (
    <p>
      {purpose} email{" "}
      <a href={`mailto:${CONTACT_EMAIL}`} className="font-semibold text-brand-primary hover:underline">
        {CONTACT_EMAIL}
      </a>
      .
    </p>
  ) : (
    <p>{purpose} contact the Servo team. A contact address will be listed here.</p>
  );
}

export type LegalSection = { id: string; title: string; body: React.ReactNode };

export function LegalPage({
  title,
  intro,
  sections,
  other,
}: {
  title: string;
  intro: React.ReactNode;
  sections: LegalSection[];
  other: { href: string; label: string };
}) {
  return (
    <PageShell width="max-w-3xl">
      <article className="space-y-8">
        <header>
          <p className="text-xs font-bold tracking-wider text-brand-primary uppercase">Last updated {LEGAL_UPDATED}</p>
          <h1 className="mt-2 text-4xl font-semibold tracking-tight">{title}</h1>
          <div className="mt-4 space-y-3 text-base leading-relaxed text-brand-muted">{intro}</div>
        </header>

        <nav aria-label="On this page" className="rounded-2xl border border-zinc-200/80 bg-white p-5 shadow-xs">
          <p className="mb-2 text-sm font-semibold">On this page</p>
          <ol className="grid list-decimal gap-x-8 gap-y-1 pl-5 text-sm text-brand-muted sm:grid-cols-2">
            {sections.map((section) => (
              <li key={section.id}>
                <a href={`#${section.id}`} className="hover:text-brand-primary">
                  {section.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        {sections.map((section, i) => (
          <section key={section.id} id={section.id} aria-labelledby={`${section.id}-heading`} className="scroll-mt-24">
            <h2 id={`${section.id}-heading`} className="mb-3 text-2xl">
              {i + 1}. {section.title}
            </h2>
            <div className="space-y-3 leading-relaxed text-zinc-700 [&_li]:ml-5 [&_ul]:list-disc [&_ul]:space-y-1.5">
              {section.body}
            </div>
          </section>
        ))}

        <p className="border-t border-zinc-200 pt-6 text-sm text-brand-muted">
          See also our{" "}
          <Link href={other.href} className="font-semibold text-brand-primary hover:underline">
            {other.label}
          </Link>
          .
        </p>
      </article>
    </PageShell>
  );
}
