import CourseModel from "../models/courses";
import Exam from "../models/exam";
import Submission from "../models/submission";
import CourseGrade from "../models/courseGrade";
import Institution from "../models/institution";
import {
  DEFAULT_GRADING_POLICY,
  computeCourseResult,
  computeGpa,
  type GradingPolicy,
  type ScoredItem,
} from "../utils/grading";

// PR G1 — grading computation service.

// Effective grading policy: institution's AssessmentSettings.gradingPolicy,
// falling back to the defaults (JUTH values are seeded into AssessmentSettings
// by config/juthInstitution.ts so they stay admin-editable, never hardcoded).
export const resolveGradingPolicy = async (): Promise<GradingPolicy> => {
  try {
    const institution: any = await Institution.findOne().populate("assessmentSettings");
    const policy = institution?.assessmentSettings?.gradingPolicy;
    if (policy && Array.isArray(policy.gradeBands) && policy.gradeBands.length > 0) {
      return policy as GradingPolicy;
    }
  } catch (err) {
    console.warn("grading: could not load institution grading policy, using defaults:", (err as Error).message);
  }
  return DEFAULT_GRADING_POLICY;
};

// Max score of an exam: explicit maxScore, else the sum of question points.
export const examMaxScore = (exam: any): number => {
  if (typeof exam?.maxScore === "number" && exam.maxScore > 0) return exam.maxScore;
  return (exam?.questions ?? []).reduce(
    (sum: number, q: any) => sum + (typeof q?.points === "number" ? q.points : 1),
    0
  );
};

const idStr = (value: any) => (value?.toString ? value.toString() : String(value));

