// PR B3 — per-department logbook service: template CRUD (editable pages),
// student page-fill entries, per-activity signing, overview + CSV export.
import mongoose from "mongoose";
import LogbookTemplateModel, {
  type ILogbookPage,
} from "../models/departmentLogbookTemplate";
import DepartmentLogbookEntryModel from "../models/departmentLogbookEntry";
import { resolveDepartmentFromLabels, resolveDepartmentFromUnitCode } from "../utils/departmentResolution";
import {
  decideLogbookSigner,
  isGradeAuthority,
  isValidLogbookGrade,
  defaultPagesForDepartment,
  logbookEntriesToCsv,
  validateEntryValues,
} from "../utils/departmentLogbookShared";

const STAFF_POPULATE_FIELDS = "name role";
const normalizeDept = (value: string): string => String(value || "").trim().toUpperCase();

function pageToSummary(page: ILogbookPage) {
  return {
    _id: String(page._id ?? ""),
    title: page.title,
    activityType: page.activityType,
    description: page.description ?? "",
    fields: page.fields ?? [],
    requiredCount: page.requiredCount ?? 0,
    order: page.order ?? 0,
    active: page.active !== false,
  };
}

export class DepartmentLogbookService {
  resolveDepartment(label: string) {
    return (
      resolveDepartmentFromLabels(label) ??
      resolveDepartmentFromUnitCode(String(label || ""))
    );
  }

  async ensureTemplate(departmentLabel: string, actorId?: string) {
    const resolved = this.resolveDepartment(departmentLabel);
    if (!resolved) {
      return { success: false as const, error: "Could not resolve a known department from that label." };
    }
    const existing = await LogbookTemplateModel.findOne({ department: resolved.code });
    if (existing) return { success: true as const, template: existing, created: false };
    const created = await LogbookTemplateModel.create({
      department: resolved.code,
      departmentName: resolved.name,
      title: resolved.name + " Logbook",
      description: "Department logbook — pages represent activity collection blocks.",
      pages: defaultPagesForDepartment(),
      createdBy: actorId ?? undefined,
      updatedBy: actorId ?? undefined,
    });
    return { success: true as const, template: created, created: true };
  }

  async listTemplates() {
    const templates = await LogbookTemplateModel.find()
      .populate("overallAssessments.student", "name")
      .sort({ department: 1 })
      .lean();
    return { success: true as const, templates };
  }

  async getTemplateByDepartment(departmentLabel: string) {
    const resolved = this.resolveDepartment(departmentLabel);
    if (!resolved) return { success: false as const, error: "Unknown department." };
    const template = await LogbookTemplateModel.findOne({ department: resolved.code }).lean();
    return { success: true as const, template };
  }

  private assertAdmin(role?: string) {
    return String(role || "").toLowerCase() === "admin";
  }

  private assertStaff(role?: string) {
    return ["unitconsultant", "unitresident", "teacher", "admin"].includes(String(role || "").toLowerCase());
  }

  async createTemplate(payload: any, actor: { _id?: string; role?: string }) {
    if (!this.assertAdmin(actor.role)) {
      return { success: false as const, error: "Only admins can create department logbooks." };
    }
    const resolved = this.resolveDepartment(String(payload?.department || ""));
    if (!resolved) return { success: false as const, error: "Unknown department." };
    const dup = await LogbookTemplateModel.findOne({ department: resolved.code }).lean();
    if (dup) return { success: false as const, error: "A logbook already exists for " + resolved.name + "." };
    const created = await LogbookTemplateModel.create({
      department: resolved.code,
      departmentName: payload.departmentName || resolved.name,
      title: payload.title || resolved.name + " Logbook",
      description: payload.description ?? "",
      pages: Array.isArray(payload.pages) && payload.pages.length ? payload.pages : defaultPagesForDepartment(),
      createdBy: actor._id,
      updatedBy: actor._id,
    });
    return { success: true as const, template: created };
  }

  async updateTemplate(templateId: string, payload: any, actor: { _id?: string; role?: string }) {
    if (!this.assertAdmin(actor.role)) {
      return { success: false as const, error: "Only admins can edit an entire department logbook." };
    }
    if (!mongoose.Types.ObjectId.isValid(String(templateId))) {
      return { success: false as const, error: "Invalid logbook id." };
    }
    const update: any = { updatedBy: actor._id };
    if (payload.title !== undefined) update.title = String(payload.title);
    if (payload.description !== undefined) update.description = String(payload.description);
    if (payload.departmentName !== undefined) update.departmentName = String(payload.departmentName);
    if (Array.isArray(payload.pages)) update.pages = payload.pages;
    const updated = await LogbookTemplateModel.findByIdAndUpdate(templateId, update, { new: true });
    if (!updated) return { success: false as const, error: "Logbook not found." };
    return { success: true as const, template: updated };
  }

