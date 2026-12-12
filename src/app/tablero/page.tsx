import { redirect } from "next/navigation";

// Ruta de la versión anterior: lleva a su lugar en la nueva estructura.
export default function Page() {
  redirect("/emergencias/terremoto-2026");
}
