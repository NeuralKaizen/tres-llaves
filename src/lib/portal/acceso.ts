// Quién entra al portal: personas, no entidades. Cada persona tiene un correo, una contraseña y una sola cuenta: un
// papel en una entidad (quien compra en la Gobernación, su ordenador del gasto, un financiador, un proveedor).
//
// Cada frente llega distinto:
// - el proveedor se registra solo, con el NIT de su empresa;
// - en una entidad que compra, la primera persona la da de alta Tres Llaves, y las demás llegan por invitación de
//   alguien que ya tiene cuenta;
// - los financiadores los crea Tres Llaves cuando se firma el convenio;
// - la junta no tiene cuenta: confirma con el código que le llega al celular.
//
// En la demo todo esto vive en el navegador, con la contraseña guardada como huella (SHA-256) y nunca en claro. En
// producción lo guarda el servidor, y estas reglas son las mismas que revisa allá.

import { sha256 } from "@/lib/motor/cadena";
import { digitsOf, dvNit, esInventada, formatNit, isValidNit, sameNit } from "@/lib/proveedor/inscripcion";

import { compradorDe, CUENTAS, findCuenta, firmanteDe, perfilDe, PERFILES_PORTAL, type Cuenta } from "./cuentas";

export interface Usuario {
  /** En minúsculas: es con lo que se entra. */
  correo: string;
  nombre: string;
  /** La cuenta del portal: el papel de esta persona en su entidad. */
  cuenta: string;
  /** El NIT de la empresa, para los proveedores. */
  nit?: string;
  /** La huella de la contraseña. Sin huella, la persona entra con la contraseña de la demo. */
  huella?: string;
  desde: string;
  /** El correo de quien la invitó. */
  invitadoPor?: string;
}

export interface Invitacion {
  codigo: string;
  correo: string;
  cuenta: string;
  nit?: string;
  /** El correo de quien invita. */
  por: string;
  creada: string;
  /** Cuándo se usó: una invitación sirve una sola vez. */
  usada?: string;
}

/** La contraseña de las personas de ejemplo. */
export const CLAVE_DEMO = "tresllaves";
/** Largo mínimo de una contraseña nueva. */
export const CLAVE_MINIMA = 8;

const DOMINIO = "tresllaves.demo";
const DESDE = "2026-08-11";

/** Una persona de ejemplo por cuenta, con el correo `<cuenta>@tresllaves.demo` que ya usa `/entrar`. */
const persona = (cuenta: string, nombre: string, extra: Partial<Usuario> = {}): Usuario => ({
  correo: `${cuenta}@${DOMINIO}`,
  nombre,
  cuenta,
  desde: DESDE,
  ...extra,
});

export const USUARIOS_DEMO: Usuario[] = [
  persona("gobernacion-choco", "Yesenia Mosquera"),
  persona("gobernacion-choco-ordenador", "Jairo Palacios"),
  persona("fundacion-pacifico", "Diana Asprilla"),
  persona("fundacion-pacifico-ordenador", "Hernán Murillo"),
  persona("fondo", "Andrés Valencia"),
  persona("cooperacion", "Lucía Rentería"),
  persona("empresas", "Felipe Córdoba"),
  persona("rio-sipi", "Carlos Perea", { nit: "900.000.101-1" }),
  persona("drogueria-andagueda", "Paola Cuesta", { nit: "900.000.103-3" }),
  // La obra y la coordinación: sus paneles viven fuera de /portal, con la misma barra.
  persona("constructora-san-juan", "Yuliana Mosquera Rentería", { nit: "900.000.120-9" }),
  persona("interventoria-obra", "Darío Palacios Córdoba"),
  persona("coordinacion", "Coordinación de la emergencia"),
];

/** La huella de una contraseña. Lleva el correo para que dos personas con la misma contraseña no tengan la misma huella. */
export const huella = (correo: string, clave: string) => sha256(`${correo.trim().toLowerCase()}\n${clave}`);

/** Todas las personas: las de ejemplo y las que se registraron o cambiaron su contraseña en este navegador. */
export function todos(guardados: Usuario[]): Usuario[] {
  const porCorreo = new Map(USUARIOS_DEMO.map((usuario) => [usuario.correo, usuario]));
  for (const usuario of guardados) porCorreo.set(usuario.correo, usuario);
  return [...porCorreo.values()];
}

export const buscarPorCorreo = (usuarios: Usuario[], correo: string | undefined) =>
  correo ? usuarios.find((usuario) => usuario.correo === correo.trim().toLowerCase()) : undefined;

const claveCorrecta = (usuario: Usuario, clave: string) => (usuario.huella ?? huella(usuario.correo, CLAVE_DEMO)) === huella(usuario.correo, clave);

