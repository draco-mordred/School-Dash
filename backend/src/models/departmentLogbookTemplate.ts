import mongoose, { Schema, Document, Model } from "mongoose";
import type { LogbookGrade } from "../utils/departmentLogbookShared";

// PR B3 — per-department logbooks. Each department owns ONE logbook template;
// each page in the template is a self-contained "activity collection block"
// (one activity type + its required info fields + signature status). Pages are
// editable (create/edit/delete/add) by staff/admin and the template reflects
// to students on update. Page CONTENT layouts will be refined from design
// images later — the field schema is intentionally flexible.

export type LogbookFieldType = "text" | "number" | "date" | "select" | "textarea";

export interface ILogbookPageField {
  key: string;
  label: string;
  type: LogbookFieldType;
  options?: string[]; // for select
  required?: boolean;
}

export interface ILogbookPage {
  _id?: mongoose.Types.ObjectId;
  title: string;
  activityType: string; // clerking | theatre | clinic | ward_round | call_duty | other | custom
  description?: string;
  fields: ILogbookPageField[];
  requiredCount?: number;
  order: number;
  active: boolean;
}

export interface ILogbookOverallAssessment {
  student: mongoose.Types.ObjectId; // User
  grade: LogbookGrade; // overall A-F grade for the whole logbook
  comment?: string;
  gradedBy?: mongoose.Types.ObjectId; // User (staff/admin)
  gradedByName?: string;
  gradedAt: Date;
}

export interface ILogbookTemplate extends Document {
  department: string;
  departmentName: string;
  title: string;
  description?: string;
  pages: ILogbookPage[];
  overallAssessments: ILogbookOverallAssessment[];
  createdBy?: mongoose.Types.ObjectId;
  updatedBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const LogbookPageFieldSchema = new Schema<ILogbookPageField>(
  {
    key: { type: String, required: true },
    label: { type: String, required: true },
    type: { type: String, enum: ["text", "number", "date", "select", "textarea"], default: "text" },
    options: [{ type: String }],
    required: { type: Boolean, default: false },
  },
  { _id: false }
);

const LogbookPageSchema = new Schema<ILogbookPage>(
  {
    title: { type: String, required: true },
    activityType: { type: String, required: true },
    description: { type: String, default: "" },
    fields: { type: [LogbookPageFieldSchema], default: [] },
    requiredCount: { type: Number, default: 0 },
    order: { type: Number, default: 0 },
    active: { type: Boolean, default: true },
  },
  { _id: true }
);

const LogbookOverallAssessmentSchema = new Schema<ILogbookOverallAssessment>(
  {
    student: { type: mongoose.Types.ObjectId, ref: "User", required: true },
    grade: { type: String, enum: ["A", "B", "C", "D", "E", "F"], required: true },
    comment: { type: String, default: "" },
    gradedBy: { type: mongoose.Types.ObjectId, ref: "User" },
    gradedByName: { type: String, default: "" },
    gradedAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const LogbookTemplateSchema = new Schema<ILogbookTemplate>(
  {
    department: { type: String, required: true, uppercase: true, trim: true },
    departmentName: { type: String, default: "" },
    title: { type: String, default: "" },
    description: { type: String, default: "" },
    pages: { type: [LogbookPageSchema], default: [] },
    overallAssessments: { type: [LogbookOverallAssessmentSchema], default: [] },
    createdBy: { type: mongoose.Types.ObjectId, ref: "User" },
    updatedBy: { type: mongoose.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

LogbookTemplateSchema.index({ department: 1 }, { unique: true });

const LogbookTemplateModel: Model<ILogbookTemplate> = mongoose.model<ILogbookTemplate>(
  "LogbookTemplate",
  LogbookTemplateSchema,
  "logbook_templates"
);

export default LogbookTemplateModel;
