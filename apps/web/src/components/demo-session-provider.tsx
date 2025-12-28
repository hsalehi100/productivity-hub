"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";

interface DemoSessionContextValue {
  demoEmail: string | null;
  enableDemo: (email: string) => void;
  clearDemo: () => void;
}

const DemoSessionContext = createContext<DemoSessionContextValue | undefined>(undefined);

export function DemoSessionProvider({ children }: { children: React.ReactNode }) {
  const [demoEmail, setDemoEmail] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    setDemoEmail(localStorage.getItem("demo-email"));
  }, []);

  const value = useMemo<DemoSessionContextValue>(() => ({
    demoEmail,
    enableDemo: (email: string) => {
      if (typeof window === "undefined") return;
      localStorage.setItem("demo-email", email);
      setDemoEmail(email);
    },
    clearDemo: () => {
      if (typeof window === "undefined") return;
      localStorage.removeItem("demo-email");
      setDemoEmail(null);
    }
  }), [demoEmail]);

  return (
    <DemoSessionContext.Provider value={value}>{children}</DemoSessionContext.Provider>
  );
}

export function useDemoSession() {
  const context = useContext(DemoSessionContext);
  if (!context) {
    throw new Error("useDemoSession must be used within DemoSessionProvider");
  }
  return context;
}