const esCorreo = (texto: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(texto.trim());

/* ---------- Entrar ---------- */

export type Ingreso = { ok: true; usuario: Usuario } | { ok: false; campo: "usuario" | "clave"; error: string };

/**
 * Con qué persona entra un correo, o un NIT si la empresa tiene una sola persona con cuenta. Con varias, el NIT no
 * dice quién es: se entra con el correo.
 */
export function ingresar(texto: string, clave: string, usuarios: Usuario[]): Ingreso {
  const quien = texto.trim().toLowerCase();
  if (!quien) return { ok: false, campo: "usuario", error: "Escribe tu correo o el NIT de tu empresa" };

  let usuario: Usuario | undefined;
  if (quien.includes("@")) {
    usuario = buscarPorCorreo(usuarios, quien);
    if (!usuario) return { ok: false, campo: "usuario", error: "No hay una cuenta con ese correo" };
  } else if (digitsOf(quien).length >= 9) {
    const deLaEmpresa = usuarios.filter((item) => item.nit && sameNit(item.nit, quien));
    if (deLaEmpresa.length === 0) return { ok: false, campo: "usuario", error: "Ese NIT no tiene cuenta. Si es tu empresa, regístrala" };
    if (deLaEmpresa.length > 1) return { ok: false, campo: "usuario", error: "Varias personas entran por esta empresa: usa tu correo" };
    usuario = deLaEmpresa[0];
  } else {
    return { ok: false, campo: "usuario", error: "Escribe un correo o un NIT de 9 dígitos" };
  }

  if (!clave) return { ok: false, campo: "clave", error: "Escribe tu contraseña" };
  if (!claveCorrecta(usuario, clave)) return { ok: false, campo: "clave", error: "La contraseña no es esa" };
  return { ok: true, usuario };
}

/* ---------- Contraseñas nuevas ---------- */

function claveNueva(clave: string, confirmacion: string): string | undefined {
  if (clave.length < CLAVE_MINIMA) return `La contraseña tiene al menos ${CLAVE_MINIMA} caracteres`;
  if (clave !== confirmacion) return "Las dos contraseñas no son iguales";
  return undefined;
}

export type CambioDeClave = { ok: true; usuario: Usuario } | { ok: false; campo: "actual" | "nueva"; error: string };

export function cambiarClave(usuario: Usuario, actual: string, nueva: string, confirmacion: string): CambioDeClave {
  if (!claveCorrecta(usuario, actual)) return { ok: false, campo: "actual", error: "Tu contraseña de ahora no es esa" };
  const error = claveNueva(nueva, confirmacion);
  if (error) return { ok: false, campo: "nueva", error };
  if (nueva === actual) return { ok: false, campo: "nueva", error: "La nueva tiene que ser distinta de la de ahora" };
  return { ok: true, usuario: { ...usuario, huella: huella(usuario.correo, nueva) } };
}

/* ---------- El proveedor se registra solo ---------- */

export type Registro = { ok: true; usuario: Usuario } | { ok: false; campo: "nit" | "nombre" | "correo" | "clave"; error: string };

/**
 * Registra a la persona de una empresa con su NIT. Si la empresa ya tiene alguien con cuenta, la persona nueva no se
 * registra sola: la invita quien ya está. Las empresas de ejemplo tienen NIT inventados, sin un dígito de
 * verificación real; los NIT reales sí se revisan.
 */
export function registrarProveedor(
  datos: { nit: string; nombre: string; correo: string; clave: string; confirmacion: string },
  usuarios: Usuario[],
  ahora: string,
): Registro {
  const { nit, nombre, correo, clave, confirmacion } = datos;
  if (!isValidNit(nit)) return { ok: false, campo: "nit", error: "Escribe los 9 dígitos del NIT y el de verificación" };
  const yaEsta = usuarios.find((usuario) => usuario.nit && sameNit(usuario.nit, nit));
  if (yaEsta) return { ok: false, campo: "nit", error: `Esta empresa ya tiene cuenta. Pídele a ${yaEsta.nombre} que te invite desde Configuración` };
  if (!esInventada(nit) && dvNit(digitsOf(nit).slice(0, 9)) !== Number(digitsOf(nit)[9])) {
    return { ok: false, campo: "nit", error: "El dígito de verificación no corresponde a ese NIT" };
  }
  if (nombre.trim().length < 3) return { ok: false, campo: "nombre", error: "Escribe tu nombre" };
  if (!esCorreo(correo)) return { ok: false, campo: "correo", error: "Escribe tu correo" };
  if (buscarPorCorreo(usuarios, correo)) return { ok: false, campo: "correo", error: "Ese correo ya tiene cuenta: entra con él" };
  const error = claveNueva(clave, confirmacion);
  if (error) return { ok: false, campo: "clave", error };

  const formato = formatNit(nit);
  // Si el NIT es el de una empresa de ejemplo, entra a su cuenta; si no, a la de las empresas que se inscriben.
  const cuenta = CUENTAS.find((item) => item.nit && sameNit(item.nit, formato))?.id ?? "empresa-nueva";
  const limpio = correo.trim().toLowerCase();
  return { ok: true, usuario: { correo: limpio, nombre: nombre.trim(), cuenta, nit: formato, huella: huella(limpio, clave), desde: ahora } };
}

/* ---------- La entidad invita a los suyos ---------- */

/** La entidad de una persona o de una invitación, para agrupar a su equipo: el NIT de la empresa o el actor de los datos. */
export const entidadDe = (quien: Pick<Usuario, "nit" | "cuenta">) => quien.nit ?? findCuenta(quien.cuenta)?.actor ?? quien.cuenta;

/** El nombre de la entidad de una cuenta: "Gobernación del Chocó" también para su ordenador del gasto. */
export function nombreEntidad(cuenta: Cuenta, nombreActor: (id: string) => string): string {
  return cuenta.firma && cuenta.actor ? nombreActor(cuenta.actor) : cuenta.name;
}

/** El papel de una cuenta en palabras: "Quien compra", "Ordenador del gasto", "Financiador" o "Proveedor". */
export const papelDe = (cuenta: Cuenta) => PERFILES_PORTAL[perfilDe(cuenta)].name;

/**
 * A qué cuentas puede invitar una persona: en una entidad que compra, a quien compra y a su ordenador del gasto; en
 * las demás, a su misma cuenta.
 */
export function cuentasParaInvitar(cuenta: Cuenta): Cuenta[] {
  if (cuenta.rol !== "ejecutor" || !cuenta.actor) return [cuenta];
  return [compradorDe(cuenta.actor), firmanteDe(cuenta.actor)].filter((item): item is Cuenta => Boolean(item));
}

/** Las personas con cuenta en la misma entidad. */
export const equipoDe = (usuario: Usuario, usuarios: Usuario[]) => usuarios.filter((item) => entidadDe(item) === entidadDe(usuario));

export type NuevaInvitacion = { ok: true; invitacion: Invitacion } | { ok: false; error: string };

/**
 * Invita a alguien de la misma entidad. Una persona tiene una sola cuenta: si ese correo ya elige ofertas en la
 * entidad, no puede también firmarlas, y al revés.
 */
export function invitar(
  datos: { correo: string; cuenta: Cuenta },
  por: Usuario,
  usuarios: Usuario[],
  invitaciones: Invitacion[],
  nombreActor: (id: string) => string,
  ahora: string,
): NuevaInvitacion {
  const correo = datos.correo.trim().toLowerCase();
  if (!esCorreo(correo)) return { ok: false, error: "Escribe el correo de la persona" };
  const ya = buscarPorCorreo(usuarios, correo);
  if (ya) {
    const suya = findCuenta(ya.cuenta);
    if (ya.correo === por.correo) return { ok: false, error: "Ese es tu correo" };
    if (suya && entidadDe(ya) === entidadDe(por) && suya.id !== datos.cuenta.id) {
      return {
        ok: false,
        error: `${ya.nombre} ya tiene cuenta como ${papelDe(suya).toLowerCase()}. Una persona no puede elegir la oferta y también firmar la orden`,
      };
    }
    return { ok: false, error: `Ese correo ya tiene cuenta${suya ? ` en ${nombreEntidad(suya, nombreActor)}` : ""}` };
  }
  const pendiente = invitaciones.find((item) => !item.usada && item.correo === correo);
  if (pendiente) return { ok: true, invitacion: pendiente };
  const codigo = sha256(`${correo}\n${datos.cuenta.id}\n${ahora}`).slice(0, 12);
  return { ok: true, invitacion: { codigo, correo, cuenta: datos.cuenta.id, nit: por.nit, por: por.correo, creada: ahora } };
}

export type Aceptada = { ok: true; usuario: Usuario } | { ok: false; campo: "nombre" | "clave"; error: string };

/** Quien recibe la invitación pone su nombre y su contraseña, y queda con la cuenta a la que lo invitaron. */
export function aceptar(invitacion: Invitacion, datos: { nombre: string; clave: string; confirmacion: string }, ahora: string): Aceptada {
  if (datos.nombre.trim().length < 3) return { ok: false, campo: "nombre", error: "Escribe tu nombre" };
  const error = claveNueva(datos.clave, datos.confirmacion);
  if (error) return { ok: false, campo: "clave", error };
  return {
    ok: true,
    usuario: {
      correo: invitacion.correo,
      nombre: datos.nombre.trim(),
      cuenta: invitacion.cuenta,
      ...(invitacion.nit ? { nit: invitacion.nit } : {}),
      huella: huella(invitacion.correo, datos.clave),
      desde: ahora,
      invitadoPor: invitacion.por,
    },
  };
}
