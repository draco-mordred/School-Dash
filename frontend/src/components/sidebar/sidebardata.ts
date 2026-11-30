
import type { LucideIcon } from "lucide-react";
import {
  Home,
  School,
  GraduationCap,
  BookOpen,
  CalendarDays,
  ClipboardList,
  Users,
  Banknote,
  Settings2,
  Shield,
  Stethoscope,
  BarChart3,
  MessageSquare,
  CheckCircle2,
} from "lucide-react";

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
    // ADMIN ONLY MODULES (12 main sections)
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
        { title: "User Management", url: "/users", roles: ["admin"] },
        { title: "Students", url: "/users/students", roles: ["admin"] },
        // { title: "Parents", url: "/users/parents", roles: ["admin"] },
        { title: "Teachers", url: "/users/teachers", roles: ["admin"] },
        // { title: "Unit Consultants", url: "/users/unit-consultants", roles: ["admin"] },
        // { title: "Unit Residents", url: "/users/unit-residents", roles: ["admin"] },
        { title: "Staff", url: "/users/staff", roles: ["admin"] },
        { title: "Administrators", url: "/users/admins", roles: ["admin"] },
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
        // { title: "Sessions", url: "/settings/academic-years", roles: ["admin"] },
        // { title: "Semesters", url: "/semesters", roles: ["admin"] },
        { title: "Academic Calendar", url: "/academic-calendar", roles: ["admin"] },
        { title: "Study Materials", url: "/lms/materials" },
        { title: "Assignments", url: "/lms/assignments" },
      ],
    },
    {
      title: "Clinicals",
      url: "#",
      icon: Stethoscope,
      roles: ["admin"],
      items: [
        { title: "Postings", url: "/clinical-rotations", roles: ["admin"] },
        { title: "Rotation Teams", url: "/rotation-teams", roles: ["admin"] },
        { title: "Clinical Calendar", url: "/rotation-schedules", roles: ["admin"] },
        { title: "Posting Wizard", url: "/clinical-rotations/posting-wizard", roles: ["admin"] }, // PR C2
      ],
    },
    {
      title: "Timetables",
      url: "#",
      icon: CalendarDays,
      roles: ["admin"],
      items: [
        { title: "Lecture Schedules", url: "/timetable", roles: ["admin"] },
        { title: "Clinical Schedules", url: "/clinical-schedules", roles: ["admin"] },
        { title: "Dates and Events", url: "/timetable/events", roles: ["admin"] },
      ],
    },
    {
      title: "Assessments",
      url: "#",
      icon: ClipboardList,
      roles: ["admin"],
      items: [
        { title: "C.A. Tests", url: "/lms/exams", roles: ["admin"] },
        { title: "Examinations", url: "/lms/exams/main", roles: ["admin"] },
        { title: "Clinical Assessments", url: "/lms/exams/clinical", roles: ["admin"] },
        { title: "Course Grades", url: "/grades/courses", roles: ["admin"] }, // PR A1 (G1)
        { title: "Grading Policy", url: "/grades/policy", roles: ["admin"] }, // PR A1 (G1)
        { title: "Eligibility & Clearance", url: "/grades/eligibility", roles: ["admin"] }, // PR A2 (G2)
        { title: "Progression", url: "/grades/progression", roles: ["admin"] }, // PR A3 (G3)
      ],
    },
    {
      title: "Attendance",
      url: "#",
      icon: CheckCircle2,
      roles: ["admin"],
      items: [
        { title: "Lecture Attendance", url: "/attendance", roles: ["admin"] },
        { title: "Clinical Attendance", url: "/attendance/clinical", roles: ["admin"] },
      ],
    },
    {
      title: "Logbooks",
      url: "#",
      icon: BookOpen,
      roles: ["admin"],
      items: [
        { title: "Students Logbook Submission", url: "/logbook-entries", roles: ["admin"] },
        { title: "Staff Logbook Approvals", url: "/logbook-entries/approvals", roles: ["admin"] },
      ],
    },
    {
      title: "Announcements",
      url: "#",
      icon: MessageSquare,
      roles: ["admin"],
      items: [
        { title: "Admin Profile Notifications", url: "/notifications", roles: ["admin"] },
        { title: "System Notifications", url: "/notifications/system", roles: ["admin"] },
      ],
    },
    {
      title: "Reports & Analytics",
      url: "#",
      icon: BarChart3,
      roles: ["admin"],
      items: [
        { title: "Activities Logs", url: "/activities-log", roles: ["admin"] },
        { title: "System Alerts", url: "/reports/system-alerts", roles: ["admin"] },
        { title: "Priorities and Problems", url: "/reports/priorities", roles: ["admin"] },
        { title: "Global Feedback & Complaints", url: "/reports/feedback", roles: ["admin"] },
        { title: "DM Moderation", url: "/dm-moderation", roles: ["admin"] }, // PR M2
      ],
    },
    {
      title: "Audit Logs",
      url: "/audit-logs",
      icon: Shield,
      roles: ["admin"],
    },
    {
      title: "Settings",
      url: "#",
      icon: Settings2,
      roles: ["admin"],
      items: [
        { title: "Faculties", url: "/faculties", roles: ["admin"] },
        { title: "Departments", url: "/departments", roles: ["admin"] },
        { title: "Units", url: "/units", roles: ["admin"] },
        { title: "Venues & Locations", url: "/settings/venues", roles: ["admin"] },
        { title: "Class Locations", url: "/settings/class-locations", roles: ["admin"] },
        { title: "School Settings", url: "/settings/general", roles: ["admin"] },
        { title: "Academic Year Settings", url: "/settings/academic-years", roles: ["admin"] },
        { title: "Roles & Permissions", url: "/settings/roles", roles: ["admin"] },
        { title: "Admin Account/Profile", url: "/settings/account", roles: ["admin"] },
      ],
    },

    // ═══════════════════════════════════════════════════════════════
    // NON-ADMIN MODULES
    // ═══════════════════════════════════════════════════════════════
    {
      title: "Dashboard",
      url: "/dashboard",
      icon: Home,
      isActive: true,
      roles: ["teacher", "student", "parent"],
      items: [
        {
          title: "Dashboard",
          url: "/dashboard",
          roles: ["teacher", "student", "parent"],
        },
        // Activities Log removed for teachers — it is an admin-only
        // monitoring component (see Reports & Analytics for admins).
      ],
    },
    {
      title: "Academics",
      url: "#",
      icon: School,
      roles: ["teacher"],
      items: [
        { title: "Classes", url: "/classes", roles: ["teacher"] },
        { title: "Courses", url: "/courses", roles: ["teacher"] },
        { title: "Timetable", url: "/timetable" },
        { title: "Attendance", url: "/attendance" },
        { title: "Exams", url: "/lms/exams" },
        { title: "Course Grades", url: "/grades/courses" }, // PR A1 (G1)
        { title: "Study Materials", url: "/lms/materials" },
        { title: "Assignments", url: "/lms/assignments" },
      ],
    },
    {
      title: "Academics",
      url: "#",
      icon: School,
      roles: ["student"],
      items: [
        { title: "Overview", url: "/dashboard" }, // PR E2 — the student home (portal) now lives at /dashboard
        { title: "Courses", url: "/courses" },
        { title: "Subjects", url: "/subjects" },
        { title: "Learning Materials", url: "/lms/materials" },
        { title: "Assessments", url: "/lms/assignments" },
        { title: "Results", url: "/lms/exams" },
        { title: "Course Results & GPA", url: "/grades/my", roles: ["student"] }, // PR A1 (G1)
      ],
    },
    {
      title: "Clinical Learning (LMS)",
      url: "#",
      icon: GraduationCap,
      roles: ["teacher", "admin", "unitconsultant", "unitresident", "parent"],
      items: [
        { title: "Clinical Rotations", url: "/clinical-rotations" },
        { title: "Posting Wizard", url: "/clinical-rotations/posting-wizard", roles: ["teacher", "admin"] }, // PR C2
        { title: "Clinical Activities", url: "/clinical-activities", roles: ["student", "unitconsultant", "unitresident"] },
        { title: "Activity Approvals", url: "/staff-approvals", roles: ["unitconsultant", "unitresident"] },
        { title: "Logbook Entries", url: "/logbook-entries" },
        { title: "Procedures", url: "/procedures" },
        { title: "Approvals", url: "/approvals" },
        { title: "Reflections", url: "/reflections" },
      ],
    },
    {
      title: "Clinicals",
      url: "#",
      icon: GraduationCap,
      roles: ["student"],
      items: [
        { title: "Postings", url: "/clinical-rotations" },
        { title: "Rotation Schedule", url: "/rotation-schedule" },
        { title: "My Team", url: "/student/clinicals/team" },
        { title: "Clinical Attendance", url: "/student/clinicals/attendance" }, // PR E1 — route now renders the real page
        { title: "Your Rotations History", url: "/student/clinicals/history" },

        { title: "Daily activities", url: "/student/schedule/daily-activities" },
        { title: "This Week", url: "/student/schedule/week" },
        { title: "Calendar", url: "/student/schedule/calendar" },
        { title: "Upcoming", url: "/student/schedule/upcoming" },
      ],
    },
    {
      title: "My Logbook",
      url: "#",
      icon: BookOpen,
      roles: ["student"],
      items: [
        { title: "Overview", url: "/logbook-entries" },
        { title: "Submit Entries", url: "/clinical-activities" },
        { title: "Pending Approvals", url: "/student/logbook/pending" },
        { title: "Approved Entries", url: "/student/logbook/approved" },
        { title: "Statistics", url: "/student/logbook/statistics" },
      ],
    },

    {
      title: "Student Logbooks",
      url: "#",
      icon: BookOpen,
      roles: ["teacher", "unitconsultant", "unitresident", "admin"],
      items: [
        { title: "Overview", url: "/logbook-supervision" },
        { title: "Department Logbooks", url: "/department-logbooks" }, // PR B4
        { title: "Submissions", url: "/logbook-submissions" },
        { title: "Incoming Entries", url: "/logbook-incoming" },
        { title: "Logbook & Team Schedule", url: "/clinical-rotations/logbook-settings", roles: ["teacher", "unitconsultant", "unitresident", "admin"] },
        { title: "Statistics", url: "/student/logbook/statistics" },
      ],
    },

    {
      title: "Clinical Schedule",
      url: "#",
      icon: CalendarDays,
      roles: ["student"],
      items: [
     
      ],
    },
    {
      title: "Timetable",
      url: "#",
      icon: CalendarDays,
      roles: ["student"],
      items: [
        { title: "Weekly Timetable", url: "/timetable" },
        { title: "Today", url: "/student/schedule/today" },
        { title: "Download", url: "/student/timetable/download" }, // PR E1 — ICS/PDF export page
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
      title: "Attendance",
      url: "#",
      icon: ClipboardList,
      roles: ["teacher", "unitconsultant", "unitresident"],
      items: [
        { title: "Overview", url: "/attendance/overview" },
        { title: "Academic", url: "/attendance" },
        { title: "Clinical", url: "/attendance/clinical" },
        { title: "History", url: "/attendance/history" },
      ],
    },

    {
      title: "People",
      url: "#",
      icon: Users,
      roles: ["teacher"],
      items: [
        { title: "Students", url: "/users/students", roles: ["teacher"] },
      ],
    },
    {
      title: "Finance",
      url: "#",
      icon: Banknote,
      roles: ["teacher", "unitconsultant", "unitresident"],
      items: [
        { title: "Fee Collection", url: "/finance/fees" },
        { title: "Expenses", url: "/finance/expenses" },
        { title: "Salary", url: "/finance/salary" },
      ],
    },
    {
      title: "Finance",
      url: "#",
      icon: Banknote,
      roles: ["student"],
      items: [
        { title: "Payments", url: "/finance/fees" },
 
      ],
    },
    {
      title: "System",
      url: "#",
      icon: Settings2,
      roles: ["student"],
      items: [
        { title: "Profile", url: "/settings/account" },
        { title: "Notices", url: "/notifications" },
        { title: "Institution Profile", url: "/school-profile" },
        // { title: "Academic Years", url: "/settings/academic-years" },
      ],
    },

    {
      title: "System",
      url: "#",
      icon: Settings2,
      roles: ["teacher", "unitconsultant", "unitresident"],
      items: [
        { title: "Profile", url: "/settings/account" },
        { title: "Notifications", url: "/notifications" },
        { title: "School Profile", url: "/school-profile" },
        { title: "Academic Years", url: "/settings/academic-years" },
        // { title: "Roles & Permissions", url: "/settings/roles" },
      ],
    },
  ] as NavItem[],
};
