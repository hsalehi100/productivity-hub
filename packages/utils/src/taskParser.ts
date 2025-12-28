import { addDays, format, parse, parseISO, startOfDay } from "date-fns";

export const PRIORITY_REGEX = /\bP[123]\b/i;
export const TAG_REGEX = /(^|\s)@([a-zA-Z0-9_-]+)/g;
export const PROJECT_REGEX = /(^|\s)#([a-zA-Z0-9_-]+)/g;
const WHITESPACE_REGEX = /\s+/g;

const WEEKDAY_NAMES = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"] as const;
type WeekdayName = (typeof WEEKDAY_NAMES)[number];

export const WEEKDAY_REGEX = new RegExp(`\\b(next\\s+)?(${WEEKDAY_NAMES.join("|")})\\b`, "i");
export const EXPLICIT_DATE_REGEX = /\b(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|\d{1,2})[\/\s-]?\d{1,2}(?:[\/\s-]\d{2,4})?\b/gi;
const TIME_REGEX = /\b(?:at\s*)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/i;
const MONTHS = [
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december"
] as const;

export type TaskPriority = "P1" | "P2" | "P3";
export type TaskStatus = "open" | "completed";

export type TaskRecord = {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  due_date: string | null;
  priority: TaskPriority;
  status: TaskStatus;
  completed_at: string | null;
  tags: string[];
  project_id: string | null;
  created_at: string;
  updated_at?: string;
};

export type QuickTaskParseResult = {
  title: string;
  dueDate?: string;
  dueTime?: string;
  priority?: TaskPriority;
  tags: string[];
  project?: string;
  raw: string;
};

export const DEFAULT_PRIORITY: TaskPriority = "P2";

/**
 * Supabase `date` columns are typically stored as `YYYY-MM-DD` strings.
 * In JS, `new Date("YYYY-MM-DD")` is interpreted as UTC midnight, which can render as the
 * previous day for users in negative offsets (e.g. UTC-05).
 *
 * Use this helper whenever you need to display/filter a `due_date`.
 */
export function parseDueDate(dueDate: string, baseDate = new Date()): Date {
  const trimmed = dueDate.trim();
  // Date-only: interpret as local midnight.
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const [year, month, day] = trimmed.split("-").map((value) => Number(value));
    return new Date(year, month - 1, day);
  }

  // Datetime/ISO: let date-fns handle it.
  const iso = parseISO(trimmed);
  if (!isNaN(iso.valueOf())) {
    return iso;
  }

  // Fallback (best-effort).
  const parsed = parse(trimmed, "yyyy-MM-dd", baseDate);
  return parsed;
}

export function parseTaskInput(input: string, baseDate = new Date()): QuickTaskParseResult {
  let working = input.trim();
  const tags = extractTags(working);
  working = tags.cleanedText;

  const projectResult = extractProject(working);
  working = projectResult.cleanedText;

  const priorityResult = extractPriority(working);
  working = priorityResult.cleanedText;

  const dueResult = extractDueDate(working, baseDate);
  working = dueResult.cleanedText;

  const title = collapseWhitespace(working) || input.trim();

  return {
    title,
    dueDate: dueResult.dueDate,
    dueTime: dueResult.dueTime,
    priority: priorityResult.priority,
    tags: tags.tags,
    project: projectResult.project,
    raw: input
  };
}

export function deriveInitials(firstName?: string | null, lastName?: string | null, email?: string | null) {
  const initialsFromName = [firstName, lastName]
    .filter((part): part is string => Boolean(part?.trim()))
    .map((part) => part!.trim()[0])
    .join("");

  if (initialsFromName) {
    return initialsFromName.toUpperCase();
  }

  return email?.[0]?.toUpperCase() ?? "U";
}

function extractTags(text: string) {
  const tags: string[] = [];
  const cleaned = text.replace(TAG_REGEX, (match, prefix, tag) => {
    const trimmedTag = tag.trim();
    if (trimmedTag.length > 0) {
      tags.push(trimmedTag.toLowerCase());
    }
    return prefix;
  });
  return { tags, cleanedText: collapseWhitespace(cleaned) };
}

function extractProject(text: string) {
  const regex = cloneRegex(PROJECT_REGEX);
  regex.lastIndex = 0;
  const match = regex.exec(text);
  if (!match || match.index === undefined) {
    return { project: undefined as string | undefined, cleanedText: text };
  }
  const project = match[2];
  const cleanedText = removeSubstring(text, match.index, match[0].length);
  return { project, cleanedText };
}

function extractPriority(text: string) {
  const match = PRIORITY_REGEX.exec(text);
  if (!match || match.index === undefined) {
    return { priority: undefined as TaskPriority | undefined, cleanedText: text };
  }
  const priority = match[0].toUpperCase() as TaskPriority;
  const cleanedText = removeSubstring(text, match.index, match[0].length);
  return { priority, cleanedText };
}

