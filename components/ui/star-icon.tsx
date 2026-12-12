"use client";

import { Star, type LucideProps } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/cn";

/** Star that pops once (scale 1 → 1.25 → 1) when it turns on. Already-starred mounts and unstarring stay still. */
export function StarIcon({ on, className, ...rest }: { on: boolean } & Omit<LucideProps, "fill">) {
  const [prev, setPrev] = useState(on);
  const [pop, setPop] = useState(false);
  if (prev !== on) {
    setPrev(on);
    setPop(on);
  }
  return <Star {...rest} fill={on ? "currentColor" : "none"} className={cn(pop && on && "animate-star-pop", className)} />;
}
