// PR B3 — pure helpers for per-department logbooks (no DB access).
import type { ILogbookPageField } from "../models/departmentLogbookTemplate";

// Page grades (PR B5-grading): staff grade each signed page A-F, and give an
// overall logbook grade at the end of the book.

export const LOGBOOK_GRADES = ["A", "B", "C", "D", "E", "F"] as const;
export type LogbookGrade = (typeof LOGBOOK_GRADES)[number];

export function isValidLogbookGrade(g: unknown): g is LogbookGrade {
  return typeof g === "string" && (LOGBOOK_GRADES as readonly string[]).includes(g);
}

// PR B5 — grading authority (user-confirmed): grading (page + overall) is
// coordinated by the department's highest-ranking staff and the next 2
// subordinates: consultant -> teacher -> resident. Admins keep system override.
export const GRADE_AUTHORITY_ROLES = ["unitconsultant", "teacher", "unitresident"] as const;

export function isGradeAuthority(role?: string): boolean {
  const r = String(role || "").toLowerCase();
  return r === "admin" || (GRADE_AUTHORITY_ROLES as readonly string[]).includes(r);
}

export interface ResolvedSignerDecision {
  allowed: boolean;
  priority: boolean; // supervisor (or admin) priority — shown first in UI queues
  reason: string;
}

const SIGNER_ROLES = ["unitconsultant", "unitresident", "teacher", "admin"];

/**
 * Signing rule (user-confirmed): generally any staff in the department can sign
 * a department logbook, with PRIORITY for the posting supervisor (especially
 * during an active posting) — but not strictly fixed to them. Admins can always
 * sign. Outside an active posting any department staff may sign.
 */
export function decideLogbookSigner(args: {
  signerRole?: string;
  signerId?: string;
  entryDepartment?: string;
  activeSupervisorIds?: Array<string | undefined | null>;
}): ResolvedSignerDecision {
  const role = String(args.signerRole || "").toLowerCase();
  if (!SIGNER_ROLES.includes(role)) {
    return { allowed: false, priority: false, reason: "Only clinical/teaching staff or admins can sign logbook activities." };
  }
  const isSupervisor = (args.activeSupervisorIds || [])
    .filter(Boolean)
    .map(String)
    .includes(String(args.signerId || ""));
  return {
    allowed: true,
    priority: isSupervisor || role === "admin",
    reason: isSupervisor ? "Assigned supervisor for the active posting." : role === "admin" ? "Admin." : "Department staff.",
  };
}

/**
 * Validate filled values against the page's field definitions.
 * Returns the normalized values array (all fields present, '' for empty).
 */
export function validateEntryValues(
  fields: ILogbookPageField[],
  values: Array<{ key?: string; value?: string }> | undefined
): { ok: boolean; missing: string[]; normalized: Array<{ key: string; label: string; value: string }> } {
  const byKey = new Map<string, string>();
  for (const v of values || []) {
    if (v && v.key) byKey.set(String(v.key), String(v.value ?? ""));
  }
  const missing: string[] = [];
  const normalized = (fields || []).map((f) => {
    const value = byKey.get(f.key) ?? "";
    if (f.required && !String(value).trim()) missing.push(f.label || f.key);
    return { key: f.key, label: f.label || f.key, value };
  });
  return { ok: missing.length === 0, missing, normalized };
}

const csvEscape = (value: string): string => {
  const s = String(value ?? "");
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};

/**
 * Build a CSV (Excel-openable) export of filled logbook pages.
 * One row per activity entry; extra columns per union of page field keys.
 */
