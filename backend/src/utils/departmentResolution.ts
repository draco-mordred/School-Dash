// PR B2 — per-department logbooks: resolve a department (code + display name)
// from free-text labels so logbook entries can be stamped with a department
// no matter where the label came from (session department name, unit code
// like "OBG01", group label like "Antenatal Clinic (OBG01)", or a payload
// override). Pure functions only — unit tested in tests/departmentResolution.spec.ts.
import { DEPARTMENTS_METADATA } from "../constants/departments";

export interface ResolvedDepartment {
  code: string;
  name: string;
}

const DEPARTMENT_ENTRIES: Array<{ code: string; name: string }> = Object.entries(
  DEPARTMENTS_METADATA
).map(([enumName, meta]) => ({
  code: String(meta.code).toUpperCase(),
  name: String(enumName),
}));

const CODE_BY_CODE = new Map<string, { code: string; name: string }>(
  DEPARTMENT_ENTRIES.map((e) => [e.code, e])
);

const normalize = (value: string): string =>
  String(value || "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

export function resolveDepartmentFromLabels(
  ...labels: Array<string | undefined | null>
): ResolvedDepartment | null {
  for (const label of labels) {
    if (!label) continue;
    const text = String(label).trim();
    if (!text) continue;

    // 1) Direct code match ("OBG", "obg")
    const direct = CODE_BY_CODE.get(text.toUpperCase());
    if (direct) return { ...direct };

    // 2) Embedded unit/group code: "(OBG01)" or bare "OBG01"
    const codeMatch =
      text.match(/\(([A-Za-z]{3})\d/) || text.match(/\b([A-Z]{3})\d\b/);
    if (codeMatch) {
      const byCode = CODE_BY_CODE.get(codeMatch[1].toUpperCase());
      if (byCode) return { ...byCode };
    }

    // 3) Name match (exact normalized, or containment both ways)
    const norm = normalize(text);
    for (const entry of DEPARTMENT_ENTRIES) {
      const entryNorm = normalize(entry.name);
      if (norm === entryNorm) return { ...entry };
    }
    for (const entry of DEPARTMENT_ENTRIES) {
      const entryNorm = normalize(entry.name);
      if (entryNorm.length >= 4 && (norm.includes(entryNorm) || entryNorm.includes(norm))) {
        return { ...entry };
      }
    }
  }
  return null;
}

export function resolveDepartmentFromUnitCode(unitCode: string): ResolvedDepartment | null {
  const prefix = String(unitCode || "").toUpperCase().slice(0, 3);
  return CODE_BY_CODE.get(prefix) ? { ...(CODE_BY_CODE.get(prefix) as { code: string; name: string }) } : null;
}
