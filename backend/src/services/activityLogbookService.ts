import ActivityEntryModel from "../models/activityEntry";
import type { IActivityEntry, UmbrellaCategory } from "../models/activityEntry";
import HospitalStaffModel from "../models/hospitalStaff";
import type { IHospitalStaff } from "../models/hospitalStaff";
import HospitalUnitModel from "../models/hospitalUnit";
import type { IHospitalUnit } from "../models/hospitalUnit";
import RotationPlan from "../models/rotationPlan";
import mongoose from "mongoose";
import { resolveDepartmentFromLabels } from "../utils/departmentResolution";

export interface ActivitySubmissionPayload {
  student: string;
  rotation?: string;
  unit?: string;
  supervisor?: string;
  umbrellaCategory?: UmbrellaCategory;
  entryDate: Date | string;
  clinicsAttended?: boolean;
  wardRoundsAttended?: "NONE" | "RESIDENT_ROUND" | "CONSULTANT_ROUND" | "BOTH";
  callDutyCompleted?: boolean;
  surgicalMetrics?: {
    theatreDaysCount: number;
    casesObserved: string[];
    casesAssisted: string[];
  };
  medicalMetrics?: {
    proceduresWitnessedOrDone: string[];
  };
  notes?: string;
  // Categorisation (clinical logbook trend)
  category?: "clerking" | "theatre" | "clinic" | "ward_round" | "call_duty" | "other";
  categoryLabel?: string;
  title?: string;
  hours?: number;
  groupId?: string;
  groupLabel?: string;
  supervisorName?: string;
  department?: string; // department code (e.g. OBG) — overrides label resolution
  departmentName?: string; // department display name override
}

export class ActivityLogbookService {
  /**
   * Validates that a date falls on a weekday (Monday-Friday)
   */
  private isWeekday(date: Date): boolean {
    const day = date.getDay();
    return day !== 0 && day !== 6; // 0 = Sunday, 6 = Saturday
  }

  /**
   * Validates the umbrella-specific requirements for an activity entry
   */
  private validateUmbrellaRequirements(
    payload: ActivitySubmissionPayload
  ): { valid: boolean; error?: string } {
    // Custom procedure submissions (category set) carry their own
    // categorisation and do not need umbrella metric records.
    if (payload.category) return { valid: true };
    const umbrella = payload.umbrellaCategory ?? "OTHER";
    if (umbrella === "OTHER") return { valid: true };
    if (umbrella === "SURGERY") {
      if (!payload.surgicalMetrics) {
        return {
          valid: false,
          error: "Surgical category postings require theatre metrics (cases observed/assisted).",
        };
      }
      if (
        payload.surgicalMetrics.casesObserved.length === 0 &&
        payload.surgicalMetrics.casesAssisted.length === 0
      ) {
        return {
          valid: false,
          error:
            "At least one case observation or case assistance record is required for surgical postings.",
        };
      }
    } else if (umbrella === "MEDICINE") {
      if (!payload.medicalMetrics) {
        return {
          valid: false,
          error: "Medical category postings require procedure records.",
        };
      }
      if (payload.medicalMetrics.proceduresWitnessedOrDone.length === 0) {
        return {
          valid: false,
          error: "At least one procedure record is required for medical postings.",
        };
      }
    }

    return { valid: true };
  }

