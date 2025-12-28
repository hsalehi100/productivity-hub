"use client";

import { useNotes } from "@/hooks/use-data";
import { Badge, Card, CardContent, CardHeader, CardTitle, Input } from "@productivity/ui";
import { useMemo, useState } from "react";
import { formatDistanceToNow } from "date-fns";

export default function NotesPage() {
  const { data: notes } = useNotes();
  const [search, setSearch] = useState("");

  const filteredNotes = useMemo(
    () =>
      notes?.filter(
        (note) =>
          note.title.toLowerCase().includes(search.toLowerCase()) ||
          note.content.toLowerCase().includes(search.toLowerCase())
      ) ?? [],
    [notes, search]
  );

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-2">
        <p className="text-sm uppercase tracking-[0.3em] text-blue-500">Documentation</p>
        <h1 className="text-3xl font-semibold text-slate-900">Notes</h1>
        <p className="text-sm text-slate-500">Capture learnings, retros, and decisions.</p>
      </header>

      <Card>
        <CardHeader>
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <CardTitle>Knowledge base</CardTitle>
            <Input placeholder="Quick search" value={search} onChange={(event) => setSearch(event.target.value)} />
          </div>
        </CardHeader>
        <CardContent className="grid gap-4 lg:grid-cols-2">
          {filteredNotes.map((note) => (
            <article key={note.id} className="rounded-3xl border border-slate-100 p-4">
              <p className="text-sm text-blue-600">
                Updated {formatDistanceToNow(new Date(note.lastEdited), { addSuffix: true })}
              </p>
              <h2 className="mt-2 text-xl font-semibold text-slate-900">{note.title}</h2>
              <p className="mt-1 text-sm text-slate-500">{note.content}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {note.tags.map((tag) => (
                  <Badge key={tag} variant="outline" className="border-slate-200 text-slate-600">
                    #{tag}
                  </Badge>
                ))}
              </div>
            </article>
          ))}
          {!filteredNotes.length && (
            <div className="col-span-full rounded-3xl border border-dashed border-slate-200 px-6 py-12 text-center text-sm text-slate-500">
              No notes match your query.
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}



