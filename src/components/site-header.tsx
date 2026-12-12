"use client";

import { Menu, X } from "lucide-react";
import { NavLink } from "@/components/motion/curtain";
import { usePathname } from "next/navigation";
import { useState } from "react";

import { Logo, NAV } from "@/components/brand";
import { EMERGENCY, EMERGENCY_DATE } from "@/lib/llaves";
import { button } from "@/lib/ui";

/** Barra de arriba: transparente sobre la foto del inicio, flotante y blanca en las demás páginas. */
export function SiteHeader({ variant = "solid" }: { variant?: "overlay" | "solid" }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);

  if (variant === "overlay") {
    return (
      <header className="absolute inset-x-0 top-0 z-30 text-white">
        <div className="hidden border-b border-white/15 md:block">
          <div className="mx-auto flex h-10 max-w-[1320px] items-center justify-between gap-6 px-5 text-[13px] text-white/75 sm:px-8 lg:px-12">
            <span>
              <span className="font-semibold text-white">{EMERGENCY}</span>, {EMERGENCY_DATE}
            </span>
            <span>Prototipo del GovTech Hackathon 2026 con datos de ejemplo</span>
          </div>
        </div>
        <div className="mx-auto flex h-[4.5rem] max-w-[1320px] items-center gap-8 px-5 sm:px-8 md:h-20 lg:px-12">
          <Logo light />
          <nav aria-label="Secciones" className="hidden flex-1 justify-center lg:flex">
            <ul className="flex items-center gap-1">
              {NAV.map((item) => (
                <li key={item.href}>
                  <NavLink
                    href={item.href}
                    className="group relative block px-3 py-2 text-[15px] font-medium text-white/85 transition-colors hover:text-white"
                  >
                    {item.label}
                    <span className="absolute inset-x-3 bottom-0.5 h-px origin-left scale-x-0 bg-maiz-400 transition-transform duration-500 ease-salida group-hover:scale-x-100" />
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
          <div className="ml-auto hidden sm:block lg:ml-0">
<NavLink href="/recibidos" className={button({ variant: "light", size: "sm" })}>
            Confirmar una entrega
          </NavLink>
          </div>
          <MobileMenu open={open} setOpen={setOpen} light />
        </div>
      </header>
    );
  }

  return (
    <header className="fixed inset-x-3 top-3 z-40">
      <div className="relative mx-auto flex h-16 max-w-[1240px] items-center gap-6 rounded-[20px] border border-linea/70 bg-white/85 pr-2.5 pl-4 shadow-[0_18px_44px_-26px_rgba(6,39,36,0.55)] backdrop-blur-xl backdrop-saturate-150">
        <Logo />
        <nav aria-label="Secciones" className="hidden flex-1 justify-center lg:flex">
          <ul className="flex items-center">
            {NAV.map((item) => {
              const active = path.startsWith(item.href);
              return (
                <li key={item.href}>
                  <NavLink
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={`block rounded-full px-4 py-2 text-[15px] font-medium transition-colors ${
                      active ? "bg-bosque-50 text-bosque-800" : "text-niebla hover:text-tinta"
                    }`}
                  >
                    {item.label}
                  </NavLink>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="ml-auto hidden sm:block lg:ml-0">
<NavLink href="/recibidos" className={button({ variant: "primary", size: "sm" })}>
          Confirmar una entrega
        </NavLink>
        </div>
        <MobileMenu open={open} setOpen={setOpen} />
      </div>
    </header>
  );
}

function MobileMenu({ open, setOpen, light = false }: { open: boolean; setOpen: (open: boolean) => void; light?: boolean }) {
  return (
    <div className="ml-auto sm:ml-0 lg:hidden">
      <button
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-label={open ? "Cerrar menú" : "Abrir menú"}
        className={`grid size-10 place-items-center rounded-full ${light ? "text-white hover:bg-white/10" : "text-tinta hover:bg-bosque-50"}`}
      >
        {open ? <X className="size-5" /> : <Menu className="size-5" />}
      </button>
      {open ? (
        <nav aria-label="Secciones" className="fixed inset-x-3 top-[5.25rem] z-50 rounded-[24px] bg-white p-3 text-tinta shadow-xl ring-1 ring-linea">
          <ul>
            {NAV.map((item) => (
              <li key={item.href}>
                <NavLink href={item.href} onClick={() => setOpen(false)} className="block rounded-2xl px-4 py-3 text-[16px] font-medium hover:bg-bosque-50">
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}
    </div>
  );
}
