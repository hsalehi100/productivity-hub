"use client";

import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Input, Label } from "@productivity/ui";
import { useSupabaseClient, useSessionContext } from "@supabase/auth-helpers-react";
import { useRouter } from "next/navigation";
import { ShieldCheck, Sparkles } from "lucide-react";
import { useDemoSession } from "@/components/demo-session-provider";
import { isSupabaseConfigured } from "@/lib/env";

const authSchema = z.object({
  email: z.string().email("Enter a valid work email"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  firstName: z.string().optional(),
  lastName: z.string().optional()
});

type AuthFormValues = z.infer<typeof authSchema>;

export default function LoginPage() {
  const supabase = useSupabaseClient();
  const router = useRouter();
  const { session, isLoading } = useSessionContext();
  const { demoEmail, enableDemo } = useDemoSession();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [statusMessage, setStatusMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const authForm = useForm<AuthFormValues>({
    resolver: zodResolver(authSchema),
    defaultValues: { email: "", password: "", firstName: "", lastName: "" }
  });

  useEffect(() => {
    if (isLoading) return;
    if (session || demoEmail) {
      router.replace("/dashboard");
    }
  }, [session, demoEmail, isLoading, router]);

  const heroSubheading = useMemo(
    () =>
      isSupabaseConfigured
        ? "Secure authentication keeps your work private."
        : "Add your Supabase project keys to enable live auth, or explore the demo workspace immediately.",
    []
  );

  const handleAuthSubmit = async (values: AuthFormValues) => {
    if (!isSupabaseConfigured) {
      setErrorMessage("Supabase keys are not configured. Use the demo workspace for now.");
      return;
    }

    setIsSubmitting(true);
    setErrorMessage("");
    setStatusMessage("");

    if (mode === "signup") {
      const missingFirst = !values.firstName?.trim();
      const missingLast = !values.lastName?.trim();
      if (missingFirst) {
        authForm.setError("firstName", { type: "manual", message: "First name is required" });
      }
      if (missingLast) {
        authForm.setError("lastName", { type: "manual", message: "Last name is required" });
      }
      if (missingFirst || missingLast) {
        setIsSubmitting(false);
        return;
      }
    }

    let error: Error | null = null;

    if (mode === "signin") {
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: values.email,
        password: values.password
      });
      error = signInError;
    } else {
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: values.email,
        password: values.password
      });
      error = signUpError;
      const userId = data?.user?.id;
      if (!error && userId) {
        await supabase.from("profiles").upsert({
          user_id: userId,
          first_name: values.firstName?.trim() ?? null,
          last_name: values.lastName?.trim() ?? null
        });
      }
    }

    if (error) {
      setErrorMessage(error.message);
      setIsSubmitting(false);
      return;
    }

    setStatusMessage(mode === "signin" ? "Welcome back! Redirecting..." : "Account created. Check your inbox to confirm.");
    setIsSubmitting(false);
    router.replace("/dashboard");
  };

  const handleGoogleSignIn = async () => {
    if (!isSupabaseConfigured) {
      setErrorMessage("Supabase keys are not configured. Use the demo workspace for now.");
      return;
    }
    setErrorMessage("");
    setStatusMessage("Redirecting to Google...");
    await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback`
      }
    });
  };

  const handleDemoLogin = () => {
    const email = authForm.getValues("email") || "demo@productivityhub.app";
    enableDemo(email);
    router.replace("/dashboard");
  };

  return (
    <div className="grid w-full max-w-5xl gap-10 rounded-[40px] border border-slate-100 bg-white p-6 shadow-[0_25px_120px_rgba(15,23,42,0.12)] lg:grid-cols-[1fr,420px] lg:p-12">
      <div className="space-y-8">
        <div className="space-y-3">
          <p className="text-sm uppercase tracking-[0.3em] text-blue-500">Productivity Hub</p>
          <h1 className="text-4xl font-semibold text-slate-900">Welcome back</h1>
          <p className="text-base text-slate-500">{heroSubheading}</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {[
            {
              title: "Centralized dashboard",
              caption: "Track tasks, meetings, and notes in one view.",
              icon: <Sparkles className="h-5 w-5 text-blue-600" />
            },
            {
              title: "Enterprise-secure",
              caption: "Supabase auth protects your workspace.",
              icon: <ShieldCheck className="h-5 w-5 text-blue-600" />
            }
          ].map((item) => (
            <div key={item.title} className="rounded-3xl border border-slate-100 bg-slate-50/80 p-5">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white shadow-md">
                {item.icon}
              </div>
              <p className="mt-4 text-base font-semibold text-slate-900">{item.title}</p>
              <p className="text-sm text-slate-500">{item.caption}</p>
            </div>
          ))}
        </div>
        <div className="rounded-3xl border border-blue-100 bg-blue-50/80 p-5 text-sm text-blue-900">
          <p className="font-medium">Need credentials?</p>
          <p>Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY in apps/web to use live auth.</p>
        </div>
      </div>

      <Card className="rounded-[32px] border border-slate-100 shadow-lg">
        <CardHeader className="space-y-2">
          <CardTitle className="text-2xl text-slate-900">
            {mode === "signin" ? "Sign in to your workspace" : "Create a workspace account"}
          </CardTitle>
          <CardDescription className="text-slate-500">
            Use your work email and password or continue with Google SSO.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <form className="space-y-4" onSubmit={authForm.handleSubmit(handleAuthSubmit)}>
            <div className="space-y-2">
              <Label htmlFor="email">Email address</Label>
              <Input
                id="email"
                type="email"
                placeholder="you@team.com"
                autoComplete="email"
                {...authForm.register("email")}
              />
              {authForm.formState.errors.email && (
                <p className="text-sm text-red-500">{authForm.formState.errors.email.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                placeholder="••••••••"
                autoComplete={mode === "signin" ? "current-password" : "new-password"}
                {...authForm.register("password")}
              />
              {authForm.formState.errors.password && (
                <p className="text-sm text-red-500">{authForm.formState.errors.password.message}</p>
              )}
            </div>

            {mode === "signup" && (
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="firstName">First name</Label>
                  <Input id="firstName" placeholder="Amelia" {...authForm.register("firstName")} />
                  {authForm.formState.errors.firstName && (
                    <p className="text-sm text-red-500">{authForm.formState.errors.firstName.message}</p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="lastName">Last name</Label>
                  <Input id="lastName" placeholder="Rivers" {...authForm.register("lastName")} />
                  {authForm.formState.errors.lastName && (
                    <p className="text-sm text-red-500">{authForm.formState.errors.lastName.message}</p>
                  )}
                </div>
              </div>
            )}

            {statusMessage && <p className="text-sm text-blue-600">{statusMessage}</p>}
            {errorMessage && <p className="text-sm text-red-500">{errorMessage}</p>}

            <Button className="w-full" type="submit" disabled={isSubmitting}>
              {mode === "signin" ? "Sign in" : "Create account"}
            </Button>
          </form>

          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <div className="h-px flex-1 bg-slate-200" />
              <span className="text-xs uppercase tracking-[0.3em] text-slate-400">or</span>
              <div className="h-px flex-1 bg-slate-200" />
            </div>
            <Button variant="secondary" className="w-full" onClick={handleGoogleSignIn} disabled={isSubmitting}>
              Continue with Google
            </Button>
          </div>

          <div className="flex items-center justify-between rounded-2xl bg-slate-50 px-4 py-3 text-sm text-slate-600">
            <span>{mode === "signin" ? "Need an account?" : "Already have an account?"}</span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setMode((prev) => (prev === "signin" ? "signup" : "signin"));
                setErrorMessage("");
                setStatusMessage("");
              }}
            >
              {mode === "signin" ? "Create account" : "Sign in"}
            </Button>
          </div>

          <div className="space-y-3 rounded-2xl border border-dashed border-slate-200 p-4">
            <div className="flex items-center gap-2 text-sm">
              <Sparkles className="h-4 w-4 text-blue-600" />
              <span>Preview without credentials</span>
            </div>
            <p className="text-sm text-slate-500">
              Jump into a mock workspace with sample tasks, notes, and meetings to test navigation.
            </p>
            <Button type="button" variant="secondary" className="w-full" onClick={handleDemoLogin}>
              Explore sample workspace
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
