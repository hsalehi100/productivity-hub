"use client";

import { useEvents } from "@/hooks/use-data";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@productivity/ui";
import { format } from "date-fns";
import { CalendarDays } from "lucide-react";

export default function CalendarPage() {
  const { data: events } = useEvents();

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-2">
        <p className="text-sm uppercase tracking-[0.3em] text-blue-500">Schedule</p>
        <h1 className="text-3xl font-semibold text-slate-900">Calendar</h1>
        <p className="text-sm text-slate-500">Stay ahead of upcoming rituals, reviews, and focus blocks.</p>
      </header>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Upcoming events</CardTitle>
            <p className="text-sm text-slate-500">Mock data synced from Supabase during onboarding.</p>
          </div>
          <CalendarDays className="h-5 w-5 text-blue-600" />
        </CardHeader>
        <CardContent className="space-y-4">
          {events?.map((event) => (
            <div key={event.id} className="rounded-3xl border border-slate-100 p-4">
              <p className="text-sm text-blue-600">
                {format(new Date(event.start), "EEE, MMM d")} • {format(new Date(event.start), "h:mm a")} -{" "}
                {format(new Date(event.end), "h:mm a")}
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-3">
                <p className="text-base font-semibold text-slate-900">{event.title}</p>
                {event.location && (
                  <Badge variant="outline" className="border-slate-200 text-slate-600">
                    {event.location}
                  </Badge>
                )}
              </div>
              <p className="text-sm text-slate-500">{event.attendees.join(", ")}</p>
            </div>
          ))}
          {!events?.length && (
            <div className="rounded-3xl border border-dashed border-slate-200 px-6 py-12 text-center text-sm text-slate-500">
              No events scheduled today.
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}



