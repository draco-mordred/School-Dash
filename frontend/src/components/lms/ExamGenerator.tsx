import { useEffect, useMemo, useState } from "react";
import { useForm, Controller, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Sparkles, Loader2 } from "lucide-react";
import { api } from "@/lib/api";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import type { Class, courses } from "@/types";

// Assessment creation parameters (user-locked flow, class-first):
// Exam: Class -> Course (top-level courses OF that class) -> Subject (required,
//       from the course's subjects) -> topic (optional) -> difficulty ->
//       20-200 questions -> invigilators.
// Test: Class -> Course -> Subject (optional; all subjects shuffled at random)
//       -> topic (optional) -> difficulty -> 1-200 questions -> invigilators.
// Quiz: same logic as Tests, 1-100 questions.
// Invigilators are staff from the course's department; they may grade the
// assessment, or the department grades it as a whole.

const schema = z.object({
  course: z.string().min(1, "Course is required"),
  subjectId: z.string().optional(),
  classId: z.string().min(1, "Class is required"),
  topic: z.string().optional(),
  difficulty: z.enum(["Easy", "Medium", "Hard"]),
  count: z.coerce.number().min(1).max(200),
});

type FormValues = z.infer<typeof schema>;

type AssessmentKind = "major_exam" | "ca_test" | "quiz";

const KIND_LABEL: Record<AssessmentKind, string> = {
  major_exam: "Exam",
  ca_test: "Test",
  quiz: "Quiz",
};

const countBounds = (kind: AssessmentKind): { min: number; max: number } =>
  kind === "major_exam"
    ? { min: 20, max: 200 }
    : kind === "quiz"
      ? { min: 1, max: 100 }
      : { min: 1, max: 200 };

interface Invigilator {
  _id: string;
  name?: string;
  role?: string;
  department?: string | null;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
  defaultKind?: AssessmentKind;
}

