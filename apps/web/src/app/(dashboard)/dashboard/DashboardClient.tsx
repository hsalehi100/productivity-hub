"use client";

import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, Input } from "@productivity/ui";
import { DashboardHeader } from "@/components/dashboard-header";
import { useEvents, useNotes, useTasks } from "@/hooks/use-data";
import { NotebookText, Trash2 } from "lucide-react";
import { format, formatDistanceToNow, isToday } from "date-fns";
import { parseDueDate, type TaskRecord } from "@productivity/utils";
import { useSupabaseClient } from "@supabase/auth-helpers-react";
import { useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { useTaskDeletion } from "@/components/tasks/use-task-deletion";

export function DashboardClient() {
  const { data: tasks } = useTasks();
  const { data: events } = useEvents();
  const { data: notes } = useNotes();
  const supabase = useSupabaseClient();
  const queryClient = useQueryClient();
  const [busyTaskId, setBusyTaskId] = useState<string | null>(null);
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [swipeXById, setSwipeXById] = useState<Record<string, number>>({});
  const swipeRef = useRef<{ id: string; startX: number; startY: number; locked?: "h" | "v"; moved: boolean } | null>(null);
  const lastSwipeEndRef = useRef<{ id: string; t: number } | null>(null);
  const [draft, setDraft] = useState<{
    title: string;
    description: string;
    due_date: string;
    priority: TaskRecord["priority"];
    tags: string;
  } | null>(null);

  const todaysTasks =
    tasks
      ?.filter((task) => (task.status ?? "open") === "open" && task.due_date && isToday(parseDueDate(task.due_date)))
      .sort((a, b) => priorityWeight(a.priority) - priorityWeight(b.priority)) ?? [];
  const nextMeetings = events?.slice(0, 3) ?? [];
  const latestNotes = notes?.slice(0, 2) ?? [];

  const startEdit = (task: TaskRecord) => {
    setEditingTaskId(task.id);
    setDraft({
      title: task.title ?? "",
      description: task.description ?? "",
      due_date: task.due_date ?? "",
      priority: task.priority,
      tags: (task.tags ?? []).map((tag) => `#${tag}`).join(" ")
    });
  };

  const cancelEdit = () => {
    setEditingTaskId(null);
    setDraft(null);
  };

  const normalizeTags = (raw: string) => {
    return raw
      .split(/[\s,]+/g)
      .map((token) => token.trim())
      .filter(Boolean)
      .map((token) => token.replace(/^#/, "").toLowerCase())
      .filter(Boolean);
  };

  const saveEdit = async (taskId: string) => {
    if (!draft) return;
    setBusyTaskId(taskId);
    const payload = {
      title: draft.title.trim(),
      description: draft.description.trim() ? draft.description.trim() : null,
      due_date: draft.due_date.trim() ? draft.due_date.trim() : null,
      priority: draft.priority,
      tags: normalizeTags(draft.tags)
    };

    const { error } = await supabase.from("tasks").update(payload).eq("id", taskId);
    if (error) {
      // eslint-disable-next-line no-console
      console.error("Failed to save task", error);
    } else {
      cancelEdit();
    }
    await queryClient.invalidateQueries({ queryKey: ["tasks"] });
    setBusyTaskId(null);
  };

  const { undoTask, deleteTaskConfirm, deleteTaskWithUndo, undoDelete, dismissUndo } = useTaskDeletion({
    supabase,
    queryClient,
    queryKey: ["tasks"],
    setBusyTaskId,
    setError: setActionError
  });

  const swipeHandlers = (task: TaskRecord) => ({
    onPointerDown: (e: React.PointerEvent) => {
      if (e.pointerType !== "touch") return;
      swipeRef.current = { id: task.id, startX: e.clientX, startY: e.clientY, moved: false };
      try {
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    },
    onPointerMove: (e: React.PointerEvent) => {
      const state = swipeRef.current;
      if (!state || state.id !== task.id) return;
      const dx = e.clientX - state.startX;
      const dy = e.clientY - state.startY;
      if (!state.locked) {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        state.locked = Math.abs(dx) > Math.abs(dy) ? "h" : "v";
      }
      if (state.locked !== "h") return;
      state.moved = true;
      e.preventDefault();
      const nextX = Math.max(-120, Math.min(0, dx));
      setSwipeXById((prev) => ({ ...prev, [task.id]: nextX }));
    },
    onPointerUp: async (e: React.PointerEvent) => {
      const state = swipeRef.current;
      if (!state || state.id !== task.id) return;
      swipeRef.current = null;
      lastSwipeEndRef.current = { id: task.id, t: Date.now() };
      const x = swipeXById[task.id] ?? 0;
      const shouldDelete = state.locked === "h" && x <= -72;
      if (shouldDelete) {
        await deleteTaskWithUndo(task);
      }
      setSwipeXById((prev) => {
        const next = { ...prev };
        delete next[task.id];
        return next;
      });
      try {
        (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    }
  });

  return (
    <div className="flex flex-col gap-8">
      <DashboardHeader />

      <section className="grid gap-6 grid-cols-1 grid-rows-1">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-4">
            <div>
              <CardTitle>Today&apos;s tasks</CardTitle>
              <CardDescription>Due before midnight.</CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {actionError && (
              <div className="rounded-2xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">{actionError}</div>
            )}
            {undoTask && (
              <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700">
                <span>Task deleted.</span>
                <div className="flex items-center gap-2">
                  <Button type="button" variant="secondary" size="sm" onClick={() => void undoDelete()}>
                    Undo
                  </Button>
                  <button
                    type="button"
                    className="text-slate-500 hover:text-slate-700"
                    onClick={dismissUndo}
                    aria-label="Dismiss undo"
                  >
                    ✕
                  </button>
                </div>
              </div>
            )}
            {todaysTasks.map((task) => (
              <article
                key={task.id}
                className={[
                  "group relative overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm transition",
                  "hover:border-blue-100 hover:shadow-md"
                ].join(" ")}
                role="button"
                tabIndex={0}
                onClick={() => {
                  const lastSwipe = lastSwipeEndRef.current;
                  if (lastSwipe?.id === task.id && Date.now() - lastSwipe.t < 350) return;
                  if (editingTaskId === task.id) return;
                  startEdit(task as TaskRecord);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    if (editingTaskId === task.id) return;
                    startEdit(task as TaskRecord);
                  }
                }}
              >
                {/* Swipe background (touch) */}
                <div className="absolute inset-0 flex items-center justify-end bg-red-600/15">
                  <button
                    type="button"
                    className="mr-4 rounded-full bg-red-600 px-3 py-1 text-xs font-semibold text-white"
                    onClick={(e) => {
                      e.stopPropagation();
                      void deleteTaskWithUndo(task as TaskRecord);
                      setSwipeXById((prev) => {
                        const next = { ...prev };
                        delete next[task.id];
                        return next;
                      });
                    }}
                  >
                    Delete
                  </button>
                </div>

                <div
                  className="relative bg-white p-4"
                  style={{ transform: `translateX(${swipeXById[task.id] ?? 0}px)` }}
                  {...swipeHandlers(task as TaskRecord)}
                >
                <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      aria-label="Mark task as completed"
                      onClick={async (e) => {
                        e.stopPropagation();
                        setBusyTaskId(task.id);
                        const { error } = await supabase
                          .from("tasks")
                          .update({
                            status: "completed",
                            completed_at: new Date().toISOString()
                          })
                          .eq("id", task.id);
                        if (error) {
                          // eslint-disable-next-line no-console
                          console.error("Failed to complete task", error);
                        }
                        await queryClient.invalidateQueries({ queryKey: ["tasks"] });
                        setBusyTaskId(null);
                      }}
                      disabled={busyTaskId === task.id}
                      className={[
                        "mt-1 h-5 w-5 rounded-md border transition",
                        "border-slate-300 bg-white",
                        busyTaskId === task.id ? "opacity-60" : "hover:border-blue-400"
                      ].join(" ")}
                    />
                    <div className="min-w-0">
                      <p className="text-base font-semibold text-slate-900">{task.title}</p>
                      {task.description && (
                        <p className="text-sm text-slate-500 mt-0.5">
                          {task.description}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-start gap-2 md:justify-end">
                    {task.tags?.map((tag) => (
                      <span
                        key={`${task.id}-${tag}`}
                        className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600"
                      >
                        #{tag}
                      </span>
                    ))}

                    <button
                      type="button"
                      aria-label="Delete task"
                      title="Delete"
                      onClick={async (e) => {
                        e.stopPropagation();
                        await deleteTaskConfirm(task.id);
                      }}
                      disabled={busyTaskId === task.id}
                      className={[
                        "ml-1 hidden h-9 w-9 items-center justify-center rounded-full border border-transparent transition md:inline-flex",
                        "text-red-600 hover:bg-red-50 hover:text-red-700",
                        busyTaskId === task.id ? "opacity-60" : ""
                      ].join(" ")}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {editingTaskId === task.id && draft && (
                  <div className="mt-4 rounded-2xl border border-slate-100 bg-slate-50 p-4">
                    <div className="grid gap-3 md:grid-cols-2">
                      <div className="space-y-2 md:col-span-2">
                        <label className="text-xs font-semibold text-slate-600">Title</label>
                        <Input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
                      </div>
                      <div className="space-y-2 md:col-span-2">
                        <label className="text-xs font-semibold text-slate-600">Description</label>
                        <Input
                          value={draft.description}
                          onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-xs font-semibold text-slate-600">Due date</label>
                        <Input
                          type="date"
                          value={draft.due_date}
                          onChange={(e) => setDraft({ ...draft, due_date: e.target.value })}
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-xs font-semibold text-slate-600">Priority</label>
                        <select
                          value={draft.priority}
                          onChange={(e) => setDraft({ ...draft, priority: e.target.value as TaskRecord["priority"] })}
                          className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900"
                        >
                          <option value="P1">P1</option>
                          <option value="P2">P2</option>
                          <option value="P3">P3</option>
                        </select>
                      </div>
                      <div className="space-y-2 md:col-span-2">
                        <label className="text-xs font-semibold text-slate-600">Tags</label>
                        <Input
                          placeholder="#marketing #ops"
                          value={draft.tags}
                          onChange={(e) => setDraft({ ...draft, tags: e.target.value })}
                        />
                      </div>
                    </div>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <Button type="button" onClick={() => void saveEdit(task.id)} disabled={busyTaskId === task.id}>
                        Save
                      </Button>
                      <Button type="button" variant="secondary" onClick={cancelEdit} disabled={busyTaskId === task.id}>
                        Cancel
                      </Button>
                    </div>
                  </div>
                )}
                </div>
              </article>
            ))}
            {todaysTasks.length === 0 && (
              <p className="rounded-2xl border border-dashed border-slate-200 px-4 py-6 text-sm text-slate-500">
                No tasks due today. Enjoy the calm.
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Upcoming meetings</CardTitle>
              <CardDescription>Keep context handy.</CardDescription>
            </div>
            <Badge variant="outline">{nextMeetings.length} events</Badge>
          </CardHeader>
          <CardContent className="space-y-4">
            {nextMeetings.map((event) => (
              <div key={event.id} className="rounded-2xl bg-slate-50/70 p-4">
                <p className="text-sm font-medium text-blue-700">
                  {format(new Date(event.start), "EEE, MMM d • h:mm a")}
                </p>
                <p className="text-base font-semibold text-slate-900">{event.title}</p>
                <p className="text-sm text-slate-500">{event.attendees.join(", ")}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      </section>

      <section className="grid gap-6 grid-cols-1 grid-rows-1">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Latest notes</CardTitle>
              <CardDescription>Summaries and follow-ups.</CardDescription>
            </div>
            <NotebookText className="h-5 w-5 text-blue-600" />
          </CardHeader>
          <CardContent className="space-y-4">
            {latestNotes.map((note) => (
              <div key={note.id} className="rounded-2xl border border-slate-100 p-4">
                <p className="text-sm text-blue-600">{formatDistanceToNow(new Date(note.lastEdited), { addSuffix: true })}</p>
                <p className="text-base font-semibold text-slate-900">{note.title}</p>
                <p className="text-sm text-slate-500">{note.content}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {note.tags.map((tag) => (
                    <Badge key={tag} variant="outline" className="border-slate-200 text-slate-600">
                      #{tag}
                    </Badge>
                  ))}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}

function priorityWeight(priority: string) {
  switch (priority) {
    case "P1":
      return 1;
    case "P2":
      return 2;
    default:
      return 3;
  }
}