  /**
   * Submit a new activity entry for a student
   */
  async submitActivityEntry(
    payload: ActivitySubmissionPayload
  ): Promise<{ success: boolean; entryId?: string; error?: string }> {
    try {
      // Validate weekday constraint
      const entryDate = new Date(payload.entryDate);
      if (!this.isWeekday(entryDate)) {
        return {
          success: false,
          error:
            "Clinical activity entries can only be submitted for Monday through Friday.",
        };
      }

      // Validate umbrella requirements
      const umbrellaCheck = this.validateUmbrellaRequirements(payload);
      if (!umbrellaCheck.valid) {
        return { success: false, error: umbrellaCheck.error };
      }

      // Validate that student, rotation, and unit exist
      const student = await mongoose.connection.collection("users").findOne({
        _id: new mongoose.Types.ObjectId(payload.student),
      });
      if (!student) {
        return { success: false, error: "Student not found." };
      }

      const rotationId = payload.rotation;
      if (rotationId && mongoose.Types.ObjectId.isValid(String(rotationId))) {
        let rotationFound = null;
        try {
          rotationFound = await mongoose.connection.collection("clinical_rotations").findOne({
            _id: new mongoose.Types.ObjectId(String(rotationId)),
          });
        } catch (err) {
          // If the posted rotation value is not a valid clinical_rotations document, allow schedule-backed rotationIds for user UI flows.
          rotationFound = null;
        }

        if (!rotationFound) {
          const scheduleWindow = await RotationPlan.findOne({
            _id: new mongoose.Types.ObjectId(String(rotationId)),
          }).lean();

          if (!scheduleWindow) {
            return { success: false, error: "Clinical rotation not found." };
          }
        }
      }

      let unit: IHospitalUnit | null = null;
      if (payload.unit) {
        unit = await HospitalUnitModel.findById(payload.unit);
        if (!unit) {
          return { success: false, error: "Hospital unit not found." };
        }
      }

      // Create the activity entry
      const entry = await ActivityEntryModel.create({
        student: payload.student,
        rotation: payload.rotation ?? null,
        ...(payload.unit ? { unit: payload.unit } : {}),
        supervisor: payload.supervisor,
        umbrellaCategory: payload.umbrellaCategory ?? "OTHER",
        entryDate,
        clinicsAttended: payload.clinicsAttended ?? false,
        wardRoundsAttended: payload.wardRoundsAttended ?? "NONE",
        callDutyCompleted: payload.callDutyCompleted ?? false,
        surgicalMetrics: payload.surgicalMetrics,
        medicalMetrics: payload.medicalMetrics,
        notes: payload.notes,
        // Categorisation (clinical logbook trend)
        category: payload.category ?? "other",
        categoryLabel: payload.categoryLabel ?? "",
        title: payload.title ?? "",
        hours: payload.hours ?? 8,
        groupId: payload.groupId ?? "",
        groupLabel: payload.groupLabel ?? "",
        supervisorName: payload.supervisorName ?? "",
        source: "manual",
        approvalStatus: "pending",
      });

      return {
        success: true,
        entryId: entry._id.toString(),
      };
    } catch (error) {
      console.error("Error submitting activity entry:", error);
      return {
        success: false,
        error:
          error instanceof Error ? error.message : "Failed to submit activity entry.",
      };
    }
  }

  /**
   * Approve an activity entry (sign-off by staff)
   */
  async approveActivityEntry(
    entryId: string,
    staffId: string,
    role: "RESIDENT" | "CONSULTANT"
  ): Promise<{ success: boolean; error?: string }> {
    try {
      // Validate that the entry exists
      const entry = await ActivityEntryModel.findById(entryId);
      if (!entry) {
        return { success: false, error: "Activity entry not found." };
      }

      // Prevent double approval
      if (entry.approvalStatus === "approved") {
        return { success: false, error: "This entry has already been approved." };
      }

      // Validate that the staff member exists and has the required role
      const staff = await HospitalStaffModel.findById(staffId);
      if (!staff) {
        return { success: false, error: "Staff member not found." };
      }

      if (!staff.canApproveLogbooks) {
        return {
          success: false,
          error:
            "This staff member does not have permission to approve logbook entries.",
        };
      }

      // Validate that staff is assigned to the unit (if unit present)
      if (entry.unit) {
        if (
          !staff.assignedUnits.some(
            (unitId) => unitId.toString() === entry.unit?.toString()
          )
        ) {
          return {
            success: false,
            error:
              "This staff member is not assigned to the unit where this activity occurred.",
          };
        }
      }

      // Update the entry with approval
      entry.approvalStatus = "approved";
      entry.approvedBy = new mongoose.Types.ObjectId(staffId);
      entry.approvedByRole = role;
      entry.approvedAt = new Date();
      await entry.save();

      return { success: true };
    } catch (error) {
      console.error("Error approving activity entry:", error);
      return {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Failed to approve activity entry.",
      };
    }
  }

