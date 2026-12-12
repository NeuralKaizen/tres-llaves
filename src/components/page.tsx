import type { ReactNode } from "react";

import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { eyebrow, pageTitle } from "@/lib/ui";

/** La página es una hoja con el borde inferior redondeado; el footer se revela por debajo. */
export function PageShell({ children }: { children: ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main className="relative z-10 overflow-clip rounded-b-[36px] bg-papel pt-[6.5rem] pb-24 shadow-[0_30px_60px_-30px_rgba(6,39,36,0.35)] md:rounded-b-[48px]">
        <div className="mx-auto max-w-[1240px] px-5 sm:px-8">{children}</div>
      </main>
      <SiteFooter />
    </>
  );
}

export function PageHeader({
  kicker,
  title,
  children,
  aside,
}: {
  kicker: string;
  title: ReactNode;
  children?: ReactNode;
  aside?: ReactNode;
}) {
  return (
    <div className="grid gap-6 pt-6 pb-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end lg:gap-12">
      <div>
        <p className={eyebrow}>{kicker}</p>
        <h1 className={`${pageTitle} mt-3`}>{title}</h1>
        {children ? <div className="mt-4 max-w-[62ch] text-[17px] leading-relaxed text-niebla">{children}</div> : null}
      </div>
      {aside ? <div className="lg:pb-2">{aside}</div> : null}
    </div>
  );
}
