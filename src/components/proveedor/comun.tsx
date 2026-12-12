"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useMemo, type ReactNode } from "react";

import { Empty } from "@/components/base/seccion";
import { usePanel } from "@/components/shell/panel-shell";
import { useSession } from "@/lib/flujos";
import { allPagos, findProvider } from "@/lib/vista";
import { button } from "@/lib/ui";

/** Lo que usan todas las páginas del proveedor: el panel, la empresa que entró y todos los pagos (para buscar facturas). */
export function useProveedor() {
  const panel = usePanel();
  const { demo } = useSession();
  const provider = findProvider(demo, panel.nit);
  const todos = useMemo(() => allPagos(demo), [demo]);
  return { ...panel, demo, provider, todos };
}

/** Un enlace con flecha, para ir de una sección a la página que la amplía. */
export function VerMas({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className={button({ variant: "secondary", size: "sm" })}>
      {children}
      <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
    </Link>
  );
}

/** Lo que ve una empresa sin inscripción en las páginas que la necesitan: qué hacer para seguir. */
export function SinInscripcion({ title, children, siguiente }: { title: string; children: ReactNode; siguiente?: string }) {
  const href = siguiente ? `/proveedor/empresa?siguiente=${encodeURIComponent(siguiente)}` : "/proveedor/empresa";
  return (
    <Empty
      title={title}
      action={
        <Link href={href} className={button({ size: "md" })}>
          Inscribir mi empresa
          <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
        </Link>
      }
    >
      {children}
    </Empty>
  );
}

/** "1 entrega", "3 entregas". */
export const plural = (n: number, one: string, many: string) => `${n.toLocaleString("es-CO")} ${n === 1 ? one : many}`;
