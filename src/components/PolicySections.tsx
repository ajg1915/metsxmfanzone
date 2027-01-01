import type { ReactNode } from "react";

export type PolicySection = { id: string; title: string; text?: ReactNode[]; list?: ReactNode[]; after?: ReactNode[] };

/** Numbered policy sections with a jump list on top. Used by the Terms and the Privacy Policy. */
export default function PolicySections({ sections }: { sections: PolicySection[] }) {
  return (
    <>
      <nav aria-label="On this page" className="not-prose mb-10 rounded-2xl border border-border bg-card p-4 sm:p-5">
        <p className="mb-2 text-base font-bold text-foreground">On this page</p>
        <ol className="grid gap-x-6 sm:grid-cols-2">
          {sections.map((s, i) => (
            <li key={s.id}><a href={`#${s.id}`} className="flex min-h-[40px] items-center text-[15px] text-primary hover:underline">{i + 1}. {s.title}</a></li>
          ))}
        </ol>
      </nav>
      {sections.map((s, i) => (
        <section key={s.id} id={s.id} className="mb-8 scroll-mt-24">
          <h2 className="text-2xl font-semibold text-foreground mb-4">{i + 1}. {s.title}</h2>
          {s.text?.map((t, k) => <p key={k} className="text-muted-foreground mb-4">{t}</p>)}
          {s.list && <ul className="list-disc pl-6 space-y-2 text-muted-foreground mb-4">{s.list.map((t, k) => <li key={k}>{t}</li>)}</ul>}
          {s.after?.map((t, k) => <p key={k} className="text-muted-foreground mb-4">{t}</p>)}
        </section>
      ))}
    </>
  );
}
