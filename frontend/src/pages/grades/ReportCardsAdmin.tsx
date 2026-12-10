import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { ChevronDown, ChevronRight, Download, Loader2, Printer, RefreshCw } from "lucide-react";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

// PR A5 — admin report cards: per-student per-session GPA + cumulative GPA for
// a class. Exports: CSV (opens in Excel) and the browser print dialog
// (Save as PDF) — both generated client-side from the class payload.

interface SessionGpaRow {
  name: string;
  gpa: number;
  courseCount: number;
  creditUnits: number;
}

interface CourseRow {
  courseId: string;
  courseCode: string;
  courseName: string;
  session: string;
  creditUnits: number;
  weightedPercent: number;
  letter: string;
  gradePoints: number;
  passed: boolean;
}

interface StudentReport {
  _id: string;
  name: string;
  idNumber: string;
  className: string | null;
  sessions: SessionGpaRow[];
  cumulativeGpa: number;
  totalCredits: number;
  courses: CourseRow[];
}

interface ReportData {
  className: string | null;
  gpaScale: number;
  students: StudentReport[];
}

const csvEscape = (value: unknown) => {
  const s = String(value ?? "");
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};

const ReportCardsAdmin = () => {
  const [classOptions, setClassOptions] = useState<Array<{ id: string; name: string; studentCount: number }>>([]);
  const [classId, setClassId] = useState("");
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState<ReportData | null>(null);
  const [expanded, setExpanded] = useState<string[]>([]);

  const loadClassOptions = useCallback(async () => {
    try {
      const res = await api.get("/rotation-schedules/generator-options", { timeout: 90000 });
      setClassOptions(res.data?.classes ?? []);
    } catch {
      // silent — class list is populated when the endpoint is available
    }
  }, []);

  const load = useCallback(async () => {
    if (!classId) return;
    setLoading(true);
    try {
      const res = await api.get("/grades/report-cards?classId=" + encodeURIComponent(classId), { timeout: 90000 });
      setReport(res.data ?? null);
      setExpanded([]);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Failed to load report cards");
    } finally {
      setLoading(false);
    }
  }, [classId]);

  useEffect(() => {
    void loadClassOptions();
  }, [loadClassOptions]);

  const sessionNames = useMemo(() => {
    const names: string[] = [];
    for (const st of report?.students ?? []) {
      for (const s of st.sessions) {
        if (names.indexOf(s.name) < 0) names.push(s.name);
      }
    }
    return names;
  }, [report]);

  const sessionGpa = (st: StudentReport, name: string) => {
    const found = st.sessions.find((s) => s.name === name);
    return found ? found.gpa.toFixed(2) : "-";
  };

  const toggleRow = (id: string) => {
    setExpanded((prev) => (prev.indexOf(id) >= 0 ? prev.filter((x) => x !== id) : prev.concat([id])));
  };

  const downloadCsv = () => {
    if (!report) return;
    const lines: string[] = [];
    lines.push(
      ["Student", "ID number", "Class"].concat(sessionNames.map((n) => "GPA " + n)).concat(["Cumulative GPA", "Total credits"]).map(csvEscape).join(",")
    );
    for (const st of report.students) {
      lines.push(
        [st.name, st.idNumber, st.className ?? ""].concat(sessionNames.map((n) => sessionGpa(st, n))).concat([st.cumulativeGpa.toFixed(2), st.totalCredits]).map(csvEscape).join(",")
      );
    }
    lines.push("");
    lines.push(["Student", "ID number", "Session", "Course", "Units", "Total %", "Grade", "Points", "Status"].map(csvEscape).join(","));
    for (const st of report.students) {
      for (const c of st.courses) {
        lines.push(
          [st.name, st.idNumber, c.session, ((c.courseCode || "") + " " + (c.courseName || "")).trim(), c.creditUnits, c.weightedPercent, c.letter, c.gradePoints, c.passed ? "Passed" : "Not passed"].map(csvEscape).join(",")
        );
      }
    }
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "report-cards-" + (report.className || "class") + ".csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast.success("CSV downloaded — opens directly in Excel");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 print:hidden">
        <h1 className="text-3xl font-bold tracking-tight">Report cards</h1>
        <p className="text-muted-foreground">
          Per-student session GPA split and cumulative GPA for one class, with Excel (CSV) and
          PDF (print) exports. Released results only.
        </p>
      </div>

      <Card className="print:hidden">
        <CardHeader>
          <CardTitle className="text-lg">Choose a class</CardTitle>
          <CardDescription>Report cards are built from released course grades per academic session.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap items-end gap-3">
            <div className="space-y-1">
              <Label htmlFor="rc-class">Class</Label>
              <select
                id="rc-class"
                className="h-9 rounded-md border bg-background px-3 text-sm"
                value={classId}
                onChange={(e) => setClassId(e.target.value)}
              >
                <option value="">Select a class...</option>
                {classOptions.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.studentCount} student{c.studentCount === 1 ? "" : "s"})
                  </option>
                ))}
              </select>
            </div>
            <Button onClick={() => void load()} disabled={!classId || loading}>
              {loading ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-1 h-4 w-4" />}
              Load report cards
            </Button>
            {report && (
              <>
                <Button variant="outline" onClick={downloadCsv}>
                  <Download className="mr-1 h-4 w-4" /> Download CSV (Excel)
                </Button>
                <Button variant="outline" onClick={() => window.print()}>
                  <Printer className="mr-1 h-4 w-4" /> Print / Save as PDF
                </Button>
              </>
            )}
          </div>
        </CardContent>
      </Card>

      {report && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">
              {report.className ?? "Report cards"}
              <span className="ml-2 text-sm font-normal text-muted-foreground">
                {report.students.length} student{report.students.length === 1 ? "" : "s"} · GPA scale {report.gpaScale}
              </span>
            </CardTitle>
            <CardDescription className="print:hidden">
              Click a row to see the course breakdown behind the GPAs.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {report.students.length === 0 ? (
              <div className="rounded-xl border border-dashed bg-muted/20 p-8 text-center text-sm text-muted-foreground">
                No released results for this class yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                      <th className="py-2 pr-3">Student</th>
                      {sessionNames.map((n) => (
                        <th key={n} className="px-3 py-2">{n} GPA</th>
                      ))}
                      <th className="px-3 py-2">Cumulative</th>
                      <th className="px-3 py-2">Units</th>
                      <th className="px-3 py-2 print:hidden"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.students.map((st) => (
                      <>
                        <tr key={st._id} className="border-b">
                          <td className="py-3 pr-3">
                            <div className="font-medium">{st.name}</div>
                            {st.idNumber ? (
                              <div className="text-xs text-muted-foreground">{st.idNumber}</div>
                            ) : null}
                          </td>
                          {sessionNames.map((n) => (
                            <td key={n} className="px-3 py-3">{sessionGpa(st, n)}</td>
                          ))}
                          <td className="px-3 py-3 font-semibold">{st.cumulativeGpa.toFixed(2)}</td>
                          <td className="px-3 py-3">{st.totalCredits}</td>
                          <td className="px-3 py-3 print:hidden">
                            <Button variant="ghost" size="sm" onClick={() => toggleRow(st._id)}>
                              {expanded.indexOf(st._id) >= 0 ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                            </Button>
                          </td>
                        </tr>
                        {expanded.indexOf(st._id) >= 0 && (
                          <tr key={st._id + "-courses"} className="border-b bg-muted/30">
                            <td colSpan={3 + sessionNames.length + 2} className="px-3 py-3">
                              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">Course breakdown</p>
                              <table className="w-full text-xs">
                                <thead>
                                  <tr className="text-left text-muted-foreground">
                                    <th className="py-1 pr-3">Session</th>
                                    <th className="px-2 py-1">Course</th>
                                    <th className="px-2 py-1">Units</th>
                                    <th className="px-2 py-1">Total</th>
                                    <th className="px-2 py-1">Grade</th>
                                    <th className="px-2 py-1">Points</th>
                                    <th className="px-2 py-1">Status</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {st.courses.map((c) => (
                                    <tr key={c.courseId} className="border-t first:border-0">
                                      <td className="py-1 pr-3">{c.session}</td>
                                      <td className="px-2 py-1">{((c.courseCode || "") + " " + (c.courseName || "")).trim() || "Course"}</td>
                                      <td className="px-2 py-1">{c.creditUnits}</td>
                                      <td className="px-2 py-1">{c.weightedPercent}%</td>
                                      <td className="px-2 py-1">{c.letter}</td>
                                      <td className="px-2 py-1">{c.gradePoints}</td>
                                      <td className="px-2 py-1">
                                        <Badge
                                          className={
                                            c.passed
                                              ? "bg-emerald-500/15 text-emerald-600"
                                              : "bg-red-500/15 text-red-600"
                                          }
                                        >
                                          {c.passed ? "Passed" : "Not passed"}
                                        </Badge>
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </td>
                          </tr>
                        )}
                      </>
                    ))}
                  </tbody>
                </table>
              </div>
            )
            }
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default ReportCardsAdmin;
