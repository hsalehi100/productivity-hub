"use client";

import { useEffect, useMemo, useRef } from "react";
import { useQuery, useQueryClient, type UseQueryResult } from "@tanstack/react-query";
import { dataLoader, mockUser, type UserProfile } from "@productivity/schemas";
import { useSessionContext, useSupabaseClient } from "@supabase/auth-helpers-react";
import { addDays, format, startOfDay } from "date-fns";
import { isSupabaseConfigured } from "@/lib/env";
import type { TaskRecord } from "@productivity/utils";

function withLatency<T>(fn: () => Promise<T>): Promise<T> {
  return new Promise((resolve) => {
    setTimeout(() => {
      fn().then(resolve);
    }, 250);
  });
}

type EnrichedUserProfile = UserProfile & {
  firstName?: string | null;
  lastName?: string | null;
};

type UserSettings = {
  plan: string;
  theme: string;
};

export function useUserProfile() {
  const supabase = useSupabaseClient();
  const { session } = useSessionContext();
  const enabled = Boolean(session?.user && isSupabaseConfigured);

  return useQuery<EnrichedUserProfile>({
    queryKey: ["user-profile", enabled ? session?.user?.id ?? "demo" : "demo"],
    queryFn: async () => {
      if (!enabled || !session?.user) {
        const user = await withLatency(dataLoader.getUser);
        const [firstName, ...rest] = user.name.split(" ");
        return {
          ...user,
          firstName: firstName ?? null,
          lastName: rest.join(" ") || null
        };
      }

      const currentUser = session.user;
      // Supabase types are not generated in this repo, so we cast the response
      // to avoid PostgREST inference errors during Next.js type-checking.
      const { data, error } = (await supabase
        .from("profiles")
        .select("first_name,last_name,avatar_url")
        .eq("user_id", currentUser.id)
        .maybeSingle()) as {
        data: { first_name: string | null; last_name: string | null; avatar_url: string | null } | null;
        error: { message?: string } | null;
      };

      if (error) {
        throw error;
      }

      const fullName = [data?.first_name, data?.last_name].filter(Boolean).join(" ").trim();
      return {
        ...mockUser,
        id: currentUser.id,
        email: currentUser.email ?? mockUser.email,
        name: fullName || currentUser.email || mockUser.name,
        avatarUrl: data?.avatar_url ?? undefined,
        firstName: data?.first_name ?? null,
        lastName: data?.last_name ?? null
      };
    }
  });
}

export function useUserSettings(): UseQueryResult<UserSettings, Error> {
  const supabase = useSupabaseClient();
  const { session } = useSessionContext();
  const enabled = Boolean(session?.user && isSupabaseConfigured);

  return useQuery<UserSettings>({
    queryKey: ["user-settings", enabled ? session?.user?.id ?? "demo" : "demo"],
    queryFn: async () => {
      if (!enabled || !session?.user) {
        return {
          plan: "Pro Plan",
          theme: "system"
        };
      }

      const { data, error } = (await supabase
        .from("user_settings")
        .select("*")
        .eq("user_id", session.user.id)
        .maybeSingle()) as {
        data: Partial<UserSettings> | null;
        error: { message?: string } | null;
      };

      // If table doesn't exist or no record, return default
      if (error || !data) {
        return {
          plan: "Pro Plan", // Default for now
          theme: "system"
        };
      }

      return {
        plan: data.plan ?? "Pro Plan",
        theme: data.theme ?? "system"
      };
    }
  });
}

export function useTasks(): UseQueryResult<TaskRecord[], Error> {
  const supabase = useSupabaseClient();
  const { session } = useSessionContext();
  const queryClient = useQueryClient();
  const userId = session?.user?.id ?? null;
  const seededRef = useRef(false);

  const enabled = Boolean(userId && isSupabaseConfigured);
  const userScopedKey = useMemo(() => ["tasks", userId ?? "anonymous"], [userId]);

  const query = useQuery<TaskRecord[]>({
    queryKey: userScopedKey,
    enabled,
    staleTime: 5_000,
    initialData: [],
    queryFn: async () => {
      if (!userId) {
        return [];
      }
      const { data, error } = (await supabase
        .from("tasks")
        .select("*")
        .eq("user_id", userId)
        .order("due_date", { ascending: true, nullsFirst: false })
        .order("created_at", { ascending: true })) as {
        data: TaskRecord[] | null;
        error: { message?: string } | null;
      };
      if (error) {
        throw error;
      }
      return data ?? [];
    }
  });

  useEffect(() => {
    if (!enabled || !userId || query.data === undefined) {
      return;
    }

    if (query.data.length === 0 && !seededRef.current) {
      seededRef.current = true;
      (async () => {
        try {
          await supabase.from("tasks").insert(buildSampleTasks(userId));
        } finally {
          queryClient.invalidateQueries({ queryKey: ["tasks", userId] });
        }
      })();
    }
  }, [enabled, query.data, queryClient, supabase, userId]);

  useEffect(() => {
    if (!enabled || !userId) {
      return;
    }

    const channel = supabase
      .channel("tasks-changes")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "tasks",
          filter: `user_id=eq.${userId}`
        },
        () => {
          queryClient.invalidateQueries({ queryKey: ["tasks", userId] });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [enabled, queryClient, supabase, userId]);

  return query;
}

export function useEvents() {
  return useQuery({ queryKey: ["events"], queryFn: () => withLatency(dataLoader.getEvents) });
}

export function useNotes() {
  return useQuery({ queryKey: ["notes"], queryFn: () => withLatency(dataLoader.getNotes) });
}

export function useSnapshot() {
  return useQuery({ queryKey: ["snapshot"], queryFn: () => withLatency(dataLoader.getSnapshot) });
}

function buildSampleTasks(userId: string) {
  const base = startOfDay(new Date());
  const tomorrow = addDays(base, 1);
  const inTwoDays = addDays(base, 2);
  const formatDateOnly = (date: Date) => format(date, "yyyy-MM-dd");

  return [
    {
      user_id: userId,
      title: "Write project update",
      description: "Share a concise marketing update in the weekly sync thread.",
      due_date: formatDateOnly(tomorrow),
      priority: "P2",
      tags: ["marketing"]
    },
    {
      user_id: userId,
      title: "Prep task list for stand-up",
      description: "Outline priorities for the next sprint planning session.",
      due_date: formatDateOnly(inTwoDays),
      priority: "P3",
      tags: ["planning", "team"]
    }
  ];
}