  async deleteTemplate(templateId: string, actor: { role?: string }) {
    if (!this.assertAdmin(actor.role)) {
      return { success: false as const, error: "Only admins can delete a department logbook." };
    }
    const deleted = await LogbookTemplateModel.findByIdAndDelete(templateId);
    if (!deleted) return { success: false as const, error: "Logbook not found." };
    await DepartmentLogbookEntryModel.deleteMany({ template: templateId });
    return { success: true as const };
  }

  async addPage(templateId: string, page: any, actor: { _id?: string; role?: string }) {
    if (!this.assertStaff(actor.role)) {
      return { success: false as const, error: "Only staff or admins can add logbook pages." };
    }
    if (!mongoose.Types.ObjectId.isValid(String(templateId))) {
      return { success: false as const, error: "Invalid logbook id." };
    }
    if (!page || !String(page.title || "").trim() || !String(page.activityType || "").trim()) {
      return { success: false as const, error: "Page needs at least a title and an activity type." };
    }
    const template = await LogbookTemplateModel.findById(templateId);
    if (!template) return { success: false as const, error: "Logbook not found." };
    const order = (template.pages || []).reduce((max, p) => Math.max(max, Number(p.order ?? 0)), 0) + 1;
    template.pages.push({
      title: String(page.title),
      activityType: String(page.activityType),
      description: String(page.description ?? ""),
      fields: Array.isArray(page.fields) ? page.fields : [],
      requiredCount: Number(page.requiredCount ?? 0),
      order,
      active: page.active !== false,
    } as ILogbookPage);
    template.updatedBy = actor._id as any;
    await template.save();
    return { success: true as const, template };
  }

  async updatePage(templateId: string, pageId: string, patch: any, actor: { _id?: string; role?: string }) {
    if (!this.assertStaff(actor.role)) {
      return { success: false as const, error: "Only staff or admins can edit logbook pages." };
    }
    const template = await LogbookTemplateModel.findById(templateId);
    if (!template) return { success: false as const, error: "Logbook not found." };
    const page = (template.pages || []).find((p) => String(p._id) === String(pageId));
    if (!page) return { success: false as const, error: "Page not found." };
    if (patch.title !== undefined) page.title = String(patch.title);
    if (patch.activityType !== undefined) page.activityType = String(patch.activityType);
    if (patch.description !== undefined) page.description = String(patch.description);
    if (Array.isArray(patch.fields)) page.fields = patch.fields;
    if (patch.requiredCount !== undefined) page.requiredCount = Number(patch.requiredCount);
    if (patch.order !== undefined) page.order = Number(patch.order);
    if (patch.active !== undefined) page.active = !!patch.active;
    template.updatedBy = actor._id as any;
    await template.save();
    return { success: true as const, template };
  }

  async deletePage(templateId: string, pageId: string, actor: { role?: string }) {
    if (!this.assertStaff(actor.role)) {
      return { success: false as const, error: "Only staff or admins can delete logbook pages." };
    }
    const template = await LogbookTemplateModel.findById(templateId);
    if (!template) return { success: false as const, error: "Logbook not found." };
    const before = template.pages.length;
    template.pages = template.pages.filter((p) => String(p._id) !== String(pageId));
    if (template.pages.length === before) return { success: false as const, error: "Page not found." };
    template.updatedBy = actor._id as any;
    await template.save();
    return { success: true as const, template };
  }

  async submitPageEntry(payload: any, actor: { _id?: string; role?: string }) {
    const role = String(actor.role || "").toLowerCase();
    let studentId = String(payload?.studentId || "");
    if (role === "student") {
      studentId = String(actor._id || "");
      if (payload?.studentId && String(payload.studentId) !== studentId) {
        return { success: false as const, error: "Students can only fill their own logbook." };
      }
    } else if (!this.assertStaff(role)) {
      return { success: false as const, error: "Unauthorized." };
    }
    if (!studentId) return { success: false as const, error: "Student is required." };
    const template = await LogbookTemplateModel.findById(String(payload?.templateId || ""));
    if (!template) return { success: false as const, error: "Logbook not found." };
    const page = (template.pages || []).find((p) => String(p._id) === String(payload?.pageId || ""));
    if (!page) return { success: false as const, error: "Page not found in this logbook." };
    if (page.active === false) return { success: false as const, error: "This page is not active." };

    const check = validateEntryValues(page.fields ?? [], payload?.values);
    if (!check.ok) {
      return { success: false as const, error: "Missing required fields: " + check.missing.join(", ") };
    }
    const entryDate = payload?.entryDate ? new Date(payload.entryDate) : new Date();
    if (isNaN(entryDate.getTime())) return { success: false as const, error: "Invalid entry date." };

    const created = await DepartmentLogbookEntryModel.create({
      student: studentId,
      department: template.department,
      departmentName: template.departmentName,
      template: template._id,
      pageId: page._id,
      pageTitle: page.title,
      activityType: page.activityType,
      values: check.normalized,
      entryDate,
      status: "pending",
      source: payload?.source === "clinical_attendance" ? "clinical_attendance" : "manual",
      clinicalSessionId: payload?.clinicalSessionId ?? undefined,
      notes: String(payload?.notes ?? ""),
    });
    return { success: true as const, entry: created };
  }

