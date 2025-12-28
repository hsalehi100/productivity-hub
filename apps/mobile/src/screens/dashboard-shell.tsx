import { useMemo, useRef, useState } from "react";
import {
  Animated,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View
} from "react-native";
import { NavigationTabs } from "../components/navigation-tabs";
import { useEvents, useNotes, useSnapshot, useTasks, useUserProfile } from "../hooks/use-data";
import { format, formatDistanceToNow } from "date-fns";
import { parseTaskInput, DEFAULT_PRIORITY, parseDueDate, type TaskRecord } from "@productivity/utils";
import { supabase } from "../lib/supabase";
import { useQueryClient } from "@tanstack/react-query";
import { useSafeAreaInsets } from "react-native-safe-area-context";

interface DashboardShellProps {
  email: string;
  onSignOut: () => void;
  demoMode: boolean;
  userId?: string | null;
}

const tabOrder = ["dashboard", "tasks", "calendar", "notes", "settings"] as const;

export function DashboardShell({ email, onSignOut, demoMode, userId }: DashboardShellProps) {
  const [activeTab, setActiveTab] = useState<(typeof tabOrder)[number]>("dashboard");
  const { data: user } = useUserProfile();
  const tasks = useTasks({ userId, demoMode }).data ?? [];
  const snapshot = useSnapshot().data;
  const events = useEvents().data ?? [];
  const notes = useNotes().data ?? [];
  const quickEntryDisabled = !userId || demoMode;
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const [undoTask, setUndoTask] = useState<TaskRecord | null>(null);
  const [undoTimer, setUndoTimer] = useState<ReturnType<typeof setTimeout> | null>(null);

  const deleteTask = async (task: TaskRecord) => {
    if (!userId || demoMode) return;
    const { error } = await supabase.from("tasks").delete().eq("id", task.id);
    if (!error) {
      setUndoTask(task);
      if (undoTimer) clearTimeout(undoTimer);
      setUndoTimer(
        setTimeout(() => {
          setUndoTask(null);
          setUndoTimer(null);
        }, 6000)
      );
      queryClient.invalidateQueries({ queryKey: ["mobile-tasks", userId] });
    }
  };

  const undoDelete = async () => {
    if (!undoTask || !userId || demoMode) return;
    const task = undoTask;
    setUndoTask(null);
    if (undoTimer) {
      clearTimeout(undoTimer);
      setUndoTimer(null);
    }
    await supabase.from("tasks").insert({
      id: task.id,
      user_id: userId,
      title: task.title,
      description: task.description ?? null,
      due_date: task.due_date ?? null,
      priority: task.priority,
      tags: task.tags ?? [],
      status: task.status ?? "open",
      completed_at: task.completed_at ?? null
    });
    queryClient.invalidateQueries({ queryKey: ["mobile-tasks", userId] });
  };

  const renderContent = () => {
    switch (activeTab) {
      case "dashboard":
        return (
          <View style={styles.section}>
            <QuickEntry userId={userId} disabled={quickEntryDisabled} />
            <Text style={styles.sectionTitle}>Today&apos;s overview</Text>
            <View style={styles.metricsGrid}>
              <MetricCard label="Completed" value={`${snapshot?.completed ?? 0}`} />
              <MetricCard label="Focus" value={snapshot?.focus ?? "Deep work"} />
              <MetricCard label="Meetings" value={`${snapshot?.meetings ?? 0}`} />
              <MetricCard label="Context saved" value={`${snapshot?.contextSwitchesSaved ?? 0}`} />
            </View>
            <Text style={styles.sectionSubtitle}>Top tasks</Text>
            {tasks.slice(0, 3).map((task) => (
              <SwipeToDeleteRow key={task.id} disabled={quickEntryDisabled} onDelete={() => deleteTask(task)}>
                <View style={styles.listRow}>
                  <View>
                    <Text style={styles.rowTitle}>{task.title}</Text>
                    <Text style={styles.rowCaption}>
                      {task.due_date ? `Due ${format(parseDueDate(task.due_date), "MMM d")}` : "No due date"} • Priority{" "}
                      {task.priority}
                    </Text>
                  </View>
                  <Badge label={task.priority} />
                </View>
              </SwipeToDeleteRow>
            ))}
          </View>
        );
      case "tasks":
        return (
          <View style={styles.section}>
            <QuickEntry userId={userId} disabled={quickEntryDisabled} />
            <Text style={styles.sectionTitle}>Tasks</Text>
            {tasks.map((task) => (
              <SwipeToDeleteRow key={task.id} disabled={quickEntryDisabled} onDelete={() => deleteTask(task)}>
                <View style={styles.listRow}>
                  <View>
                    <Text style={styles.rowTitle}>{task.title}</Text>
                    <Text style={styles.rowCaption}>
                      {task.due_date ? `Due ${format(parseDueDate(task.due_date), "MMM d")}` : "No due date"} • Priority{" "}
                      {task.priority}
                    </Text>
                    {task.tags?.length > 0 && (
                      <View style={styles.tagRow}>
                        {task.tags.map((tag) => (
                          <Text key={`${task.id}-${tag}`} style={styles.tagChip}>
                            #{tag}
                          </Text>
                        ))}
                      </View>
                    )}
                  </View>
                  <Badge label={task.priority} />
                </View>
              </SwipeToDeleteRow>
            ))}
          </View>
        );
      case "calendar":
        return (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Calendar</Text>
            {events.map((event) => (
              <View key={event.id} style={styles.listRow}>
                <View>
                  <Text style={styles.rowTitle}>{event.title}</Text>
                  <Text style={styles.rowCaption}>
                    {format(new Date(event.start), "EEE, MMM d")} • {format(new Date(event.start), "h:mm a")}
                  </Text>
                  <Text style={styles.rowCaption}>{event.attendees.join(", ")}</Text>
                </View>
              </View>
            ))}
          </View>
        );
      case "notes":
        return (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Notes</Text>
            {notes.map((note) => (
              <View key={note.id} style={styles.listRow}>
                <View>
                  <Text style={styles.rowTitle}>{note.title}</Text>
                  <Text style={styles.rowCaption}>
                    Updated {formatDistanceToNow(new Date(note.lastEdited), { addSuffix: true })}
                  </Text>
                  <Text style={styles.rowCaption}>{note.content}</Text>
                </View>
              </View>
            ))}
          </View>
        );
      case "settings":
        return (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Settings</Text>
            <Text style={styles.rowCaption}>Signed in as {email}</Text>
            <Spacing />
            <Pressable style={styles.primaryButton} onPress={onSignOut}>
              <Text style={styles.primaryButtonText}>Sign out</Text>
            </Pressable>
          </View>
        );
      default:
        return null;
    }
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top + 12 }]}>
      <View style={styles.content}>
        <View style={styles.header}>
          <View>
            <Text style={styles.heading}>Welcome back</Text>
            <Text style={styles.subheading}>{user?.name ?? "Teammate"}</Text>
          </View>
          <Pressable onPress={onSignOut}>
            <Text style={styles.linkText}>Sign out</Text>
          </Pressable>
        </View>
        {demoMode && (
          <View style={styles.demoBanner}>
            <Text style={styles.demoBannerText}>Demo mode — connect Supabase to enable live auth.</Text>
          </View>
        )}
        <ScrollView style={styles.scrollArea} contentContainerStyle={styles.scrollContent}>
          {renderContent()}
        </ScrollView>
      </View>
      {undoTask && !quickEntryDisabled && (
        <View style={[styles.undoBanner, { bottom: Math.max(insets.bottom, 12) + 72 }]}>
          <Text style={styles.undoText}>Task deleted</Text>
          <Pressable onPress={undoDelete} style={styles.undoButton}>
            <Text style={styles.undoButtonText}>Undo</Text>
          </Pressable>
        </View>
      )}
      <View style={[styles.bottomNavWrapper, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        <NavigationTabs active={activeTab} onChange={setActiveTab} style={styles.bottomNav} />
      </View>
    </View>
  );
}

