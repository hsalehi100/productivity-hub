"use client";

import { useEffect, useState } from "react";
import { useUserProfile } from "@/hooks/use-data";
import { useSessionContext, useSupabaseClient } from "@supabase/auth-helpers-react";
import { useQueryClient } from "@tanstack/react-query";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label
} from "@productivity/ui";
import { Check } from "lucide-react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { isSupabaseConfigured } from "@/lib/env";

const profileSchema = z.object({
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().min(1, "Last name is required")
});

type ProfileValues = z.infer<typeof profileSchema>;

const preferenceOptions = [
  {
    id: "weekly-digest",
    title: "Weekly digest",
    description: "Highlights tasks, notes, and meetings every Monday.",
    defaultChecked: true
  },
  {
    id: "task-alerts",
    title: "Task alerts",
    description: "Receive notifications when blockers appear.",
    defaultChecked: true
  },
  {
    id: "calendar-sync",
    title: "Calendar sync",
    description: "Auto-sync rituals to your calendar provider.",
    defaultChecked: false
  }
] as const;

export default function SettingsPage() {
  const { data: user } = useUserProfile();
  const supabase = useSupabaseClient();
  const { session } = useSessionContext();
  const queryClient = useQueryClient();

  const profileForm = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      firstName: user?.firstName ?? user?.name?.split(" ")[0] ?? "",
      lastName: user?.lastName ?? user?.name?.split(" ").slice(1).join(" ") ?? ""
    }
  });

  useEffect(() => {
    profileForm.reset({
      firstName: user?.firstName ?? user?.name?.split(" ")[0] ?? "",
      lastName: user?.lastName ?? user?.name?.split(" ").slice(1).join(" ") ?? ""
    });
  }, [user, profileForm]);

  const [profileStatus, setProfileStatus] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  const [preferences, setPreferences] = useState<Record<string, boolean>>(
    preferenceOptions.reduce(
      (acc, pref) => ({
        ...acc,
        [pref.id]: pref.defaultChecked
      }),
      {}
    )
  );

  const togglePreference = (id: string) => {
    setPreferences((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleProfileSubmit = async (values: ProfileValues) => {
    if (!session?.user || !isSupabaseConfigured) {
      setProfileError("Live Supabase auth is required to update your profile.");
      return;
    }

    setProfileStatus("Saving...");
    setProfileError(null);

    const { error } = await supabase.from("profiles").upsert({
      user_id: session.user.id,
      first_name: values.firstName.trim(),
      last_name: values.lastName.trim()
    });

    if (error) {
      setProfileError(error.message);
      setProfileStatus(null);
      return;
    }

    setProfileStatus("Profile updated");
    queryClient.invalidateQueries({ queryKey: ["user-profile", session.user.id] });
  };

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <p className="text-sm uppercase tracking-[0.3em] text-blue-500">Workspace</p>
        <h1 className="text-3xl font-semibold text-slate-900">Settings</h1>
        <p className="text-sm text-slate-500">Update identity, preferences, and notification rules.</p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[1.1fr,0.9fr]">
        <Card>
          <CardHeader>
            <CardTitle>Profile</CardTitle>
            <CardDescription>Adjust your display information and focus area.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form className="space-y-4" onSubmit={profileForm.handleSubmit(handleProfileSubmit)}>
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="firstName">First name</Label>
                  <Input id="firstName" placeholder="Amelia" {...profileForm.register("firstName")} />
                  {profileForm.formState.errors.firstName && (
                    <p className="text-sm text-red-500">{profileForm.formState.errors.firstName.message}</p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="lastName">Last name</Label>
                  <Input id="lastName" placeholder="Rivers" {...profileForm.register("lastName")} />
                  {profileForm.formState.errors.lastName && (
                    <p className="text-sm text-red-500">{profileForm.formState.errors.lastName.message}</p>
                  )}
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input id="email" value={user?.email ?? ""} disabled className="bg-slate-50" />
              </div>
              {profileError && <p className="text-sm text-red-500">{profileError}</p>}
              {profileStatus && <p className="text-sm text-blue-600">{profileStatus}</p>}
              <Button className="w-full" type="submit" disabled={!isSupabaseConfigured || !session?.user}>
                Save profile
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Notifications</CardTitle>
            <CardDescription>Choose how Productivity Hub keeps you updated.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {preferenceOptions.map((pref) => {
              const enabled = preferences[pref.id];
              return (
                <button
                  key={pref.id}
                  type="button"
                  onClick={() => togglePreference(pref.id)}
                  className={`flex w-full items-start gap-3 rounded-3xl border px-4 py-4 text-left transition ${
                    enabled ? "border-blue-200 bg-blue-50/80" : "border-slate-100 bg-white"
                  }`}
                >
                  <span
                    className={`mt-1 flex h-5 w-5 items-center justify-center rounded-full border ${
                      enabled ? "border-blue-600 bg-blue-600 text-white" : "border-slate-300"
                    }`}
                  >
                    {enabled && <Check className="h-3 w-3" />}
                  </span>
                  <span>
                    <p className="text-sm font-semibold text-slate-900">{pref.title}</p>
                    <p className="text-sm text-slate-500">{pref.description}</p>
                  </span>
                </button>
              );
            })}
            <Button variant="secondary" className="w-full">
              Update preferences
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}



