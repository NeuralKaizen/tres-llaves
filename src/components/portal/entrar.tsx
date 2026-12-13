"use client";

// Entrar al portal: correo o NIT y contraseña. El proveedor se registra solo con el NIT de su empresa; a las demás
// personas las invita su entidad. A la derecha, cómo consigue cuenta cada frente y las personas de ejemplo, para
// entrar sin memorizar nada. Es la pantalla de /entrar (PR #11 y #12) con las cuentas del portal.

import { ArrowLeft, ArrowRight, LoaderCircle } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";

import { Campo } from "@/components/participa/entrar";
import { Logo } from "@/components/shell/logo";
import { findAccount, ROLES } from "@/lib/cuentas";
import { actorName } from "@/lib/datos";
import { guardarUsuario, nowIso, signIn, signOut, useDemo } from "@/lib/demo";
import { easeSalida } from "@/lib/motion";
import { CLAVE_DEMO, CLAVE_MINIMA, ingresar, nombreEntidad, registrarProveedor, todos, type Usuario } from "@/lib/portal/acceso";
import { findCuenta, perfilDe, PERFILES_PORTAL, ROLES_PORTAL, type Perfil } from "@/lib/portal/cuentas";
import { button, container } from "@/lib/ui";

/** Solo rutas del portal: evita que `siguiente` mande a otro sitio. */
const seguro = (value: string | null) => (value && value.startsWith("/portal/") && !value.startsWith("//") ? value : null);

/** A dónde cae cada persona: la portada del portal de su papel. */
export function inicioDe(usuario: Usuario) {
  const cuenta = findCuenta(usuario.cuenta);
  if (cuenta) return ROLES_PORTAL[cuenta.rol].home;
  // El contratista de obra, la interventoría y la coordinación caen en su panel.
  const account = findAccount(usuario.cuenta);
  return account ? (account.home ?? ROLES[account.role].home) : ROLES_PORTAL.proveedor.home;
}

/** La sesión de una persona: su cuenta, su correo y, si es proveedor, el NIT de su empresa. */
export const sesionDe = (usuario: Usuario) => ({ account: usuario.cuenta, usuario: usuario.correo, ...(usuario.nit ? { nit: usuario.nit } : {}) });

/** Cómo consigue cuenta cada frente, en el orden en que llegan a una compra. */
const FRENTES: { perfil: Perfil | "obra"; como: string }[] = [
  { perfil: "compra", como: "Te invita tu entidad. Publicas lo que falta y eliges la oferta." },
  { perfil: "ordenador", como: "Te invita tu entidad. Firmas las órdenes, nunca la de una oferta que elegiste." },
  { perfil: "financiador", como: "Tres Llaves crea la cuenta cuando se firma el convenio. Delegas el cupo." },
  { perfil: "proveedor", como: "Te registras tú, con el NIT de tu empresa. Facturas lo que entregaste; si construyes una obra, llevas su bitácora." },
  { perfil: "obra", como: "La interventoría mide la obra en el sitio; la coordinación fija los topes y decide los pagos frenados." },
];

type Modo = "entrar" | "registro";

