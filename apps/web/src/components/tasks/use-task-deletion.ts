import { useEffect, useRef, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { QueryClient } from "@tanstack/react-query";
import type { TaskRecord } from "@productivity/utils";

type UseTaskDeletionOptions = {
  supabase: SupabaseClient;
  queryClient: QueryClient;
  queryKey?: unknown[];
  setBusyTaskId?: (id: string | null) => void;
  setError?: (message: string | null) => void;
  undoTimeoutMs?: number;
};

export function useTaskDeletion({
  supabase,
  queryClient,
  queryKey = ["tasks"],
  setBusyTaskId,
  setError,
  undoTimeoutMs = 6000
}: UseTaskDeletionOptions) {
  const [undoTask, setUndoTask] = useState<TaskRecord | null>(null);
  const undoTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (undoTimerRef.current) {
        window.clearTimeout(undoTimerRef.current);
        undoTimerRef.current = null;
      }
    };
  }, []);

  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey });
  };

  const deleteTaskConfirm = async (taskId: string) => {
    const ok = window.confirm("Delete this task? This cannot be undone.");
    if (!ok) return false;
    setBusyTaskId?.(taskId);
    setError?.(null);
    const { error } = await supabase.from("tasks").delete().eq("id", taskId);
    if (error) {
      setError?.(error.message ?? "Failed to delete task.");
      setBusyTaskId?.(null);
      return false;
    }
    await invalidate();
    setBusyTaskId?.(null);
    return true;
  };

  const deleteManyConfirm = async (taskIds: string[]) => {
    if (taskIds.length === 0) return false;
    const ok = window.confirm(`Delete ${taskIds.length} tasks? This cannot be undone.`);
    if (!ok) return false;
    setBusyTaskId?.("bulk");
    setError?.(null);
    const { error } = await supabase.from("tasks").delete().in("id", taskIds);
    if (error) {
      setError?.(error.message ?? "Failed to delete tasks.");
      setBusyTaskId?.(null);
      return false;
    }
    await invalidate();
    setBusyTaskId?.(null);
    return true;
  };

  const deleteTaskWithUndo = async (task: TaskRecord) => {
    // No confirm: intended for swipe-to-delete UX.
    setBusyTaskId?.(task.id);
    setError?.(null);
    const { error } = await supabase.from("tasks").delete().eq("id", task.id);
    if (error) {
      setError?.(error.message ?? "Failed to delete task.");
      setBusyTaskId?.(null);
      return false;
    }

    setUndoTask(task);
    if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
    undoTimerRef.current = window.setTimeout(() => {
      setUndoTask(null);
      undoTimerRef.current = null;
    }, undoTimeoutMs);

    await invalidate();
    setBusyTaskId?.(null);
    return true;
  };

  const undoDelete = async () => {
    if (!undoTask) return false;
    const task = undoTask;
    setUndoTask(null);
    if (undoTimerRef.current) {
      window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }

    setBusyTaskId?.(task.id);
    setError?.(null);
    const { error } = await supabase.from("tasks").insert({
      id: task.id,
      user_id: task.user_id,
      title: task.title,
      description: task.description ?? null,
      due_date: task.due_date ?? null,
      priority: task.priority,
      tags: task.tags ?? [],
      status: task.status ?? "open",
      completed_at: task.completed_at ?? null
    });
    if (error) {
      setError?.(error.message ?? "Failed to undo delete.");
      setBusyTaskId?.(null);
      return false;
    }
    await invalidate();
    setBusyTaskId?.(null);
    return true;
  };

  return {
    undoTask,
    deleteTaskConfirm,
    deleteManyConfirm,
    deleteTaskWithUndo,
    undoDelete,
    dismissUndo: () => setUndoTask(null)
  };
}



