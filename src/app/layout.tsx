import type { Metadata } from "next";
import { Figtree, Outfit } from "next/font/google";

import { Providers } from "@/components/motion/providers";

import "./globals.css";

const outfit = Outfit({ variable: "--font-outfit", subsets: ["latin"] });
const figtree = Figtree({ variable: "--font-figtree", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Tres Llaves", template: "%s | Tres Llaves" },
  description:
    "El gasto de cada emergencia, de la necesidad a la entrega, a la vista de todos. Ningún pago sale sin sus tres llaves: cupo, datos y recibido.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es">
      <body className={`${outfit.variable} ${figtree.variable} antialiased`}>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