export function EntrarPortal() {
  const router = useRouter();
  const params = useSearchParams();
  const demo = useDemo();
  const usuarios = todos(demo.usuarios);
  const next = seguro(params.get("siguiente"));
  const actual = demo.session?.usuario ? usuarios.find((usuario) => usuario.correo === demo.session?.usuario) : undefined;

  const [modo, setModo] = useState<Modo>(params.has("registro") ? "registro" : "entrar");
  const [entrando, setEntrando] = useState<Usuario | null>(null);
  const [abierto, setAbierto] = useState<Perfil | "obra" | null>("compra");
  // El acceso rápido escribe en el formulario de entrar: por eso sus campos viven aquí.
  const [correo, setCorreo] = useState("");
  const [clave, setClave] = useState("");
  const relojes = useRef<number[]>([]);

  useEffect(() => () => relojes.current.forEach((id) => window.clearTimeout(id)), []);
  const luego = (fn: () => void, ms: number) => relojes.current.push(window.setTimeout(fn, ms));

  /** Entra con una pausa corta, para que se vea quién entra. */
  const entrarCon = (usuario: Usuario) => {
    setEntrando(usuario);
    luego(() => {
      signIn(sesionDe(usuario));
      router.push(next ?? inicioDe(usuario));
    }, 650);
  };

  /** Una persona de ejemplo: escribe su correo y su contraseña, letra por letra, y entra. */
  const usar = (usuario: Usuario) => {
    if (entrando) return;
    relojes.current.forEach((id) => window.clearTimeout(id));
    relojes.current = [];
    setModo("entrar");
    setCorreo("");
    setClave("");
    const paso = 16;
    [...usuario.correo].forEach((_, index) => luego(() => setCorreo(usuario.correo.slice(0, index + 1)), index * paso));
    const tras = usuario.correo.length * paso + 80;
    [...CLAVE_DEMO].forEach((_, index) => luego(() => setClave(CLAVE_DEMO.slice(0, index + 1)), tras + index * paso));
    luego(() => entrarCon(usuario), tras + CLAVE_DEMO.length * paso + 160);
  };

  return (
    <div className="min-h-svh bg-papel">
      <header className={`${container} flex items-center justify-between py-7`}>
        <Logo />
        <Link href="/" className="inline-flex items-center gap-1.5 text-[14px] font-medium text-niebla transition-colors hover:text-tinta">
          <ArrowLeft className="size-4" aria-hidden />
          Volver a la portada
        </Link>
      </header>

      <div className={`${container} grid pb-20 lg:grid-cols-[24rem_minmax(0,1fr)]`}>
        <div className="pt-8 lg:sticky lg:top-0 lg:self-start lg:border-r lg:border-linea lg:pt-16 lg:pr-14">
          {actual ? (
            <p className="mb-8 text-[14px] leading-relaxed text-niebla">
              Ya entraste como <span className="font-semibold text-tinta">{actual.nombre}</span>.{" "}
              <button type="button" onClick={() => router.push(inicioDe(actual))} className="font-semibold text-tinta underline underline-offset-4">
                Ir a tu portal
              </button>{" "}
              o{" "}
              <button type="button" onClick={() => signOut()} className="font-semibold text-tinta underline underline-offset-4">
                salir
              </button>
              .
            </p>
          ) : null}

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={modo}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.3, ease: easeSalida }}
            >
              {modo === "entrar" ? (
                <Ingreso
                  correo={correo}
                  clave={clave}
                  onCorreo={setCorreo}
                  onClave={setClave}
                  entrando={entrando}
                  usuarios={usuarios}
                  onEntrar={entrarCon}
                  onRegistro={() => setModo("registro")}
                />
              ) : (
                <Registro
                  usuarios={usuarios}
                  onRegistrado={(usuario) => {
                    guardarUsuario(usuario);
                    signIn(sesionDe(usuario));
                    router.push(inicioDe(usuario));
                  }}
                  onEntrar={() => setModo("entrar")}
                />
              )}
            </motion.div>
          </AnimatePresence>

          <p className="mt-10 text-[13px] leading-relaxed text-humo">
            La junta no tiene cuenta: le llega un código por cada entrega.{" "}
            <Link href="/confirmar" className="text-niebla underline underline-offset-4 hover:text-tinta">
              Mira cómo confirma
            </Link>
            .
          </p>
        </div>

        <section aria-labelledby="frentes-titulo" className="pt-16 lg:pl-14">
          <div className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2">
            <h2 id="frentes-titulo" className="text-[14px] font-semibold text-tinta">
              Cómo consigue cuenta cada quien
            </h2>
            <p className="text-[14px] text-niebla">
              Las personas de ejemplo entran con <span className="num font-medium text-tinta">{CLAVE_DEMO}</span>
            </p>
          </div>

          <ol className="mt-5 border-b border-linea">
            {FRENTES.map((frente, index) => (
              <Frente
                key={frente.perfil}
                perfil={frente.perfil}
                como={frente.como}
                index={index}
                usuarios={usuarios.filter((usuario) => {
                  const cuenta = findCuenta(usuario.cuenta);
                  if (cuenta) return perfilDe(cuenta) === frente.perfil;
                  // Sin cuenta en el portal: el contratista de obra va con los proveedores; la interventoría y la coordinación, aparte.
                  return frente.perfil === (findAccount(usuario.cuenta)?.role === "proveedor" ? "proveedor" : "obra");
                })}
                abierto={abierto === frente.perfil}
                onAbrir={() => setAbierto(abierto === frente.perfil ? null : frente.perfil)}
                entrando={entrando}
                onUsar={usar}
              />
            ))}
          </ol>
          <p className="mt-6 max-w-[40rem] text-[13px] leading-relaxed text-humo">
            En la demo las cuentas viven en este navegador y la contraseña se guarda como huella, nunca en claro. En producción las guarda el
            servidor, que también revisa quién firma qué.
          </p>
        </section>
      </div>
    </div>
  );
}

