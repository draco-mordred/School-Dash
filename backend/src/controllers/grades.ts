import { type Request, type Response } from "express";
import CourseModel from "../models/courses";
import CourseGrade from "../models/courseGrade";
import AssessmentSettings from "../models/assessmentSettings";
import Institution from "../models/institution";
import { DEFAULT_GRADING_POLICY, computeGpa, type GradeBand, type GradingPolicy } from "../utils/grading";
import {
  courseAssessmentBreakdown,
  recomputeCourseResults,
  resolveGradingPolicy,
  studentAssessmentBreakdown,
} from "../services/gradingService";
import { applyResultReleaseGate } from "../services/eligibilityService";
import { logActivity } from "../utils/activitieslog";

// PR G1 — grading/GPA controllers.

const idStr = (value: any) => (value?.toString ? value.toString() : String(value));

const canManageCourse = (user: any, course: any) =>
  user?.role === "admin" ||
  (Array.isArray(course?.lecturer)
    ? course.lecturer.some((l: any) => idStr(l) === idStr(user?._id))
    // PR F1 fix: lecturer may be a single (unpopulated) ref, not an array.
    : idStr((course?.lecturer as any)?._id ?? course?.lecturer) === idStr(user?._id));

export const getGradingPolicy = async (req: Request, res: Response) => {
  try {
    const policy = await resolveGradingPolicy();
    res.json({ policy });
  } catch (err) {
    res.status(500).json({ status: "Error!", message: (err as Error).message });
  }
};

const validatePolicy = (body: any): { policy?: Partial<GradingPolicy>; error?: string } => {
  const p = body?.policy ?? body;
  if (!p || typeof p !== "object") return { error: "policy object is required" };
  const ca = Number(p.caWeightPercent);
  const ex = Number(p.examWeightPercent);
  if (!Number.isFinite(ca) || !Number.isFinite(ex) || ca < 0 || ex < 0 || ca + ex <= 0) {
    return { error: "caWeightPercent and examWeightPercent must be non-negative numbers summing above zero" };
  }
  let bands: GradeBand[] | undefined;
  if (p.gradeBands !== undefined) {
    if (!Array.isArray(p.gradeBands) || p.gradeBands.length === 0) {
      return { error: "gradeBands must be a non-empty array of { letter, minPercent, gradePoints }" };
    }
    for (const b of p.gradeBands) {
      if (!b || typeof b.letter !== "string" || !b.letter.trim()) {
        return { error: "each grade band needs a letter" };
      }
      if (!Number.isFinite(Number(b.minPercent)) || !Number.isFinite(Number(b.gradePoints))) {
        return { error: "each grade band needs numeric minPercent and gradePoints" };
      }
    }
    bands = p.gradeBands
      .map((b: any) => ({
        letter: String(b.letter).trim(),
        minPercent: Number(b.minPercent),
        gradePoints: Number(b.gradePoints),
      }))
      .sort((a: GradeBand, b: GradeBand) => b.minPercent - a.minPercent);
  }
  const policy: Partial<GradingPolicy> = {
    caWeightPercent: ca,
    examWeightPercent: ex,
  };
  if (p.caTestMaxScore !== undefined) {
    const v = Number(p.caTestMaxScore);
    if (!Number.isFinite(v) || v <= 0) return { error: "caTestMaxScore must be a positive number" };
    policy.caTestMaxScore = v;
  }
  if (p.passMarkPercent !== undefined) {
    const v = Number(p.passMarkPercent);
    if (!Number.isFinite(v) || v < 0 || v > 100) return { error: "passMarkPercent must be between 0 and 100" };
    policy.passMarkPercent = v;
  }
  if (bands) policy.gradeBands = bands;
  return { policy };
};

export const updateGradingPolicy = async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    if (user?.role !== "admin") {
      return res.status(403).json({ status: "Error!", message: "Only admins can update the grading policy" });
    }
    const { policy, error } = validatePolicy(req.body);
    if (error || !policy) {
      return res.status(400).json({ status: "Error!", message: error ?? "Invalid policy" });
    }
    const institution: any = await Institution.findOne().populate("assessmentSettings");
    if (!institution?.assessmentSettings?._id) {
      return res.status(404).json({ status: "Error!", message: "Institution assessment settings not found" });
    }
    const settings: any = await AssessmentSettings.findById(institution.assessmentSettings._id);
    settings.gradingPolicy = { ...DEFAULT_GRADING_POLICY, ...(settings.gradingPolicy ?? {}), ...policy };
    await settings.save();
    await logActivity({
      userId: user._id,
      action: "Grading policy updated (weights " + policy.caWeightPercent + "/" + policy.examWeightPercent + ")",
    }).catch(() => undefined);
    res.json({ policy: settings.gradingPolicy });
  } catch (err) {
    res.status(500).json({ status: "Error!", message: (err as Error).message });
  }
};

