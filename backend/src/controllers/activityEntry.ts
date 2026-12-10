// import { type Request, type Response } from "express";
import type { Request, Response } from "express";
import activityLogbookService from "../services/activityLogbookService";
import ActivityEntryModel from "../models/activityEntry";
import mongoose from "mongoose";

/**
 * POST /activity-entries
 * Submit a new clinical activity entry
 */
export const createActivityEntry = async (req: Request, res: Response) => {
  try {
    const { student, rotation, unit, umbrellaCategory, entryDate, clinicsAttended, wardRoundsAttended, callDutyCompleted, surgicalMetrics, medicalMetrics, notes, category, categoryLabel, title, hours, groupId, groupLabel, supervisorName } = req.body;

    // Extract student ID from JWT if not provided
    const studentId = student || (req as any).user?._id;
    if (!studentId) {
      return res.status(400).json({ error: "Student ID is required." });
    }

    const result = await activityLogbookService.submitActivityEntry({
      student: studentId,
      rotation,
      unit,
      umbrellaCategory,
      entryDate,
      clinicsAttended,
      wardRoundsAttended,
      callDutyCompleted,
      surgicalMetrics,
      medicalMetrics,
      notes,
      category,
      categoryLabel,
      title,
      hours,
      groupId,
      groupLabel,
      supervisorName,
    });

    if (!result.success) {
      return res.status(400).json({ error: result.error });
    }

    return res.status(201).json({ message: "Activity entry submitted successfully.", entryId: result.entryId });
  } catch (error) {
    console.error("Error creating activity entry:", error);
    return res.status(500).json({ error: "Failed to create activity entry." });
  }
};

/**
 * GET /activity-entries/pending
 * Get pending entries for the authenticated staff member
 */
export const getPendingEntries = async (req: Request, res: Response) => {
  try {
    const staffId = (req as any).user?._id;
    if (!staffId) {
      return res.status(401).json({ error: "Unauthorized." });
    }

    const limit = Math.min(parseInt(req.query.limit as string) || 20, 100);
    const skip = parseInt(req.query.skip as string) || 0;

    const result = await activityLogbookService.getPendingEntriesForStaff(staffId, limit, skip);
    if (!result.success) {
      return res.status(400).json({ error: result.error });
    }

    return res.status(200).json({ entries: result.entries, total: result.total });
  } catch (error) {
    console.error("Error fetching pending entries:", error);
    return res.status(500).json({ error: "Failed to fetch pending entries." });
  }
};

/**
 * GET /activity-entries/logbook/:studentId/:rotationId
 * Get all approved entries for a student's rotation
 */
export const getStudentLogbook = async (req: Request, res: Response) => {
  try {
    const { studentId, rotationId } = (req as any).params;

    const result = await activityLogbookService.getStudentRotationLogbook(studentId, rotationId);
    if (!result.success) {
      return res.status(400).json({ error: result.error });
    }

    return res.status(200).json({ entries: result.entries });
  } catch (error) {
    console.error("Error fetching logbook:", error);
    return res.status(500).json({ error: "Failed to fetch logbook." });
  }
};

  /**
   * GET /activity-entries/student/:studentId or /activity-entries/student/:studentId/:rotationId
   * Get all entries (any status) for a student, optionally filtered by rotation
   */
  export const getStudentLogbookAll = async (req: Request, res: Response) => {
    try {
      const { studentId, rotationId } = (req as any).params;

      const departmentQuery = (req as any).query?.department;
      const result = await activityLogbookService.getStudentLogbookAll(
        studentId,
        rotationId,
        typeof departmentQuery === "string" && departmentQuery ? departmentQuery : undefined
      );
      if (!result.success) {
        return res.status(400).json({ error: result.error });
      }

      return res.status(200).json({ entries: result.entries });
    } catch (error) {
      console.error("Error fetching student logbook (all statuses):", error);
      return res.status(500).json({ error: "Failed to fetch logbook." });
    }
  };

/**
 * GET /activity-entries/student/:studentId/by-department
 * Per-department logbook summary for a student (self or staff).
 */
export const getStudentLogbookByDepartment = async (req: Request, res: Response) => {
  try {
    const { studentId } = (req as any).params;
    const user = (req as any).user;
    if (!user) {
      return res.status(401).json({ error: "Unauthorized." });
    }
    if (user.role === "student" && String(user._id) !== String(studentId)) {
      return res.status(403).json({ error: "Students can only view their own logbook." });
    }
    const result = await activityLogbookService.getStudentLogbookByDepartment(studentId);
    if (!result.success) {
      return res.status(400).json({ error: result.error });
    }
    return res.status(200).json({ departments: result.departments });
  } catch (error) {
    console.error("Error fetching per-department logbook:", error);
    return res.status(500).json({ error: "Failed to fetch per-department logbook." });
  }
};