function Ingreso({
  correo,
  clave,
  onCorreo,
  onClave,
  entrando,
  usuarios,
  onEntrar,
  onRegistro,
}: {
  correo: string;
  clave: string;
  onCorreo: (value: string) => void;
  onClave: (value: string) => void;
  entrando: Usuario | null;
  usuarios: Usuario[];
  onEntrar: (usuario: Usuario) => void;
  onRegistro: () => void;
}) {
  const [verClave, setVerClave] = useState(false);
  const [error, setError] = useState<{ campo: "usuario" | "clave"; text: string } | null>(null);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (entrando) return;
    const result = ingresar(correo, clave, usuarios);
    if (!result.ok) return setError({ campo: result.campo, text: result.error });
    setError(null);
    onEntrar(result.usuario);
  };
  return (
    <>
      <h1 className="font-display text-[60px] leading-[0.92] font-semibold tracking-[-0.05em] text-tinta">Entrar</h1>
      <p className="mt-4 text-[16px] leading-relaxed text-niebla">Con tu correo. Si eres proveedor, también con el NIT de tu empresa.</p>

      <form onSubmit={submit} noValidate className="mt-10 space-y-5">
        <Campo
          id="usuario"
          label="Correo o NIT"
          autoComplete="username"
          placeholder="nombre@entidad.gov.co"
          value={correo}
          onChange={(event) => {
            onCorreo(event.target.value);
            setError(null);
          }}
          error={error?.campo === "usuario" ? error.text : undefined}
        />
        <Campo
          id="clave"
          label="Contraseña"
          type={verClave ? "text" : "password"}
          autoComplete="current-password"
          value={clave}
          onChange={(event) => {
            onClave(event.target.value);
            setError(null);
          }}
          error={error?.campo === "clave" ? error.text : undefined}
          aside={
            <button type="button" onClick={() => setVerClave((value) => !value)} className="text-[13px] font-medium text-niebla hover:text-tinta">
              {verClave ? "Ocultar" : "Mostrar"}
            </button>
          }
        />
        <button type="submit" disabled={Boolean(entrando)} className={`${button({ size: "lg" })} w-full disabled:opacity-100`}>
          {entrando ? (
            <>
              <LoaderCircle className="mr-2 size-4 shrink-0 animate-spin" aria-hidden />
              Entrando
            </>
          ) : (
            <>
              Entrar
              <ArrowRight className="ml-1.5 size-4 transition-transform duration-300 group-hover:translate-x-1" aria-hidden />
            </>
          )}
        </button>
      </form>

      <div className="mt-12 space-y-6 border-t border-linea pt-6">
        <div>
          <p className="text-[15px] leading-snug text-niebla">
            <span className="font-semibold text-tinta">¿Vendes a la emergencia?</span> Registra tu empresa con su NIT y te decimos con qué tope
            puedes vender.
          </p>
          <button type="button" onClick={onRegistro} className={`${button({ variant: "secondary" })} mt-4`}>
            Regístrate como proveedor
          </button>
        </div>
        <p className="text-[15px] leading-snug text-niebla">
          <span className="font-semibold text-tinta">¿Trabajas en una entidad que compra o financia?</span> Tu cuenta te la da tu entidad: pídele la
          invitación a quien ya entra.
        </p>
      </div>
    </>
  );
}

