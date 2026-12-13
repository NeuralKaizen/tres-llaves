import Link from "next/link";

import { KeyMark } from "@/components/base/llaves";

export function Logo({ light = false, href = "/" }: { light?: boolean; href?: string }) {
  return (
    <Link href={href} className="flex shrink-0 items-center gap-2.5 rounded-full">
      <KeyMark className="size-9" light={light} />
      <span className={`font-display text-[19px] font-semibold max-[359px]:text-[17px] tracking-[-0.03em] ${light ? "text-white" : "text-tinta"}`}>Tres Llaves</span>
    </Link>
  );
}