/**
 * POST /activity-entries/:entryId/approve
 * Approve an activity entry (staff sign-off)
 */
export const approveActivityEntry = async (req: Request, res: Response) => {
  try {
    const { entryId } = (req as any).params;
    const staffId = (req as any).user?._id;
    const userRole = (req as any).user?.role;

    if (!staffId) {
      return res.status(401).json({ error: "Unauthorized." });
    }

    if (userRole !== "unitconsultant" && userRole !== "unitresident") {
      return res.status(403).json({ error: "Only clinical staff can approve entries." });
    }

    const approverRole = userRole === "unitconsultant" ? "CONSULTANT" : "RESIDENT";

    const result = await activityLogbookService.approveActivityEntry(entryId, staffId, approverRole);
    if (!result.success) {
      return res.status(400).json({ error: result.error });
    }

    return res.status(200).json({ message: "Activity entry approved successfully." });
  } catch (error) {
    console.error("Error approving activity entry:", error);
    return res.status(500).json({ error: "Failed to approve activity entry." });
  }
};

/**
 * POST /activity-entries/:entryId/reject
 * Reject an activity entry with reason
 */
export const rejectActivityEntry = async (req: Request, res: Response) => {
  try {
    const { entryId } = (req as any).params;
    const { rejectionReason } = req.body;
    const staffId = (req as any).user?._id;
    const userRole = (req as any).user?.role;

    if (!staffId) {
      return res.status(401).json({ error: "Unauthorized." });
    }

    if (userRole !== "unitconsultant" && userRole !== "unitresident") {
      return res.status(403).json({ error: "Only clinical staff can reject entries." });
    }

    if (!rejectionReason) {
      return res.status(400).json({ error: "Rejection reason is required." });
    }

    const result = await activityLogbookService.rejectActivityEntry(entryId, staffId, rejectionReason);
    if (!result.success) {
      return res.status(400).json({ error: result.error });
    }

    return res.status(200).json({ message: "Activity entry rejected." });
  } catch (error) {
    console.error("Error rejecting activity entry:", error);
    return res.status(500).json({ error: "Failed to reject activity entry." });
  }
};

/**
 * GET /activity-entries/:entryId
 * Get details of a specific activity entry
 */
export const getActivityEntry = async (req: Request, res: Response) => {
  try {
    const { entryId } = (req as any).params;

    if (!mongoose.Types.ObjectId.isValid(entryId)) {
      return res.status(400).json({ error: "Invalid entry ID." });
    }

    const entry = await ActivityEntryModel.findById(entryId)
      .populate("student", "name email idNumber")
      .populate("rotation", "rotationName rotationType rotationUnit")
      .populate("unit", "name department umbrellaCategory")
      .populate("approvedBy", "name designation");

    if (!entry) {
      return res.status(404).json({ error: "Activity entry not found." });
    }

    return res.status(200).json({ entry });
  } catch (error) {
    console.error("Error fetching activity entry:", error);
    return res.status(500).json({ error: "Failed to fetch activity entry." });
  }
};

/**
 * GET /activity-entries
 * List activity entries with filtering
 */
export const listActivityEntries = async (req: Request, res: Response) => {
  try {
    const limit = Math.min(parseInt(req.query.limit as string) || 20, 100);
    const skip = parseInt(req.query.skip as string) || 0;
    const status = req.query.status as string;
    const studentId = req.query.studentId as string;
    const unitId = req.query.unitId as string;

    const filter: any = {};
    if (status) filter.approvalStatus = status;
    if (studentId) filter.student = studentId;
    if (unitId) filter.unit = unitId;

    const total = await ActivityEntryModel.countDocuments(filter);
    const entries = await ActivityEntryModel.find(filter)
      .populate("student", "name email")
      .populate("unit", "name department")
      .populate("approvedBy", "name designation")
      .sort({ entryDate: -1 })
      .limit(limit)
      .skip(skip);

    return res.status(200).json({ entries, total, page: Math.floor(skip / limit) + 1, pages: Math.ceil(total / limit) });
  } catch (error) {
    console.error("Error listing activity entries:", error);
    return res.status(500).json({ error: "Failed to list activity entries." });
  }
};


/**
 * POST /activity-entries/backfill
 * Admin maintenance: stamp department/group/supervisor onto old entries that
 * predate per-department logbook stamping (they currently show as "Unassigned").
 */
export const backfillActivityEntries = async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    if (user?.role !== "admin") {
      return res.status(403).json({ status: "Error!", message: "Only admins can run the backfill" });
    }
    const outcome = await activityLogbookService.backfillDepartmentStamps();
    if (!outcome.success) {
      return res.status(500).json({ status: "Error!", message: outcome.error ?? "Backfill failed" });
    }
    return res.status(200).json(outcome);
  } catch (error) {
    console.error("Error running activity entry backfill:", error);
    return res.status(500).json({ status: "Error!", message: "Failed to run the backfill." });
  }
};
