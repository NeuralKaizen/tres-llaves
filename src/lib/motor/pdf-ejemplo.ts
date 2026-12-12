// Un PDF de ejemplo para probar la lectura con Claude: la representación gráfica de una factura de una página,
// escrita a mano y sin librerías. Imprime el NIT con puntos y dígito de verificación, la fecha en dd/mm/aaaa, el
// CUFE partido en dos líneas y la descripción en mayúsculas: justo lo que la lectura tiene que normalizar.

export interface FacturaDeEjemplo {
  numero: string;
  /** 96 caracteres hexadecimales. */
  cufe: string;
  /** AAAA-MM-DD */
  fecha: string;
  emisor: string;
  /** Como se imprime: 900.000.108-8 */
  nit: string;
  cliente: string;
  folio: string;
  lugar: string;
  lineas: { descripcion: string; cantidad: number; precioUnit: number }[];
}

const pesos = (value: number) => `$ ${Math.round(value).toLocaleString("es-CO")}`;

/** Solo lo que cabe en WinAnsi: el PDF usa Helvetica con esa codificación. */
const latin = (text: string) =>
  text
    .replace(/[–—]/g, "-")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[^\x00-\xff]/g, "?");

/** Ancho aproximado de un texto en Helvetica, para alinear a la derecha. */
const ancho = (text: string, size: number) =>
  ([...latin(text)].reduce((width, char) => width + (/[0-9$]/.test(char) ? 556 : /[ .,:]/.test(char) ? 278 : /[A-Z]/.test(char) ? 667 : 520), 0) * size) / 1000;

/** El PDF como cadena binaria (un byte por carácter) y su nombre de archivo. */
export function pdfDeEjemplo(factura: FacturaDeEjemplo): { binario: string; nombre: string } {
  const ops: string[] = [];
  const tx = (x: number, y: number, text: string, size = 10, bold = false, gray = 0) =>
    ops.push(`${gray} g BT /${bold ? "F2" : "F1"} ${size} Tf ${x.toFixed(1)} ${y.toFixed(1)} Td (${latin(text).replace(/[\\()]/g, (char) => `\\${char}`)}) Tj ET`);
  const der = (right: number, y: number, text: string, size = 10, bold = false, gray = 0) => tx(right - ancho(text, size), y, text, size, bold, gray);
  const raya = (y: number, gray = 0.8) => ops.push(`${gray} G 0.6 w 50 ${y} m 562 ${y} l S`);
  const [aa, mm, dd] = factura.fecha.split("-");

  tx(50, 740, "FACTURA ELECTRÓNICA DE VENTA", 16, true);
  der(562, 740, factura.numero, 14, true);
  tx(50, 724, "Representación gráfica. Documento de demostración con datos de ejemplo", 8, false, 0.45);
  raya(712);
  tx(50, 694, "EMISOR", 8, true, 0.45);
  tx(330, 694, "ADQUIRIENTE", 8, true, 0.45);
  tx(50, 679, factura.emisor.slice(0, 48), 11, true);
  tx(330, 679, factura.cliente.slice(0, 44), 11, true);
  tx(50, 665, `NIT ${factura.nit}`, 10);
  tx(330, 665, `Entrega ${factura.folio}`, 10);
  tx(50, 651, "Responsable de IVA", 9, false, 0.3);
  tx(330, 651, `Entrega en ${factura.lugar}`.slice(0, 48), 9, false, 0.3);
  tx(50, 626, "Fecha de emisión", 8, true, 0.45);
  tx(170, 626, "Forma de pago", 8, true, 0.45);
  tx(50, 612, `${dd}/${mm}/${aa}`, 10);
  tx(170, 612, "Crédito a 30 días", 10);
  tx(50, 590, "CUFE", 8, true, 0.45);
  tx(50, 577, factura.cufe.slice(0, 48), 9);
  tx(50, 565, factura.cufe.slice(48), 9);
  ops.push("0.93 g 50 528 512 20 re f");
  tx(56, 535, "Descripción", 9, true);
  der(360, 535, "Cant.", 9, true);
  der(460, 535, "Vr. unitario", 9, true);
  der(556, 535, "Vr. total", 9, true);
  let y = 512;
  for (const linea of factura.lineas) {
    tx(56, y, linea.descripcion.toLocaleUpperCase("es-CO").slice(0, 46), 9);
    der(360, y, linea.cantidad.toLocaleString("es-CO"), 9);
    der(460, y, pesos(linea.precioUnit), 9);
    der(556, y, pesos(linea.cantidad * linea.precioUnit), 9);
    raya(y - 7, 0.88);
    y -= 20;
  }
  const total = factura.lineas.reduce((sum, linea) => sum + linea.cantidad * linea.precioUnit, 0);
  y -= 6;
  tx(330, y, "Subtotal", 9);
  der(556, y, pesos(total), 9);
  y -= 15;
  tx(330, y, "IVA", 9);
  der(556, y, pesos(0), 9);
  y -= 20;
  tx(330, y, "TOTAL A PAGAR", 11, true);
  der(556, y, pesos(total), 11, true);
  tx(50, 60, "Documento de demostración generado por Tres Llaves. No es una factura real ni tiene validez ante la DIAN.", 8, false, 0.45);

  const content = ops.join("\n");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>",
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
  ];
  let pdf = "%PDF-1.4\n%\xe2\xe3\xcf\xd3\n";
  const offsets = objects.map((object, index) => {
    const at = pdf.length;
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
    return at;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return { binario: pdf, nombre: `${factura.numero}.pdf` };
}

/** Los bytes de un archivo en base64, por tramos para no desbordar la pila con archivos grandes. */
export function bytesABase64(bytes: Uint8Array): string {
  let text = "";
  for (let at = 0; at < bytes.length; at += 0x8000) text += String.fromCharCode(...bytes.subarray(at, at + 0x8000));
  return btoa(text);
}
