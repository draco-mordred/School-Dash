import mongoose, { Schema, Document, Model } from "mongoose";
import type { LogbookGrade } from "../utils/departmentLogbookShared";

// PR B3 — one filled logbook page activity. A student fills a page (an
// "activity collection block") of their department logbook; each filled
// activity is signed individually by department staff (supervisor priority
// during an active posting, any department staff otherwise).

export type LogbookEntryStatus = "pending" | "approved" | "rejected";

export interface ILogbookEntryValue {
  key: string;
  label?: string;
  value: string;
}

export interface ILogbookPageSignature {
  signedBy: mongoose.Types.ObjectId; // User
  signedByName: string;
  signedByRole: string;
  signedAt: Date;
  note?: string;
  grade?: LogbookGrade; // A-F performance grade for this page activity
}

export interface IDepartmentLogbookEntry extends Document {
  student: mongoose.Types.ObjectId; // User (student)
  department: string; // department code (e.g. OBG)
  departmentName?: string;
  template: mongoose.Types.ObjectId; // LogbookTemplate
  pageId: mongoose.Types.ObjectId; // LogbookTemplate.pages[_id]
  pageTitle: string;
  activityType: string;
  values: ILogbookEntryValue[];
  entryDate: Date;
  status: LogbookEntryStatus;
  signature?: ILogbookPageSignature;
  rejectionReason?: string;
  source: "manual" | "clinical_attendance";
  clinicalSessionId?: mongoose.Types.ObjectId;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const LogbookEntryValueSchema = new Schema<ILogbookEntryValue>(
  {
    key: { type: String, required: true },
    label: { type: String, default: "" },
    value: { type: String, default: "" },
  },
  { _id: false }
);

const LogbookPageSignatureSchema = new Schema<ILogbookPageSignature>(
  {
    signedBy: { type: mongoose.Types.ObjectId, ref: "User", required: true },
    signedByName: { type: String, default: "" },
    signedByRole: { type: String, default: "" },
    signedAt: { type: Date, default: Date.now },
    note: { type: String, default: "" },
    grade: { type: String, enum: ["A", "B", "C", "D", "E", "F"], default: null },
  },
  { _id: false }
);

const DepartmentLogbookEntrySchema = new Schema<IDepartmentLogbookEntry>(
  {
    student: { type: mongoose.Types.ObjectId, ref: "User", required: true },
    department: { type: String, required: true, uppercase: true, trim: true },
    departmentName: { type: String, default: "" },
    template: { type: mongoose.Types.ObjectId, ref: "LogbookTemplate", required: true },
    pageId: { type: mongoose.Types.ObjectId, required: true },
    pageTitle: { type: String, default: "" },
    activityType: { type: String, default: "" },
    values: { type: [LogbookEntryValueSchema], default: [] },
    entryDate: { type: Date, required: true },
    status: { type: String, enum: ["pending", "approved", "rejected"], default: "pending" },
    signature: { type: LogbookPageSignatureSchema, default: null },
    rejectionReason: { type: String, default: "" },
    source: { type: String, enum: ["manual", "clinical_attendance"], default: "manual" },
    clinicalSessionId: { type: mongoose.Types.ObjectId, ref: "ClinicalAttendance", default: null },
    notes: { type: String, default: "" },
  },
  { timestamps: true }
);

DepartmentLogbookEntrySchema.index({ student: 1, department: 1, entryDate: -1 });
DepartmentLogbookEntrySchema.index({ department: 1, status: 1 });
DepartmentLogbookEntrySchema.index({ pageId: 1, student: 1 });
DepartmentLogbookEntrySchema.index({ clinicalSessionId: 1, student: 1 }, { unique: true, sparse: true });

const DepartmentLogbookEntryModel: Model<IDepartmentLogbookEntry> = mongoose.model<IDepartmentLogbookEntry>(
  "DepartmentLogbookEntry",
  DepartmentLogbookEntrySchema,
  "department_logbook_entries"
);

export default DepartmentLogbookEntryModel;
