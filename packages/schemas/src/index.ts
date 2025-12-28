import { z } from "zod";

export const navigationItemSchema = z.object({
  id: z.enum(["dashboard", "tasks", "calendar", "notes", "settings"]),
  label: z.string(),
  href: z.string(),
  icon: z.string().optional()
});

export const userProfileSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string().email(),
  avatarUrl: z.string().url().optional(),
  role: z.string(),
  timezone: z.string(),
  focusArea: z.string()
});

export const taskSchema = z.object({
  id: z.string(),
  title: z.string(),
  status: z.enum(["todo", "in_progress", "blocked", "done"]),
  dueDate: z.string(),
  priority: z.enum(["low", "medium", "high"]),
  tags: z.array(z.string()),
  owner: z.string()
});

export const calendarEventSchema = z.object({
  id: z.string(),
  title: z.string(),
  start: z.string(),
  end: z.string(),
  location: z.string().optional(),
  attendees: z.array(z.string())
});

export const noteSchema = z.object({
  id: z.string(),
  title: z.string(),
  content: z.string(),
  lastEdited: z.string(),
  tags: z.array(z.string())
});

export type NavigationItem = z.infer<typeof navigationItemSchema>;
export type UserProfile = z.infer<typeof userProfileSchema>;
export type Task = z.infer<typeof taskSchema>;
export type CalendarEvent = z.infer<typeof calendarEventSchema>;
export type Note = z.infer<typeof noteSchema>;

export const navigationItems: NavigationItem[] = [
  { id: "dashboard", label: "Dashboard", href: "/dashboard", icon: "layout-dashboard" },
  { id: "tasks", label: "Tasks", href: "/tasks", icon: "check-circle" },
  { id: "calendar", label: "Calendar", href: "/calendar", icon: "calendar" },
  { id: "notes", label: "Notes", href: "/notes", icon: "notebook" },
  { id: "settings", label: "Settings", href: "/settings", icon: "settings" }
];

export const mockUser: UserProfile = userProfileSchema.parse({
  id: "user-1",
  name: "Amelia Rivers",
  email: "amelia@example.com",
  avatarUrl: "https://i.pravatar.cc/120?img=5",
  role: "Product Manager",
  timezone: "UTC-05:00",
  focusArea: "AI Productivity"
});

export const mockTasks: Task[] = taskSchema.array().parse([
  {
    id: "task-1",
    title: "Plan Q1 roadmap",
    status: "in_progress",
    dueDate: "2025-11-24",
    priority: "high",
    tags: ["strategy", "team"],
    owner: "Amelia Rivers"
  },
  {
    id: "task-2",
    title: "Draft design brief for mobile notes",
    status: "todo",
    dueDate: "2025-11-20",
    priority: "medium",
    tags: ["ux"],
    owner: "Amelia Rivers"
  },
  {
    id: "task-3",
    title: "Sync with marketing",
    status: "blocked",
    dueDate: "2025-11-19",
    priority: "medium",
    tags: ["meeting"],
    owner: "Amelia Rivers"
  },
  {
    id: "task-4",
    title: "Review automation metrics",
    status: "done",
    dueDate: "2025-11-15",
    priority: "low",
    tags: ["analytics"],
    owner: "Amelia Rivers"
  }
]);

export const mockEvents: CalendarEvent[] = calendarEventSchema.array().parse([
  {
    id: "event-1",
    title: "Leadership stand-up",
    start: "2025-11-17T09:00:00-05:00",
    end: "2025-11-17T09:30:00-05:00",
    location: "Zoom",
    attendees: ["Product", "Engineering"]
  },
  {
    id: "event-2",
    title: "Design review",
    start: "2025-11-18T11:00:00-05:00",
    end: "2025-11-18T12:00:00-05:00",
    location: "Hybrid",
    attendees: ["Design", "Research"]
  },
  {
    id: "event-3",
    title: "Focus block",
    start: "2025-11-19T14:00:00-05:00",
    end: "2025-11-19T16:00:00-05:00",
    location: "Deep Work",
    attendees: ["Amelia Rivers"]
  }
]);

export const mockNotes: Note[] = noteSchema.array().parse([
  {
    id: "note-1",
    title: "Automation insights",
    content: "Summarized key learnings from last sprint. Prioritize workflow builder improvements.",
    lastEdited: "2025-11-15T10:30:00-05:00",
    tags: ["retro", "automation"]
  },
  {
    id: "note-2",
    title: "Customer call recap",
    content: "Ops teams need calendar + tasks view, highlight quick actions on dashboard.",
    lastEdited: "2025-11-14T15:15:00-05:00",
    tags: ["feedback"]
  },
  {
    id: "note-3",
    title: "Launch checklist",
    content: "Finalize pricing, record walkthrough, prep release notes.",
    lastEdited: "2025-11-12T08:00:00-05:00",
    tags: ["launch", "ops"]
  }
]);

export type DashboardSnapshot = {
  completed: number;
  focus: string;
  meetings: number;
  contextSwitchesSaved: number;
};

export const mockSnapshot: DashboardSnapshot = {
  completed: 42,
  focus: "Deep build week",
  meetings: 6,
  contextSwitchesSaved: 9
};

export const dataLoader = {
  async getUser(): Promise<UserProfile> {
    return Promise.resolve(mockUser);
  },
  async getTasks(): Promise<Task[]> {
    return Promise.resolve(mockTasks);
  },
  async getEvents(): Promise<CalendarEvent[]> {
    return Promise.resolve(mockEvents);
  },
  async getNotes(): Promise<Note[]> {
    return Promise.resolve(mockNotes);
  },
  async getSnapshot(): Promise<DashboardSnapshot> {
    return Promise.resolve(mockSnapshot);
  }
};
