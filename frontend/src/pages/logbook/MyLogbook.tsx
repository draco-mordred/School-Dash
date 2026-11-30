import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { BookOpen, Download, PenLine } from "lucide-react";

// PR B5 — the NEW student logbook layout (replaces the old Overview/Pending/
// Approved/Statistics logbook pages). Simplified: one card per department
// logbook; each page (activity collection block) is a section showing fill
// counts, the A-F grades staff gave, and a Fill form. Each logbook ends with
// its overall grade and exports to Excel/CSV.

interface PageField {
  key: string;
  label: string;
  type: "text" | "number" | "date" | "select" | "textarea";
  options?: string[];
  required?: boolean;
}

interface PageGrade {
  entryId: string;
  grade: string;
  signedAt?: string;
  signedByName?: string;
  note?: string;
}

interface LogbookPageView {
  _id: string;
  title: string;
  activityType: string;
  description?: string;
  fields: PageField[];
  requiredCount?: number;
  order: number;
  active: boolean;
  filled: number;
  approved: number;
  pending: number;
  rejected: number;
  grades?: PageGrade[];
}

interface LogbookView {
  _id: string;
  department: string;
  departmentName?: string;
  title: string;
  description?: string;
  overall?: { grade: string; comment?: string; gradedByName?: string; gradedAt?: string } | null;
  totalPages: number;
  totals: { filled: number; approved: number; pending: number; rejected: number };
  pages: LogbookPageView[];
}

