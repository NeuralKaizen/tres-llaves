import { redirect } from "next/navigation";

// Lo pendiente de quien compra y del ordenador del gasto está en su portada: Hoy y Por firmar.
export default function Page() {
  redirect("/portal/ejecutor");
}
