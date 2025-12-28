"use client";

import { useSessionContext } from "@supabase/auth-helpers-react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useDemoSession } from "./demo-session-provider";

export function AuthGate({ children }: { children: React.ReactNode }) {
  const { session, isLoading } = useSessionContext();
  const { demoEmail } = useDemoSession();
  const router = useRouter();

  useEffect(() => {
    if (isLoading) return;
    if (!session && !demoEmail) {
      router.replace("/login");
    }
  }, [session, isLoading, demoEmail, router]);

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center text-sm text-slate-500">
        Preparing your workspace...
      </div>
    );
  }

  if (!session && !demoEmail) {
    return null;
  }

  return <>{children}</>;
}
