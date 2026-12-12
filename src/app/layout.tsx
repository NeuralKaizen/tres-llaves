import type { Metadata } from "next";
import { Figtree, Outfit } from "next/font/google";

import { Providers } from "@/components/motion/providers";

import "./globals.css";

const outfit = Outfit({ variable: "--font-outfit", subsets: ["latin"] });
const figtree = Figtree({ variable: "--font-figtree", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Tres Llaves", template: "%s | Tres Llaves" },
  description:
    "Ningún peso de la emergencia se gira sin sus tres llaves: cupo en el rubro, proveedor y factura validados, y el recibido de quien recibe.",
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
