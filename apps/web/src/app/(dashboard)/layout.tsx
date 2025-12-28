"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { SidebarNav, Button } from "@productivity/ui";
import { AuthGate } from "@/components/auth-gate";
import { navigationItems } from "@productivity/schemas";
import { SignOutButton } from "@/components/sign-out-button";
import { SidebarProfile } from "@/components/sidebar-profile";
import { AddTaskDialog } from "@/components/tasks/add-task-dialog";
import { Menu, Plus } from "lucide-react";
import { useState } from "react";
import { cn } from "@productivity/ui";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const pathname = usePathname();

  return (
    <AuthGate>
      <div className="flex min-h-screen bg-slate-50 text-slate-900">
        <aside className="hidden w-72 flex-col border-r border-slate-100 bg-white px-6 py-8 lg:flex">
          <SidebarProfile />
          
          <div className="mt-6 mb-2">
            <AddTaskDialog>
              <Button className="w-full justify-start gap-2 bg-red-50 text-red-700 hover:bg-red-100 hover:text-red-800 shadow-none">
                <div className="flex h-5 w-5 items-center justify-center rounded-full bg-red-600 text-white">
                  <Plus className="h-3.5 w-3.5" />
                </div>
                <span className="font-semibold">Add task</span>
              </Button>
            </AddTaskDialog>
          </div>

          <div className="mt-2 flex-1">
            <SidebarNav items={navigationItems} />
          </div>
        </aside>
        <div className="flex flex-1 flex-col">
          <header className="flex items-center justify-between border-b border-slate-100 bg-white px-4 py-4 shadow-sm lg:hidden">
            <Link href="/dashboard" className="flex items-center gap-3 text-base font-semibold text-slate-900">
              <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-md">
                PH
              </div>
              Productivity Hub
            </Link>
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="icon" onClick={() => setIsMobileMenuOpen((prev) => !prev)} aria-label="Open navigation">
                <Menu className="h-5 w-5" />
              </Button>
              <SignOutButton />
            </div>
          </header>
          <div
            className={cn(
              "lg:hidden",
              isMobileMenuOpen
                ? "border-b border-slate-100 bg-white px-4 pb-4 pt-2 shadow-sm"
                : "hidden"
            )}
          >
            <nav className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {navigationItems.map((item) => {
                const isActive = pathname?.startsWith(item.href);
                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className={cn(
                      "rounded-2xl px-4 py-3 text-sm font-medium",
                      isActive ? "bg-blue-600 text-white shadow-lg" : "bg-slate-100 text-slate-600"
                    )}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>
          <main className="flex-1 px-4 py-6 lg:px-10 lg:py-10">{children}</main>
        </div>
      </div>
    </AuthGate>
  );
}