  /**
   * Reject an activity entry with reason
   */
  async rejectActivityEntry(
    entryId: string,
    staffId: string,
    rejectionReason: string
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const entry = await ActivityEntryModel.findById(entryId);
      if (!entry) {
        return { success: false, error: "Activity entry not found." };
      }

      if (entry.approvalStatus === "approved") {
        return {
          success: false,
          error: "Cannot reject an already-approved entry.",
        };
      }

      const staff = await HospitalStaffModel.findById(staffId);
      if (!staff) {
        return { success: false, error: "Staff member not found." };
      }

      entry.approvalStatus = "rejected";
      entry.rejectionReason = rejectionReason;
      entry.approvedBy = new mongoose.Types.ObjectId(staffId);
      entry.approvedAt = new Date();
      await entry.save();

      return { success: true };
    } catch (error) {
      console.error("Error rejecting activity entry:", error);
      return {
        success: false,
        error:
          error instanceof Error ? error.message : "Failed to reject activity entry.",
      };
    }
  }

  /**
   * Get pending activity entries for a staff member to review
   */
  async getPendingEntriesForStaff(
    staffId: string,
    limit = 20,
    skip = 0
  ): Promise<{ success: boolean; entries?: any[]; total?: number; error?: string }> {
    try {
      const staff = await HospitalStaffModel.findById(staffId);
      if (!staff) {
        return { success: false, error: "Staff member not found." };
      }

      const total = await ActivityEntryModel.countDocuments({
        unit: { $in: staff.assignedUnits },
        approvalStatus: "pending",
      });

      const entries = await ActivityEntryModel.find({
        unit: { $in: staff.assignedUnits },
        approvalStatus: "pending",
      })
        .populate("student", "name email")
        .populate("rotation", "rotationName rotationType")
        .populate("unit", "name department")
        .sort({ entryDate: -1 })
        .limit(limit)
        .skip(skip);

      return { success: true, entries, total };
    } catch (error) {
      console.error("Error fetching pending entries:", error);
      return {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Failed to fetch pending entries.",
      };
    }
  }

  /**
   * Get all approved entries for a student in a rotation
   */
  async getStudentRotationLogbook(
    studentId: string,
    rotationId?: string
  ): Promise<{ success: boolean; entries?: any[]; error?: string }> {
    try {
      const query: any = { student: studentId, approvalStatus: "approved" };
      if (rotationId) query.rotation = rotationId;

      const entries = await ActivityEntryModel.find(query)
        .populate("unit", "name department umbrellaCategory")
        .populate("approvedBy", "name designation")
        .sort({ entryDate: 1 });

      return { success: true, entries };
    } catch (error) {
      console.error("Error fetching logbook:", error);
      return {
        success: false,
        error:
          error instanceof Error ? error.message : "Failed to fetch logbook.",
      };
    }
  }

  /**
   * Get all entries for a student (any approval status), optionally filtered by rotation
   */
  async getStudentLogbookAll(
    studentId: string,
    rotationId?: string,
    department?: string
  ): Promise<{ success: boolean; entries?: any[]; error?: string }> {
    try {
      const query: any = { student: studentId };
      if (rotationId) query.rotation = rotationId;
      if (department) {
        const escaped = String(department).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        query.department = { $regex: "^" + escaped + "$", $options: "i" };
      }

      const entries = await ActivityEntryModel.find(query)
        .populate("unit", "name department umbrellaCategory")
        .populate("approvedBy", "name designation")
        .sort({ entryDate: 1 });

      return { success: true, entries };
    } catch (error) {
      console.error("Error fetching student logbook (all statuses):", error);
      return {
        success: false,
        error: error instanceof Error ? error.message : "Failed to fetch logbook.",
      };
    }
  }

  /**
   * Per-department logbook summary for a student (PR B2).
   * Groups ALL entries (any status) by the department stamped on the entry;
   * entries without a department fall under "Unassigned".
   */
  async getStudentLogbookByDepartment(
    studentId: string
  ): Promise<{ success: boolean; departments?: any[]; error?: string }> {
    try {
      const entries = await ActivityEntryModel.find({ student: studentId })
        .populate("unit", "name department code")
        .sort({ entryDate: 1 })
        .lean();

      const buckets = new Map<string, any>();
      for (const entry of (entries ?? []) as any[]) {
        const key = String(entry.department || "UNASSIGNED").toUpperCase();
        if (!buckets.has(key)) {
          buckets.set(key, {
            department: key === "UNASSIGNED" ? "" : key,
            departmentName: key === "UNASSIGNED" ? "Unassigned" : String(entry.departmentName || ""),
            counts: { total: 0, approved: 0, pending: 0, rejected: 0 },
            hours: 0,
          });
        }
        const bucket = buckets.get(key);
        bucket.counts.total += 1;
        const status = String(entry.approvalStatus || "pending");
        if (bucket.counts[status] !== undefined) bucket.counts[status] += 1;
        bucket.hours += Number(entry.hours || 0);
        if (bucket.departmentName === "Unassigned" && entry.unit && entry.unit.department) {
          bucket.departmentName = String(entry.unit.department);
        }
      }

      const departments = Array.from(buckets.values()).map((b) => ({
        ...b,
        hours: Math.round(b.hours * 10) / 10,
      }));
      return { success: true, departments };
    } catch (error) {
      console.error("Error fetching per-department logbook:", error);
      return {
        success: false,
        error: error instanceof Error ? error.message : "Failed to fetch per-department logbook.",
      };
    }
  }

  /**
   * Auto-sign logbook entries from a completed clinical attendance session.
   *
   * Rounds, theatre and clinics are signed based on the attendance schedule
   * for the day: when the student's team attendance is recorded present/late
   * for a session, a logbook entry is saved for that category with the date,
   * the student's team and the supervisor's name — already signed (approved).
   */
  async recordAttendanceLogbookEntries(session: {
    _id: any;
    activityType: string;
    title: string;
    date: Date | string;
    duration?: number | null;
    supervisor?: any;
    supervisorName?: string;
    supervisorGroupId?: string | null;
    supervisorGroupLabel?: string;
    department?: string; // ClinicalAttendance department (free text)
    unitLabel?: string; // ClinicalAttendance unit label (may embed unit code)
    clinicalRotation?: any;
    academicYear?: any;
    attendees: Array<{ student: any; status: string }>;
  }): Promise<{ success: boolean; created?: number; error?: string }> {
    try {
      const CATEGORY_BY_ACTIVITY: Record<string, string> = {
        ward_round: "ward_round",
        clinic: "clinic",
        theatre: "theatre",
        call_duty: "call_duty",
        procedure: "other",
        practical: "other",
        simulation: "other",
      };
      const category = CATEGORY_BY_ACTIVITY[session.activityType] ?? "other";
      const categoryLabel = String(session.activityType ?? "")
        .replace(/_/g, " ")
        .replace(/\b\w/g, (c) => c.toUpperCase());
      const hours = session.duration
        ? Math.max(1, Math.round((Number(session.duration) / 60) * 10) / 10)
        : 8;
      const signedAt = new Date();
      const supervisorName =
        session.supervisorName ||
        (typeof session.supervisor === "object" ? String(session.supervisor?.name ?? "") : "");
      const departmentResolved = resolveDepartmentFromLabels(
        session.department,
        session.supervisorGroupLabel,
        session.unitLabel
      );

      const presentAttendees = (session.attendees ?? []).filter((attendee) =>
        ["present", "late"].includes(String(attendee.status ?? ""))
      );

      let created = 0;
      for (const attendee of presentAttendees) {
        const studentId = String(
          typeof attendee.student === "object" ? attendee.student?._id : attendee.student
        );
        if (!studentId) continue;

        // Idempotent: one auto logbook entry per student per session.
        const existing = await ActivityEntryModel.findOne({
          clinicalSessionId: session._id,
          student: studentId,
        }).lean();
        if (existing) continue;

        await ActivityEntryModel.create({
          student: studentId,
          rotation: session.clinicalRotation ?? null,
          umbrellaCategory: "OTHER",
          entryDate: new Date(session.date),
          category,
          categoryLabel,
          title: session.title || categoryLabel,
          hours,
          groupId: session.supervisorGroupId ? String(session.supervisorGroupId) : "",
          groupLabel: session.supervisorGroupLabel || "",
          department: departmentResolved?.code ?? "",
          departmentName: departmentResolved?.name ?? "",
          supervisorName,
          source: "clinical_attendance",
          clinicalSessionId: session._id,
          autoSigned: true,
          approvalStatus: "approved",
          approvedAt: signedAt,
        });
        created += 1;
      }

      return { success: true, created };
    } catch (error) {
      console.error("Error recording attendance logbook entries:", error);
      return {
        success: false,
        error: error instanceof Error ? error.message : "Failed to record logbook entries.",
      };
    }
  }
  /**
   * Pre-B2 backfill: old entries predate per-department stamping and show under
   * "Unassigned". For every entry with no department, derive
   * department/departmentName/groupLabel/supervisorName from (in order):
   *   1. the student's RotationPlan timeline window covering entryDate;
   *   2. the linked clinical attendance session (supervisor / group label);
   *   3. the entry's unit (name-based department resolution).
   * Existing non-empty stamps are never overwritten (only empty department
   * entries are considered).
   */
  async backfillDepartmentStamps(): Promise<{
    success: boolean;
    scanned?: number;
    updated?: number;
    stillUnassigned?: number;
    byMethod?: Record<string, number>;
    error?: string;
  }> {
    try {
      const entries: any[] = await ActivityEntryModel.find({
        $or: [{ department: "" }, { department: null }, { department: { $exists: false } }],
      })
        .populate("unit", "name department")
        .lean();
      const plansByStudent = new Map<string, any[]>();
      const byMethod: Record<string, number> = { rotation_plan: 0, clinical_session: 0, unit: 0 };
      let updated = 0;
      for (const entry of entries) {
        const studentId = String(entry.student?._id ?? entry.student);
        const entryDate = entry.entryDate ? new Date(entry.entryDate) : null;
        let set: Record<string, string> = {};
        let method = "";
        if (entryDate) {
          let plans = plansByStudent.get(studentId);
          if (!plans) {
            plans = await RotationPlan.find({ "meta.timeline.studentIds": studentId })
              .sort({ createdAt: -1 })
              .lean();
            plansByStudent.set(studentId, plans);
          }
          for (const plan of plans ?? []) {
            const windows: any[] = plan?.meta?.timeline ?? [];
            const win = windows.find((w) => {
              const start = w.startDate ? new Date(w.startDate) : null;
              const end = w.endDate ? new Date(w.endDate) : null;
              const ids = (w.studentIds ?? []).map((s: any) => String(s));
              if (!start || !end || ids.indexOf(studentId) < 0) return false;
              return entryDate >= start && entryDate <= end;
            });
            if (!win) continue;
            const resolved = resolveDepartmentFromLabels(
              win.departmentCode,
              win.departmentName,
              win.departmentGroupLabel,
              win.unitGroupLabel
            );
            if (!resolved) continue;
            set = {
              department: resolved.code,
              departmentName: win.departmentName || resolved.name,
              groupLabel: win.unitGroupLabel || win.departmentGroupLabel || "",
              supervisorName: win.supervisorName || win.departmentSupervisorName || "",
            };
            method = "rotation_plan";
            break;
          }
        }
        if (!method && entry.clinicalSessionId) {
          const session: any = await mongoose
            .model("ClinicalAttendance")
            .findById(entry.clinicalSessionId)
            .select("supervisorName supervisorGroupLabel department")
            .lean()
            .catch(() => null);
          if (session) {
            const resolved = resolveDepartmentFromLabels(session.department, session.supervisorGroupLabel);
            const supervisorName = String(session.supervisorName || "");
            const groupLabel = String(session.supervisorGroupLabel || "");
            if (resolved || supervisorName || groupLabel) {
              set = {
                ...(resolved ? { department: resolved.code, departmentName: resolved.name } : {}),
                ...(groupLabel ? { groupLabel } : {}),
                ...(supervisorName ? { supervisorName } : {}),
              };
              method = "clinical_session";
            }
          }
        }
        if (!method && entry.unit) {
          const unit: any = entry.unit;
          const label = unit.department || unit.name || "";
          const resolved = resolveDepartmentFromLabels(label, unit.name);
          if (resolved) {
            set = { department: resolved.code, departmentName: unit.department || resolved.name };
            method = "unit";
          }
        }
        if (method && Object.keys(set).length > 0) {
          await ActivityEntryModel.updateOne({ _id: entry._id }, { $set: set });
          byMethod[method] = (byMethod[method] ?? 0) + 1;
          updated += 1;
        }
      }
      return {
        success: true,
        scanned: entries.length,
        updated,
        stillUnassigned: entries.length - updated,
        byMethod,
      };
    } catch (error) {
      console.error("Error backfilling activity entry stamps:", error);
      return {
        success: false,
        error: error instanceof Error ? error.message : "Failed to backfill logbook stamps.",
      };
    }
  }
}

export default new ActivityLogbookService();