function SwipeToDeleteRow({
  children,
  onDelete,
  disabled
}: {
  children: React.ReactNode;
  onDelete: () => void;
  disabled: boolean;
}) {
  const translateX = useRef(new Animated.Value(0)).current;

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, gesture) => {
        if (disabled) return false;
        const isHorizontal = Math.abs(gesture.dx) > Math.abs(gesture.dy) && Math.abs(gesture.dx) > 6;
        return isHorizontal && gesture.dx < 0;
      },
      onPanResponderMove: (_, gesture) => {
        const x = Math.max(-120, Math.min(0, gesture.dx));
        translateX.setValue(x);
      },
      onPanResponderRelease: (_, gesture) => {
        if (gesture.dx <= -72) {
          Animated.timing(translateX, { toValue: -120, duration: 120, useNativeDriver: true }).start(() => {
            translateX.setValue(0);
            onDelete();
          });
        } else {
          Animated.spring(translateX, { toValue: 0, useNativeDriver: true }).start();
        }
      }
    })
  ).current;

  return (
    <View style={styles.swipeRowContainer}>
      <View style={styles.swipeDeleteBg}>
        <Text style={styles.swipeDeleteText}>Delete</Text>
      </View>
      <Animated.View style={[styles.swipeFront, { transform: [{ translateX }] }]} {...panResponder.panHandlers}>
        {children}
      </Animated.View>
    </View>
  );
}

