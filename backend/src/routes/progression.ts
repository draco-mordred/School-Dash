import express from "express";
import { protect, authorize } from "../middleware/auth";
import {
  getProgressionPolicy,
  updateProgressionPolicy,
  getStudentProgression,
  decideStudentProgression,
  getMyProgression,
  evaluateClassProgressionHandler,
  signOffClassProgressionHandler,
} from "../controllers/progression";

// PR G3 — progression / clock-sync routes.
const progressionRouter = express.Router();

const staff = ["admin", "teacher", "unitconsultant", "unitresident"];

progressionRouter.get("/policy", protect, authorize(staff), getProgressionPolicy);
progressionRouter.put("/policy", protect, authorize(["admin"]), updateProgressionPolicy);
progressionRouter.get("/students/:studentId", protect, authorize(staff), getStudentProgression);
progressionRouter.post("/students/:studentId/decide", protect, authorize(["admin"]), decideStudentProgression);
progressionRouter.get("/my", protect, authorize(["student"]), getMyProgression);

// F5 — class progression auto-evaluation + batch admin sign-off
progressionRouter.get("/classes/:classId/auto-evaluation", protect, authorize(["admin"]), evaluateClassProgressionHandler);
progressionRouter.post("/classes/:classId/sign-off", protect, authorize(["admin"]), signOffClassProgressionHandler);

export default progressionRouter;
