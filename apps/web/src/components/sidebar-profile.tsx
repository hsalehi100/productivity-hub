"use client";

import {
  Avatar,
  AvatarFallback,
  AvatarImage,
  Badge,
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from "@productivity/ui";
import { useUserProfile, useUserSettings } from "../hooks/use-data";
import { deriveInitials } from "@productivity/utils";
import { ChevronDown, LogOut, Settings } from "lucide-react";
import Link from "next/link";
import { useSupabaseClient } from "@supabase/auth-helpers-react";
import { useRouter } from "next/navigation";

export function SidebarProfile() {
  const { data: user } = useUserProfile();
  const { data: settings } = useUserSettings();
  const supabase = useSupabaseClient();
  const router = useRouter();

  const displayName = user?.firstName && user?.lastName
    ? `${user.firstName} ${user.lastName}`
    : (user?.name ?? user?.email ?? "Teammate");
  const initials = deriveInitials(user?.firstName, user?.lastName, user?.email);
  const plan = settings?.plan ?? "Free Plan";

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    router.push("/login");
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="h-auto w-full justify-start gap-3 px-2 py-2 hover:bg-slate-100">
          <Avatar className="h-8 w-8 border border-slate-200">
            <AvatarImage src={user?.avatarUrl ?? undefined} alt={displayName} />
            <AvatarFallback className="bg-blue-100 text-blue-700">{initials}</AvatarFallback>
          </Avatar>
          <div className="flex flex-1 items-center justify-between overflow-hidden text-left">
            <span className="truncate text-sm font-medium text-slate-700">{displayName}</span>
            <ChevronDown className="h-4 w-4 text-slate-400 opacity-50" />
          </div>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-60" align="start" side="bottom" sideOffset={4}>
        <div className="flex flex-col gap-1 p-2">
          <p className="text-xs font-medium text-slate-500">{user?.email}</p>
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/settings" className="flex w-full items-center gap-2 cursor-pointer">
            <Settings className="h-4 w-4 text-slate-500" />
            <span>Preferences</span>
          </Link>
        </DropdownMenuItem>
        <div className="flex items-center justify-between px-2 py-1.5 text-sm">
          <span className="text-slate-500">Plan</span>
          <Badge variant="secondary" className="text-xs font-normal">
            {plan}
          </Badge>
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className="flex w-full items-center gap-2 text-red-600 focus:bg-red-50 focus:text-red-700 cursor-pointer"
          onSelect={handleSignOut}
        >
          <LogOut className="h-4 w-4" />
          <span>Log out</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

