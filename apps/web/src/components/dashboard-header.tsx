"use client";

import { format } from "date-fns";

export function DashboardHeader() {
  return (
    <div className="flex items-baseline gap-3 pl-6">
      <h1 className="text-4xl font-semibold text-slate-900">Today</h1>
      <span className="text-sm text-slate-500">{format(new Date(), "EEEE, MMM d")}</span>
    </div>
  );
}
