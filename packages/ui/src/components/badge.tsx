import * as React from "react";
import { cn } from "../lib/utils";

type BadgeVariant = "default" | "success" | "warning" | "outline" | "secondary";

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

const variants: Record<BadgeVariant, string> = {
  default: "bg-blue-100 text-blue-800",
  success: "bg-emerald-100 text-emerald-700",
  warning: "bg-amber-100 text-amber-700",
  outline: "border border-slate-200 text-slate-600",
  secondary: "bg-slate-100 text-slate-700"
};

const Badge = ({ className, variant = "default", ...props }: BadgeProps) => (
  <span
    className={cn(
      "inline-flex items-center rounded-full px-3 py-0.5 text-xs font-semibold",
      variants[variant],
      className
    )}
    {...props}
  />
);

export { Badge };
