import { Router } from "express";
import { protect, authorize } from "../middleware/auth";
import {
  listTemplates,
  getTemplate,
  createTemplate,
  updateTemplate,
  deleteTemplate,
  addPage,
  updatePage,
  deletePage,
  submitEntry,
  myEntries,
  studentOverview,
  pendingEntries,
  signEntry,
  rejectEntry,
  setOverallGrade,
  exportCsv,
} from "../controllers/departmentLogbook";

const router = Router();

// Templates (department logbooks)
router.get("/templates", protect, listTemplates);
router.get("/templates/:department", protect, getTemplate);
router.post("/templates", protect, authorize(["admin"]), createTemplate);
router.put("/templates/:templateId", protect, authorize(["admin"]), updateTemplate);
router.delete("/templates/:templateId", protect, authorize(["admin"]), deleteTemplate);
router.post("/templates/:templateId/pages", protect, authorize(["admin", "teacher", "unitconsultant", "unitresident"]), addPage);
router.put("/templates/:templateId/pages/:pageId", protect, authorize(["admin", "teacher", "unitconsultant", "unitresident"]), updatePage);
router.delete("/templates/:templateId/pages/:pageId", protect, authorize(["admin", "teacher", "unitconsultant", "unitresident"]), deletePage);

// Student fills + views
router.post("/entries", protect, submitEntry);
router.get("/entries/mine", protect, myEntries);
router.get("/students/:studentId/overview", protect, studentOverview);

// Staff signing queue
router.get("/pending", protect, authorize(["admin", "teacher", "unitconsultant", "unitresident"]), pendingEntries);
router.post("/entries/:entryId/sign", protect, authorize(["admin", "teacher", "unitconsultant", "unitresident"]), signEntry);
router.post("/entries/:entryId/reject", protect, authorize(["admin", "teacher", "unitconsultant", "unitresident"]), rejectEntry);

// Overall logbook grade (the final page of the book)
router.post(
  "/templates/:templateId/students/:studentId/overall-grade",
  protect,
  authorize(["admin", "teacher", "unitconsultant", "unitresident"]),
  setOverallGrade
);

// Export (CSV / Excel)
router.get("/export", protect, exportCsv);

export default router;
