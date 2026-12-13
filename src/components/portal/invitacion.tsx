"use client";

// La invitación de una entidad: quien la recibe ve quién lo invita y con qué papel, pone su nombre y su contraseña, y
// entra. Así llegan al portal quien compra y el ordenador del gasto.

import { ArrowLeft, ArrowRight } from "lucide-react";
import { motion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { useHydrated } from "@/components/shell/panel-shell";
import { Campo } from "@/components/participa/entrar";
import { Logo } from "@/components/shell/logo";
import { actorName } from "@/lib/datos";
import { aceptarInvitacion, nowIso, useDemo } from "@/lib/demo";
import { dateLong } from "@/lib/llaves";
import { easeSalida } from "@/lib/motion";
import { aceptar, buscarPorCorreo, CLAVE_MINIMA, nombreEntidad, papelDe, todos } from "@/lib/portal/acceso";
import { findCuenta, perfilDe, PERFILES_PORTAL, ROLES_PORTAL } from "@/lib/portal/cuentas";
import { button, container } from "@/lib/ui";

export function AceptarInvitacion({ codigo }: { codigo: string }) {
  const hydrated = useHydrated();
  const demo = useDemo();
  const router = useRouter();
  const [datos, setDatos] = useState({ nombre: "", clave: "", confirmacion: "" });
  const [error, setError] = useState<{ campo: "nombre" | "clave"; text: string } | null>(null);

  const invitacion = demo.invitaciones.find((item) => item.codigo === codigo);
  const cuenta = invitacion ? findCuenta(invitacion.cuenta) : undefined;
  const quien = invitacion ? buscarPorCorreo(todos(demo.usuarios), invitacion.por) : undefined;

  const cambiar = (campo: keyof typeof datos) => (event: { target: { value: string } }) => {
    setDatos((actual) => ({ ...actual, [campo]: event.target.value }));
    setError(null);
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!invitacion || !cuenta) return;
    const at = nowIso();
    const result = aceptar(invitacion, datos, at);
    if (!result.ok) return setError({ campo: result.campo, text: result.error });
    aceptarInvitacion(invitacion.codigo, result.usuario, at);
    router.push(ROLES_PORTAL[cuenta.rol].home);
  };

  let cuerpo: React.ReactNode;
  if (!hydrated) cuerpo = null;
  else if (!invitacion || !cuenta) {
    cuerpo = (
      <Aviso titulo="Esta invitación no existe">
        Revisa que el enlace esté completo. Si lo copiaste de un correo, pídele a quien te invitó que te lo mande otra vez.
      </Aviso>
    );
  } else if (invitacion.usada) {
    cuerpo = (
      <Aviso titulo="Esta invitación ya se usó">
        La cuenta de <span className="num">{invitacion.correo}</span> se creó el {dateLong(invitacion.usada)}. Entra con ese correo y tu contraseña.
      </Aviso>
    );
  } else {
    const perfil = PERFILES_PORTAL[perfilDe(cuenta)];
    const entidad = cuenta.rol === "proveedor" && invitacion.nit ? `, por la empresa de NIT ${invitacion.nit}` : "";
    cuerpo = (
      <div className="grid gap-12 lg:grid-cols-[24rem_minmax(0,1fr)] lg:gap-0">
        <div className="lg:border-r lg:border-linea lg:pr-14">
          <h1 className="font-display text-[60px] leading-[0.92] font-semibold tracking-[-0.05em] text-tinta">Te invitaron</h1>
          <p className="mt-4 text-[16px] leading-relaxed text-niebla">
            {quien ? `${quien.nombre} te invita` : "Te invitan"} a Tres Llaves{entidad}. Pon tu nombre y una contraseña, y entras.
          </p>
          <form onSubmit={submit} noValidate className="mt-10 space-y-5">
            <div>
              <p className="mb-2 block text-[14px] font-medium text-tinta">Tu correo</p>
              <p className="num rounded-full bg-piedra px-5 py-3 text-[15px] text-tinta">{invitacion.correo}</p>
            </div>
            <Campo id="invitacion-nombre" label="Tu nombre" autoComplete="name" value={datos.nombre} onChange={cambiar("nombre")} error={error?.campo === "nombre" ? error.text : undefined} />
            <Campo
              id="invitacion-clave"
              label={`Crea una contraseña de ${CLAVE_MINIMA} caracteres o más`}
              type="password"
              autoComplete="new-password"
              value={datos.clave}
              onChange={cambiar("clave")}
            />
            <Campo
              id="invitacion-confirmacion"
              label="Escríbela otra vez"
              type="password"
              autoComplete="new-password"
              value={datos.confirmacion}
              onChange={cambiar("confirmacion")}
              error={error?.campo === "clave" ? error.text : undefined}
            />
            <button type="submit" className={`${button({ size: "lg" })} w-full`}>
              Crear mi cuenta y entrar
              <ArrowRight className="ml-1.5 size-4 transition-transform duration-300 group-hover:translate-x-1" aria-hidden />
            </button>
          </form>
        </div>

        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1, ease: easeSalida }}
          className="lg:pl-14"
          aria-label="Tu papel"
        >
          <p className="text-[14px] font-semibold text-tinta">Entras como</p>
          <p className="mt-3 font-display text-[clamp(2.4rem,4vw,3.6rem)] leading-[1] font-semibold tracking-[-0.04em] text-tinta">{papelDe(cuenta)}</p>
          <p className="mt-2 text-[17px] text-niebla">{nombreEntidad(cuenta, actorName)}</p>
          <div className="mt-8 max-w-[34rem] border-t border-linea pt-6">
            <p className="text-[15px] font-semibold text-tinta">{perfil.llave}</p>
            <p className="mt-1.5 text-[15px] leading-relaxed text-niebla">{perfil.llaveQue}</p>
          </div>
          {cuenta.rol === "ejecutor" ? (
            <p className="mt-6 max-w-[34rem] text-[14px] leading-relaxed text-niebla">
              Cada persona tiene una sola cuenta. Quien elige una oferta no puede firmar su orden: por eso en tu entidad unas personas eligen y
              otras firman.
            </p>
          ) : null}
        </motion.section>
      </div>
    );
  }

  return (
    <div className="min-h-svh bg-papel">
      <header className={`${container} flex items-center justify-between py-7`}>
        <Logo />
        <Link href="/portal" className="inline-flex items-center gap-1.5 text-[14px] font-medium text-niebla transition-colors hover:text-tinta">
          <ArrowLeft className="size-4" aria-hidden />
          Ya tengo cuenta
        </Link>
      </header>
      <div className={`${container} pt-8 pb-20 lg:pt-16`}>{cuerpo}</div>
    </div>
  );
}

function Aviso({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div className="max-w-[30rem]">
      <h1 className="font-display text-[44px] leading-[0.95] font-semibold tracking-[-0.045em] text-tinta">{titulo}</h1>
      <p className="mt-4 text-[16px] leading-relaxed text-niebla">{children}</p>
      <Link href="/portal" className={`${button({ variant: "secondary" })} mt-8`}>
        Ir a entrar
      </Link>
    </div>
  );
}
