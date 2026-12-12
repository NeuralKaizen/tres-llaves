import type { ReactNode } from "react";

import { WordReveal, Rise } from "@/components/motion/reveal";
import { lead as leadClass, pageTitle, sectionTitle } from "@/lib/ui";

/** Cabeza de una página: título grande, una frase que explica y, a la derecha, lo que más importa. */
export function PageIntro({
  title,
  lead,
  aside,
  children,
}: {
  title: string;
  lead?: ReactNode;
  aside?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="grid gap-10 pt-14 pb-12 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end lg:gap-16 lg:pt-20 lg:pb-16">
      <div className="max-w-[44rem]">
        <WordReveal as="h1" text={title} when="mount" className={pageTitle} />
        {lead ? (
          <Rise when="mount" delay={0.25}>
            <p className={`mt-5 max-w-[36rem] ${leadClass}`}>{lead}</p>
          </Rise>
        ) : null}
        {children ? (
          <Rise when="mount" delay={0.35}>
            <div className="mt-8">{children}</div>
          </Rise>
        ) : null}
      </div>
      {aside ? (
        <Rise when="mount" delay={0.3}>
          {aside}
        </Rise>
      ) : null}
    </header>
  );
}

/** Una sección: un título que dice la idea, una frase opcional y el contenido. Una idea por sección. */
export function Section({
  id,
  title,
  lead,
  action,
  children,
  className = "",
}: {
  id?: string;
  title: string;
  lead?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section aria-labelledby={id ? `${id}-titulo` : undefined} id={id} className={`py-14 lg:py-20 ${className}`}>
      <div className="mb-9 flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
        <div className="max-w-[40rem]">
          <h2 id={id ? `${id}-titulo` : undefined} className={sectionTitle}>
            {title}
          </h2>
          {lead ? <p className={`mt-3 ${leadClass}`}>{lead}</p> : null}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

/** Lo que se ve cuando no hay nada: dice qué hacer, no se disculpa. */
export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="rounded-[24px] border border-dashed border-humo/60 px-8 py-12 text-center">
      <p className="font-display text-[20px] font-semibold tracking-[-0.02em] text-tinta">{title}</p>
      {children ? <p className="mx-auto mt-2 max-w-[28rem] text-[15px] leading-relaxed text-niebla">{children}</p> : null}
      {action ? <div className="mt-6 flex justify-center">{action}</div> : null}
    </div>
  );
}
