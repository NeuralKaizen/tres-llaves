import { Droplets, HeartPulse, ShoppingBasket, SprayCan, Tent, type LucideIcon } from "lucide-react";

import type { RubroId } from "@/lib/llaves";

export const RUBRO_ICONS: Record<RubroId, LucideIcon> = {
  agua: Droplets,
  albergue: Tent,
  salud: HeartPulse,
  alimentacion: ShoppingBasket,
  aseo: SprayCan,
};