  async listStudentEntries(studentId: string, filters: { department?: string; status?: string } = {}) {
    const query: any = { student: studentId };
    if (filters.department) query.department = normalizeDept(filters.department);
    if (filters.status && ["pending", "approved", "rejected"].includes(filters.status)) {
      query.status = filters.status;
    }
    const entries = await DepartmentLogbookEntryModel.find(query).sort({ entryDate: -1 }).lean();
    return { success: true as const, entries };
  }

  async getStudentOverview(studentId: string) {
    const templates = await LogbookTemplateModel.find().sort({ department: 1 }).lean();
    const entries = await DepartmentLogbookEntryModel.find({ student: studentId }).lean();
    const logbooks = templates.map((t: any) => {
      const deptEntries = entries.filter((e: any) => String(e.department) === String(t.department));
      const pages = (t.pages || [])
        .slice()
        .sort((a: any, b: any) => Number(a.order ?? 0) - Number(b.order ?? 0))
        .map((p: any) => {
          const pageEntries = deptEntries.filter((e: any) => String(e.pageId) === String(p._id));
          return {
            ...pageToSummary(p),
            filled: pageEntries.length,
            approved: pageEntries.filter((e: any) => e.status === "approved").length,
            pending: pageEntries.filter((e: any) => e.status === "pending").length,
            rejected: pageEntries.filter((e: any) => e.status === "rejected").length,
            grades: pageEntries
              .filter((e: any) => e.status === "approved" && e.signature?.grade)
              .map((e: any) => ({
                entryId: String(e._id),
                grade: e.signature.grade,
                signedAt: e.signature.signedAt,
                signedByName: e.signature.signedByName ?? "",
                note: e.signature.note ?? "",
              })),
          };
        });
      const oa = ((t.overallAssessments || []) as any[]).find(
        (o) => String(o.student?._id ?? o.student) === String(studentId)
      );
      return {
        _id: String(t._id),
        department: t.department,
        departmentName: t.departmentName,
        title: t.title,
        description: t.description,
        overall: oa
          ? { grade: oa.grade, comment: oa.comment || "", gradedByName: oa.gradedByName || "", gradedAt: oa.gradedAt || null }
          : null,
        totalPages: pages.filter((p: any) => p.active).length,
        totals: {
          filled: deptEntries.length,
          approved: deptEntries.filter((e: any) => e.status === "approved").length,
          pending: deptEntries.filter((e: any) => e.status === "pending").length,
          rejected: deptEntries.filter((e: any) => e.status === "rejected").length,
        },
        pages,
      };
    });
    return { success: true as const, logbooks };
  }

  async listPendingForStaff(actor: { _id?: string; role?: string }) {
    const pending = await DepartmentLogbookEntryModel.find({ status: "pending" })
      .populate("student", STAFF_POPULATE_FIELDS)
      .sort({ entryDate: -1 })
      .lean();
    return { success: true as const, entries: pending };
  }

  async signEntry(entryId: string, actor: { _id?: string; role?: string; name?: string }, note?: string, grade?: string) {
    if (!isGradeAuthority(actor.role)) {
      return { success: false as const, error: "Only the department consultant, teacher, or resident (or an admin) can grade logbook activities." };
    }
    if (!mongoose.Types.ObjectId.isValid(String(entryId))) {
      return { success: false as const, error: "Invalid entry id." };
    }
    const entry = await DepartmentLogbookEntryModel.findById(entryId);
    if (!entry) return { success: false as const, error: "Entry not found." };
    if (entry.status === "approved") return { success: false as const, error: "Activity already signed." };
    if (!isValidLogbookGrade(grade)) {
      return { success: false as const, error: "A page grade from A to F is required to sign." };
    }
    const decision = decideLogbookSigner({
      signerRole: actor.role,
      signerId: actor._id,
      entryDepartment: entry.department,
    });
    if (!decision.allowed) return { success: false as const, error: decision.reason };
    entry.status = "approved";
    entry.signature = {
      signedBy: actor._id as any,
      signedByName: String(actor.name ?? ""),
      signedByRole: String(actor.role ?? ""),
      signedAt: new Date(),
      note: String(note ?? ""),
      grade,
    };
    entry.rejectionReason = "";
    await entry.save();
    return { success: true as const, entry };
  }