export function logbookEntriesToCsv(
  pagesById: Map<string, { title: string; activityType: string; fields: ILogbookPageField[] }>,
  rows: Array<{
    department?: string;
    departmentName?: string;
    pageId?: string;
    pageTitle?: string;
    activityType?: string;
    entryDate?: Date | string;
    studentName?: string;
    status?: string;
    signedByName?: string;
    signedAt?: Date | string;
    grade?: string;
    rejectionReason?: string;
    values?: Array<{ key: string; value: string }>;
  }>
): string {
  const fieldKeys: Array<{ key: string; label: string }> = [];
  const seen = new Set<string>();
  for (const row of rows) {
    const page = pagesById.get(String(row.pageId || ""));
    for (const f of page?.fields || []) {
      if (!seen.has(f.key)) {
        seen.add(f.key);
        fieldKeys.push({ key: f.key, label: f.label || f.key });
      }
    }
  }
  const header = [
    "Department",
    "Department Name",
    "Page",
    "Activity",
    "Date",
    "Student",
    "Status",
    "Signed By",
    "Signed At",
    "Page Grade",
    "Rejection Reason",
    ...fieldKeys.map((f) => f.label),
  ];
  const lines = [header.map(csvEscape).join(",")];
  for (const row of rows) {
    const byKey = new Map<string, string>((row.values || []).map((v) => [v.key, v.value]));
    lines.push(
      [
        row.department || "",
        row.departmentName || "",
        row.pageTitle || pagesById.get(String(row.pageId || ""))?.title || "",
        row.activityType || "",
        row.entryDate ? new Date(row.entryDate).toISOString().slice(0, 10) : "",
        row.studentName || "",
        row.status || "",
        row.signedByName || "",
        row.signedAt ? new Date(row.signedAt).toISOString().slice(0, 16).replace("T", " ") : "",
        row.grade || "",
        row.rejectionReason || "",
        ...fieldKeys.map((f) => byKey.get(f.key) || ""),
      ]
        .map(csvEscape)
        .join(",")
    );
  }
  return lines.join("\n");
}

/**
 * Default page blocks seeded when a department logbook is created without
 * explicit pages — one page per existing activity category, editable later.
 */
export function defaultPagesForDepartment(): Array<{
  title: string;
  activityType: string;
  description: string;
  fields: ILogbookPageField[];
  order: number;
  active: boolean;
}> {
  const dateField = { key: "date", label: "Date", type: "date" as const, required: true };
  const titleField = { key: "title", label: "Title / Procedure", type: "text" as const, required: true };
  const findingsField = { key: "findings", label: "Findings / Notes", type: "textarea" as const, required: false };
  const supervisorField = { key: "supervisorSeenBy", label: "Seen by (supervisor)", type: "text" as const, required: false };
  return [
    { title: "Clerking", activityType: "clerking", description: "Patient clerking records.", fields: [dateField, { ...titleField, label: "Patient / Case" }, { key: "history", label: "History & Examination", type: "textarea" as const, required: true }, findingsField, supervisorField], order: 1, active: true },
    { title: "Ward Round", activityType: "ward_round", description: "Ward round participation.", fields: [dateField, { key: "roundType", label: "Round type", type: "select" as const, options: ["Resident round", "Consultant round", "Both"], required: true }, findingsField, supervisorField], order: 2, active: true },
    { title: "Clinic", activityType: "clinic", description: "Clinic attendance records.", fields: [dateField, { ...titleField, label: "Clinic / Unit" }, { key: "patientsSeen", label: "Patients seen", type: "number" as const, required: false }, findingsField, supervisorField], order: 3, active: true },
    { title: "Theatre", activityType: "theatre", description: "Theatre sessions (cases observed/assisted).", fields: [dateField, { ...titleField, label: "Procedure" }, { key: "role", label: "Role", type: "select" as const, options: ["Observed", "Assisted", "Performed under supervision"], required: true }, findingsField, supervisorField], order: 4, active: true },
    { title: "Call Duty", activityType: "call_duty", description: "Call duty records.", fields: [dateField, { key: "hours", label: "Hours", type: "number" as const, required: true }, findingsField, supervisorField], order: 5, active: true },
    { title: "Other Activities", activityType: "other", description: "Seminars, tutorials, procedures and other activities.", fields: [dateField, { ...titleField, label: "Activity" }, findingsField, supervisorField], order: 6, active: true },
  ];
}