type CampoRegistro = "nit" | "nombre" | "correo" | "clave";

/** El registro de un proveedor: el NIT de la empresa y los datos de la persona que la representa en el portal. */
function Registro({ usuarios, onRegistrado, onEntrar }: { usuarios: Usuario[]; onRegistrado: (usuario: Usuario) => void; onEntrar: () => void }) {
  const [datos, setDatos] = useState({ nit: "", nombre: "", correo: "", clave: "", confirmacion: "" });
  const [error, setError] = useState<{ campo: CampoRegistro; text: string } | null>(null);
  const cambiar = (campo: keyof typeof datos) => (event: { target: { value: string } }) => {
    setDatos((actual) => ({ ...actual, [campo]: event.target.value }));
    setError(null);
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const result = registrarProveedor(datos, usuarios, nowIso());
    if (!result.ok) return setError({ campo: result.campo, text: result.error });
    onRegistrado(result.usuario);
  };
  const errorDe = (campo: CampoRegistro) => (error?.campo === campo ? error.text : undefined);
  return (
    <>
      <h1 className="font-display text-[60px] leading-[0.92] font-semibold tracking-[-0.05em] text-tinta">Regístrate</h1>
      <p className="mt-4 text-[16px] leading-relaxed text-niebla">
        Con el NIT basta: después consultamos tu empresa en el RUES, SECOP, la Procuraduría, la Contaduría y la Contraloría.
      </p>

      <form onSubmit={submit} noValidate className="mt-10 space-y-5">
        <Campo id="registro-nit" label="NIT con dígito de verificación" inputMode="numeric" placeholder="900.214.733-2" value={datos.nit} onChange={cambiar("nit")} error={errorDe("nit")} />
        <Campo id="registro-nombre" label="Tu nombre" autoComplete="name" value={datos.nombre} onChange={cambiar("nombre")} error={errorDe("nombre")} />
        <Campo id="registro-correo" label="Tu correo" type="email" autoComplete="email" value={datos.correo} onChange={cambiar("correo")} error={errorDe("correo")} />
        <Campo
          id="registro-clave"
          label={`Crea una contraseña de ${CLAVE_MINIMA} caracteres o más`}
          type="password"
          autoComplete="new-password"
          value={datos.clave}
          onChange={cambiar("clave")}
        />
        <Campo
          id="registro-confirmacion"
          label="Escríbela otra vez"
          type="password"
          autoComplete="new-password"
          value={datos.confirmacion}
          onChange={cambiar("confirmacion")}
          error={errorDe("clave")}
        />
        <button type="submit" className={`${button({ size: "lg" })} w-full`}>
          Crear mi cuenta
          <ArrowRight className="ml-1.5 size-4 transition-transform duration-300 group-hover:translate-x-1" aria-hidden />
        </button>
      </form>
      <p className="mt-4 text-[13.5px] leading-snug text-niebla">
        Para probar: <span className="num text-tinta">900.214.733-2</span>, una empresa de ejemplo con años, o un NIT real.
      </p>

      <div className="mt-12 border-t border-linea pt-6">
        <p className="text-[15px] leading-snug text-niebla">
          <span className="font-semibold text-tinta">¿Ya tienes cuenta?</span> Entra con tu correo o el NIT de tu empresa.
        </p>
        <button type="button" onClick={onEntrar} className={`${button({ variant: "secondary" })} mt-4`}>
          Entrar
        </button>
      </div>
    </>
  );
}

