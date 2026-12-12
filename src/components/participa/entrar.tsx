"use client";

import { ArrowRight, ArrowUpRight, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

import { PageIntro } from "@/components/base/seccion";
import { ACCOUNTS, PERFILES, PERFIL_ORDER, findAccount, perfilDe, type Account } from "@/lib/cuentas";
import { resetDemo, signIn, signOut } from "@/lib/demo";
import { useSession } from "@/lib/flujos";
import { button, rows } from "@/lib/ui";

/** A dónde cae cada cuenta al entrar: el panel de su perfil. El ordenador del gasto, a su bandeja de firmas. */
const homeOf = (account: Account) => account.home ?? PERFILES[perfilDe(account)].home;

/** Los que no manejan plata no necesitan cuenta: confirman con un código o miran lo público. */
const SIN_CUENTA = [
  {
    who: "Quien recibe",
    what: "La junta o la alcaldía confirma lo que llegó con el código de seis números de la entrega.",
    href: "/confirmar",
    action: "Confirmar una entrega",
  },
  {
    who: "Ciudadanía y órganos de control",
    what: "La plata, los pagos, los precios y los frenados de cada emergencia son públicos, con su folio.",
    href: "/emergencias/terremoto-2026",
    action: "Ver una emergencia",
  },
];

/** Solo rutas internas: evita que `siguiente` mande a otro sitio. */
const safeNext = (value: string | null) => (value && value.startsWith("/") && !value.startsWith("//") ? value : null);

/** Entrar con una cuenta de ejemplo. Con `?cuenta=` entra de una y sigue a `siguiente` o al panel. */
export function Entrar() {
  const router = useRouter();
  const params = useSearchParams();
  const { account: current } = useSession();
  const [reset, setReset] = useState(false);
  const next = safeNext(params.get("siguiente"));

  const enter = (account: Account) => {
    signIn({ account: account.id, ...(account.nit ? { nit: account.nit } : {}) });
    router.push(next ?? homeOf(account));
  };

  const preset = params.get("cuenta");
  useEffect(() => {
    const account = preset ? findAccount(preset) : undefined;
    if (!account) return;
    signIn({ account: account.id, ...(account.nit ? { nit: account.nit } : {}) });
    router.replace(next ?? homeOf(account));
  }, [preset, next, router]);

  return (
    <>
      <PageIntro
        title="Entra a tu panel"
        lead="Coordinación, quien compra, el ordenador del gasto, los proveedores y la interventoría trabajan con cuenta. En la demo no hay contraseña: elige quién eres."
        aside={
          current ? (
            <div className="text-right">
              <p className="text-[14px] text-niebla">Entraste como</p>
              <p className="mt-1 text-[17px] font-semibold text-tinta">{current.name}</p>
              <div className="mt-4 flex justify-end gap-2">
                <button type="button" onClick={() => router.push(homeOf(current))} className={button({ size: "sm" })}>
                  Ir a mi panel
                </button>
                <button type="button" onClick={() => signOut()} className={button({ variant: "secondary", size: "sm" })}>
                  Salir
                </button>
              </div>
            </div>
          ) : undefined
        }
      />
      <div className="grid gap-x-12 gap-y-14 border-t border-linea pt-12 md:grid-cols-2">
        {PERFIL_ORDER.map((perfil) => (
          <section key={perfil} aria-labelledby={`${perfil}-titulo`}>
            <h2 id={`${perfil}-titulo`} className="font-display text-[30px] font-semibold tracking-[-0.03em] text-tinta">
              {PERFILES[perfil].name}
            </h2>
            <p className="mt-2 text-[15.5px] leading-snug text-niebla">{PERFILES[perfil].question}</p>
            <ul className={`${rows} mt-6`}>
              {ACCOUNTS.filter((account) => perfilDe(account) === perfil).map((account) => (
                <li key={account.id}>
                  <button type="button" onClick={() => enter(account)} className="group flex w-full items-center justify-between gap-5 py-5 text-left">
                    <span>
                      <span className="block text-[17px] font-semibold text-tinta">{account.name}</span>
                      <span className="mt-1 block text-[14px] leading-snug text-niebla">{account.detail}</span>
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-1.5 text-[14px] font-semibold text-tinta">
                      {current?.id === account.id ? "Tu cuenta" : "Entrar"}
                      <ArrowRight className="size-4 transition-transform duration-300 group-hover:translate-x-1" aria-hidden />
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <section aria-labelledby="sin-cuenta-titulo" className="mt-16 border-t border-linea pt-12">
        <h2 id="sin-cuenta-titulo" className="font-display text-[30px] font-semibold tracking-[-0.03em] text-tinta">
          Sin cuenta
        </h2>
        <p className="mt-2 max-w-[40rem] text-[15.5px] leading-snug text-niebla">
          Los que manejan la plata entran con su perfil. Los que la vigilan no necesitan permiso.
        </p>
        <ul className={`${rows} mt-6 md:grid md:grid-cols-2 md:gap-x-12 md:divide-y-0`}>
          {SIN_CUENTA.map((item) => (
            <li key={item.href}>
              <Link href={item.href} className="group flex items-center justify-between gap-5 py-5">
                <span>
                  <span className="block text-[17px] font-semibold text-tinta">{item.who}</span>
                  <span className="mt-1 block text-[14px] leading-snug text-niebla">{item.what}</span>
                </span>
                <span className="inline-flex shrink-0 items-center gap-1.5 text-[14px] font-semibold text-tinta">
                  {item.action}
                  <ArrowUpRight className="size-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <div className="mt-16 mb-6 flex flex-wrap items-center justify-between gap-6 rounded-[24px] bg-piedra px-8 py-7">
        <div>
          <p className="text-[16px] font-semibold text-tinta">{reset ? "La demo volvió a los datos de ejemplo" : "¿Vas a presentar la demo?"}</p>
          <p className="mt-1 text-[14.5px] text-niebla">
            {reset
              ? "Se borró lo que se hizo en este navegador. Tu sesión sigue abierta."
              : "Lo que se hace en la demo se guarda en este navegador. Puedes volver a los datos de ejemplo cuando quieras."}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            resetDemo();
            setReset(true);
          }}
          className={button({ variant: "secondary" })}
        >
          <RotateCcw className="size-4" aria-hidden />
          Volver a los datos de ejemplo
        </button>
      </div>
    </>
  );
}
