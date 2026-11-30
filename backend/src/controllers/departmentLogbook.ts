// PR B3 — per-department logbook routes controller.
import type { Request, Response } from "express";
import departmentLogbookService from "../services/departmentLogbookService";

const actor = (req: Request) => ({
  _id: String((req as any).user?._id ?? ""),
  role: String((req as any).user?.role ?? ""),
  name: String((req as any).user?.name ?? ""),
});

export const listTemplates = async (req: Request, res: Response) => {
  try {
    const result = await departmentLogbookService.listTemplates();
    return res.status(200).json({ templates: result.templates });
  } catch (error) {
    console.error("Error listing department logbooks:", error);
    return res.status(500).json({ error: "Failed to list department logbooks." });
  }
};

export const getTemplate = async (req: Request, res: Response) => {
  try {
    const result = await departmentLogbookService.getTemplateByDepartment(String((req as any).params.department));
    if (!result.success) return res.status(400).json({ error: result.error });
    return res.status(200).json({ template: result.template });
  } catch (error) {
    console.error("Error fetching department logbook:", error);
    return res.status(500).json({ error: "Failed to fetch department logbook." });
  }
};

export const createTemplate = async (req: Request, res: Response) => {
  try {
    const result = await departmentLogbookService.createTemplate(req.body, actor(req));
    if (!result.success) return res.status(result.error?.includes("admin") ? 403 : 400).json({ error: result.error });
    return res.status(201).json({ template: result.template });
  } catch (error) {
    console.error("Error creating department logbook:", error);
    return res.status(500).json({ error: "Failed to create department logbook." });
  }
};

export const updateTemplate = async (req: Request, res: Response) => {
  try {
    const result = await departmentLogbookService.updateTemplate((req as any).params.templateId, req.body, actor(req));
    if (!result.success) return res.status(result.error?.includes("admin") ? 403 : result.error?.includes("not found") ? 404 : 400).json({ error: result.error });
    return res.status(200).json({ template: result.template });
  } catch (error) {
    console.error("Error updating department logbook:", error);
    return res.status(500).json({ error: "Failed to update department logbook." });
  }
};

export const deleteTemplate = async (req: Request, res: Response) => {
  try {
    const result = await departmentLogbookService.deleteTemplate((req as any).params.templateId, actor(req));
    if (!result.success) return res.status(result.error?.includes("admin") ? 403 : result.error?.includes("not found") ? 404 : 400).json({ error: result.error });
    return res.status(200).json({ message: "Logbook deleted." });
  } catch (error) {
    console.error("Error deleting department logbook:", error);
    return res.status(500).json({ error: "Failed to delete department logbook." });
  }
};

export const addPage = async (req: Request, res: Response) => {
  try {
    const result = await departmentLogbookService.addPage((req as any).params.templateId, req.body, actor(req));
    if (!result.success) return res.status(result.error?.includes("Only staff") ? 403 : result.error?.includes("not found") ? 404 : 400).json({ error: result.error });
    return res.status(201).json({ template: result.template });
  } catch (error) {
    console.error("Error adding logbook page:", error);
    return res.status(500).json({ error: "Failed to add logbook page." });
  }
};

export const updatePage = async (req: Request, res: Response) => {
  try {
    const result = await departmentLogbookService.updatePage((req as any).params.templateId, (req as any).params.pageId, req.body, actor(req));
    if (!result.success) return res.status(result.error?.includes("Only staff") ? 403 : result.error?.includes("not found") ? 404 : 400).json({ error: result.error });
    return res.status(200).json({ template: result.template });
  } catch (error) {
    console.error("Error updating logbook page:", error);
    return res.status(500).json({ error: "Failed to update logbook page." });
  }
};

export const deletePage = async (req: Request, res: Response) => {
  try {
    const result = await departmentLogbookService.deletePage((req as any).params.templateId, (req as any).params.pageId, actor(req));
    if (!result.success) return res.status(result.error?.includes("Only staff") ? 403 : result.error?.includes("not found") ? 404 : 400).json({ error: result.error });
    return res.status(200).json({ template: result.template });
  } catch (error) {
    console.error("Error deleting logbook page:", error);
    return res.status(500).json({ error: "Failed to delete logbook page." });
  }
};