/** Un frente: su papel en grande, cómo consigue cuenta y, abierto, sus personas de ejemplo. */
function Frente({
  perfil,
  como,
  index,
  usuarios,
  abierto,
  onAbrir,
  entrando,
  onUsar,
}: {
  perfil: Perfil | "obra";
  como: string;
  index: number;
  usuarios: Usuario[];
  abierto: boolean;
  onAbrir: () => void;
  entrando: Usuario | null;
  onUsar: (usuario: Usuario) => void;
}) {
  return (
    <li className="border-t border-linea">
      <button type="button" onClick={onAbrir} aria-expanded={abierto} className="group grid w-full grid-cols-[2.5rem_minmax(0,1fr)_auto] items-baseline gap-x-4 py-6 text-left">
        <span className="num text-[14px] text-humo">0{index + 1}</span>
        <span>
          <span
            className={`block font-display text-[clamp(2rem,3.4vw,3.1rem)] leading-[1] font-semibold tracking-[-0.04em] transition-colors duration-300 ${
              abierto ? "text-tinta" : "text-tinta/30 group-hover:text-tinta"
            }`}
          >
            {perfil === "obra" ? "Interventoría y coordinación" : PERFILES_PORTAL[perfil].name}
          </span>
          <span className="mt-2 block max-w-[34rem] text-[15px] leading-snug text-niebla">{como}</span>
        </span>
        <span className="num text-[14px] text-niebla">
          {usuarios.length} {usuarios.length === 1 ? "persona" : "personas"}
        </span>
      </button>
      <AnimatePresence initial={false}>
        {abierto ? (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.45, ease: easeSalida }}
            className="overflow-hidden"
          >
            <ul className="pb-6 sm:pl-14">
              {usuarios.map((usuario, posicion) => {
                const cuenta = findCuenta(usuario.cuenta);
                const esta = entrando?.correo === usuario.correo;
                return (
                  <motion.li
                    key={usuario.correo}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.4, delay: 0.08 + posicion * 0.05, ease: easeSalida }}
                    className="border-t border-linea first:border-t-0"
                  >
                    <button
                      type="button"
                      onClick={() => onUsar(usuario)}
                      disabled={Boolean(entrando)}
                      className={`group/cuenta grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-6 py-4 text-left transition-opacity ${
                        entrando && !esta ? "opacity-40" : ""
                      }`}
                    >
                      <span className="min-w-0">
                        <span className="block text-[17px] font-semibold text-tinta">{usuario.nombre}</span>
                        <span className="mt-0.5 block text-[14px] leading-snug text-niebla">{cuenta ? nombreEntidad(cuenta, actorName) : (findAccount(usuario.cuenta)?.name ?? null)}
                          {usuario.cuenta === "constructora-san-juan" ? ", contratista de obra: lleva la bitácora" : ""}</span>
                      </span>
                      <span className="flex items-center gap-4">
                        <span className="num hidden text-[13px] text-niebla xl:block">{usuario.correo}</span>
                        <span
                          className={`grid size-9 shrink-0 place-items-center rounded-full transition-colors duration-300 ${
                            esta
                              ? "bg-tinta text-white"
                              : "bg-white text-tinta ring-1 ring-linea group-hover/cuenta:bg-tinta group-hover/cuenta:text-white group-hover/cuenta:ring-tinta"
                          }`}
                        >
                          {esta ? <LoaderCircle className="size-4 animate-spin" aria-hidden /> : <ArrowRight className="size-4" aria-hidden />}
                        </span>
                      </span>
                    </button>
                  </motion.li>
                );
              })}
            </ul>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </li>
  );
}
