import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { Plus, FileText, Clock, Users, Loader2, Trash2 } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  CardFooter,
} from "@/components/ui/card";
import { useNavigate } from "react-router-dom";
import type { exam } from "@/types";
import { toast } from "sonner";
import ExamGenerator from "@/components/lms/ExamGenerator";
import { useAdminCollection } from "@/lib/adminData";

const Exams = () => {
  const { user } = useAuth();
  const isTeacher = user?.role === "teacher" || user?.role === "admin";
  // PR F1 — one Assessments page, three tabs: Exams (major exams), Tests (CA
  // tests), Quizzes. The old /lms/exams/main and /lms/exams/clinical links
  // were dead (they hit the exam-detail route and returned "Invalid Exam ID!").
  const [tab, setTab] = useState<"exams" | "tests" | "quizzes">("exams");
  const [exams, setExams] = useState<exam[]>([]);
  const [isGenOpen, setIsGenOpen] = useState(false);
  const examsResource = useAdminCollection<exam>(
    "admin:exams",
    "/exams",
    "exams",
    ["exams"],
  );
  const loading = examsResource.isLoading;
  const navigate = useNavigate();

  useEffect(() => {
    if (examsResource.error) {
      console.error("Failed to load exams", examsResource.error);
      toast.error("Failed to load exams");
      return;
    }
    if (examsResource.data) setExams(examsResource.data);
  }, [examsResource.data, examsResource.error]);

  const handleDeleteExam = async (examId: string) => {
    if (!confirm("Are you sure you want to delete this exam?")) return;
    try {
      await api.delete(`/exams/${examId}`);
      toast.success("Exam deleted");
    } catch (error) {
      console.error("Failed to delete exam", error);
      toast.error("Failed to delete exam");
    }
  };


  if (loading) {
    return (
      <div className="h-[80vh] flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const date = new Date();

  const kindOf = (e: exam) => ((e as any).assessmentKind ?? "major_exam") as string;
  const visible = exams.filter((e) =>
    tab === "exams" ? kindOf(e) === "major_exam" : tab === "tests" ? kindOf(e) === "ca_test" : kindOf(e) === "quiz"
  );
  const kindLabel = (e: exam) => (kindOf(e) === "major_exam" ? "Exam" : kindOf(e) === "ca_test" ? "CA test" : "Quiz");

  return (
    <div id="page-lms-exams" className="p-6 space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Quizzes & Exams</h1>
          <p className="text-muted-foreground">
            Manage assessments and view results.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant={tab === "exams" ? "default" : "outline"} onClick={() => setTab("exams")}>Exams</Button>
          <Button variant={tab === "tests" ? "default" : "outline"} onClick={() => setTab("tests")}>Tests</Button>
          <Button variant={tab === "quizzes" ? "default" : "outline"} onClick={() => setTab("quizzes")}>Quizzes</Button>
          {isTeacher && (
            <Button onClick={() => setIsGenOpen(true)}>
              <Plus className="mr-2 h-4 w-4" /> New assessment
            </Button>
          )}
        </div>
      </div>
      {exams.length === 0 && (
        <div className="flex items-center justify-center h-full">
          <p>No exams found</p>
        </div>
      )}
      {/* Student: Upcoming schedule card + Available exams list */}
      {user?.role === "student" ? (
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Upcoming Schedule</CardTitle>
              <p className="text-sm text-muted-foreground">Next scheduled quizzes & exams for your class</p>
            </CardHeader>
            <CardContent>
              {exams && exams.length > 0 ? (
                <div className="space-y-2">
                  {exams
                    .slice()
                    .sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime())
                    .slice(0, 5)
                    .map((ex) => (
                      <div key={ex._id} className="flex items-center justify-between p-2 border rounded">
                        <div>
                          <div className="font-medium">{ex.title}</div>
                          <div className="text-xs text-muted-foreground">{(ex.course ?? ex.subject)?.name ?? '—'}</div>
                        </div>
                        <div className="text-right text-sm text-muted-foreground">
                          <div>{new Date(ex.dueDate).toLocaleString()}</div>
                          <div>{ex.duration} mins</div>
                        </div>
                      </div>
                    ))}
                </div>
              ) : (
                <div className="text-sm text-muted-foreground">No upcoming quizzes or exams</div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Available Exams & Quizzes</CardTitle>
              <p className="text-sm text-muted-foreground">All upcoming assessments for your class</p>
            </CardHeader>
            <CardContent>
              {exams.length === 0 ? (
                <div className="text-sm text-muted-foreground">No available assessments</div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {exams.map((exam) => (
                    <Card className="hover:shadow-md transition-shadow" key={exam._id}>
                      <CardHeader>
                        <div className="pb-2">
                          <Badge>{exam.isActive ? 'Active' : 'Inactive'}</Badge>
                          <span className="text-xs text-muted-foreground ml-2">{new Date(exam.dueDate).toLocaleDateString()}</span>
                        </div>
                        <CardTitle className="mt-2 text-lg">{exam.title}</CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-2 text-sm text-muted-foreground">
                        <div className="flex items-center gap-2">
                          <FileText className="h-4 w-4" />
                          {(exam.course ?? exam.subject)?.name ?? "—"}
                        </div>
                        <div className="flex items-center gap-2">
                          <Users className="h-4 w-4" />
                          {exam.class?.name ?? "—"}
                        </div>
                        <div className="flex items-center gap-2">
                          <Clock className="h-4 w-4" />
                          {exam.duration} mins
                        </div>
                      </CardContent>
                      <CardFooter className="flex items-center gap-2">
                        <Button variant="outline" className="flex-1" onClick={() => navigate(`/lms/exams/${exam._id}`)}>
                          Start Quiz
                        </Button>
                      </CardFooter>
                    </Card>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {visible.length === 0 ? (
            <p className="text-sm text-muted-foreground md:col-span-2 lg:col-span-3">Nothing here yet — use "New assessment" to create one.</p>
          ) : visible.map((exam) => (
            <Card className="hover:shadow-md transition-shadow" key={exam._id}>
              <CardHeader>
                <div className="pb-2">
                  <Badge>
                    {exam.isActive
                      ? new Date(exam.dueDate) < date
                        ? "Expired"
                        : "Active"
                      : "Inactive"}
                  </Badge>
                  <Badge variant="outline" className="ml-2">{kindLabel(exam)}</Badge>
                  <span className="text-xs text-muted-foreground ml-2">
                    {new Date(exam.dueDate).toLocaleDateString()}
                  </span>
                </div>
                <CardTitle className="mt-2 text-lg">{exam.title}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm text-muted-foreground">
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4" />
                  {(exam.course ?? exam.subject)?.name ?? "—"}
                </div>
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4" />
                  {exam.class?.name ?? "—"}
                </div>
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4" />
                  {exam.duration} mins
                </div>
              </CardContent>
              <CardFooter className="flex items-center gap-2">
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={() => navigate(`/lms/exams/${exam._id}`)}
                >
                  {isTeacher ? "Manage Questions" : "Start Quiz"}
                </Button>
                {isTeacher && (
                  <Button
                    variant="destructive"
                    size="icon"
                    onClick={() => handleDeleteExam(exam._id)}
                    aria-label={`Delete exam ${exam.title}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              </CardFooter>
            </Card>
          ))}
        </div>
      )}

      <ExamGenerator
        open={isGenOpen}
        onOpenChange={setIsGenOpen}
        defaultKind={tab === "exams" ? "major_exam" : tab === "tests" ? "ca_test" : "quiz"}
        onSuccess={() => (examsResource as any).refetch?.()}
      />
    </div>
  );
};

export default Exams;
