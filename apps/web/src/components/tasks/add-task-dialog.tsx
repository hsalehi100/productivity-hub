"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, Button } from "@productivity/ui";
import { Plus, Calendar, Flag, Clock, Inbox } from "lucide-react";
import { parseTaskInput, WEEKDAY_REGEX, EXPLICIT_DATE_REGEX, DEFAULT_PRIORITY } from "@productivity/utils";
import { cn } from "@productivity/ui";
import { useSupabaseClient, useSessionContext } from "@supabase/auth-helpers-react";
import { useQueryClient } from "@tanstack/react-query";
import { isSupabaseConfigured } from "@/lib/env";

const TITLE_TOKEN_REGEX = new RegExp(
  [
    EXPLICIT_DATE_REGEX.source,
    "\\btoday\\b",
    "\\btomorrow\\b",
    WEEKDAY_REGEX.source,
    "@[a-zA-Z0-9_-]+",
    "#[a-zA-Z0-9_-]+"
  ].join("|"),
  "gi"
);

type HighlightKind = "date" | "tag" | "project";

export function AddTaskDialog({ children }: { children?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [taskName, setTaskName] = useState("");
  const [description, setDescription] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const mirrorRef = useRef<HTMLDivElement>(null);
  
  const supabase = useSupabaseClient();
  const { session } = useSessionContext();
  const queryClient = useQueryClient();

  const parsed = useMemo(() => parseTaskInput(taskName), [taskName]);

  const highlightClassFor = (kind: HighlightKind) => {
    switch (kind) {
      case "date":
        // Underlay highlight (no pill) that doesn't affect layout: faint bg + inset underline.
        return "bg-green-200/20 dark:bg-green-500/10 shadow-[inset_0_-2px_0_#22c55e] dark:shadow-[inset_0_-2px_0_#4ade80]";
      case "tag":
        return "bg-blue-200/20 dark:bg-blue-500/10 shadow-[inset_0_-2px_0_#3b82f6] dark:shadow-[inset_0_-2px_0_#60a5fa]";
      case "project":
        return "bg-amber-200/20 dark:bg-amber-500/10 shadow-[inset_0_-2px_0_#f59e0b] dark:shadow-[inset_0_-2px_0_#fbbf24]";
    }
  };

  const toolbarButtonClass =
    "h-8 rounded-lg border border-slate-300 bg-white/60 px-2 text-slate-700 shadow-none hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900/40 dark:text-slate-200 dark:hover:bg-slate-900";
  const toolbarIconClass = "h-4 w-4 text-slate-600 dark:text-slate-300";
  const dueActive = Boolean(parsed.dueDate);
  const priorityActive = Boolean(parsed.priority);
  const tagsActive = (parsed.tags?.length ?? 0) > 0;
  const projectActive = Boolean(parsed.project);

  const dueButtonClass = cn(
    toolbarButtonClass,
    dueActive &&
      "border-green-300 bg-green-100 text-white hover:bg-green-100 hover:text-white dark:border-green-500/40 dark:bg-green-400 dark:text-white"
  );

  const priorityButtonClass = cn(
    toolbarButtonClass,
    priorityActive &&
      (parsed.priority === "P1"
        ? "border-red-300 bg-red-100 text-slate-900 hover:bg-red-100 dark:border-red-500/40 dark:bg-red-500/20 dark:text-slate-50"
        : parsed.priority === "P3"
          ? "border-blue-300 bg-blue-100 text-slate-900 hover:bg-blue-100 dark:border-blue-500/40 dark:bg-blue-500/20 dark:text-slate-50"
          : "border-amber-300 bg-amber-100 text-slate-900 hover:bg-amber-100 dark:border-amber-500/40 dark:bg-amber-500/20 dark:text-slate-50")
  );

  const projectButtonClass = cn(
    toolbarButtonClass,
    "border-transparent",
    projectActive &&
      "border-amber-600 bg-amber-600 text-white hover:bg-amber-600 hover:text-white dark:border-amber-600 dark:bg-amber-600 dark:text-white dark:hover:bg-amber-600 text-right"
  );

  const titleTypography = "text-base font-medium leading-6";
  const titlePadding = "p-3";

  const highlightedNodes = useMemo(() => {
    if (!taskName) return null;

    const parts: ReactNode[] = [];
    const regex = new RegExp(TITLE_TOKEN_REGEX.source, "gi");
    let lastIndex = 0;

    for (const match of taskName.matchAll(regex)) {
      const idx = match.index ?? 0;
      if (idx > lastIndex) {
        parts.push(taskName.slice(lastIndex, idx));
      }

      const value = match[0];
      const kind: HighlightKind = value.startsWith("@") ? "tag" : value.startsWith("#") ? "project" : "date";

      parts.push(
        <span
          key={`hl-${idx}-${value}`}
          className={cn(
            // Mirror is transparent; spans draw only the underlay accent.
            "text-transparent [box-decoration-break:clone]",
            highlightClassFor(kind)
          )}
        >
          {value}
        </span>
      );

      lastIndex = idx + value.length;
    }

    if (lastIndex < taskName.length) {
      parts.push(taskName.slice(lastIndex));
    }

    // Preserve height when the user ends with a newline.
    if (taskName.endsWith("\n")) {
      parts.push(<br key="hl-trailing-br" />);
    }

    return parts;
  }, [taskName]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    // Auto-resize to fit content (Todoist-like single field that grows).
    el.style.height = "0px";
    el.style.height = `${el.scrollHeight}px`;
  }, [taskName, open]);

  const handleSubmit = async () => {
    // Basic check for auth and config
    if (!session?.user || !isSupabaseConfigured) return;
    
    setIsSaving(true);
    
    // Here we would ideally resolve project name to ID if we had the projects loaded
    // For now we'll just insert null for project_id unless we implement project lookup
    
    const { error } = await supabase.from("tasks").insert({
      user_id: session.user.id,
      title: parsed.title,
      description: description || null,
      due_date: parsed.dueDate ?? null,
      priority: parsed.priority ?? DEFAULT_PRIORITY,
      tags: parsed.tags,
      // project_id: ... resolve project ID from parsed.project
    });

    if (!error) {
      setTaskName("");
      setDescription("");
      setOpen(false);
      queryClient.invalidateQueries({ queryKey: ["tasks", session.user.id] });
    }
    
    setIsSaving(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (taskName.trim()) handleSubmit();
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {children ?? (
          <Button className="w-full justify-start gap-2 text-slate-500" variant="ghost">
            <Plus className="h-4 w-4 text-red-500" />
            Add task
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-[600px] p-0 gap-0 overflow-hidden">
        <DialogHeader className="sr-only">
            <DialogTitle>Add Task</DialogTitle>
        </DialogHeader>
        
        <div className="p-4 space-y-4">
            <div className="space-y-1">
                <div className="relative">
                    {/* Shared typography/padding between textarea + mirror for perfect alignment */}
                    
                    {/* Underlay mirror (transparent text + accents for smart tokens). */}
                    <div
                      ref={mirrorRef}
                      aria-hidden="true"
                      className={cn(
                        "absolute inset-0 pointer-events-none whitespace-pre-wrap break-words",
                        titlePadding,
                        titleTypography,
                        "text-transparent"
                      )}
                    >
                      {highlightedNodes}
                    </div>

                    {/* Actual input */}
                    <textarea
                        ref={textareaRef}
                        value={taskName}
                        onChange={(e) => setTaskName(e.target.value)}
                        onKeyDown={handleKeyDown}
                        onScroll={() => {
                          const mirror = mirrorRef.current;
                          const input = textareaRef.current;
                          if (!mirror || !input) return;
                          mirror.scrollTop = input.scrollTop;
                        }}
                        placeholder="Task name"
                        className={cn(
                          "relative z-10 w-full resize-none bg-transparent",
                          titlePadding,
                          titleTypography,
                          "text-black",
                          "caret-black dark:caret-white",
                          "placeholder:text-slate-400 focus:outline-none focus:ring-0 focus:ring-offset-0",
                          "min-h-[48px]"
                        )}
                        rows={1}
                    />
                </div>

                <textarea 
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Description"
                    className="w-full resize-none bg-transparent text-sm text-slate-500 placeholder:text-slate-400 focus:outline-none"
                    rows={2}
                />
            </div>

            <div className="flex items-center gap-2">
                <Button variant="ghost" size="sm" className={dueButtonClass}>
                    <Calendar className={cn(dueActive ? "text-slate-900 dark:text-slate-50" : toolbarIconClass, "mr-1.5")} />
                    {parsed.dueDate ? `Due ${parsed.dueDate}` : "Due date"}
                </Button>
                <Button variant="ghost" size="sm" className={priorityButtonClass}>
                    <Flag className={cn(priorityActive ? "text-slate-900 dark:text-slate-50" : toolbarIconClass, "mr-1.5")} />
                    {parsed.priority ? `Priority ${parsed.priority}` : "Priority"}
                </Button>
                <Button variant="ghost" size="sm" className={toolbarButtonClass}>
                    <Clock className={cn(toolbarIconClass, "mr-1.5")} />
                    Reminders
                </Button>
                {tagsActive && (
                  <span className="ml-1 rounded-full border border-blue-300 bg-blue-100 px-3 py-1 text-xs font-semibold text-slate-900 dark:border-blue-500/40 dark:bg-blue-500/80 dark:text-slate-50">
                    @{parsed.tags[0]}
                    {parsed.tags.length > 1 ? ` +${parsed.tags.length - 1}` : ""}
                  </span>
                )}
                <div className="flex-1" />
                <Button variant="ghost" size="sm" className={projectButtonClass}>
                    <Inbox className={cn(projectActive ? "text-slate-900 dark:text-slate-50" : toolbarIconClass, "mr-1.5")} />
                    {parsed.project ? `#${parsed.project}` : "Inbox"}
                </Button>
            </div>
        </div>

        <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 bg-slate-50/50">
            <div />
            <div className="flex items-center gap-2">
                <Button variant="ghost" onClick={() => setOpen(false)}>
                    Cancel
                </Button>
                <Button 
                    onClick={handleSubmit} 
                    disabled={!taskName.trim() || isSaving}
                    className={cn(
                        "bg-[#db4c3f] hover:bg-[#b03d32] text-white", // Todoist red
                        (!taskName.trim() || isSaving) && "opacity-50 cursor-not-allowed"
                    )}
                >
                    {isSaving ? "Adding..." : "Add task"}
                </Button>
            </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

