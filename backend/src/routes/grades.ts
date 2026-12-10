import express from "express";
import { protect, authorize } from "../middleware/auth";
import {
  getGradingPolicy,
  updateGradingPolicy,
  recomputeCourse,
  getCourseResults,
  releaseCourseResults,
  getMyResults,
  getCourseBreakdown,
  getMyBreakdown,
  getClassReportCards,
} from "../controllers/grades";

// PR G1 — grading/GPA routes.
const gradesRouter = express.Router();

const staff = ["admin", "teacher", "unitconsultant", "unitresident"];

gradesRouter.get("/policy", protect, authorize(staff), getGradingPolicy);
gradesRouter.put("/policy", protect, authorize(["admin"]), updateGradingPolicy);
gradesRouter.post("/courses/:courseId/recompute", protect, authorize(staff), recomputeCourse);
gradesRouter.get("/courses/:courseId", protect, authorize(staff), getCourseResults);
gradesRouter.post("/courses/:courseId/release", protect, authorize(["admin"]), releaseCourseResults);
gradesRouter.get("/my", protect, authorize(["student"]), getMyResults);
// PR A4 — assessment-level breakdowns
gradesRouter.get("/courses/:courseId/breakdown", protect, authorize(staff), getCourseBreakdown);
gradesRouter.get("/my/breakdown", protect, authorize(["student"]), getMyBreakdown);

gradesRouter.get("/report-cards", protect, authorize(["admin"]), getClassReportCards); // PR A5

export default gradesRouter;
