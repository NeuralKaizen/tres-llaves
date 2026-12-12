"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export interface TabItem {
  href: string;
  label: string;
  /** Si solo cuenta la ruta exacta (para la primera pestaña). */
  exact?: boolean;
}

/** Pestañas que son rutas: la activa se sabe por la URL. */
export function Tabs({ items, dark = false }: { items: TabItem[]; dark?: boolean }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Secciones" className="-mb-px flex gap-1 overflow-x-auto">
      {items.map((item) => {
        const active = item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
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
