"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SessionContextProvider } from "@supabase/auth-helpers-react";
import { useState } from "react";
import { createSupabaseBrowserClient } from "../lib/supabase-browser";
import { DemoSessionProvider } from "./demo-session-provider";

// Workaround for a Next.js devtools/Webpack bug where the Segment Explorer module
// is referenced but missing from the React Client Manifest, causing:
// "Cannot read properties of undefined (reading 'call')".
if (process.env.NODE_ENV === "development") {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require("next/dist/next-devtools/userspace/app/segment-explorer-node");
}

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(() => new QueryClient());
  const [supabaseClient] = useState(() => createSupabaseBrowserClient());

  return (
    <SessionContextProvider supabaseClient={supabaseClient}>
      <QueryClientProvider client={queryClient}>
        <DemoSessionProvider>{children}</DemoSessionProvider>
      </QueryClientProvider>
    </SessionContextProvider>
  );
}
