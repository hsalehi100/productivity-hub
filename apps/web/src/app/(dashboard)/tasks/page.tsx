import { TaskListView } from "@/components/tasks/task-list-view";

export default function TasksPage() {
  return (
    <div className="space-y-6">
      <header className="space-y-2 pl-6">
        <p className="text-sm uppercase tracking-[0.3em] text-blue-500">Execution</p>
        <h1 className="text-4xl font-semibold text-slate-900">Tasks</h1>
        <p className="text-sm text-slate-500">
          Stay on top of deliverables with due dates, priorities, and tags that sync across devices.
        </p>
      </header>

      <TaskListView />
    </div>
  );
}



