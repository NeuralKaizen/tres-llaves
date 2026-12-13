"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export interface TabItem {
  href: string;
  label: string;
  /** Si solo cuenta la ruta exacta (para la primera pestaña). */
  exact?: boolean;
  /** Las vistas que viven dentro de esta pestaña. La primera es la propia pestaña. */
  sub?: TabItem[];
}

const propia = (item: TabItem, pathname: string) => (item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`));
/** Una pestaña está activa en su ruta y en las de sus vistas. */
const activa = (item: TabItem, pathname: string) => (item.sub ? item.sub.some((sub) => propia(sub, pathname)) : propia(item, pathname));

/** Pestañas que son rutas: la activa se sabe por la URL. */
export function Tabs({ items, dark = false }: { items: TabItem[]; dark?: boolean }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Secciones" className="-mb-px flex gap-1 overflow-x-auto">
      {items.map((item) => {
        const active = activa(item, pathname);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`relative inline-flex h-11 shrink-0 items-center rounded-full px-4 text-[14.5px] font-medium transition-colors ${
              dark
                ? active
                  ? "bg-white text-tinta"
                  : "text-white/70 hover:bg-white/10 hover:text-white"
                : active
                  ? "bg-tinta text-white"
                  : "text-niebla hover:bg-piedra hover:text-tinta"
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

/** Las vistas de la pestaña activa, si las tiene: una segunda fila, más callada, debajo del menú. */
export function SubTabs({ items, className = "" }: { items: TabItem[]; className?: string }) {
  const pathname = usePathname();
  const sub = items.find((item) => item.sub && activa(item, pathname))?.sub;
  if (!sub) return null;
  return (
    <nav aria-label="Vistas de esta sección" className={`-mx-1 flex gap-2 overflow-x-auto px-1 py-1 ${className}`}>
      {sub.map((item) => {
        const active = propia(item, pathname);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`inline-flex h-10 shrink-0 items-center rounded-full px-4 text-[14px] font-medium whitespace-nowrap transition-colors ${
              active ? "bg-tinta text-white" : "bg-white text-tinta ring-1 ring-inset ring-linea hover:ring-humo"
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
