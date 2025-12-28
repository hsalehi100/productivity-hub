"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Badge, Button, Input } from "@productivity/ui";
import { useTasks } from "@/hooks/use-data";
import { format } from "date-fns";
import { parseDueDate, type TaskRecord } from "@productivity/utils";
import { useSupabaseClient } from "@supabase/auth-helpers-react";
import { useQueryClient } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { useTaskDeletion } from "./use-task-deletion";

const priorityCopy: Record<TaskRecord["priority"], string> = {
  P1: "P1 • Critical",
  P2: "P2 • Important",
  P3: "P3 • Later"
};

const priorityStyles: Record<TaskRecord["priority"], string> = {
  P1: "bg-red-50 text-red-600",
  P2: "bg-blue-50 text-blue-700",
  P3: "bg-slate-200 text-slate-600"
};

export function TaskListView() {
  const { data: tasks, isLoading } = useTasks();
  const supabase = useSupabaseClient();
  const queryClient = useQueryClient();
  const [busyTaskId, setBusyTaskId] = useState<string | null>(null);
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [selectedTaskIds, setSelectedTaskIds] = useState<Set<string>>(() => new Set());
  const [isSelecting, setIsSelecting] = useState(false);
  const [selectionBox, setSelectionBox] = useState<{ left: number; top: number; width: number; height: number } | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Map<string, HTMLElement>>(new Map());
  const selectionStartRef = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const lastMarqueeEndRef = useRef<number>(0);
  const rafRef = useRef<number | null>(null);
  const lastMoveEventRef = useRef<PointerEvent | null>(null);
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

  const sortedTasks = useMemo(() => {
    return [...(tasks ?? [])].sort((a, b) => {
      const statusA = a.status ?? "open";
      const statusB = b.status ?? "open";
      if (statusA !== statusB) {
        return statusA === "open" ? -1 : 1;
      }
      const priorityWeight = { P1: 1, P2: 2, P3: 3 };
      if (priorityWeight[a.priority] !== priorityWeight[b.priority]) {
        return priorityWeight[a.priority] - priorityWeight[b.priority];
      }
      const dateA = a.due_date ? parseDueDate(a.due_date).getTime() : Number.POSITIVE_INFINITY;
      const dateB = b.due_date ? parseDueDate(b.due_date).getTime() : Number.POSITIVE_INFINITY;
      return dateA - dateB;
    });
  }, [tasks]);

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

  const toggleCompleted = async (task: TaskRecord) => {
    setBusyTaskId(task.id);
    setActionError(null);
    const nextCompleted = (task.status ?? "open") !== "completed";
    const { error } = await supabase
      .from("tasks")
      .update({
        status: nextCompleted ? "completed" : "open",
        completed_at: nextCompleted ? new Date().toISOString() : null
      })
      .eq("id", task.id);

    if (error) {
      // Most common: migration not yet applied (status/completed_at missing).
      setActionError(
        error.message?.includes("column") && (error.message?.includes("status") || error.message?.includes("completed_at"))
          ? "Task completion requires a small database migration. Run the new migration in Supabase (add tasks.status and tasks.completed_at), then retry."
          : error.message ?? "Failed to update task."
      );
    }

    await queryClient.invalidateQueries({ queryKey: ["tasks"] });
    setBusyTaskId(null);
  };

  const saveEdit = async (taskId: string) => {
    if (!draft) return;
    setBusyTaskId(taskId);
    setActionError(null);
    const payload = {
      title: draft.title.trim(),
      description: draft.description.trim() ? draft.description.trim() : null,
      due_date: draft.due_date.trim() ? draft.due_date.trim() : null,
      priority: draft.priority,
      tags: normalizeTags(draft.tags)
    };

    const { error } = await supabase.from("tasks").update(payload).eq("id", taskId);
    if (error) {
      setActionError(error.message ?? "Failed to save task.");
    } else {
      cancelEdit();
    }
    await queryClient.invalidateQueries({ queryKey: ["tasks"] });
    setBusyTaskId(null);
  };

  const { undoTask, deleteTaskConfirm, deleteManyConfirm, deleteTaskWithUndo, undoDelete, dismissUndo } = useTaskDeletion({
    supabase,
    queryClient,
    queryKey: ["tasks"],
    setBusyTaskId,
    setError: setActionError
  });

  const clearSelection = () => setSelectedTaskIds(new Set());

  useEffect(() => {
    if (selectedTaskIds.size === 0) return;
    const onDocPointerDown = (e: PointerEvent) => {
      const root = listRef.current;
      if (!root) return;
      if (!root.contains(e.target as Node)) {
        clearSelection();
      }
    };
    document.addEventListener("pointerdown", onDocPointerDown);
    return () => document.removeEventListener("pointerdown", onDocPointerDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedTaskIds.size]);

  useEffect(() => {
    if (selectedTaskIds.size === 0) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Delete" && e.key !== "Backspace") return;

      const active = document.activeElement as HTMLElement | null;
      const isEditingField =
        !!active &&
        (active.tagName === "INPUT" ||
          active.tagName === "TEXTAREA" ||
          active.tagName === "SELECT" ||
          active.isContentEditable ||
          Boolean(active.closest("input,textarea,select,[contenteditable='true']")));
      if (isEditingField) return;

      e.preventDefault();
      const ids = Array.from(selectedTaskIds);
      void deleteManyConfirm(ids).then((deleted) => {
        if (deleted) clearSelection();
      });
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedTaskIds.size]);

  const updateSelectionFromEvent = (e: PointerEvent) => {
    const start = selectionStartRef.current;
    const root = listRef.current;
    if (!start || !root) return;

    const rootRect = root.getBoundingClientRect();
    const x1 = Math.min(start.x, e.clientX);
    const y1 = Math.min(start.y, e.clientY);
    const x2 = Math.max(start.x, e.clientX);
    const y2 = Math.max(start.y, e.clientY);

    // Store overlay box in container coordinates.
    const left = x1 - rootRect.left + root.scrollLeft;
    const top = y1 - rootRect.top + root.scrollTop;
    const width = x2 - x1;
    const height = y2 - y1;
    setSelectionBox({ left, top, width, height });

    const next = new Set<string>();
    for (const [id, el] of itemRefs.current.entries()) {
      const r = el.getBoundingClientRect();
      const intersects = !(x2 < r.left || x1 > r.right || y2 < r.top || y1 > r.bottom);
      if (intersects) next.add(id);
    }
    setSelectedTaskIds(next);
  };

  const scheduleSelectionUpdate = (e: PointerEvent) => {
    lastMoveEventRef.current = e;
    if (rafRef.current) return;
    rafRef.current = window.requestAnimationFrame(() => {
      rafRef.current = null;
      const last = lastMoveEventRef.current;
      if (last) updateSelectionFromEvent(last);
    });
  };

  const onListPointerDown: React.PointerEventHandler<HTMLDivElement> = (e) => {
    // Desktop-only: marquee selection with mouse on the list background.
    if (editingTaskId) return;
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest("button,a,input,textarea,select,[contenteditable='true']")) return;
    clearSelection();
    setIsSelecting(true);
    selectionStartRef.current = { x: e.clientX, y: e.clientY, moved: false };
    setSelectionBox(null);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onListPointerMove: React.PointerEventHandler<HTMLDivElement> = (e) => {
    if (!isSelecting || !selectionStartRef.current) return;
    const start = selectionStartRef.current;
    const dx = Math.abs(e.clientX - start.x);
    const dy = Math.abs(e.clientY - start.y);
    if (dx > 3 || dy > 3) start.moved = true;
    scheduleSelectionUpdate(e.nativeEvent);
  };

  const onListPointerUp: React.PointerEventHandler<HTMLDivElement> = (e) => {
    if (!isSelecting) return;
    setIsSelecting(false);
    setSelectionBox(null);
    const moved = selectionStartRef.current?.moved;
    selectionStartRef.current = null;
    if (moved) {
      lastMarqueeEndRef.current = Date.now();
    }
    if (!moved) {
      // Treat as a background click -> deselect.
      clearSelection();
    }
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const setItemRef = (taskId: string) => (el: HTMLElement | null) => {
    if (!el) {
      itemRefs.current.delete(taskId);
      return;
    }
    itemRefs.current.set(taskId, el);
  };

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
    <section className="space-y-6 rounded-3xl border border-slate-100 bg-slate-50/80 p-6">
      <div className="space-y-3">
        {actionError && <div className="rounded-2xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">{actionError}</div>}
        {undoTask && (
          <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700">
            <span>Task deleted.</span>
            <div className="flex items-center gap-2">
              <Button type="button" variant="secondary" size="sm" onClick={() => void undoDelete()}>
                Undo
              </Button>
              <button type="button" className="text-slate-500 hover:text-slate-700" onClick={dismissUndo} aria-label="Dismiss undo">
                ✕
              </button>
            </div>
          </div>
        )}
        {isLoading && (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-white/60 p-6 text-sm text-slate-500">
            Loading your tasks...
          </div>
        )}

        {!isLoading && sortedTasks.length === 0 && (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-white/60 p-6 text-sm text-slate-500">
            No tasks yet. Add the first one to kick things off.
          </div>
        )}

        <div
          ref={listRef}
          className="relative space-y-3"
          onPointerDown={onListPointerDown}
          onPointerMove={onListPointerMove}
          onPointerUp={onListPointerUp}
        >
          {selectionBox && (
            <div
              className="pointer-events-none absolute z-10 rounded-md border border-blue-300 bg-blue-200/20"
              style={{
                left: selectionBox.left,
                top: selectionBox.top,
                width: selectionBox.width,
                height: selectionBox.height
              }}
            />
          )}

          {sortedTasks.map((task) => (
            <article
              key={task.id}
              ref={setItemRef(task.id)}
              className={[
                "group relative overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm transition",
                "hover:border-blue-100 hover:shadow-md",
                editingTaskId === task.id ? "ring-1 ring-blue-100" : "",
                selectedTaskIds.has(task.id) ? "ring-2 ring-blue-200 bg-blue-50/40" : ""
              ].join(" ")}
              role="button"
              tabIndex={0}
              onClick={() => {
                const lastSwipe = lastSwipeEndRef.current;
                if (lastSwipe?.id === task.id && Date.now() - lastSwipe.t < 350) return;
                if (editingTaskId === task.id) return;
                if (Date.now() - lastMarqueeEndRef.current < 350) return;
                startEdit(task);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  if (editingTaskId === task.id) return;
                  startEdit(task);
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
                    void deleteTaskWithUndo(task);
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
                className="relative bg-white p-5"
                style={{ transform: `translateX(${swipeXById[task.id] ?? 0}px)` }}
                {...swipeHandlers(task)}
              >
              <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                <div className="flex items-start gap-3">
                  <button
                    type="button"
                    aria-label={(task.status ?? "open") === "completed" ? "Mark as not completed" : "Mark as completed"}
                    onClick={(e) => {
                      e.stopPropagation();
                      void toggleCompleted(task);
                    }}
                    disabled={busyTaskId === task.id}
                    className={[
                      "mt-1 h-5 w-5 shrink-0 rounded-md border transition",
                      (task.status ?? "open") === "completed" ? "border-blue-600 bg-blue-600" : "border-slate-300 bg-white",
                      busyTaskId === task.id ? "opacity-60" : "hover:border-blue-400"
                    ].join(" ")}
                  >
                    {(task.status ?? "open") === "completed" ? (
                      <span className="block text-center text-[12px] font-bold leading-5 text-white">✓</span>
                    ) : null}
                  </button>
                  <div>
                    <p
                      className={[
                        "text-lg font-semibold text-slate-900",
                        (task.status ?? "open") === "completed" ? "line-through opacity-60" : ""
                      ].join(" ")}
                    >
                      {task.title}
                    </p>
                    {task.description && (
                      <p
                        className={[
                          "text-sm text-slate-500",
                          (task.status ?? "open") === "completed" ? "opacity-60" : ""
                        ].join(" ")}
                      >
                        {task.description}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-start gap-2 md:justify-end">
                  {task.priority !== "P2" ? <Badge className={priorityStyles[task.priority]}>{priorityCopy[task.priority]}</Badge> : null}
                  {task.due_date && (
                    <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                      Due {format(parseDueDate(task.due_date), "EEE, MMM d")}
                    </span>
                  )}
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
                    onClick={(e) => {
                      e.stopPropagation();
                      void deleteTaskConfirm(task.id);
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
                      <Input value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-semibold text-slate-600">Due date</label>
                      <Input type="date" value={draft.due_date} onChange={(e) => setDraft({ ...draft, due_date: e.target.value })} />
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
        </div>
      </div>
    </section>
  );
}