const loadCourseOr404 = async (req: Request, res: Response) => {
  const user = (req as any).user;
  const course: any = await CourseModel.findById(req.params.courseId).populate("lecturer", "name");
  if (!course) {
    res.status(404).json({ status: "Error!", message: "Course not found" });
    return null;
  }
  if (!canManageCourse(user, course)) {
    res.status(403).json({ status: "Error!", message: "Only admins or the course lecturer can manage course grades" });
    return null;
  }
  return course;
};

export const recomputeCourse = async (req: Request, res: Response) => {
  try {
    const course = await loadCourseOr404(req, res);
    if (!course) return;
    const classId = (req.query?.classId as string) ?? null;
    const outcome = await recomputeCourseResults(idStr(course._id), classId);
    res.json({ status: "Success", ...outcome });
  } catch (err) {
    res.status(500).json({ status: "Error!", message: (err as Error).message });
  }
};

export const getCourseResults = async (req: Request, res: Response) => {
  try {
    const course = await loadCourseOr404(req, res);
    if (!course) return;
    const filter: any = { course: idStr(course._id) };
    const classId = req.query?.classId as string | undefined;
    if (classId) filter.class = classId;
    const grades = await CourseGrade.find(filter)
      .populate("student", "name idNumber email")
      .populate("class", "name")
      .sort({ weightedPercent: -1 });
    res.json({ results: grades });
  } catch (err) {
    res.status(500).json({ status: "Error!", message: (err as Error).message });
  }
};

export const releaseCourseResults = async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    if (user?.role !== "admin") {
      return res.status(403).json({ status: "Error!", message: "Only admins can release course results" });
    }
    const released = req.body?.released !== false;
    // PR G2: release runs through the result-release gate — students with
    // outstanding eligibility issues get their result WITHHELD (unless the
    // admin passes override:true or a per-student adminOverride is set).
    const override = req.body?.override === true;
    const outcome = await applyResultReleaseGate(req.params.courseId, {
      released,
      override,
      actorId: user._id.toString(),
    });
    await logActivity({
      userId: user._id,
      action: (released ? "Released" : "Unreleased") + " results for course " + req.params.courseId,
    }).catch(() => undefined);
    res.json({ status: "Success", released, override, ...outcome });
  } catch (err) {
    res.status(500).json({ status: "Error!", message: (err as Error).message });
  }
};

export const getMyResults = async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    if (user?.role !== "student") {
      return res.status(403).json({ status: "Error!", message: "Student access only" });
    }
    // Students only ever see RELEASED results (G2 will gate this harder).
    const grades: any[] = await CourseGrade.find({ student: user._id, released: true })
      .populate("course", "name code courseID creditUnits")
      .populate("class", "name")
      .populate("academicYear", "name");
    const gpa = computeGpa(
      grades.map((g) => ({ gradePoints: g.gradePoints, creditUnits: g.creditUnits }))
    );
    // PR A5 — per-session GPA split; the headline gpa stays cumulative.
    const sessionMap = new Map<string, { id: string | null; name: string; list: Array<{ gradePoints: number; creditUnits: number }> }>();
    for (const g of grades) {
      const yearId = g.academicYear ? idStr(g.academicYear._id ?? g.academicYear) : null;
      const key = yearId ?? "none";
      if (!sessionMap.has(key)) {
        sessionMap.set(key, {
          id: yearId,
          name: g.academicYear?.name ?? "Unassigned",
          list: [],
        });
      }
      sessionMap.get(key)!.list.push({ gradePoints: g.gradePoints, creditUnits: g.creditUnits });
    }
    const sessions = Array.from(sessionMap.values())
      .map((s) => ({
        academicYearId: s.id,
        name: s.name,
        gpa: computeGpa(s.list),
        courseCount: s.list.length,
        creditUnits: s.list.reduce((sum, r) => sum + (r.creditUnits || 1), 0),
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
    // PR G2: withheld results are listed (with reasons, no scores) so the
    // student knows what to clear.
    const withheld: any[] = await CourseGrade.find({ student: user._id, withheld: true })
      .populate("course", "name code courseID")
      .select("course withheld withheldReasons");
    res.json({ results: grades, gpa, cumulativeGpa: gpa, gpaScale: DEFAULT_GRADING_POLICY.gpaScale, sessions, withheldResults: withheld });
  } catch (err) {
    res.status(500).json({ status: "Error!", message: (err as Error).message });
  }
};

// PR A4 — assessment-level breakdown for one course (staff): per-assessment
// scores behind each student's CA average / exam percent.
export const getCourseBreakdown = async (req: Request, res: Response) => {
  try {
    const course = await loadCourseOr404(req, res);
    if (!course) return;
    const classId = (req.query?.classId as string) ?? null;
    const breakdown = await courseAssessmentBreakdown(idStr(course._id), classId);
    res.json(breakdown);
  } catch (err) {
    res.status(500).json({ status: "Error!", message: (err as Error).message });
  }
};

// PR A4 — the signed-in student's assessment breakdown across released courses.
export const getMyBreakdown = async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    if (user?.role !== "student") {
      return res.status(403).json({ status: "Error!", message: "Student access only" });
    }
    const breakdown = await studentAssessmentBreakdown(idStr(user._id));
    res.json(breakdown);
  } catch (err) {
    res.status(500).json({ status: "Error!", message: (err as Error).message });
  }
};


