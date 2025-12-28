import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { dataLoader } from "@productivity/schemas";
import { supabase } from "../lib/supabase";
import type { TaskRecord, TaskPriority } from "@productivity/utils";

function withLatency<T>(fn: () => Promise<T>): Promise<T> {
  return new Promise((resolve) => {
    setTimeout(() => {
      fn().then(resolve);
    }, 250);
  });
}

export function useUserProfile() {
  return useQuery({ queryKey: ["mobile-user"], queryFn: () => withLatency(dataLoader.getUser) });
}

export function useTasks(options?: { userId?: string | null; demoMode?: boolean }) {
  const userId = options?.userId ?? undefined;
  const queryClient = useQueryClient();

  const demoQuery = useQuery({
    queryKey: ["mobile-tasks", "demo"],
    enabled: !userId || options?.demoMode,
    queryFn: async () => {
      const tasks = await withLatency(dataLoader.getTasks);
      return tasks.map<TaskRecord>((task, index) => ({
        id: `demo-${task.id}-${index}`,
        user_id: "demo-user",
        title: task.title,
        description: null,
        due_date: task.dueDate,
        priority: mapLegacyPriority(task.priority),
        status: "open",
        completed_at: null,
        tags: task.tags,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      }));
    }
  });

  const supabaseQuery = useQuery({
    queryKey: ["mobile-tasks", userId],
    enabled: Boolean(userId) && !options?.demoMode,
    queryFn: async (): Promise<TaskRecord[]> => {
      if (!userId) return [];
      const { data, error } = await supabase
        .from("tasks")
        .select("*")
        .eq("user_id", userId)
        .order("due_date", { ascending: true, nullsFirst: false })
        .order("created_at", { ascending: true });
      if (error) throw error;
      return data ?? [];
    }
  });

  useEffect(() => {
    if (!userId || options?.demoMode) return;
    const channel = supabase
      .channel("mobile-tasks-changes")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "tasks", filter: `user_id=eq.${userId}` },
        () => {
          queryClient.invalidateQueries({ queryKey: ["mobile-tasks", userId] });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [options?.demoMode, queryClient, userId]);

  return userId && !options?.demoMode ? supabaseQuery : demoQuery;
}

export function useEvents() {
  return useQuery({ queryKey: ["mobile-events"], queryFn: () => withLatency(dataLoader.getEvents) });
}

export function useNotes() {
  return useQuery({ queryKey: ["mobile-notes"], queryFn: () => withLatency(dataLoader.getNotes) });
}

export function useSnapshot() {
  return useQuery({ queryKey: ["mobile-snapshot"], queryFn: () => withLatency(dataLoader.getSnapshot) });
}

function mapLegacyPriority(priority: string): TaskPriority {
  switch (priority) {
    case "high":
      return "P1";
    case "medium":
      return "P2";
    default:
      return "P3";
  }
}
