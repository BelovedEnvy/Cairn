import type { ComponentPropsWithoutRef } from "react";
import { cn } from "@/lib/utils";

export function PageTitle({ className, ...props }: ComponentPropsWithoutRef<"h1">) {
  return <h1 className={cn("page-title", className)} {...props} />;
}
