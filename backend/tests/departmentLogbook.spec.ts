import { describe, expect, test } from "bun:test";
import {
  decideLogbookSigner,
  isGradeAuthority,
  isValidLogbookGrade,
  LOGBOOK_GRADES,
  defaultPagesForDepartment,
  logbookEntriesToCsv,
  validateEntryValues,
} from "../src/utils/departmentLogbookShared";
import type { ILogbookPageField } from "../src/models/departmentLogbookTemplate";

describe("decideLogbookSigner", () => {
  test("clinical staff may sign; students/parents may not", () => {
    expect(decideLogbookSigner({ signerRole: "unitconsultant" }).allowed).toBe(true);
    expect(decideLogbookSigner({ signerRole: "unitresident" }).allowed).toBe(true);
    expect(decideLogbookSigner({ signerRole: "teacher" }).allowed).toBe(true);
    expect(decideLogbookSigner({ signerRole: "admin" }).allowed).toBe(true);
    expect(decideLogbookSigner({ signerRole: "student" }).allowed).toBe(false);
    expect(decideLogbookSigner({ signerRole: "parent" }).allowed).toBe(false);
  });

  test("supervisor + admin get priority; other staff do not", () => {
    expect(decideLogbookSigner({ signerRole: "unitconsultant", signerId: "s1", activeSupervisorIds: ["s1"] }).priority).toBe(true);
    expect(decideLogbookSigner({ signerRole: "admin", signerId: "a1" }).priority).toBe(true);
    expect(decideLogbookSigner({ signerRole: "teacher", signerId: "t1", activeSupervisorIds: ["s1"] }).priority).toBe(false);
  });
});

describe("validateEntryValues", () => {
  const fields: ILogbookPageField[] = [
    { key: "date", label: "Date", type: "date", required: true },
    { key: "title", label: "Title", type: "text", required: true },
    { key: "notes", label: "Notes", type: "textarea", required: false },
  ];

  test("all required fields present -> ok", () => {
    const r = validateEntryValues(fields, [
      { key: "date", value: "2026-11-30" },
      { key: "title", value: "Clerking of patient X" },
    ]);
    expect(r.ok).toBe(true);
    expect(r.missing).toEqual([]);
    expect(r.normalized.find((v) => v.key === "notes")?.value).toBe("");
  });

  test("missing required field -> lists the missing label", () => {
    const r = validateEntryValues(fields, [{ key: "date", value: "2026-11-30" }]);
    expect(r.ok).toBe(false);
    expect(r.missing).toEqual(["Title"]);
  });

  test("whitespace-only required value counts as missing", () => {
    const r = validateEntryValues(fields, [
      { key: "date", value: "2026-11-30" },
      { key: "title", value: "   " },
    ]);
    expect(r.ok).toBe(false);
    expect(r.missing).toEqual(["Title"]);
  });

  test("undefined values handled safely", () => {
    const r = validateEntryValues(fields, undefined);
    expect(r.ok).toBe(false);
    expect(r.missing).toEqual(["Date", "Title"]);
  });
});

describe("logbookEntriesToCsv", () => {
  const pagesById = new Map([
    ["p1", {
      title: "Clerking",
      activityType: "clerking",
      fields: [
        { key: "date", label: "Date", type: "date" as const, required: true },
        { key: "title", label: "Patient / Case", type: "text" as const, required: true },
      ],
    }],
  ]);

  test("header + one row per entry, values aligned to field columns", () => {
    const csv = logbookEntriesToCsv(pagesById, [
      {
        department: "OBG",
        departmentName: "Obstetrics and Gynecology",
        pageId: "p1",
        pageTitle: "Clerking",
        activityType: "clerking",
        entryDate: "2026-11-30T10:00:00Z",
        studentName: "Israel",
        status: "approved",
        signedByName: "Dr Ada",
        signedAt: "2026-11-30T12:00:00Z",
        values: [
          { key: "date", value: "2026-11-30" },
          { key: "title", value: "Case A" },
        ],
      },
    ]);
    const lines = csv.split("\n");
    expect(lines.length).toBe(2);
    expect(lines[0]).toContain("Patient / Case");
    expect(lines[1]).toContain("OBG");
    expect(lines[1]).toContain("Case A");
    expect(lines[1]).toContain("Dr Ada");
  });

  test("escapes commas and quotes in values", () => {
    const csv = logbookEntriesToCsv(pagesById, [
      { pageId: "p1", values: [{ key: "title", value: 'Case, "B"' }] },
    ]);
    expect(csv).toContain('"Case, ""B"""');
  });

  test("empty rows -> header only", () => {
    const csv = logbookEntriesToCsv(pagesById, []);
    expect(csv.split("\n").length).toBe(1);
  });
});

describe("logbook page grades", () => {
  test("grade whitelist is exactly A-F", () => {
    expect([...LOGBOOK_GRADES]).toEqual(["A", "B", "C", "D", "E", "F"]);
  });

  test("isValidLogbookGrade accepts A-F and rejects everything else", () => {
    for (const g of LOGBOOK_GRADES) expect(isValidLogbookGrade(g)).toBe(true);
    expect(isValidLogbookGrade("a")).toBe(false); // must be explicit uppercase grade
    expect(isValidLogbookGrade("G")).toBe(false);
    expect(isValidLogbookGrade("")).toBe(false);
    expect(isValidLogbookGrade(undefined)).toBe(false);
    expect(isValidLogbookGrade(4)).toBe(false);
  });
});

describe("isGradeAuthority", () => {
  test("top 3 (consultant, teacher, resident) + admin can grade; nobody else", () => {
    expect(isGradeAuthority("unitconsultant")).toBe(true);
    expect(isGradeAuthority("teacher")).toBe(true);
    expect(isGradeAuthority("unitresident")).toBe(true);
    expect(isGradeAuthority("admin")).toBe(true);
    expect(isGradeAuthority("student")).toBe(false);
    expect(isGradeAuthority("parent")).toBe(false);
    expect(isGradeAuthority("")).toBe(false);
    expect(isGradeAuthority(undefined)).toBe(false);
  });
});

describe("defaultPagesForDepartment", () => {
  test("seeds one editable page per existing activity category", () => {
    const pages = defaultPagesForDepartment();
    expect(pages.map((p) => p.activityType)).toEqual([
      "clerking",
      "ward_round",
      "clinic",
      "theatre",
      "call_duty",
      "other",
    ]);
    for (const p of pages) {
      expect(p.fields.length).toBeGreaterThan(0);
      expect(p.active).toBe(true);
    }
  });
});