export const submitEntry = async (req: Request, res: Response) => {
  try {
    const result = await departmentLogbookService.submitPageEntry(req.body, actor(req));
    if (!result.success) return res.status(400).json({ error: result.error });
    return res.status(201).json({ entry: result.entry });
  } catch (error) {
    console.error("Error submitting logbook entry:", error);
    return res.status(500).json({ error: "Failed to submit logbook entry." });
  }
};

export const myEntries = async (req: Request, res: Response) => {
  try {
    const q = (req as any).query;
    const result = await departmentLogbookService.listStudentEntries(actor(req)._id, {
      department: typeof q.department === "string" ? q.department : undefined,
      status: typeof q.status === "string" ? q.status : undefined,
    });
    return res.status(200).json({ entries: result.entries });
  } catch (error) {
    console.error("Error listing my logbook entries:", error);
    return res.status(500).json({ error: "Failed to list logbook entries." });
  }
};

export const studentOverview = async (req: Request, res: Response) => {
  try {
    const { studentId } = (req as any).params;
    const me = actor(req);
    if (me.role === "student" && me._id !== String(studentId)) {
      return res.status(403).json({ error: "Students can only view their own logbook overview." });
    }
    const result = await departmentLogbookService.getStudentOverview(String(studentId));
    return res.status(200).json({ logbooks: result.logbooks });
  } catch (error) {
    console.error("Error fetching logbook overview:", error);
    return res.status(500).json({ error: "Failed to fetch logbook overview." });
  }
};

export const pendingEntries = async (req: Request, res: Response) => {
  try {
    const result = await departmentLogbookService.listPendingForStaff(actor(req));
    return res.status(200).json({ entries: result.entries });
  } catch (error) {
    console.error("Error listing pending logbook entries:", error);
    return res.status(500).json({ error: "Failed to list pending logbook entries." });
  }
};

export const signEntry = async (req: Request, res: Response) => {
  try {
    const result = await departmentLogbookService.signEntry((req as any).params.entryId, actor(req), (req as any).body?.note, (req as any).body?.grade);
    if (!result.success) return res.status(result.error?.toLowerCase().includes("only") ? 403 : 400).json({ error: result.error });
    return res.status(200).json({ entry: result.entry });
  } catch (error) {
    console.error("Error signing logbook entry:", error);
    return res.status(500).json({ error: "Failed to sign logbook entry." });
  }
};

export const rejectEntry = async (req: Request, res: Response) => {
  try {
    const result = await departmentLogbookService.rejectEntry((req as any).params.entryId, actor(req), String((req as any).body?.reason ?? ""));
    if (!result.success) return res.status(result.error?.toLowerCase().includes("only") ? 403 : 400).json({ error: result.error });
    return res.status(200).json({ entry: result.entry });
  } catch (error) {
    console.error("Error rejecting logbook entry:", error);
    return res.status(500).json({ error: "Failed to reject logbook entry." });
  }
};

export const setOverallGrade = async (req: Request, res: Response) => {
  try {
    const result = await departmentLogbookService.setOverallGrade(
      (req as any).params.templateId,
      (req as any).params.studentId,
      { grade: (req as any).body?.grade, comment: (req as any).body?.comment },
      actor(req)
    );
    if (!result.success) return res.status(result.error?.includes("Only") ? 403 : 400).json({ error: result.error });
    return res.status(200).json({ template: result.template });
  } catch (error) {
    console.error("Error saving overall logbook grade:", error);
    return res.status(500).json({ error: "Failed to save the overall grade." });
  }
};

export const exportCsv = async (req: Request, res: Response) => {
  try {
    const q = (req as any).query;
    const result = await departmentLogbookService.exportCsv(
      {
        studentId: typeof q.studentId === "string" ? q.studentId : undefined,
        department: typeof q.department === "string" ? q.department : undefined,
      },
      actor(req)
    );
    if (!result.success) return res.status(400).json({ error: result.error });
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", 'attachment; filename="' + result.filename + '"');
    return res.status(200).send(result.csv);
  } catch (error) {
    console.error("Error exporting logbook:", error);
    return res.status(500).json({ error: "Failed to export logbook." });
  }
};
