import React, { useState } from "react";
import { View, Text, TextInput, TouchableOpacity, ActivityIndicator } from "react-native";
import { supabase } from "../lib/supabase";
import { z } from "zod";

const signupSchema = z.object({
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().min(1, "Last name is required"),
  email: z.string().email("Enter a valid email"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

export function MobileSignup({ onNavigateToLogin }: { onNavigateToLogin: () => void }) {
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSignup = async () => {
    setError("");
    setLoading(true);

    // Validate inputs
    const validation = signupSchema.safeParse({
      firstName,
      lastName,
      email,
      password,
    });

    if (!validation.success) {
      setError(validation.error.issues[0].message);
      setLoading(false);
      return;
    }

    try {
      const { data, error: signUpError } = await supabase.auth.signUp({
        email,
        password,
      });

      if (signUpError) throw signUpError;

      if (data.user) {
        // Create profile
        const { error: profileError } = await supabase.from("profiles").upsert({
          user_id: data.user.id,
          first_name: firstName,
          last_name: lastName,
        });

        if (profileError) throw profileError;
        
        // Success handling - typically navigation or showing a check email message
        // For now, we'll just stop loading as the auth state change will likely trigger navigation in the parent
      }
    } catch (err: any) {
      setError(err.message || "An error occurred during sign up");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignup = async () => {
    try {
        setError("");
        const { error } = await supabase.auth.signInWithOAuth({
            provider: "google",
            options: {
                redirectTo: "exp://localhost:8081/auth/callback", // Needs to be adjusted for prod
            }
        });
        if (error) throw error;
    } catch (err: any) {
        setError(err.message);
    }
  };

  return (
    <View className="flex-1 justify-center bg-white px-6 py-12">
      <View className="mb-8">
        <Text className="text-3xl font-bold text-slate-900 mb-2">Create account</Text>
        <Text className="text-slate-500">Sign up to get started with Productivity Hub.</Text>
      </View>

      <View className="space-y-4">
        <View>
          <Text className="mb-1.5 text-sm font-medium text-slate-700">First Name</Text>
          <TextInput
            className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-base text-slate-900"
            placeholder="Jane"
            value={firstName}
            onChangeText={setFirstName}
            autoCapitalize="words"
          />
        </View>

        <View>
          <Text className="mb-1.5 text-sm font-medium text-slate-700">Last Name</Text>
          <TextInput
            className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-base text-slate-900"
            placeholder="Doe"
            value={lastName}
            onChangeText={setLastName}
            autoCapitalize="words"
          />
        </View>

        <View>
          <Text className="mb-1.5 text-sm font-medium text-slate-700">Email</Text>
          <TextInput
            className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-base text-slate-900"
            placeholder="you@example.com"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
          />
        </View>

        <View>
          <Text className="mb-1.5 text-sm font-medium text-slate-700">Password</Text>
          <TextInput
            className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-base text-slate-900"
            placeholder="Min. 8 characters"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
          />
        </View>

        {error ? (
          <View className="rounded-lg bg-red-50 p-3">
            <Text className="text-sm text-red-600 text-center font-medium">{error}</Text>
          </View>
        ) : null}

        <TouchableOpacity
          onPress={handleSignup}
          disabled={loading}
          className="items-center justify-center rounded-full bg-blue-600 py-3.5 shadow-sm active:bg-blue-700"
        >
            {loading ? (
                <ActivityIndicator color="white" />
            ) : (
                <Text className="text-base font-semibold text-white">Create account</Text>
            )}
        </TouchableOpacity>

        <View className="relative py-2">
            <View className="absolute inset-0 flex items-center justify-center">
                <View className="w-full border-t border-slate-200" />
            </View>
            <View className="relative flex flex-row justify-center bg-white px-2">
                <Text className="text-xs uppercase text-slate-400">Or continue with</Text>
            </View>
        </View>

        <TouchableOpacity
          onPress={handleGoogleSignup}
          className="items-center justify-center rounded-full border border-slate-200 bg-white py-3.5 active:bg-slate-50"
        >
          <Text className="text-base font-semibold text-slate-700">Sign up with Google</Text>
        </TouchableOpacity>
      </View>

      <View className="mt-8 flex-row justify-center gap-1">
        <Text className="text-slate-600">Already have an account?</Text>
        <TouchableOpacity onPress={onNavigateToLogin}>
          <Text className="font-semibold text-blue-600">Log in</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}