function extractDueDate(text: string, baseDate: Date) {
  let dueDate: string | undefined;
  let dueTime: string | undefined;
  let cleanedText = text;

  ({ cleanedText, dueTime } = extractTime(cleanedText));

  const keywordMatchers: Array<{ regex: RegExp; compute: (match: RegExpExecArray) => Date | null }> = [
    {
      regex: /\btomorrow\b/i,
      compute: () => addDays(startOfDay(baseDate), 1)
    },
    {
      regex: /\btoday\b/i,
      compute: () => startOfDay(baseDate)
    },
    {
      regex: WEEKDAY_REGEX,
      compute: (match) => {
        const hasNext = Boolean(match[1]);
        const day = match[2]?.toLowerCase() as WeekdayName | undefined;
        if (!day) return null;
        return computeUpcomingWeekday(baseDate, day, hasNext ? true : false);
      }
    }
  ];

  for (const matcher of keywordMatchers) {
    const regex = cloneRegex(matcher.regex);
    const match = regex.exec(cleanedText);
    if (match && typeof match.index === "number") {
      const parsedDate = matcher.compute(match);
      if (parsedDate) {
        dueDate = formatDate(parsedDate);
        cleanedText = removeSubstring(cleanedText, match.index, match[0].length);
        break;
      }
    }
  }

  if (!dueDate) {
    const explicitRegex = cloneRegex(EXPLICIT_DATE_REGEX);
    explicitRegex.lastIndex = 0;
    const explicitMatch = explicitRegex.exec(cleanedText);
    if (explicitMatch && typeof explicitMatch.index === "number") {
      const parsed = parseExplicitDate(explicitMatch[0], baseDate);
      if (parsed) {
        dueDate = formatDate(parsed);
        cleanedText = removeSubstring(cleanedText, explicitMatch.index, explicitMatch[0].length);
      }
    }
  }

  return { dueDate, dueTime, cleanedText: collapseWhitespace(cleanedText) };
}

function computeUpcomingWeekday(baseDate: Date, day: WeekdayName, forceNextWeek: boolean) {
  const target = WEEKDAY_NAMES.indexOf(day);
  const baseDay = baseDate.getDay();
  let diff = (target - baseDay + 7) % 7;
  if (diff === 0 && forceNextWeek) {
    diff = 7;
  }
  if (diff === 0 && !forceNextWeek) {
    return baseDate;
  }
  return addDays(baseDate, diff === 0 ? 7 : diff);
}

function removeSubstring(text: string, start: number, length: number) {
  const before = text.slice(0, start);
  const after = text.slice(start + length);
  return `${before} ${after}`.replace(WHITESPACE_REGEX, " ").trim();
}

function collapseWhitespace(text: string) {
  return text.replace(WHITESPACE_REGEX, " ").trim();
}

function cloneRegex(regex: RegExp) {
  const flags = regex.flags.includes("g") ? regex.flags : `${regex.flags}g`;
  return new RegExp(regex.source, flags);
}

function formatDate(date: Date) {
  return format(startOfDay(date), "yyyy-MM-dd");
}

function extractTime(text: string) {
  const match = TIME_REGEX.exec(text);
  if (!match || match.index === undefined) {
    return { cleanedText: text, dueTime: undefined as string | undefined };
  }
  const hour = parseInt(match[1], 10);
  const minutes = match[2] ? parseInt(match[2], 10) : 0;
  const meridian = match[3]?.toLowerCase();

  let adjustedHour = hour % 12;
  if (meridian === "pm") {
    adjustedHour += 12;
  }
  if (!meridian && hour === 12) {
    adjustedHour = 12;
  }

  const timeString = `${String(adjustedHour).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
  const cleanedText = removeSubstring(text, match.index, match[0].length);
  return { cleanedText, dueTime: timeString };
}

function parseExplicitDate(segment: string, baseDate: Date) {
  const lower = segment.toLowerCase();
  const hasMonthName = MONTHS.some((month) => lower.includes(month));
  if (hasMonthName) {
    const parsed = parse(segment, "MMM d", baseDate);
    if (!isNaN(parsed.valueOf())) {
      parsed.setFullYear(baseDate.getFullYear());
      if (parsed < baseDate) {
        parsed.setFullYear(baseDate.getFullYear() + 1);
      }
      return parsed;
    }
    const parsedLong = parse(segment, "MMMM d", baseDate);
    if (!isNaN(parsedLong.valueOf())) {
      parsedLong.setFullYear(baseDate.getFullYear());
      if (parsedLong < baseDate) {
        parsedLong.setFullYear(baseDate.getFullYear() + 1);
      }
      return parsedLong;
    }
  }

  if (segment.includes("/")) {
    const parsedSlash = parse(segment, "MM/dd", baseDate);
    if (!isNaN(parsedSlash.valueOf())) {
      parsedSlash.setFullYear(baseDate.getFullYear());
      if (parsedSlash < baseDate) {
        parsedSlash.setFullYear(baseDate.getFullYear() + 1);
      }
      return parsedSlash;
    }
    const parsedSlashYear = parse(segment, "MM/dd/yyyy", baseDate);
    if (!isNaN(parsedSlashYear.valueOf())) {
      return parsedSlashYear;
    }
  }

  const parsedIso = parseISO(segment);
  if (!isNaN(parsedIso.valueOf())) {
    return parsedIso;
  }

  return null;
}
