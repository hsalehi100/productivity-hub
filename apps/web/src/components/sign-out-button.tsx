"use client";

import { useSupabaseClient } from "@supabase/auth-helpers-react";
import { useRouter } from "next/navigation";
import { Button } from "@productivity/ui";
import { useDemoSession } from "./demo-session-provider";
import { isSupabaseConfigured } from "../lib/env";

export function SignOutButton() {
  const supabase = useSupabaseClient();
  const router = useRouter();
  const { demoEmail, clearDemo } = useDemoSession();

  const handleSignOut = async () => {
    if (demoEmail || !isSupabaseConfigured) {
      clearDemo();
      router.replace("/login");
      return;
    }

    await supabase.auth.signOut();
    router.replace("/login");
  };

  return (
    <Button variant="ghost" size="sm" onClick={handleSignOut}>
      Sign out
    </Button>
  );
}