export default function MyLogbook() {
  const { user } = useAuth();
  const myId = String((user as any)?._id ?? (user as any)?.id ?? "");
  const [logbooks, setLogbooks] = useState<LogbookView[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [filling, setFilling] = useState<{ book: LogbookView; page: LogbookPageView } | null>(null);
  const [entryDate, setEntryDate] = useState("");
  const [values, setValues] = useState<Record<string, string>>({});

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.get("/department-logbooks/students/" + myId + "/overview");
      setLogbooks(Array.isArray(res.data?.logbooks) ? res.data.logbooks : []);
    } catch (e: any) {
      toast.error(e?.response?.data?.error || "Failed to load your logbooks.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (myId) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [myId]);

  const openFill = (book: LogbookView, page: LogbookPageView) => {
    const today = new Date().toISOString().slice(0, 10);
    setEntryDate(today);
    const seed: Record<string, string> = {};
    for (const f of page.fields || []) seed[f.key] = "";
    setValues(seed);
    setFilling({ book, page });
  };

  const submitFill = async () => {
    if (!filling) return;
    setBusy(true);
    try {
      await api.post("/department-logbooks/entries", {
        templateId: filling.book._id,
        pageId: filling.page._id,
        entryDate,
        values: (filling.page.fields || []).map((f) => ({ key: f.key, value: values[f.key] ?? "" })),
      });
      toast.success("Submitted — it goes to your department for grading.");
      setFilling(null);
      load();
    } catch (e: any) {
      toast.error(e?.response?.data?.error || "Failed to submit the activity.");
    } finally {
      setBusy(false);
    }
  };

  const exportBook = async (book: LogbookView) => {
    try {
      const res = await api.get("/department-logbooks/export?department=" + encodeURIComponent(book.department), { responseType: "blob" });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: "text/csv" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = "logbook-" + book.department + ".csv";
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (e: any) {
      toast.error(e?.response?.data?.error || "Failed to export the logbook.");
    }
  };

  const gradeBadge = (g: string) => (
    <Badge variant="outline" className="ml-1">{g}</Badge>
  );

  if (loading) {
    return (
      <div className="space-y-3 p-4 md:p-6">
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-28 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-4 p-4 md:p-6">
      <div>
        <h1 className="text-xl font-semibold">My Logbook</h1>
        <p className="text-sm text-muted-foreground">One logbook per department. Fill a page, your department grades it A-F, and the book ends with an overall grade.</p>
      </div>

      {logbooks.length === 0 ? (
        <Card><CardContent className="py-10 text-center text-sm text-muted-foreground">No department logbooks yet. They appear here once your departments set them up.</CardContent></Card>
      ) : (
        logbooks.map((book) => (
          <Card key={book._id}>
            <CardHeader>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <CardTitle className="flex flex-wrap items-center gap-2">
                    <BookOpen className="h-4 w-4" /> {book.title}
                    <Badge variant="outline">{book.department}</Badge>
                    {book.overall ? (
                      <Badge>Overall grade: {book.overall.grade}</Badge>
                    ) : null}
                  </CardTitle>
                  <CardDescription>
                    {book.totals.approved} approved · {book.totals.pending} awaiting grade · {book.totals.rejected} returned
                    {book.overall?.comment ? " · " + book.overall.comment : ""}
                    {book.overall?.gradedByName ? " (graded by " + book.overall.gradedByName + ")" : ""}
                  </CardDescription>
                </div>
                <Button size="sm" variant="outline" onClick={() => exportBook(book)}>
                  <Download className="mr-2 h-4 w-4" /> Export CSV
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-2">
              {(book.pages || []).length === 0 ? (
                <p className="text-sm text-muted-foreground">No pages in this logbook yet.</p>
              ) : (
                (book.pages || []).slice().sort((a, b) => (a.order ?? 0) - (b.order ?? 0)).map((page) => (
                  <div key={page._id} className="rounded-lg border p-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-medium">{page.title}{page.active === false ? " (inactive)" : ""}</p>
                        <p className="text-xs text-muted-foreground">
                          {page.approved} approved · {page.pending} pending · {page.rejected} returned
                          {page.requiredCount ? " · target " + page.requiredCount : ""}
                        </p>
                        {(page.grades || []).length > 0 && (
                          <p className="mt-1 text-xs">
                            Grades:
                            {(page.grades || []).map((g) => (
                              <span key={g.entryId} className="ml-1">
                                {gradeBadge(g.grade)}<span className="text-muted-foreground">{g.signedByName ? " by " + g.signedByName : ""}</span>
                              </span>
                            ))}
                          </p>
                        )}
                      </div>
                      <Button size="sm" variant="outline" disabled={page.active === false} onClick={() => openFill(book, page)}>
                        <PenLine className="mr-2 h-4 w-4" /> Fill page
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        ))
      )}

      {/* Fill page */}
      <Dialog open={!!filling} onOpenChange={(open) => !open && setFilling(null)}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-[560px]">
          <DialogHeader>
            <DialogTitle>{filling ? "Fill — " + filling.page.title : ""}</DialogTitle>
          </DialogHeader>
          {filling && (
            <div className="space-y-3">
              <div className="space-y-1">
                <label className="text-xs font-medium">Date</label>
                <Input type="date" value={entryDate} onChange={(e) => setEntryDate(e.target.value)} />
              </div>
              {(filling.page.fields || []).map((f) => (
                <div key={f.key} className="space-y-1">
                  <label className="text-xs font-medium">{f.label}{f.required ? " *" : ""}</label>
                  {f.type === "textarea" ? (
                    <Textarea value={values[f.key] ?? ""} onChange={(e) => setValues({ ...values, [f.key]: e.target.value })} />
                  ) : f.type === "select" ? (
                    <Select value={values[f.key] ?? ""} onValueChange={(v) => setValues({ ...values, [f.key]: v })}>
                      <SelectTrigger><SelectValue placeholder="Choose…" /></SelectTrigger>
                      <SelectContent>
                        {(f.options || []).map((o) => (
                          <SelectItem key={o} value={o}>{o}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : (
                    <Input type={f.type === "number" ? "number" : f.type === "date" ? "date" : "text"} value={values[f.key] ?? ""} onChange={(e) => setValues({ ...values, [f.key]: e.target.value })} />
                  )}
                </div>
              ))}
              <p className="text-xs text-muted-foreground">Your department's consultant, teacher or resident grades this A-F after you submit.</p>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setFilling(null)}>Cancel</Button>
            <Button onClick={submitFill} disabled={busy}>Submit for grading</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
