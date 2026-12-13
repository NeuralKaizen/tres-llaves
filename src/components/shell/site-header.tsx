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
  { href: "/como-funciona", label: "Cómo funciona" },
  { href: "/trazabilidad", label: "Trazabilidad" },
  { href: "/confirmar", label: "Confirmar" },
];

/**
 * La barra pública, como una píldora que flota arriba. `overlay` la pone de vidrio y en blanco sobre la foto de una
 * portada o un fondo oscuro; sobre fondo claro se vuelve sólida. Fuera de una portada siempre es sólida.
 */
export function SiteHeader({ overlay = false }: { overlay?: boolean }) {
  const pathname = usePathname();
  const router = useRouter();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    if (!overlay) return;
    // Sobre la portada sigue transparente hasta que la hoja que sube sobre el carrusel llega a la barra, y también
    // mientras pasa sobre un fondo oscuro (lo marcado con data-fondo="oscuro"; data-fondo="claro" lo tapa)
    const onScroll = () => {
      // Las hojas de la portada suben unas sobre otras: manda la última en el documento que pasa por debajo de la barra
      const capas = Array.from(document.querySelectorAll<HTMLElement>("[data-fondo]")).filter((node) => {
        const box = node.getBoundingClientRect();
        return box.top <= 36 && box.bottom >= 36;
      });
      const sobreOscuro = capas.at(-1)?.dataset.fondo === "oscuro";
      setScrolled(window.scrollY > window.innerHeight - 80 && !sobreOscuro);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("tres-llaves:fondo", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("tres-llaves:fondo", onScroll);
    };
  }, [overlay]);

  const light = overlay && !scrolled;

  return (
    // La barra es una píldora que flota: lo de alrededor se ve y se puede tocar
    <header className={`${overlay ? "fixed" : "sticky"} pointer-events-none inset-x-0 top-0 z-40`}>
      <div className={`${container} flex h-[72px] items-end justify-center`}>
        <div
          className={`pointer-events-auto flex h-[58px] w-full items-center justify-between gap-2 rounded-full pr-2 pl-3 sm:gap-6 ring-1 backdrop-blur-xl transition-[background-color,box-shadow] duration-300 lg:w-auto lg:gap-10 ${
            light
              ? "bg-white/10 shadow-none ring-white/15"
              : "bg-papel/85 shadow-[0_14px_34px_-16px_rgba(15,21,19,0.35)] ring-tinta/10"
          }`}
        >
        <Logo light={light} />
        <nav aria-label="Principal" className="hidden items-center gap-1 lg:flex">
          {NAV.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`rounded-full px-4 py-2 text-[15px] font-medium transition-colors ${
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
            buttonClassName={`h-11 rounded-full px-2 text-[15px] sm:px-3 font-medium transition-colors ${light ? "text-white hover:bg-white/10" : "text-tinta hover:bg-piedra"}`}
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
      </div>
    </header>
  );
}