const ExamGenerator = ({ open, onOpenChange, onSuccess, defaultKind = "ca_test" }: Props) => {
  const [kind, setKind] = useState<AssessmentKind>(defaultKind);
  const [courses, setCourses] = useState<courses[]>([]);
  const [classes, setClasses] = useState<Class[]>([]);
  const [courseSubjects, setCourseSubjects] = useState<Array<{ _id?: string; subjectUID?: string; name: string }>>([]);
  const [invigilators, setInvigilators] = useState<Invigilator[]>([]);
  const [selectedInvigilators, setSelectedInvigilators] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  const form = useForm<FormValues>({
    resolver: zodResolver(schema) as Resolver<FormValues>,
    defaultValues: {
      course: "",
      subjectId: "",
      classId: "",
      topic: "",
      difficulty: "Medium",
      count: 20,
    },
  });

  useEffect(() => {
    if (open) {
      api
        .get("/classes")
        .then((clsRes: any) => {
          setClasses(clsRes.data.classes ?? clsRes.data ?? []);
        })
        .catch(() => undefined);
    }
  }, [open]);

  const watchClass = form.watch("classId");
  const watchCourse = form.watch("course");
  const course = useMemo(() => courses.find((c) => c._id === watchCourse), [courses, watchCourse]);

  // When the class changes: load the TOP-LEVEL COURSES of that class.
  useEffect(() => {
    setCourses([]);
    setCourseSubjects([]);
    setInvigilators([]);
    setSelectedInvigilators([]);
    form.setValue("course", "");
    form.setValue("subjectId", "");
    if (!open || !watchClass) return;
    api
      .get("/courses?topLevel=true&class=" + watchClass)
      .then((res: any) => {
        setCourses(Array.isArray(res.data?.courses) ? res.data.courses : []);
      })
      .catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [watchClass, open]);

  // When the course changes: load its subjects + department staff (invigilators).
  useEffect(() => {
    setCourseSubjects([]);
    setInvigilators([]);
    setSelectedInvigilators([]);
    form.setValue("subjectId", "");
    if (!open || !watchCourse) return;
    const fromList: any[] = ((course as any)?.subjects ?? []) as any[];
    if (Array.isArray(fromList) && fromList.length > 0) {
      setCourseSubjects(fromList);
    } else {
      api
        .get("/courses/" + watchCourse)
        .then((res: any) => {
          const list = res.data?.course?.subjects ?? res.data?.subjects ?? [];
          setCourseSubjects(Array.isArray(list) ? list : []);
        })
        .catch(() => undefined);
    }
    api
      .get("/exams/invigilators?courseId=" + watchCourse)
      .then((res: any) => {
        setInvigilators(Array.isArray(res.data?.invigilators) ? res.data.invigilators : []);
      })
      .catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [watchCourse, open]);

  const bounds = countBounds(kind);

  const onSubmit = async (values: FormValues) => {
    if (values.count < bounds.min || values.count > bounds.max) {
      toast.error(KIND_LABEL[kind] + " needs between " + bounds.min + " and " + bounds.max + " questions.");
      return;
    }
    if (kind === "major_exam" && courseSubjects.length > 0 && !values.subjectId) {
      toast.error("Pick the subject to generate the exam from.");
      return;
    }
    const chosen = courseSubjects.find((s) => (s._id ?? s.subjectUID) === values.subjectId);
    const courseName = (course as any)?.name ?? "Course";
    try {
      setLoading(true);
      await api.post("/exams/generate", {
        title: values.topic?.trim()
          ? values.topic.trim() + " " + KIND_LABEL[kind]
          : courseName + (chosen ? " — " + chosen.name : "") + " " + KIND_LABEL[kind],
        course: values.course,
        subject: values.subjectId || undefined,
        assessmentKind: kind,
        class: values.classId,
        topic: values.topic?.trim() || undefined,
        difficulty: values.difficulty,
        count: values.count,
        invigilators: selectedInvigilators,
      });
      toast.success("AI is generating the " + KIND_LABEL[kind].toLowerCase() + "! Check back in a moment.");
      onSuccess();
      onOpenChange(false);
    } catch (e: any) {
      toast.error(e?.response?.data?.message || "Failed to start generation");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-[520px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-violet-600" />
            New assessment
          </DialogTitle>
          <DialogDescription>
            Pick the class, then the course and its subjects, scope the questions, then choose the invigilators.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={form.handleSubmit(onSubmit)}>
          <FieldGroup className="space-y-4">
            <Controller
              name="classId"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel>Class</FieldLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select the class..." />
                    </SelectTrigger>
                    <SelectContent>
                      {classes.map((c) => (
                        <SelectItem key={c._id} value={c._id}>
                          {c.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                </Field>
              )}
            />

            <Controller
              name="course"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel>Course</FieldLabel>
                  <Select
                    onValueChange={(v) => {
                      field.onChange(v);
                      setKind(kind);
                    }}
                    value={field.value}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder={watchClass ? "Select the course..." : "Select a class first"} />
                    </SelectTrigger>
                    <SelectContent>
                      {courses.map((c) => (
                        <SelectItem key={c._id} value={c._id}>
                          {c.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                </Field>
              )}
            />

            <div className="grid grid-cols-2 gap-4">
              <Field>
                <FieldLabel>Assessment type</FieldLabel>
                <Select value={kind} onValueChange={(v) => setKind(v as AssessmentKind)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="major_exam">Exam</SelectItem>
                    <SelectItem value="ca_test">Test</SelectItem>
                    <SelectItem value="quiz">Quiz</SelectItem>
                  </SelectContent>
                </Select>
              </Field>

              <Controller
                name="subjectId"
                control={form.control}
                render={({ field }) => (
                  <Field>
                    <FieldLabel>
                      {kind === "major_exam" ? "Subject (required)" : "Subject (optional)"}
                    </FieldLabel>
                    <Select onValueChange={field.onChange} value={field.value || ""}>
                      <SelectTrigger>
                        <SelectValue placeholder={kind === "major_exam" ? "Select subject..." : "All subjects (shuffled)"} />
                      </SelectTrigger>
                      <SelectContent>
                        {kind !== "major_exam" && <SelectItem value="">All subjects (shuffled)</SelectItem>}
                        {courseSubjects.map((s) => (
                          <SelectItem key={(s._id ?? s.subjectUID) as string} value={(s._id ?? s.subjectUID) as string}>
                            {s.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>
                )}
              />
            </div>

            <Controller
              name="topic"
              control={form.control}
              render={({ field }) => (
                <Field>
                  <FieldLabel>Topic / concept (optional)</FieldLabel>
                  <Input placeholder="Leave empty to shuffle across the full syllabus" {...field} />
                </Field>
              )}
            />

            <div className="grid grid-cols-2 gap-4">
              <Controller
                name="difficulty"
                control={form.control}
                render={({ field }) => (
                  <Field>
                    <FieldLabel>Difficulty</FieldLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Easy">Easy</SelectItem>
                        <SelectItem value="Medium">Medium</SelectItem>
                        <SelectItem value="Hard">Hard</SelectItem>
                      </SelectContent>
                    </Select>
                  </Field>
                )}
              />

              <Controller
                name="count"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel>
                      Questions ({bounds.min}-{bounds.max})
                    </FieldLabel>
                    <Input type="number" min={bounds.min} max={bounds.max} {...field} />
                  </Field>
                )}
              />
            </div>

            <Field>
              <FieldLabel>
                Invigilator(s) — staff of the course's department ({invigilators.length} available)
              </FieldLabel>
              {!watchCourse ? (
                <p className="text-xs text-muted-foreground">Pick a course first — invigilators come from its department.</p>
              ) : invigilators.length === 0 ? (
                <p className="text-xs text-muted-foreground">No department staff found for this course's department.</p>
              ) : (
                <div className="max-h-40 space-y-1 overflow-y-auto rounded-lg border p-2">
                  {invigilators.map((s) => (
                    <label key={s._id} className="flex items-center gap-2 text-xs">
                      <input
                        type="checkbox"
                        checked={selectedInvigilators.includes(s._id)}
                        onChange={(e) =>
                          setSelectedInvigilators((prev) =>
                            e.target.checked ? [...prev, s._id] : prev.filter((id) => id !== s._id)
                          )
                        }
                      />
                      {s.name || "Staff"}
                      <span className="text-muted-foreground">({s.role})</span>
                    </label>
                  ))}
                </div>
              )}
              <p className="text-xs text-muted-foreground">
                They may grade the {KIND_LABEL[kind].toLowerCase()} for the students, or the department grades it as a whole.
              </p>
            </Field>

            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Generating...
                </>
              ) : (
                <>
                  <Sparkles className="mr-2 h-4 w-4" /> Generate {KIND_LABEL[kind]}
                </>
              )}
            </Button>
          </FieldGroup>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default ExamGenerator;