  async rejectEntry(entryId: string, actor: { _id?: string; role?: string }, reason: string) {
    if (!this.assertStaff(actor.role)) {
      return { success: false as const, error: "Only clinical/teaching staff or admins can reject logbook activities." };
    }
    const entry = await DepartmentLogbookEntryModel.findById(entryId);
    if (!entry) return { success: false as const, error: "Entry not found." };
    if (!String(reason || "").trim()) return { success: false as const, error: "A rejection reason is required." };
    entry.status = "rejected";
    entry.rejectionReason = String(reason);
    entry.signature = undefined;
    await entry.save();
    return { success: true as const, entry };
  }

  /**
   * Overall logbook grade for a student in one department logbook (the final
   * page of the book). Staff/admin only; re-grading overwrites the previous
   * overall grade.
   */
  async setOverallGrade(
    templateId: string,
    studentId: string,
    payload: { grade?: string; comment?: string },
    actor: { _id?: string; role?: string; name?: string }
  ) {
    if (!isGradeAuthority(actor.role)) {
      return { success: false as const, error: "Only the department consultant, teacher, or resident (or an admin) can grade a logbook." };
    }
    if (!mongoose.Types.ObjectId.isValid(String(templateId)) || !mongoose.Types.ObjectId.isValid(String(studentId))) {
      return { success: false as const, error: "Invalid logbook or student id." };
    }
    if (!isValidLogbookGrade(payload?.grade)) {
      return { success: false as const, error: "An overall grade from A to F is required." };
    }
    const template = await LogbookTemplateModel.findById(templateId);
    if (!template) return { success: false as const, error: "Logbook not found." };
    template.overallAssessments = (template.overallAssessments || []).filter(
      (o: any) => String(o.student) !== String(studentId)
    ) as any;
    template.overallAssessments.push({
      student: new mongoose.Types.ObjectId(String(studentId)),
      grade: payload.grade as any,
      comment: String(payload?.comment ?? ""),
      gradedBy: actor._id as any,
      gradedByName: String(actor.name ?? ""),
      gradedAt: new Date(),
    } as any);
    template.updatedBy = actor._id as any;
    await template.save();
    return { success: true as const, template };
  }

  async exportCsv(args: { studentId?: string; department?: string }, actor: { _id?: string; role?: string }) {
    const role = String(actor.role || "").toLowerCase();
    let studentId = args.studentId ? String(args.studentId) : "";
    if (role === "student") {
      studentId = String(actor._id || "");
      if (args.studentId && String(args.studentId) !== studentId) {
        return { success: false as const, error: "Students can only export their own logbook." };
      }
    } else if (!this.assertStaff(role)) {
      return { success: false as const, error: "Unauthorized." };
    }
    const query: any = {};
    if (studentId) query.student = studentId;
    if (args.department) query.department = normalizeDept(args.department);
    const entries = await DepartmentLogbookEntryModel.find(query)
      .populate("student", STAFF_POPULATE_FIELDS)
      .sort({ department: 1, entryDate: 1 })
      .lean();
    const templates = await LogbookTemplateModel.find().lean();
    const pagesById = new Map<string, { title: string; activityType: string; fields: any[] }>();
    for (const t of templates as any[]) {
      for (const p of t.pages || []) {
        pagesById.set(String(p._id), { title: p.title, activityType: p.activityType, fields: p.fields ?? [] });
      }
    }
    const rows = (entries as any[]).map((e: any) => ({
      department: e.department,
      departmentName: e.departmentName,
      pageId: String(e.pageId ?? ""),
      pageTitle: e.pageTitle,
      activityType: e.activityType,
      entryDate: e.entryDate,
      studentName: (e.student as any)?.name ?? "",
      status: e.status,
      signedByName: e.signature?.signedByName ?? "",
      signedAt: e.signature?.signedAt,
      grade: e.signature?.grade ?? "",
      rejectionReason: e.rejectionReason,
      values: e.values ?? [],
    }));
    const csv = logbookEntriesToCsv(pagesById, rows);
    const parts = ["department-logbook"];
    if (args.department) parts.push(normalizeDept(args.department));
    if (studentId) parts.push(String(studentId));
    return { success: true as const, filename: parts.join("-") + ".csv", csv };
  }
}

export default new DepartmentLogbookService();