// PR A5 — admin report cards: per-student session GPA split + cumulative GPA
// for one class (released results only). The CSV/Excel and print-to-PDF
// exports are generated client-side from this payload.
export const getClassReportCards = async (req: Request, res: Response) => {
  try {
    const user = (req as any).user;
    if (user?.role !== "admin") {
      return res.status(403).json({ status: "Error!", message: "Only admins can export report cards" });
    }
    const classId = req.query?.classId as string | undefined;
    if (!classId) {
      return res.status(400).json({ status: "Error!", message: "classId query parameter is required" });
    }
    const grades: any[] = await CourseGrade.find({ class: classId, released: true })
      .populate("student", "name idNumber")
      .populate("course", "name code courseID")
      .populate("class", "name")
      .populate("academicYear", "name");
    const byStudent = new Map<string, {
      _id: string;
      name: string;
      idNumber: string;
      className: string | null;
      courses: any[];
    }>();
    for (const g of grades) {
      const sid = idStr(g.student?._id ?? g.student);
      if (!byStudent.has(sid)) {
        byStudent.set(sid, {
          _id: sid,
          name: g.student?.name ?? "Unknown student",
          idNumber: g.student?.idNumber ?? "",
          className: g.class?.name ?? null,
          courses: [],
        });
      }
      byStudent.get(sid)!.courses.push({
        courseId: idStr(g.course?._id ?? g.course),
        courseCode: g.course?.code ?? g.course?.courseID ?? "",
        courseName: g.course?.name ?? "",
        session: g.academicYear?.name ?? "Unassigned",
        creditUnits: g.creditUnits,
        weightedPercent: g.weightedPercent,
        letter: g.letter,
        gradePoints: g.gradePoints,
        passed: g.passed,
      });
    }
    const students = Array.from(byStudent.values())
      .map((s) => {
        const classSessionMap = new Map<string, Array<{ gradePoints: number; creditUnits: number }>>();
        for (const c of s.courses) {
          if (!classSessionMap.has(c.session)) classSessionMap.set(c.session, []);
          classSessionMap.get(c.session)!.push({ gradePoints: c.gradePoints, creditUnits: c.creditUnits });
        }
        const sessions = Array.from(classSessionMap.entries())
          .map(([name, list]) => ({
            name,
            gpa: computeGpa(list),
            courseCount: list.length,
            creditUnits: list.reduce((sum, r) => sum + (r.creditUnits || 1), 0),
          }))
          .sort((a, b) => a.name.localeCompare(b.name));
        const cumulativeGpa = computeGpa(
          s.courses.map((c) => ({ gradePoints: c.gradePoints, creditUnits: c.creditUnits }))
        );
        return {
          _id: s._id,
          name: s.name,
          idNumber: s.idNumber,
          className: s.className,
          sessions,
          cumulativeGpa,
          totalCredits: s.courses.reduce((sum, c) => sum + (c.creditUnits || 1), 0),
          courses: s.courses.sort((a, b) =>
            (a.session + a.courseName).localeCompare(b.session + b.courseName)
          ),
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name));
    res.json({
      className: grades[0]?.class?.name ?? null,
      gpaScale: DEFAULT_GRADING_POLICY.gpaScale,
      students,
    });
  } catch (err) {
    res.status(500).json({ status: "Error!", message: (err as Error).message });
  }
};
