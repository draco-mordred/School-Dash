import { Router } from "express";
import { protect, authorize } from "../middleware/auth";
import {
  createActivityEntry,
  getPendingEntries,
  getStudentLogbook,
  getStudentLogbookAll,
  getStudentLogbookByDepartment,
  approveActivityEntry,
  rejectActivityEntry,
  getActivityEntry,
  listActivityEntries,
  backfillActivityEntries,
} from "../controllers/activityEntry";

const router = Router();

/**
 * POST /activity-entries
 * Create a new activity entry (student)
 */
router.post("/", protect, createActivityEntry);

/**
 * GET /activity-entries
 * List activity entries (admin/teacher)
 */
router.get("/", protect, authorize(["admin", "teacher"]), listActivityEntries);

/**
 * GET /activity-entries/pending
 * Get pending entries for the authenticated staff member (staff only)
 */
router.get("/pending", protect, authorize(["unitconsultant", "unitresident"]), getPendingEntries);

/**
 * GET /activity-entries/:entryId
 * Get details of a specific activity entry
 */
router.get("/:entryId", protect, getActivityEntry);

/**
 * GET /activity-entries/logbook/:studentId/:rotationId
 * Get student's approved logbook for a rotation
 */
/**
 * GET /activity-entries/logbook/:studentId
 * Get student's approved logbook across all rotations (student-facing)
 */
router.get("/logbook/:studentId", protect, getStudentLogbook);

/**
 * GET /activity-entries/logbook/:studentId/:rotationId
 * Get student's approved logbook for a rotation
 */
router.get("/logbook/:studentId/:rotationId", protect, getStudentLogbook);

/**
 * Student-facing endpoints returning entries for all statuses
 */
router.get("/student/:studentId", protect, getStudentLogbookAll);

/**
 * GET /activity-entries/student/:studentId/by-department
 * Per-department logbook summary (PR B2) — MUST be registered before /:rotationId.
 */
router.get("/student/:studentId/by-department", protect, getStudentLogbookByDepartment);
router.get("/student/:studentId/:rotationId", protect, getStudentLogbookAll);

/**
 * POST /activity-entries/backfill
 * Admin one-shot backfill of department/group/supervisor stamps (pre-B2 entries).
 */
router.post("/backfill", protect, authorize(["admin"]), backfillActivityEntries);

/**
 * POST /activity-entries/:entryId/approve
 * Approve an activity entry (staff sign-off)
 */
router.post("/:entryId/approve", protect, authorize(["unitconsultant", "unitresident"]), approveActivityEntry);

/**
 * POST /activity-entries/:entryId/reject
 * Reject an activity entry
 */
router.post("/:entryId/reject", protect, authorize(["unitconsultant", "unitresident"]), rejectActivityEntry);

export default router;
