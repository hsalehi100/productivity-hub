import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, CheckCircle2, Calendar, NotebookText, Settings, type LucideIcon } from "lucide-react";
import { cn } from "../lib/utils";
import { navigationItems, type NavigationItem } from "@productivity/schemas";

interface SidebarNavProps {
  items?: NavigationItem[];
}

const iconMap: Record<string, LucideIcon> = {
  "layout-dashboard": LayoutDashboard,
  "check-circle": CheckCircle2,
  calendar: Calendar,
  notebook: NotebookText,
  settings: Settings
};

export function SidebarNav({ items = navigationItems }: SidebarNavProps) {
  const pathname = usePathname();

  return (
    <nav className="space-y-2">
      {items.map((item) => {
        const IconComp = iconMap[item.icon ?? "layout-dashboard"];
        const isActive = pathname?.startsWith(item.href);
        return (
          <Link
            key={item.id}
            href={item.href}
            className={cn(
              "flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-medium transition",
              isActive
                ? "bg-blue-600 text-white shadow-lg"
                : "text-slate-500 hover:bg-slate-100"
            )}
          >
            {IconComp && <IconComp className="h-4 w-4" />}
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
