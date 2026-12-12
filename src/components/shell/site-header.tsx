"use client";

import { Menu as MenuIcon } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { Menu, MenuItem } from "@/components/base/menu";
import { container } from "@/lib/ui";

import { Cuenta } from "./cuenta";
import { Logo } from "./logo";

const NAV = [
  { href: "/emergencias", label: "Emergencias" },
  { href: "/#como-funciona", label: "Cómo funciona" },
  { href: "/aportar", label: "Aportar" },
  { href: "/confirmar", label: "Confirmar una entrega" },
];

/**
 * La barra pública. `overlay` la pone transparente y en blanco sobre la foto de una portada; al bajar se vuelve
 * sólida. Fuera de una portada siempre es sólida.
 */
export function SiteHeader({ overlay = false }: { overlay?: boolean }) {
  const pathname = usePathname();
  const router = useRouter();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    if (!overlay) return;
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [overlay]);

  const light = overlay && !scrolled;

  return (
    <header
      className={`${overlay ? "fixed" : "sticky"} inset-x-0 top-0 z-40 transition-[background-color,box-shadow,color] duration-300 ${
        light ? "bg-transparent" : "bg-papel/90 shadow-[0_1px_0_var(--color-linea)] backdrop-blur-xl"
      }`}
    >
      <div className={`${container} flex h-[72px] items-center justify-between gap-6`}>
        <Logo light={light} />
        <nav aria-label="Principal" className="hidden items-center gap-1 lg:flex">
          {NAV.map((item) => {
            const active = item.href !== "/#como-funciona" && (pathname === item.href || pathname.startsWith(`${item.href}/`));
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`rounded-full px-4 py-2.5 text-[15px] font-medium transition-colors ${
                  light
                    ? "text-white/85 hover:bg-white/10 hover:text-white"
                    : active
                      ? "bg-piedra text-tinta"
                      : "text-niebla hover:bg-piedra hover:text-tinta"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="flex items-center gap-1">
          <Menu
            align="right"
            className="lg:hidden"
            buttonClassName={`h-11 rounded-full px-3 text-[15px] font-medium transition-colors ${light ? "text-white hover:bg-white/10" : "text-tinta hover:bg-piedra"}`}
            label={
              <>
                <MenuIcon className="size-5" aria-hidden />
                <span className="sr-only">Menú</span>
              </>
            }
          >
            {(close) =>
              NAV.map((item) => (
                <MenuItem
                  key={item.href}
                  onClick={() => {
                    close();
                    router.push(item.href);
                  }}
                >
                  <span className="text-[16px] font-semibold">{item.label}</span>
                </MenuItem>
              ))
            }
          </Menu>
          <Cuenta dark={light} />
        </div>
      </div>
    </header>
  );
}