interface QuickEntryProps {
  userId?: string | null;
  disabled: boolean;
}

const QuickEntry = ({ userId, disabled }: QuickEntryProps) => {
  const [value, setValue] = useState("");
  const [saving, setSaving] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const parsed = useMemo(() => parseTaskInput(value), [value]);
  const queryClient = useQueryClient();

  const canSubmit = Boolean(userId && !disabled && parsed.title.trim().length > 0 && !saving);

  const handleAdd = async () => {
    if (!canSubmit || !userId) {
      setErrorText(disabled ? "Connect Supabase to add tasks." : "Describe the task before adding.");
      return;
    }
    setSaving(true);
    setErrorText(null);
    const { error } = await supabase.from("tasks").insert({
      user_id: userId,
      title: parsed.title.trim(),
      description: null,
      due_date: parsed.dueDate ?? null,
      priority: DEFAULT_PRIORITY,
      tags: parsed.tags
    });
    if (error) {
      setErrorText(error.message);
    } else {
      setValue("");
      queryClient.invalidateQueries({ queryKey: ["mobile-tasks", userId] });
    }
    setSaving(false);
  };

  return (
    <View style={styles.quickEntry}>
      <Text style={styles.quickEntryLabel}>Quick add</Text>
      <View style={styles.quickEntryRow}>
        <TextInput
          style={styles.quickEntryInput}
          placeholder='e.g. "Write update #marketing tomorrow"'
          placeholderTextColor="#94a3b8"
          value={value}
          editable={!disabled && !saving}
          onChangeText={(text) => setValue(text)}
          onSubmitEditing={handleAdd}
          returnKeyType="done"
        />
        <Pressable
          onPress={handleAdd}
          disabled={!canSubmit}
          style={[styles.quickEntryButton, !canSubmit && styles.quickEntryButtonDisabled]}
        >
          <Text style={styles.quickEntryButtonText}>{saving ? "Adding..." : "Add"}</Text>
        </Pressable>
      </View>
      <Text style={styles.quickEntryHelper}>Use #tags and words like “tomorrow” or “next Monday”.</Text>
      {(parsed.dueDate || parsed.tags.length > 0) && (
        <View style={styles.quickEntryChips}>
          {parsed.dueDate && (
            <Text style={styles.quickEntryChip}>Due {format(parseDueDate(parsed.dueDate), "MMM d")}</Text>
          )}
          {parsed.tags.map((tag) => (
            <Text key={tag} style={styles.quickEntryChip}>
              #{tag}
            </Text>
          ))}
        </View>
      )}
      {errorText && <Text style={styles.quickEntryError}>{errorText}</Text>}
    </View>
  );
};

const MetricCard = ({ label, value }: { label: string; value: string }) => (
  <View style={styles.metric}>
    <Text style={styles.metricValue}>{value}</Text>
    <Text style={styles.metricLabel}>{label}</Text>
  </View>
);

const Badge = ({ label }: { label: string }) => (
  <View style={styles.badge}>
    <Text style={styles.badgeText}>{label}</Text>
  </View>
);

