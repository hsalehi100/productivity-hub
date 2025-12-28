import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { supabase } from "../lib/supabase";
import { z } from "zod";
import { isSupabaseConfigured } from "../lib/env";

interface LoginScreenProps {
  onAuthenticated: () => void;
  onDemoLogin: (email: string) => void;
  onNavigateToSignup: () => void;
}

const emailSchema = z.object({
  email: z.string().email("Enter a valid email")
});

const codeSchema = z.object({
  code: z
    .string()
    .min(6, "6-digit code")
    .max(6, "6-digit code")
});

export function LoginScreen({ onAuthenticated, onDemoLogin, onNavigateToSignup }: LoginScreenProps) {
  const [phase, setPhase] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(false);

  const handleRequestCode = async () => {
    const parsed = emailSchema.safeParse({ email });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Invalid email");
      return;
    }

    if (!isSupabaseConfigured) {
      setError("Add EXPO_PUBLIC_SUPABASE_* env vars to enable live auth.");
      return;
    }

    setLoading(true);
    setStatus("");
    setError("");

    const { error: authError } = await supabase.auth.signInWithOtp({
      email,
      options: { shouldCreateUser: true }
    });

    setLoading(false);

    if (authError) {
      setError(authError.message);
      return;
    }

    setStatus("Check your email for the 6-digit code.");
    setPhase("code");
  };

  const handleVerifyCode = async () => {
    const parsed = codeSchema.safeParse({ code });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Invalid code");
      return;
    }

    setLoading(true);
    setError("");

    const { error: verifyError } = await supabase.auth.verifyOtp({
      email,
      token: code,
      type: "email"
    });

    setLoading(false);

    if (verifyError) {
      setError(verifyError.message);
      return;
    }

    setStatus("Welcome back!");
    onAuthenticated();
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.select({ ios: "padding", android: undefined })}
      style={styles.safeArea}
    >
      <View style={styles.card}>
        <Text style={styles.heading}>Sign in via email</Text>
        <Text style={styles.subheading}>
          Productivity Hub keeps navigation identical across platforms with Supabase auth.
        </Text>

        {phase === "email" && (
          <View style={styles.formBlock}>
            <Text style={styles.label}>Work email</Text>
            <TextInput
              style={styles.input}
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              placeholder="you@team.com"
            />
            <Pressable disabled={loading} onPress={handleRequestCode} style={[styles.primaryButton, loading && styles.buttonDisabled]}>
              <Text style={styles.primaryButtonText}>{loading ? "Sending..." : "Send code"}</Text>
            </Pressable>
          </View>
        )}

        {phase === "code" && (
          <View style={styles.formBlock}>
            <Text style={styles.label}>Verification code</Text>
            <TextInput
              style={styles.input}
              value={code}
              onChangeText={setCode}
              keyboardType="number-pad"
              maxLength={6}
              placeholder="123456"
            />
            <Pressable disabled={loading} onPress={handleVerifyCode} style={[styles.primaryButton, loading && styles.buttonDisabled]}>
              <Text style={styles.primaryButtonText}>{loading ? "Verifying..." : "Verify & continue"}</Text>
            </Pressable>
            <Pressable
              onPress={() => {
                setPhase("email");
                setCode("");
                setStatus("");
              }}
              style={styles.linkButton}
            >
              <Text style={styles.linkText}>Use a different email</Text>
            </Pressable>
          </View>
        )}

        {status.length > 0 && <Text style={styles.status}>{status}</Text>}
        {error.length > 0 && <Text style={styles.error}>{error}</Text>}

        <View style={styles.divider} />
        <Text style={styles.helper}>No Supabase keys yet? jump into demo data:</Text>
        <Pressable
          onPress={() => onDemoLogin(email || "demo@productivityhub.app")}
          style={styles.secondaryButton}
        >
          <Text style={styles.secondaryButtonText}>Explore sample workspace</Text>
        </Pressable>

        <View style={{ marginTop: 24, flexDirection: "row", justifyContent: "center", gap: 4 }}>
          <Text style={styles.subheading}>Don't have an account?</Text>
          <Pressable onPress={onNavigateToSignup}>
            <Text style={[styles.subheading, { color: "#2563eb", fontWeight: "600" }]}>Sign up</Text>
          </Pressable>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#e2e8f0",
    padding: 24,
    justifyContent: "center"
  },
  card: {
    backgroundColor: "#fff",
    borderRadius: 32,
    padding: 24,
    gap: 16,
    shadowColor: "#0f172a",
    shadowOpacity: 0.08,
    shadowRadius: 24,
    elevation: 3
  },
  heading: {
    fontSize: 28,
    fontWeight: "600",
    color: "#0f172a"
  },
  subheading: {
    fontSize: 14,
    color: "#475569"
  },
  formBlock: {
    gap: 12
  },
  label: {
    fontSize: 13,
    fontWeight: "600",
    color: "#475569"
  },
  input: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#cbd5f5",
    paddingHorizontal: 20,
    paddingVertical: 12,
    fontSize: 16
  },
  primaryButton: {
    backgroundColor: "#2563eb",
    paddingVertical: 14,
    borderRadius: 999,
    alignItems: "center"
  },
  buttonDisabled: {
    opacity: 0.65
  },
  primaryButtonText: {
    color: "#fff",
    fontWeight: "600",
    fontSize: 16
  },
  linkButton: {
    alignItems: "center"
  },
  linkText: {
    color: "#2563eb",
    fontWeight: "600"
  },
  status: {
    color: "#2563eb",
    fontSize: 13
  },
  error: {
    color: "#dc2626",
    fontSize: 13
  },
  divider: {
    height: 1,
    backgroundColor: "#e2e8f0",
    marginVertical: 4
  },
  helper: {
    fontSize: 13,
    color: "#475569"
  },
  secondaryButton: {
    borderRadius: 999,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: "#bfdbfe",
    alignItems: "center"
  },
  secondaryButtonText: {
    color: "#1d4ed8",
    fontWeight: "600"
  }
});

