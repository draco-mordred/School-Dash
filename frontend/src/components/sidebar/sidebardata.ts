import type { LucideIcon } from "lucide-react";
import {
  Home,
  School,
  GraduationCap,
  BookOpen,
  CalendarDays,
  ClipboardList,
  Users,
  Settings2,
  Stethoscope,
  BarChart3,
  MessageSquare,
  CheckCircle2,
  Banknote,
} from "lucide-react";

// Sidebar reorg: every role now has at most 6 major categories, with
// subcategories beneath. Consolidated pages:
//   - /users            one Users page with role tabs (was 5 separate entries)
//   - /settings/school  one School Settings page with tabs (was 7 entries)
// Duplicates removed by purpose (keeping the newer component); links with no
// registered route (e.g. /timetable/events, /logbook-entries/approvals,
// /reports/*, /audit-logs, /attendance/history) removed; stub pages parked in
// a separate "Unused" section at the bottom.

export interface NavItem {
  title: string;
  url: string;
  icon?: LucideIcon;
  isActive?: boolean;
  roles?: string[];
  items?: {
    title: string;
    url: string;
    roles?: string[];
  }[];
}

export const sidebardata = {
  teams: [
    {
      name: "MedLog",
      logo: School,
    },
  ],
  navMain: [
    // ═══════════════════════════════════════════════════════════════
    // ADMIN — 6 major categories
    // ═══════════════════════════════════════════════════════════════
    {
      title: "Dashboard",
      url: "/dashboard",
      icon: Home,
      roles: ["admin"],
    },
    {
      title: "Users",
      url: "/users",
      icon: Users,
      roles: ["admin"],
      items: [
        { title: "User Management", url: "/users", roles: ["admin"] }, // one page, role tabs
      ],
    },
    {
      title: "Academics",
      url: "#",
      icon: GraduationCap,
      roles: ["admin"],
      items: [
        { title: "Classes", url: "/classes", roles: ["admin"] },
        { title: "Courses", url: "/courses", roles: ["admin"] },
        { title: "Subjects", url: "/subjects", roles: ["admin"] },
        { title: "Academic Calendar", url: "/academic-calendar", roles: ["admin"] },
        { title: "Lecture Schedules", url: "/timetable", roles: ["admin"] },
        { title: "Clinical Schedules", url: "/clinical-schedules", roles: ["admin"] },
        { title: "Study Materials", url: "/lms/materials" },
        { title: "Assignments", url: "/lms/assignments" },
        { title: "Assessments", url: "/lms/exams", roles: ["admin"] }, // one page, tabs (Exams / Tests / Quizzes)
        { title: "Course Results", url: "/grades/courses", roles: ["admin"] },
        { title: "Grading Policy", url: "/grades/policy", roles: ["admin"] },
        { title: "Eligibility & Clearance", url: "/grades/eligibility", roles: ["admin"] },
        { title: "Progression", url: "/grades/progression", roles: ["admin"] },
        { title: "Report Cards", url: "/grades/report-cards", roles: ["admin"] }, // PR A5
      ],
    },
    {
      title: "Clinicals & Attendance",
      url: "#",
      icon: Stethoscope,
      roles: ["admin"],
      items: [
        { title: "Postings", url: "/clinical-rotations", roles: ["admin"] },
        { title: "Rotation Teams", url: "/rotation-teams", roles: ["admin"] },
        { title: "Clinical Calendar", url: "/rotation-schedules", roles: ["admin"] },
        { title: "Posting Wizard", url: "/clinical-rotations/posting-wizard", roles: ["admin"] },
        { title: "Lecture Attendance", url: "/attendance", roles: ["admin"] },
        { title: "Clinical Attendance", url: "/attendance/clinical", roles: ["admin"] },
        { title: "Logbook Submissions", url: "/logbook-entries", roles: ["admin"] },
        { title: "Department Logbooks", url: "/department-logbooks" },
        { title: "Logbook & Team Schedule", url: "/clinical-rotations/logbook-settings" },
      ],
    },
    {
      title: "Reports & System",
      url: "#",
      icon: BarChart3,
      roles: ["admin"],
      items: [
        { title: "Activities Logs", url: "/activities-log", roles: ["admin"] },
        { title: "Notifications", url: "/notifications", roles: ["admin"] },
        { title: "System Notifications", url: "/notifications/system", roles: ["admin"] },
        { title: "DM Moderation", url: "/dm-moderation", roles: ["admin"] },
      ],
    },
    {
      title: "Settings",
      url: "#",
      icon: Settings2,
      roles: ["admin"],
      items: [
        { title: "School Settings", url: "/settings/school", roles: ["admin"] }, // one page, tabs
        { title: "Roles & Permissions", url: "/settings/roles", roles: ["admin"] },
        { title: "My Account", url: "/settings/account", roles: ["admin"] },
      ],
    },

    // ═══════════════════════════════════════════════════════════════
    // TEACHER
    // ═══════════════════════════════════════════════════════════════
    {
      title: "Dashboard",
      url: "/dashboard",
      icon: Home,
      isActive: true,
      roles: ["teacher", "unitconsultant", "unitresident", "parent"],
    },
    {
      title: "Academics",
      url: "#",
      icon: School,
      roles: ["teacher"],
      items: [
        { title: "Classes", url: "/classes", roles: ["teacher"] },
        { title: "Courses", url: "/courses", roles: ["teacher"] },
        { title: "Lecture Schedules", url: "/timetable" },
        { title: "Study Materials", url: "/lms/materials" },
        { title: "Assignments", url: "/lms/assignments" },
        { title: "Assessments", url: "/lms/exams" }, // one page, tabs
        { title: "Course Results", url: "/grades/courses" },
      ],
    },
    {
      title: "Clinicals",
      url: "#",
      icon: Stethoscope,
      roles: ["teacher"],
      items: [
        { title: "Clinical Rotations", url: "/clinical-rotations" },
        { title: "Posting Wizard", url: "/clinical-rotations/posting-wizard", roles: ["teacher"] },
        { title: "Department Logbooks", url: "/department-logbooks" },
        { title: "Logbook & Team Schedule", url: "/clinical-rotations/logbook-settings", roles: ["teacher"] },
      ],
    },
    {
      title: "Attendance",
      url: "#",
      icon: CheckCircle2,
      roles: ["teacher"],
      items: [
        { title: "Overview", url: "/attendance/overview" },
        { title: "Academic", url: "/attendance" },
        { title: "Clinical", url: "/attendance/clinical" },
      ],
    },
    {
      title: "Settings",
      url: "#",
      icon: Settings2,
      roles: ["teacher"],
      items: [
        { title: "Profile", url: "/settings/account" },
        { title: "Notifications", url: "/notifications" },
        { title: "School Profile", url: "/school-profile" },
      ],
    },
    // Parked — Finance module is not in active use for teachers
    {
      title: "Unused (parked)",
      url: "#",
      icon: Banknote,
      roles: ["teacher"],
      items: [
        { title: "Fee Collection", url: "/finance/fees", roles: ["teacher"] },
        { title: "Expenses", url: "/finance/expenses", roles: ["teacher"] },
        { title: "Salary", url: "/finance/salary", roles: ["teacher"] },
      ],
    },

    // ═══════════════════════════════════════════════════════════════
    // UNIT STAFF (consultant / resident)
    // ═══════════════════════════════════════════════════════════════
    {
      title: "Clinicals",
      url: "#",
      icon: Stethoscope,
      roles: ["unitconsultant", "unitresident"],
      items: [
        { title: "Clinical Rotations", url: "/clinical-rotations" },
        { title: "Clinical Activities", url: "/clinical-activities" },
        { title: "Activity Approvals", url: "/staff-approvals" },
        { title: "Department Logbooks", url: "/department-logbooks" },
        { title: "Logbook & Team Schedule", url: "/clinical-rotations/logbook-settings" },
      ],
    },
    {
      title: "Attendance",
      url: "#",
      icon: CheckCircle2,
      roles: ["unitconsultant", "unitresident"],
      items: [
        { title: "Overview", url: "/attendance/overview" },
        { title: "Academic", url: "/attendance" },
        { title: "Clinical", url: "/attendance/clinical" },
      ],
    },
    {
      title: "Settings",
      url: "#",
      icon: Settings2,
      roles: ["unitconsultant", "unitresident"],
      items: [
        { title: "Profile", url: "/settings/account" },
        { title: "Notifications", url: "/notifications" },
        { title: "School Profile", url: "/school-profile" },
      ],
    },

    // ═══════════════════════════════════════════════════════════════
    // STUDENT — 6 major categories
    // ═══════════════════════════════════════════════════════════════
    {
      title: "Academics",
      url: "#",
      icon: School,
      roles: ["student"],
      items: [
        { title: "Overview", url: "/dashboard" }, // the student home (portal)
        { title: "Courses", url: "/courses" },
        { title: "Subjects", url: "/subjects" },
        { title: "Learning Materials", url: "/lms/materials" },
        { title: "Assignments", url: "/lms/assignments" },
        { title: "Results", url: "/lms/exams" },
        { title: "Course Results & GPA", url: "/grades/my" },
      ],
    },
    {
      title: "Clinicals",
      url: "#",
      icon: Stethoscope,
      roles: ["student"],
      items: [
        { title: "Postings", url: "/clinical-rotations" },
        { title: "Rotation History", url: "/student/clinicals/history" },
        { title: "My Team", url: "/student/clinicals/team" },
        { title: "Clinical Attendance", url: "/student/clinicals/attendance" },
        { title: "My Logbook", url: "/student/logbook" },
      ],
    },
    {
      title: "Schedule",
      url: "#",
      icon: CalendarDays,
      roles: ["student"],
      items: [
        { title: "Weekly Timetable", url: "/timetable" },
        { title: "Today", url: "/student/schedule/today" },
        { title: "Upcoming", url: "/student/schedule/upcoming" },
        { title: "Download", url: "/student/timetable/download" }, // ICS/PDF export
      ],
    },
    {
      title: "Attendance",
      url: "#",
      icon: ClipboardList,
      roles: ["student"],
      items: [
        { title: "Overview", url: "/attendance" },
        { title: "Academic", url: "/student/attendance/academic" },
        { title: "Clinical", url: "/student/attendance/clinical" },
        { title: "History", url: "/student/attendance/history" },
      ],
    },
    {
      title: "Finance",
      url: "#",
      icon: Banknote,
      roles: ["student"],
      items: [{ title: "Payments", url: "/finance/fees" }],
    },
    {
      title: "Settings",
      url: "#",
      icon: Settings2,
      roles: ["student"],
      items: [
        { title: "Profile", url: "/settings/account" },
        { title: "Notices", url: "/notifications" },
        { title: "Institution Profile", url: "/school-profile" },
      ],
    },

    // ═══════════════════════════════════════════════════════════════
    // PARKED — stub pages, kept out of the working sidebar
    // ═══════════════════════════════════════════════════════════════
    {
      title: "Unused (parked)",
      url: "#",
      icon: BookOpen,
      roles: ["admin", "teacher", "unitconsultant", "unitresident", "parent"],
      items: [
        { title: "Procedures (stub)", url: "/procedures" },
        { title: "Approvals (stub)", url: "/approvals" },
        { title: "Reflections (stub)", url: "/reflections" },
      ],
    },
  ] as NavItem[],
};
