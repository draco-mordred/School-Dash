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
import { Checkbox } from "@/components/ui/checkbox";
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
import { Award, BookOpen, Download, FilePlus2, History, Pencil, PenLine, Trash2, X } from "lucide-react";

// PR B4 — per-department logbooks: staff/admin management UI.
// Logbooks as cards, pages as editable sections (activity collection blocks),
// plus the per-activity signing queue. Page content layouts will be refined
// from design images (fields schema is flexible).

interface PageField {
  key: string;
  label: string;
  type: "text" | "number" | "date" | "select" | "textarea";
  options?: any;
  required?: boolean;
}

interface LogbookPage {
  _id: string;
  title: string;
  activityType: string;
  description?: string;
  fields: PageField[];
  requiredCount?: number;
  order: number;
  active: boolean;
}

interface OverallAssessment {
  _id?: string;
  student?: { _id?: string; name?: string } | string | null;
  grade: string;
  comment?: string;
  gradedByName?: string;
  gradedAt?: string;
}

interface LogbookTemplate {
  _id: string;
  department: string;
  departmentName: string;
  title: string;
  description?: string;
  pages: LogbookPage[];
  overallAssessments?: OverallAssessment[];
}

interface PageEntryValue { key: string; label?: string; value: string }

interface PendingEntry {
  _id: string;
  department: string;
  departmentName?: string;
  pageTitle: string;
  activityType: string;
  entryDate: string;
  values: PageEntryValue[];
  student?: { _id?: string; name?: string } | null;
}

const ACTIVITY_TYPES = [
  "clerking", "ward_round", "clinic", "theatre", "call_duty", "other",
];

const GRADES = ["A", "B", "C", "D", "E", "F"];

const EMPTY_FIELD: PageField = { key: "", label: "", type: "text", required: false };

