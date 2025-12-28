import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { useEffect, useState } from "react";
import { Session } from "@supabase/supabase-js";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { supabase } from "./src/lib/supabase";
import { LoginScreen } from "./src/screens/login-screen";
import { MobileSignup } from "./src/auth/MobileSignup";
import { DashboardShell } from "./src/screens/dashboard-shell";

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [demoEmail, setDemoEmail] = useState<string | null>(null);
  const [checkedSession, setCheckedSession] = useState(false);
  const [queryClient] = useState(() => new QueryClient());
  const [authMode, setAuthMode] = useState<"login" | "signup">("login");

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setCheckedSession(true);
    });

    const {
      data: { subscription }
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    setDemoEmail(null);
  };

  if (!checkedSession) {
    return (
      <View style={styles.loader}>
        <ActivityIndicator size="large" color="#2563eb" />
      </View>
    );
  }

  const isAuthenticated = Boolean(session || demoEmail);

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        {isAuthenticated ? (
          <DashboardShell
            email={session?.user.email ?? demoEmail ?? "demo@productivityhub.app"}
            onSignOut={handleSignOut}
            demoMode={!session && !!demoEmail}
            userId={session?.user?.id ?? null}
          />
        ) : authMode === "signup" ? (
          <MobileSignup onNavigateToLogin={() => setAuthMode("login")} />
        ) : (
          <LoginScreen
            onAuthenticated={() => setDemoEmail(null)}
            onDemoLogin={(email) => setDemoEmail(email)}
            onNavigateToSignup={() => setAuthMode("signup")}
          />
        )}
        <StatusBar style="dark" />
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loader: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#f8fafc"
  }
});
