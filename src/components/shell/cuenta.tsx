"use client";

import { LogOut } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { Menu, MenuItem } from "@/components/base/menu";
import { PERFILES, perfilDe } from "@/lib/cuentas";
import { ROLES_PORTAL, findCuenta } from "@/lib/portal/cuentas";
import { signOut } from "@/lib/demo";
import { useSession } from "@/lib/flujos";
import { button } from "@/lib/ui";
import { findProvider } from "@/lib/vista";

const initials = (name: string) =>
  name
    .replace(/S\.A\.S\.|de la|del|de/g, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();

/** Entrar, o quién entró y su panel. */
export function Cuenta({ dark = false }: { dark?: boolean }) {
  const { account, nit, demo } = useSession();
  const router = useRouter();
  // Una empresa que se acaba de inscribir ya se llama como se inscribió
  const name = findProvider(demo, nit)?.name ?? account?.name ?? "";
  if (!account) {
    return (
      <Link href="/portal" className={button({ variant: dark ? "light" : "primary", size: "sm" })}>
        Entrar
      </Link>
    );
  }
  const role = PERFILES[perfilDe(account)];
  // Las cuentas que ya tienen portal vuelven a él; coordinación e interventoría siguen en los paneles
  const portal = findCuenta(account.id);
  const home = portal ? ROLES_PORTAL[portal.rol].home : role.home;
  return (
    <Menu
      align="right"
      className="shrink-0"
      buttonClassName={`h-11 rounded-full pr-3 pl-1.5 transition-colors ${dark ? "text-white hover:bg-white/10" : "text-tinta hover:bg-piedra"}`}
      label={
        <>
          <span className={`grid size-8 place-items-center rounded-full text-[12px] font-bold ${dark ? "bg-white text-tinta" : "bg-tinta text-white"}`}>
            {initials(name)}
          </span>
          <span className="hidden max-w-[16rem] text-left leading-tight md:block">
            <span className="block truncate text-[14px] font-semibold">{name}</span>
            <span className={`block text-[12.5px] ${dark ? "text-white/60" : "text-niebla"}`}>{role.name}</span>
          </span>
        </>
      }
    >
      {(close) => (
        <>
          <MenuItem
            onClick={() => {
              close();
              router.push(home);
            }}
          >
            <span>
              <span className="block text-[15px] font-semibold">Ir a mi panel</span>
              <span className="block text-[13px] text-niebla">{role.question}</span>
            </span>
          </MenuItem>
          <MenuItem
            onClick={() => {
              close();
              router.push(portal ? "/portal" : "/entrar");
            }}
          >
            <span className="block text-[15px] font-semibold">Entrar con otra cuenta</span>
          </MenuItem>
          <MenuItem
            onClick={() => {
              close();
              signOut();
              router.push("/");
            }}
          >
            <span className="flex items-center gap-2 text-[15px] font-semibold text-niebla">
              <LogOut className="size-4" aria-hidden /> Salir
            </span>
          </MenuItem>
        </>
      )}
    </Menu>
  );
}