export default function DepartmentLogbooks() {
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  const isStaff = isAdmin || ["teacher", "unitconsultant", "unitresident"].includes(String(user?.role ?? ""));
  // PR B5 — grading (sign + overall) is done by the top 3: consultant, teacher, resident. Admin override.
  const canGrade = isAdmin || ["unitconsultant", "teacher", "unitresident"].includes(String(user?.role ?? ""));

  const [tab, setTab] = useState<"logbooks" | "pending">("logbooks");
  const [templates, setTemplates] = useState<LogbookTemplate[]>([]);
  const [pending, setPending] = useState<PendingEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  // Pre-B2 backfill — stamp department/group/supervisor onto old entries that
  // show under "Unassigned" (admin-only one-shot maintenance action).
  const [backfilling, setBackfilling] = useState(false);
  const runBackfill = async () => {
    setBackfilling(true);
    try {
      const res = await api.post("/activity-entries/backfill", {}, { timeout: 120000 });
      const o = res.data ?? {};
      toast.success(
        "Backfill done: " + (o.updated ?? 0) + " of " + (o.scanned ?? 0) + " entries stamped (" + (o.stillUnassigned ?? 0) + " left unassigned)"
      );
    } catch (err: any) {
      toast.error(err?.response?.data?.message || err?.response?.data?.error || "Backfill failed");
    } finally {
      setBackfilling(false);
    }
  };

  const [showNewBook, setShowNewBook] = useState(false);
  const [newDeptLabel, setNewDeptLabel] = useState("");

  const [editingBook, setEditingBook] = useState<LogbookTemplate | null>(null);

  const [editingPage, setEditingPage] = useState<{ book: LogbookTemplate; page: LogbookPage | null } | null>(null);
  const [pageTitle, setPageTitle] = useState("");
  const [pageActivity, setPageActivity] = useState("clerking");
  const [pageDescription, setPageDescription] = useState("");
  const [pageRequiredCount, setPageRequiredCount] = useState("0");
  const [pageFields, setPageFields] = useState<PageField[]>([{ ...EMPTY_FIELD }]);

  const [signingEntry, setSigningEntry] = useState<PendingEntry | null>(null);
  const [signNote, setSignNote] = useState("");
  const [signGrade, setSignGrade] = useState("");
  const [gradingBook, setGradingBook] = useState<LogbookTemplate | null>(null);
  const [overallStudentId, setOverallStudentId] = useState("");
  const [overallGrade, setOverallGrade] = useState("");
  const [overallComment, setOverallComment] = useState("");
  const [rejectingEntry, setRejectingEntry] = useState<PendingEntry | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  const loadTemplates = async () => {
    setLoading(true);
    try {
      const res = await api.get("/department-logbooks/templates");
      setTemplates(Array.isArray(res.data?.templates) ? res.data.templates : []);
    } catch (e: any) {
      toast.error(e?.response?.data?.error || "Failed to load department logbooks.");
    } finally {
      setLoading(false);
    }
  };

  const loadPending = async () => {
    try {
      const res = await api.get("/department-logbooks/pending");
      setPending(Array.isArray(res.data?.entries) ? res.data.entries : []);
    } catch (e: any) {
      toast.error(e?.response?.data?.error || "Failed to load pending activities.");
    }
  };

  useEffect(() => {
    if (!isStaff) return;
    loadTemplates();
    loadPending();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isStaff]);

  const resetPageForm = () => {
    setPageTitle("");
    setPageActivity("clerking");
    setPageDescription("");
    setPageRequiredCount("0");
    setPageFields([{ ...EMPTY_FIELD }]);
  };

  const openAddPage = (book: LogbookTemplate) => {
    resetPageForm();
    setEditingPage({ book, page: null });
  };

  const openEditPage = (book: LogbookTemplate, page: LogbookPage) => {
    setPageTitle(page.title);
    setPageActivity(page.activityType);
    setPageDescription(page.description || "");
    setPageRequiredCount(String(page.requiredCount ?? 0));
    setPageFields((page.fields || []).map((f) => ({ ...f })));
    setEditingPage({ book, page });
  };

  const savePage = async () => {
    if (!editingPage) return;
    const fields = pageFields
      .filter((f) => f.key.trim() && f.label.trim())
      .map((f) => ({
        key: f.key.trim(),
        label: f.label.trim(),
        type: f.type,
        options: f.type === "select" ? String(f.options || "").split(",").map((o: string) => o.trim()).filter(Boolean) : undefined,
        required: !!f.required,
      }));
    const body = {
      title: pageTitle.trim(),
      activityType: pageActivity,
      description: pageDescription.trim(),
      requiredCount: parseInt(pageRequiredCount || "0", 10) || 0,
      fields,
    };
    if (!body.title || !body.activityType) {
      toast.error("Page needs a title and an activity type.");
      return;
    }
    setBusy(true);
    try {
      if (editingPage.page) {
        await api.put("/department-logbooks/templates/" + editingPage.book._id + "/pages/" + editingPage.page._id, body);
        toast.success("Page updated.");
      } else {
        await api.post("/department-logbooks/templates/" + editingPage.book._id + "/pages", body);
        toast.success("Page added — it now shows for students.");
      }
      setEditingPage(null);
      loadTemplates();
    } catch (e: any) {
      toast.error(e?.response?.data?.error || "Failed to save the page.");
    } finally {
      setBusy(false);
    }
  };

  const deletePage = async (book: LogbookTemplate, page: LogbookPage) => {
    if (!window.confirm("Delete the page '" + page.title + "' from " + book.title + "? Filled activities on it stay in the records.")) return;
    setBusy(true);
    try {
      await api.delete("/department-logbooks/templates/" + book._id + "/pages/" + page._id);
      toast.success("Page deleted.");
      loadTemplates();
    } catch (e: any) {
      toast.error(e?.response?.data?.error || "Failed to delete the page.");
    } finally {
      setBusy(false);
    }
  };

  const createBook = async () => {
    if (!newDeptLabel.trim()) return;
    setBusy(true);
    try {
      await api.post("/department-logbooks/templates", { department: newDeptLabel.trim() });
      toast.success("Logbook created with default pages.");
      setShowNewBook(false);
      setNewDeptLabel("");
      loadTemplates();
    } catch (e: any) {
      toast.error(e?.response?.data?.error || "Failed to create the logbook.");
    } finally {
      setBusy(false);
    }
  };

  const saveBook = async () => {
    if (!editingBook) return;
    setBusy(true);
    try {
      await api.put("/department-logbooks/templates/" + editingBook._id, {
        title: editingBook.title,
        description: editingBook.description,
      });
      toast.success("Logbook updated.");
      setEditingBook(null);
      loadTemplates();
    } catch (e: any) {
      toast.error(e?.response?.data?.error || "Failed to update the logbook.");
    } finally {
      setBusy(false);
    }
  };

  const deleteBook = async (book: LogbookTemplate) => {
    if (!window.confirm("Delete the ENTIRE " + book.title + " and all its filled activities? This cannot be undone.")) return;
    setBusy(true);
    try {
      await api.delete("/department-logbooks/templates/" + book._id);
      toast.success("Logbook deleted.");
      loadTemplates();
    } catch (e: any) {
      toast.error(e?.response?.data?.error || "Failed to delete the logbook.");
    } finally {
      setBusy(false);
    }
  };

  const exportBook = async (book: LogbookTemplate) => {
    try {
      const res = await api.get("/department-logbooks/export?department=" + encodeURIComponent(book.department), { responseType: "blob" });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: "text/csv" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = "department-logbook-" + book.department + ".csv";
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (e: any) {
      toast.error(e?.response?.data?.error || "Failed to export the logbook.");
    }
  };

  const saveOverallGrade = async () => {
    if (!gradingBook) return;
    if (!overallStudentId.trim() || !overallGrade) {
      toast.error("A student ID and a grade from A to F are required.");
      return;
    }
    setBusy(true);
    try {
      await api.post(
        "/department-logbooks/templates/" + gradingBook._id + "/students/" + overallStudentId.trim() + "/overall-grade",
        { grade: overallGrade, comment: overallComment.trim() }
      );
      toast.success("Overall grade saved — students see it as the final page of their logbook.");
      setGradingBook(null);
      setOverallStudentId("");
      setOverallGrade("");
      setOverallComment("");
      loadTemplates();
    } catch (e: any) {
      toast.error(e?.response?.data?.error || "Failed to save the overall grade.");
    } finally {
      setBusy(false);
    }
  };

  const signEntry = async () => {
    if (!signingEntry) return;
    if (!signGrade) {
      toast.error("Pick a grade from A to F for this activity.");
      return;
    }
    setBusy(true);
    try {
      await api.post("/department-logbooks/entries/" + signingEntry._id + "/sign", { note: signNote, grade: signGrade });
      toast.success("Activity signed and graded.");
      setSigningEntry(null);
      setSignNote("");
      setSignGrade("");
      loadPending();
    } catch (e: any) {
      toast.error(e?.response?.data?.error || "Failed to sign the activity.");
    } finally {
      setBusy(false);
    }
  };

  const rejectEntry = async () => {
    if (!rejectingEntry) return;
    if (!rejectReason.trim()) {
      toast.error("A rejection reason is required.");
      return;
    }
    setBusy(true);
    try {
      await api.post("/department-logbooks/entries/" + rejectingEntry._id + "/reject", { reason: rejectReason.trim() });
      toast.success("Activity rejected — the student can resubmit.");
      setRejectingEntry(null);
      setRejectReason("");
      loadPending();
    } catch (e: any) {
      toast.error(e?.response?.data?.error || "Failed to reject the activity.");
    } finally {
      setBusy(false);
    }
  };

  if (!isStaff) {
    return (
      <div className="p-6">
        <Card><CardContent className="py-10 text-center text-sm text-muted-foreground">Only clinical/teaching staff and admins can manage department logbooks.</CardContent></Card>
      </div>
    );
  }

  return (
    <div className="space-y-4 p-4 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Department Logbooks</h1>
          <p className="text-sm text-muted-foreground">One logbook per department; each page is an activity collection block students fill and get signed.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant={tab === "logbooks" ? "default" : "outline"} onClick={() => setTab("logbooks")}>Logbooks</Button>
          <Button variant={tab === "pending" ? "default" : "outline"} onClick={() => setTab("pending")}>
            Pending signatures {pending.length > 0 ? "(" + pending.length + ")" : ""}
          </Button>
          {isAdmin && (
            <Button variant="outline" onClick={() => setShowNewBook(true)}>
              <FilePlus2 className="mr-2 h-4 w-4" /> New logbook
            </Button>
          )}
          {isAdmin && (
            <Button variant="outline" onClick={() => void runBackfill()} disabled={backfilling}>
              <History className="mr-2 h-4 w-4" /> {backfilling ? "Backfilling..." : "Backfill old entries"}
            </Button>
          )}
        </div>
      </div>

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : tab === "logbooks" ? (
        templates.length === 0 ? (
          <Card><CardContent className="py-10 text-center text-sm text-muted-foreground">No department logbooks yet. {isAdmin ? "Create the first one." : "Ask an admin to create them."}</CardContent></Card>
        ) : (
          templates.map((book) => (
            <Card key={book._id}>
              <CardHeader>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <BookOpen className="h-4 w-4" /> {book.title}
                      <Badge variant="outline">{book.department}</Badge>
                    </CardTitle>
                    <CardDescription>{book.description || book.departmentName}</CardDescription>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="outline" onClick={() => openAddPage(book)}>
                      <FilePlus2 className="mr-2 h-4 w-4" /> Add page
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => exportBook(book)}>
                      <Download className="mr-2 h-4 w-4" /> Export CSV
                    </Button>
                    {canGrade && (
                      <Button size="sm" variant="outline" onClick={() => { setGradingBook(book); setOverallStudentId(""); setOverallGrade(""); setOverallComment(""); }}>
                        <Award className="mr-2 h-4 w-4" /> Overall grades
                      </Button>
                    )}
                    {isAdmin && (
                      <>
                        <Button size="sm" variant="outline" onClick={() => setEditingBook({ ...book })}>
                          <Pencil className="mr-2 h-4 w-4" /> Edit
                        </Button>
                        <Button size="sm" variant="destructive" onClick={() => deleteBook(book)}>
                          <Trash2 className="mr-2 h-4 w-4" />
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {(book.pages || []).length === 0 ? (
                  <p className="text-sm text-muted-foreground">No pages yet — add the first activity block.</p>
                ) : (
                  <div className="grid gap-2 md:grid-cols-2">
                    {(book.pages || []).slice().sort((a, b) => (a.order ?? 0) - (b.order ?? 0)).map((page) => (
                      <div key={page._id} className="rounded-lg border p-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium">{page.title}</p>
                            <p className="text-xs text-muted-foreground">
                              {page.activityType} · {page.fields?.length || 0} fields
                              {page.requiredCount ? " · target " + page.requiredCount : ""}
                              {page.active === false ? " · inactive" : ""}
                            </p>
                            {page.description ? <p className="mt-1 text-xs text-muted-foreground">{page.description}</p> : null}
                          </div>
                          <div className="flex shrink-0 gap-1">
                            <Button size="sm" variant="ghost" onClick={() => openEditPage(book, page)}>
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button size="sm" variant="ghost" onClick={() => deletePage(book, page)}>
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          ))
        )
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Activities awaiting signature</CardTitle>
            <CardDescription>Grading (A-F per activity + overall) is coordinated by the department consultant, teacher and resident.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {pending.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">Nothing pending — all filled activities are handled.</p>
            ) : (
              pending.map((entry) => (
                <div key={entry._id} className="rounded-lg border p-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-medium">
                        {entry.pageTitle || entry.activityType}
                        <Badge variant="outline" className="ml-2">{entry.department}</Badge>
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {entry.student?.name || "Student"} · {entry.entryDate ? new Date(entry.entryDate).toISOString().slice(0, 10) : ""}
                      </p>
                      <div className="mt-2 grid gap-1">
                        {(entry.values || []).filter((v) => v.value).map((v) => (
                          <p key={v.key} className="text-xs"><span className="font-medium">{v.label || v.key}:</span> {v.value}</p>
                        ))}
                      </div>
                    </div>
                    <div className="flex shrink-0 gap-2">
                      {canGrade ? (
                        <Button size="sm" onClick={() => { setSigningEntry(entry); setSignNote(""); setSignGrade(""); }}>
                          <PenLine className="mr-2 h-4 w-4" /> Sign & grade
                        </Button>
                      ) : (
                        <span className="self-center text-xs text-muted-foreground">Consultant, teacher or resident grades this</span>
                      )}
                      <Button size="sm" variant="outline" onClick={() => { setRejectingEntry(entry); setRejectReason(""); }}>
                        <X className="mr-2 h-4 w-4" /> Reject
                      </Button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      )}

      {/* New logbook (admin) */}
      <Dialog open={showNewBook} onOpenChange={setShowNewBook}>
        <DialogContent>
          <DialogHeader><DialogTitle>New department logbook</DialogTitle></DialogHeader>
          <div className="space-y-2">
            <label className="text-xs font-medium">Department (name or code, e.g. "Obstetrics" or "OBG")</label>
            <Input value={newDeptLabel} onChange={(e) => setNewDeptLabel(e.target.value)} placeholder="Obstetrics" />
            <p className="text-xs text-muted-foreground">Seeded with default pages (clerking, ward round, clinic, theatre, call duty, other) — editable afterwards.</p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowNewBook(false)}>Cancel</Button>
            <Button onClick={createBook} disabled={busy}>Create</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit logbook (admin) */}
      <Dialog open={!!editingBook} onOpenChange={(open) => !open && setEditingBook(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Edit {editingBook?.title}</DialogTitle></DialogHeader>
          {editingBook && (
            <div className="space-y-3">
              <div className="space-y-1">
                <label className="text-xs font-medium">Title</label>
                <Input value={editingBook.title} onChange={(e) => setEditingBook({ ...editingBook, title: e.target.value })} />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium">Description</label>
                <Textarea value={editingBook.description || ""} onChange={(e) => setEditingBook({ ...editingBook, description: e.target.value })} />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingBook(null)}>Cancel</Button>
            <Button onClick={saveBook} disabled={busy}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add / edit page */}
      <Dialog open={!!editingPage} onOpenChange={(open) => !open && setEditingPage(null)}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-[640px]">
          <DialogHeader><DialogTitle>{editingPage?.page ? "Edit page" : "Add page"}{editingPage ? " — " + editingPage.book.title : ""}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <label className="text-xs font-medium">Page title</label>
                <Input value={pageTitle} onChange={(e) => setPageTitle(e.target.value)} placeholder="e.g. Clerking" />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium">Activity type</label>
                <Select value={pageActivity} onValueChange={setPageActivity}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {ACTIVITY_TYPES.map((t) => (
                      <SelectItem key={t} value={t}>{t.replace(/_/g, " ")}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">Description</label>
              <Input value={pageDescription} onChange={(e) => setPageDescription(e.target.value)} placeholder="What this page collects" />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">Target number of activities (0 = none)</label>
              <Input type="number" min="0" value={pageRequiredCount} onChange={(e) => setPageRequiredCount(e.target.value)} />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium">Fields (the info students fill on this page)</label>
                <Button size="sm" variant="outline" onClick={() => setPageFields([...pageFields, { ...EMPTY_FIELD }])}>+ Field</Button>
              </div>
              {pageFields.map((f, idx) => (
                <div key={idx} className="grid grid-cols-[1fr_1fr_auto] items-center gap-2 rounded border p-2">
                  <Input placeholder="key" value={f.key} onChange={(e) => {
                    const next = [...pageFields];
                    next[idx] = { ...next[idx], key: e.target.value };
                    setPageFields(next);
                  }} />
                  <Input placeholder="label" value={f.label} onChange={(e) => {
                    const next = [...pageFields];
                    next[idx] = { ...next[idx], label: e.target.value };
                    setPageFields(next);
                  }} />
                  <Button size="sm" variant="ghost" onClick={() => setPageFields(pageFields.filter((_, i) => i !== idx))}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                  <Select value={f.type} onValueChange={(v) => {
                    const next = [...pageFields];
                    next[idx] = { ...next[idx], type: v as PageField["type"] };
                    setPageFields(next);
                  }}>
                    <SelectTrigger className="col-span-2"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="text">text</SelectItem>
                      <SelectItem value="number">number</SelectItem>
                      <SelectItem value="date">date</SelectItem>
                      <SelectItem value="textarea">textarea</SelectItem>
                      <SelectItem value="select">select</SelectItem>
                    </SelectContent>
                  </Select>
                  {f.type === "select" ? (
                    <Input placeholder="options, comma-separated" value={String(f.options || "")} onChange={(e) => {
                      const next = [...pageFields];
                      next[idx] = { ...next[idx], options: e.target.value };
                      setPageFields(next);
                    }} />
                  ) : null}
                  <label className="flex items-center gap-2 text-xs">
                    <Checkbox checked={!!f.required} onCheckedChange={(checked) => {
                      const next = [...pageFields];
                      next[idx] = { ...next[idx], required: !!checked };
                      setPageFields(next);
                    }} />
                    Required
                  </label>
                </div>
              ))}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditingPage(null)}>Cancel</Button>
            <Button onClick={savePage} disabled={busy}>{editingPage?.page ? "Save page" : "Add page"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Sign activity */}
      <Dialog open={!!signingEntry} onOpenChange={(open) => !open && setSigningEntry(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Sign activity</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">
            {signingEntry?.pageTitle} · {signingEntry?.student?.name}
          </p>
          <div className="space-y-1">
            <label className="text-xs font-medium">Grade (A-F, required)</label>
            <Select value={signGrade} onValueChange={setSignGrade}>
              <SelectTrigger><SelectValue placeholder="Pick a grade" /></SelectTrigger>
              <SelectContent>
                {GRADES.map((g) => (
                  <SelectItem key={g} value={g}>{g}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Textarea placeholder="Optional note" value={signNote} onChange={(e) => setSignNote(e.target.value)} />
          <DialogFooter>
            <Button variant="outline" onClick={() => setSigningEntry(null)}>Cancel</Button>
            <Button onClick={signEntry} disabled={busy}>Sign & grade</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Overall logbook grade (final page) */}
      <Dialog open={!!gradingBook} onOpenChange={(open) => !open && setGradingBook(null)}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-[560px]">
          <DialogHeader><DialogTitle>Overall grades — {gradingBook?.title}</DialogTitle></DialogHeader>
          <p className="text-xs text-muted-foreground">The overall grade is the final page of this logbook: it sums up the student's performance across all its activity pages.</p>
          {(gradingBook?.overallAssessments || []).length > 0 && (
            <div className="space-y-1 rounded border p-2">
              {(gradingBook?.overallAssessments || []).map((oa, i) => (
                <p key={i} className="text-xs">
                  <span className="font-medium">{typeof oa.student === "object" && oa.student ? (oa.student as any).name : "Student"}</span>{" — "}{oa.grade}
                  {oa.comment ? " · " + oa.comment : ""}
                  {oa.gradedByName ? " · by " + oa.gradedByName : ""}
                </p>
              ))}
            </div>
          )}
          <div className="space-y-2">
            <div className="space-y-1">
              <label className="text-xs font-medium">Student ID (the student whose logbook to grade)</label>
              <Input value={overallStudentId} onChange={(e) => setOverallStudentId(e.target.value)} placeholder="Paste the student's ID" />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">Overall grade (A-F)</label>
              <Select value={overallGrade} onValueChange={setOverallGrade}>
                <SelectTrigger><SelectValue placeholder="Pick a grade" /></SelectTrigger>
                <SelectContent>
                  {GRADES.map((g) => (
                    <SelectItem key={g} value={g}>{g}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium">Comment (optional)</label>
              <Textarea value={overallComment} onChange={(e) => setOverallComment(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setGradingBook(null)}>Cancel</Button>
            <Button onClick={saveOverallGrade} disabled={busy}>Save overall grade</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reject activity */}
      <Dialog open={!!rejectingEntry} onOpenChange={(open) => !open && setRejectingEntry(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Reject activity</DialogTitle></DialogHeader>
          <Textarea placeholder="Reason (required — the student sees this)" value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} />
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectingEntry(null)}>Cancel</Button>
            <Button variant="destructive" onClick={rejectEntry} disabled={busy}>Reject</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