// Recompute and upsert a CourseGrade for every student with submissions on
// the course. CA tests = exams with assessmentKind "ca_test"; the major exam
// component = average percent across taken "major_exam" exams (a course has
// ONE major exam; averaging keeps recompute deterministic if several exist).
export const recomputeCourseResults = async (courseId: string, classId?: string | null) => {
  const course: any = await CourseModel.findById(courseId);
  if (!course) throw new Error("Course not found");
  const policy = await resolveGradingPolicy();

  const examFilter: any = { course: courseId };
  if (classId) examFilter.class = classId;
  const exams: any[] = await Exam.find(examFilter);
  // PR F1: quizzes are short CA items — they count into the CA too.
  const caExams = exams.filter((e) => e.assessmentKind === "ca_test" || e.assessmentKind === "quiz");
  const majorExams = exams.filter((e) => (e.assessmentKind ?? "major_exam") === "major_exam");
  if (exams.length === 0) return { course: courseId, updated: 0, results: [] };

  const examIds = exams.map((e) => e._id);
  const submissions: any[] = await Submission.find({ exam: { $in: examIds } });
  const byStudent = new Map<string, any[]>();
  for (const s of submissions) {
    const key = idStr(s.student);
    if (!byStudent.has(key)) byStudent.set(key, []);
    byStudent.get(key)!.push(s);
  }

  const creditUnits =
    typeof course.creditUnits === "number" && course.creditUnits > 0 ? course.creditUnits : 1;
  const defaultClass = classId ?? idStr(exams[0].class) ?? null;
  const results: any[] = [];

  for (const [studentId, subs] of byStudent) {
    const caTests: ScoredItem[] = [];
    for (const exam of caExams) {
      const sub = subs.find((s: any) => idStr(s.exam) === idStr(exam._id));
      if (sub) caTests.push({ score: sub.score ?? 0, maxScore: examMaxScore(exam) });
    }
    let examItem: ScoredItem | null = null;
    const takenMajor = majorExams
      .map((exam) => {
        const sub = subs.find((s: any) => idStr(s.exam) === idStr(exam._id));
        return sub ? { score: sub.score ?? 0, maxScore: examMaxScore(exam) } : null;
      })
      .filter((x): x is ScoredItem => x !== null);
    if (takenMajor.length > 0) {
      const avgPercent =
        takenMajor.reduce((sum, item) => sum + (item.score / (item.maxScore || 1)) * 100, 0) /
        takenMajor.length;
      examItem = { score: avgPercent, maxScore: 100 };
    }

    const result = computeCourseResult({ caTests, exam: examItem, policy });
    await CourseGrade.findOneAndUpdate(
      { student: studentId, course: courseId },
      {
        $set: {
          student: studentId,
          course: courseId,
          class: defaultClass,
          academicYear: course.academicYear ?? null,
          caTestCount: result.caTestCount,
          caAverageRaw: result.caAverageRaw,
          caAveragePercent: result.caAveragePercent,
          examPercent: result.examPercent,
          weightedPercent: result.weightedPercent,
          letter: result.letter,
          gradePoints: result.gradePoints,
          creditUnits,
          passed: result.passed,
          hasCa: result.hasCa,
          hasExam: result.hasExam,
          computedAt: new Date(),
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    results.push({ student: studentId, ...result });
  }

  return { course: courseId, updated: results.length, results };
};

export const computeStudentGpa = async (studentId: string) => {
  const grades: any[] = await CourseGrade.find({ student: studentId });
  const gpa = computeGpa(
    grades.map((g) => ({ gradePoints: g.gradePoints, creditUnits: g.creditUnits }))
  );
  return { gpa, gpaScale: DEFAULT_GRADING_POLICY.gpaScale, courses: grades.length };
};

// PR A4 — assessment-level breakdown for one course: every assessment (CA test
// or major exam) with each student's raw score, so the UI can show the
// components behind the CA average / exam percent (no double bookkeeping:
// computed on read from Exam + Submission).
export const courseAssessmentBreakdown = async (courseId: string, classId?: string | null) => {
  const filter: any = { course: courseId };
  if (classId) filter.class = classId;
  const exams: any[] = await Exam.find(filter).sort({ dueDate: 1, createdAt: 1 });
  const assessments = exams.map((e) => ({
    examId: idStr(e._id),
    title: e.title,
    assessmentKind: (e.assessmentKind ?? "major_exam") as string,
    dueDate: e.dueDate ?? null,
    maxScore: examMaxScore(e),
  }));
  const examIds = exams.map((e) => e._id);
  const submissions: any[] = examIds.length ? await Submission.find({ exam: { $in: examIds } }) : [];
  const byStudent: Record<string, Record<string, { score: number; maxScore: number; percent: number; submittedAt: Date | null }>> = {};
  for (const s of submissions) {
    const sid = idStr(s.student);
    const eid = idStr(s.exam);
    const exam = exams.find((e) => idStr(e._id) === eid);
    const max = exam ? examMaxScore(exam) : 0;
    const score = typeof s.score === "number" && Number.isFinite(s.score) ? s.score : 0;
    if (!byStudent[sid]) byStudent[sid] = {};
    byStudent[sid][eid] = {
      score,
      maxScore: max,
      percent: max > 0 ? Math.round((score / max) * 10000) / 100 : 0,
      submittedAt: s.submittedAt ?? s.submission ?? null,
    };
  }
  return { assessments, byStudent };
};

// PR A4 — the student's own assessment breakdown across their RELEASED course
// grades (same visibility rule as My Results: only released courses appear).
export const studentAssessmentBreakdown = async (studentId: string) => {
  const grades: any[] = await CourseGrade.find({ student: studentId, released: true })
    .populate("course", "name code courseID");
  const courseById = new Map<string, { name: string; code: string }>();
  const courseIds: string[] = [];
  for (const g of grades) {
    const c: any = g.course;
    const cid = idStr(c?._id ?? c);
    if (!cid || courseById.has(cid)) continue;
    courseIds.push(cid);
    courseById.set(cid, { name: c?.name ?? "", code: c?.code || c?.courseID || "" });
  }
  if (courseIds.length === 0) return { items: [] };
  const exams: any[] = await Exam.find({ course: { $in: courseIds } }).sort({ dueDate: 1, createdAt: 1 });
  const examIds = exams.map((e) => e._id);
  const subs: any[] = examIds.length ? await Submission.find({ exam: { $in: examIds }, student: studentId }) : [];
  const byExam = new Map<string, any>(subs.map((s) => [idStr(s.exam), s]));
  const items = exams
    .filter((e) => byExam.has(idStr(e._id)))
    .map((e) => {
      const sub = byExam.get(idStr(e._id));
      const max = examMaxScore(e);
      const score = typeof sub?.score === "number" && Number.isFinite(sub.score) ? sub.score : 0;
      const course = courseById.get(idStr(e.course)) ?? { name: "", code: "" };
      return {
        examId: idStr(e._id),
        title: e.title,
        assessmentKind: (e.assessmentKind ?? "major_exam") as string,
        courseId: idStr(e.course),
        courseName: course.name,
        courseCode: course.code,
        score,
        maxScore: max,
        percent: max > 0 ? Math.round((score / max) * 10000) / 100 : 0,
        submittedAt: sub?.submittedAt ?? sub?.submission ?? null,
      };
    });
  return { items };
};
