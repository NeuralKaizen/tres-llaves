"use client";

// Entrar al portal. En la demo no hay contraseña: se elige la cuenta.

import { ChevronRight, Smartphone } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { KeyMark } from "@/components/base/llaves";
import { signIn } from "@/lib/demo";
import { CUENTAS, iniciales, ROLES_PORTAL, type Cuenta, type Rol } from "@/lib/portal/cuentas";

const ORDEN: Rol[] = ["ejecutor", "proveedor", "financiador"];

export function EntrarPortal({ solo, actual }: { solo?: Rol; actual?: Cuenta }) {
  const router = useRouter();
  const roles = solo ? [solo] : ORDEN;

  const entrar = (cuenta: Cuenta) => {
    signIn({ account: cuenta.id, nit: cuenta.nit });
    router.push(ROLES_PORTAL[cuenta.rol].home);
  };

  return (
    <div className="mx-auto w-full max-w-[880px] px-5 pt-10 pb-20 md:pt-16">
      <Link href="/" className="inline-flex items-center gap-2.5" aria-label="Tres Llaves, ir al inicio">
        <KeyMark className="size-9" />
        <span className="font-display text-[19px] font-semibold tracking-[-0.03em]">Tres Llaves</span>
      </Link>

      <h1 className="mt-10 font-display text-[clamp(2rem,3vw,2.6rem)] leading-[1.05] font-semibold tracking-[-0.03em]">
        {solo ? `Esta parte es para ${ROLES_PORTAL[solo].plural.toLowerCase()}` : "Entra al portal"}
      </h1>
      <p className="mt-3 max-w-[38rem] text-[16px] leading-[1.55] text-niebla">
        {actual ? `Entraste como ${actual.name}. ` : ""}
        En la demo no hay contraseña: elige con qué cuenta entras.
      </p>

      <div className="mt-10 space-y-5">
        {roles.map((rol) => (
          <section key={rol} className="rounded-[28px] bg-white p-2 shadow-[0_1px_0_rgba(23,33,31,0.04),0_24px_60px_-40px_rgba(23,33,31,0.3)]">
            <header className="px-5 pt-4 pb-3">
              <h2 className="font-display text-[20px] font-semibold tracking-[-0.02em]">{ROLES_PORTAL[rol].plural}</h2>
              <p className="text-[14px] text-niebla">{ROLES_PORTAL[rol].que}</p>
            </header>
            <ul>
              {CUENTAS.filter((cuenta) => cuenta.rol === rol).map((cuenta) => (
                <li key={cuenta.id}>
                  <button
                    type="button"
                    onClick={() => entrar(cuenta)}
                    className="group flex w-full items-center gap-4 rounded-[20px] px-5 py-3.5 text-left transition-colors hover:bg-papel"
                  >
                    <span className="grid size-10 shrink-0 place-items-center rounded-full bg-piedra text-[13px] font-semibold text-tinta">{iniciales(cuenta.name)}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15.5px] font-medium text-tinta">{cuenta.name}</span>
                      <span className="block text-[14px] text-niebla">{cuenta.detail}</span>
                    </span>
                    <ChevronRight className="size-4 text-humo transition-transform group-hover:translate-x-0.5 group-hover:text-tinta" aria-hidden />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      {solo ? (
        <Link href="/portal" className="mt-6 inline-block text-[14.5px] font-medium text-niebla underline-offset-4 hover:text-tinta hover:underline">
          Ver todas las cuentas
        </Link>
      ) : (
        <Link
          href="/confirmar"
          className="mt-5 flex items-center gap-4 rounded-[28px] px-7 py-5 ring-1 ring-linea ring-inset transition-colors hover:bg-white"
        >
          <Smartphone className="size-5 shrink-0 text-niebla" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block text-[15.5px] font-medium text-tinta">La junta no tiene cuenta</span>
            <span className="block text-[14px] text-niebla">Le llega un mensaje con un código por cada entrega. Mira cómo confirma lo que llegó</span>
          </span>
          <ChevronRight className="size-4 text-humo" aria-hidden />
        </Link>
      )}
    </div>
  );
}