const Spacing = () => <View style={{ height: 16 }} />;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f8fafc",
    paddingHorizontal: 20
  },
  content: {
    flex: 1,
    gap: 16
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between"
  },
  heading: {
    fontSize: 14,
    color: "#475569",
    textTransform: "uppercase",
    letterSpacing: 3
  },
  subheading: {
    fontSize: 24,
    fontWeight: "600",
    color: "#0f172a"
  },
  linkText: {
    color: "#2563eb",
    fontWeight: "600"
  },
  demoBanner: {
    backgroundColor: "#dbeafe",
    borderRadius: 16,
    padding: 12
  },
  demoBannerText: {
    color: "#1e40af",
    fontSize: 12,
    textAlign: "center"
  },
  scrollArea: {
    flex: 1
  },
  scrollContent: {
    paddingVertical: 12
  },
  section: {
    backgroundColor: "#fff",
    borderRadius: 32,
    padding: 20,
    gap: 16,
    shadowColor: "#0f172a",
    shadowOpacity: 0.04,
    shadowRadius: 20,
    elevation: 2
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: "600",
    color: "#0f172a"
  },
  sectionSubtitle: {
    fontSize: 14,
    fontWeight: "600",
    color: "#475569"
  },
  metricsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12
  },
  metric: {
    flex: 1,
    minWidth: "45%",
    backgroundColor: "#eff6ff",
    padding: 16,
    borderRadius: 24
  },
  metricValue: {
    fontSize: 24,
    fontWeight: "700",
    color: "#1d4ed8"
  },
  metricLabel: {
    color: "#475569",
    marginTop: 4
  },
  listRow: {
    borderRadius: 24,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    padding: 16,
    marginBottom: 10,
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12
  },
  rowTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#0f172a"
  },
  rowCaption: {
    fontSize: 13,
    color: "#475569"
  },
  badge: {
    backgroundColor: "#dbeafe",
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 4,
    alignSelf: "flex-start"
  },
  badgeText: {
    color: "#1d4ed8",
    fontWeight: "600"
  },
  primaryButton: {
    backgroundColor: "#2563eb",
    borderRadius: 999,
    paddingVertical: 14,
    alignItems: "center"
  },
  primaryButtonText: {
    color: "#fff",
    fontWeight: "600",
    fontSize: 16
  },
  tagRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 8
  },
  tagChip: {
    backgroundColor: "#e2e8f0",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    fontSize: 12,
    color: "#475569",
    fontWeight: "500"
  },
  quickEntry: {
    gap: 8
  },
  quickEntryLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: "#475569"
  },
  quickEntryRow: {
    flexDirection: "row",
    gap: 8,
    alignItems: "center"
  },
  quickEntryInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#cbd5f5",
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: "#fff",
    fontSize: 14,
    color: "#0f172a"
  },
  quickEntryButton: {
    backgroundColor: "#2563eb",
    borderRadius: 999,
    paddingHorizontal: 20,
    paddingVertical: 10
  },
  quickEntryButtonDisabled: {
    backgroundColor: "#bfdbfe"
  },
  quickEntryButtonText: {
    color: "#fff",
    fontWeight: "600"
  },
  quickEntryHelper: {
    fontSize: 12,
    color: "#94a3b8"
  },
  quickEntryChips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8
  },
  quickEntryChip: {
    backgroundColor: "#e0f2fe",
    color: "#0f172a",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    fontSize: 12,
    fontWeight: "600"
  },
  quickEntryError: {
    fontSize: 12,
    color: "#dc2626"
  },
  bottomNavWrapper: {
    paddingTop: 12
  },
  bottomNav: {
    width: "100%"
  },
  swipeRowContainer: {
    position: "relative",
    borderRadius: 18,
    overflow: "hidden",
    marginBottom: 12
  },
  swipeDeleteBg: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: "#fee2e2",
    alignItems: "flex-end",
    justifyContent: "center",
    paddingRight: 18
  },
  swipeDeleteText: {
    color: "#b91c1c",
    fontWeight: "700"
  },
  swipeFront: {
    backgroundColor: "transparent"
  },
  undoBanner: {
    position: "absolute",
    left: 16,
    right: 16,
    backgroundColor: "#0f172a",
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between"
  },
  undoText: {
    color: "#e2e8f0",
    fontWeight: "600"
  },
  undoButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: "#334155"
  },
  undoButtonText: {
    color: "#e2e8f0",
    fontWeight: "700"
  }
});

