
import { lazy, Suspense } from "react";
import { createBrowserRouter, Navigate } from "react-router-dom";
import Home from "@/pages/Home";
import Login from "@/pages/Login";
import Register from "@/pages/Register";
import About from "@/pages/About";
import NotFound from "@/pages/NotFound";
import PrivateRoutes from "@/pages/routes/PrivateRoutes";
import Dashboard from "@/pages/Dashboard";
const StudentPortalLogin = lazy(() => import("@/pages/auth/StudentPortalLogin"));
const StaffPortalLogin = lazy(() => import("@/pages/auth/StaffPortalLogin"));
const AdminPortalLogin = lazy(() => import("@/pages/auth/AdminPortalLogin"));
import InstitutionLandingPage from "@/pages/auth/InstitutionLandingPage";
import ActivitiesLog from "@/pages/ActivitiesLog";
import AcademicYear from "@/pages/settings/academic-year";
import RolesPage from "@/pages/settings/Roles";
import SchoolSettings from "@/pages/settings/General";
import UserManagementPage from "@/pages/users";
import UsersPage from "@/pages/users/UsersPage"; // consolidated Users page (role tabs)
import SchoolSettingsHub from "@/pages/settings/SchoolSettingsHub"; // consolidated School Settings (tabs)
import Classes from "@/pages/academics/Classes";
import { Subjects } from "@/pages/academics/Subjects";
import Courses from "@/pages/academics/Courses";
import StudentCourses from "@/pages/StudentCourses";
import TeacherCourses from "@/pages/TeacherCourses";
import UnitConsultantCourses from "@/pages/UnitConsultantCourses";
import UnitResidentCourses from "@/pages/UnitResidentCourses";
import ParentCourses from "@/pages/ParentCourses";
import StudentClinicalsCurrentPosting from "@/pages/StudentClinicalsCurrentPosting";
import StudentClinicalTeamPage from "@/pages/StudentClinicalTeamPage";
import StudentRotationHistory from "@/pages/StudentRotationHistory";
import StudentLogbookDashboard from "@/pages/StudentLogbookDashboard";
import Timetable from "@/pages/academics/Timetable";
import Attendance from "@/pages/academics/Attendance";
import AttendanceOverview from "@/pages/academics/AttendanceOverview";
import AcademicCalendar from "@/pages/academics/AcademicCalendar";
import StudentPortal from "@/pages/StudentPortal";
import StudentSection from "@/pages/StudentSection";
// PR E1 — real pages replacing placeholder StudentSection routes
import StudentAcademicsOverviewPage from "@/pages/StudentAcademicsOverviewPage";
import StudentUpcomingPage from "@/pages/StudentUpcomingPage";
import StudentTimetableDownloadPage from "@/pages/StudentTimetableDownloadPage";
import LogbookEntries from "@/pages/LogbookEntries";
import Procedures from "@/pages/Procedures";
import ClinicalRotations from "@/pages/ClinicalRotations";
import PostingLogbookSettings from "@/pages/PostingLogbookSettings";
import PostingGenerationWizard from "@/pages/PostingGenerationWizard"; // PR C2
import DepartmentLogbooks from "@/pages/logbook/DepartmentLogbooks"; // PR B4
import MyLogbook from "@/pages/logbook/MyLogbook"; // PR B5 — new student logbook layout
import MyResults from "@/pages/grades/MyResults"; // PR A1 (G1)
import EligibilityAdmin from "@/pages/grades/EligibilityAdmin"; // PR A2 (G2)
import ProgressionAdmin from "@/pages/grades/ProgressionAdmin"; // PR A3 (G3)
import ReportCardsAdmin from "@/pages/grades/ReportCardsAdmin"; // PR A5
import CourseResults from "@/pages/grades/CourseResults"; // PR A1 (G1)
import GradingPolicySettings from "@/pages/grades/GradingPolicySettings"; // PR A1 (G1)
import ClinicalSchedules from "@/pages/clinical-schedules/ClinicalSchedules";
import RotationSchedules from "@/pages/rotation-schedules/RotationSchedules";
import RotationScheduleDetail from "@/pages/rotation-schedules/RotationScheduleDetail";
import Approvals from "@/pages/Approvals";
import Reflections from "@/pages/Reflections";
import ClinicalActivities from "@/pages/ClinicalActivities";
import AdminDepartments from "@/pages/admin/AdminDepartments";
import AdminFaculties from "@/pages/admin/AdminFaculties";
import AdminUnits from "@/pages/admin/AdminUnits";
import StaffApprovals from "@/pages/StaffApprovals";
import SupervisorQrAttendancePage from "@/pages/SupervisorQrAttendancePage";
import StudentClinicalAttendancePage from "@/pages/StudentClinicalAttendancePage";
import StudentAcademicAttendancePage from "@/pages/StudentAcademicAttendancePage";
import StudentAttendanceHistory from "@/pages/StudentAttendanceHistory";

import Exams from "@/pages/lms/Exams";
import Exam from "../lms/Exam";
import Assignments from "@/pages/lms/Assignments";
import StudyMaterials from "@/pages/lms/StudyMaterials";
import ClassLessonPlanPage from "@/pages/lms/ClassLessonPlanPage";
import ClassCourseMaterialsPage from "@/pages/lms/ClassCourseMaterialsPage";
import ClassOverviewPage from "@/pages/lms/ClassOverviewPage";
import Account from "@/pages/settings/Account";
import VenuesPage from "@/pages/settings/Venues";
import ClassLocationsPage from "@/pages/settings/ClassLocations";
import Notifications from "@/pages/Notifications";
import InstitutionSetupPage from "@/pages/setup/InstitutionSetupPage";
import SchoolProfile from "@/pages/SchoolProfile";
import SetupRouteGate from "@/pages/routes/SetupRouteGate";
import ForgotPasswordPage from "@/pages/auth/ForgotPasswordPage";
import { useAuth } from "@/hooks/useAuth";
import DmModerationQueue from "@/pages/admin/DmModerationQueue"; // PR M2 — admin DM moderation queue

// Wrapper component for courses route - renders based on user role
const CoursesWrapper = () => {
  const { user } = useAuth();
  
  switch (user?.role) {
    case "student":
      return <StudentCourses />;
    case "teacher":
      return <TeacherCourses />;
    case "unitconsultant":
      return <UnitConsultantCourses />;
    case "unitresident":
      return <UnitResidentCourses />;
    case "parent":
      return <ParentCourses />;
    case "admin":
      return <TeacherCourses />;
    default:
      return <Courses />;
  }
};

// Activities Log is an admin-only monitoring component — non-admins get NotFound
const ActivitiesLogRoute = () => {
  const { user } = useAuth();
  if (user?.role !== "admin") return <NotFound />;
  return <ActivitiesLog />;
};

// PR M2 — DM moderation queue is admin-only; non-admins get NotFound
const DmModerationQueueRoute = () => {
  const { user } = useAuth();
  if (user?.role !== "admin") return <NotFound />;
  return <DmModerationQueue />;
};

// PR A1 (G1) — course results for staff (admin/teacher/unit roles); others 404
const CourseResultsRoute = () => {
  const { user } = useAuth();
  const role = user?.role ?? "";
  if (["admin", "teacher", "unitconsultant", "unitresident"].indexOf(role) < 0) return <NotFound />;
  return <CourseResults />;
};

// PR A1 (G1) — grading policy settings are admin-only
const GradingPolicyRoute = () => {
  const { user } = useAuth();
  if (user?.role !== "admin") return <NotFound />;
  return <GradingPolicySettings />;
};

// PR A1 (G1) — student results are student-only
const MyResultsRoute = () => {
  const { user } = useAuth();
  if (user?.role !== "student") return <NotFound />;
  return <MyResults />;
};

// PR B4 — department logbooks management is staff + admin only
const DepartmentLogbooksRoute = () => {
  const { user } = useAuth();
  const allowed = user?.role === "admin" || ["teacher", "unitconsultant", "unitresident"].includes(String(user?.role ?? ""));
  if (!allowed) return <NotFound />;
  return <DepartmentLogbooks />;
};

// PR B5 — the new student logbook (students only; admins/staff use /department-logbooks)
const MyLogbookRoute = () => {
  const { user } = useAuth();
  if (user?.role !== "student") return <NotFound />;
  return <MyLogbook />;
};

// PR A2 (G2) — eligibility & clearance management is admin-only
const EligibilityAdminRoute = () => {
  const { user } = useAuth();
  if (user?.role !== "admin") return <NotFound />;
  return <EligibilityAdmin />;
};

// PR A3 (G3) — progression & clock-sync management is admin-only
const ProgressionAdminRoute = () => {
  const { user } = useAuth();
  if (user?.role !== "admin") return <NotFound />;
  return <ProgressionAdmin />;
};

// PR A5 — class report cards (session + cumulative GPA, exports) are admin-only
const ReportCardsRoute = () => {
  const { user } = useAuth();
  if (user?.role !== "admin") return <NotFound />;
  return <ReportCardsAdmin />;
};

// PR E2 — dashboard consolidation: /dashboard is the students' home and
// renders the student portal; every other role keeps the standard Dashboard.
const DashboardRoute = () => {
  const { user } = useAuth();
  if (user?.role === "student") return <StudentPortal />;
  return <Dashboard />;
};

export const router = createBrowserRouter([
  {
    children: [
      // public routes
      { index: true, element: <Home /> },
      { path: "login", element: <Login /> },
      { path: "register", element: <Register /> },
      { path: "about", element: <About /> },
      { path: "setup", element: <SetupRouteGate><InstitutionSetupPage /></SetupRouteGate> },
      { path: "institution", element: <InstitutionLandingPage /> },
      { path: "student", element: <Suspense fallback={<div className="flex min-h-screen items-center justify-center">Loading student portal…</div>}><StudentPortalLogin /></Suspense> },
      { path: "staff", element: <Suspense fallback={<div className="flex min-h-screen items-center justify-center">Loading staff portal…</div>}><StaffPortalLogin /></Suspense> },
      { path: "admin", element: <Suspense fallback={<div className="flex min-h-screen items-center justify-center">Loading admin portal…</div>}><AdminPortalLogin /></Suspense> },
      { path: "forgot-password", element: <ForgotPasswordPage kind="admin" /> },
      { path: "student/forgot-password", element: <ForgotPasswordPage kind="student" /> },
      { path: "staff/forgot-password", element: <ForgotPasswordPage kind="staff" /> },
      // protected routes would go here
      {
        element: <PrivateRoutes />, // Assuming PrivateRoutes is imported
        children: [
          { path: "dashboard", element: <DashboardRoute /> }, // PR E2 — students see the portal here
          { path: "activities-log", element: <ActivitiesLogRoute /> },
          { path: "dm-moderation", element: <DmModerationQueueRoute /> }, // PR M2
          { path: "settings/academic-years", element: <AcademicYear /> },
          {
            path: "users",
            element: <UsersPage />, // one page, role tabs (Students / Teachers & Staff / Admins)
          },
          {
            path: "users/students",
            element: (
              <UserManagementPage
                role="student"
                title="Students"
                description="Manage student directory and class assignments."
              />
            ),
          },
          {
            path: "users/teachers",
            element: (
              <UserManagementPage
                role="teacher"
                title="Teachers"
                description="Manage teaching staff."
              />
            ),
          },
          {
            path: "users/staff",
            element: (
              <UserManagementPage
                role="teacher"
                title="Staff"
                description="Manage staff users including teachers, unit residents, and unit consultants."
              />
            ),
          },
          {
            path: "users/parents",
            element: (
              <UserManagementPage
                role="parent"
                title="Parents"
                description="Manage Parents."
              />
            ),
          },
          {
            path: "users/admins",
            element: (
              <UserManagementPage
                role="admin"
                title="Admins"
                description="Manage Admins."
              />
            ),
          },
          {
            path: "users/unit-consultants",
            element: (
              <UserManagementPage
                role="unitconsultant"
                title="Unit Consultants"
                description="Manage Unit Consultants."
              />
            ),
          },
          {
            path: "users/unit-residents",
            element: (
              <UserManagementPage
                role="unitresident"
                title="Unit Residents"
                description="Manage Unit Residents."
              />
            ),
          },
          {
            path: "classes",
            element: <Classes />,
          },
          {
            path: "courses",
            element: <CoursesWrapper />,
          },
          {
            path: "student-portal", // PR E2 — legacy URL, redirects to the student home at /dashboard
            element: <Navigate to="/dashboard" replace />,
          },
          {
            path: "student/academics/overview",
            element: <StudentAcademicsOverviewPage /> // PR E1 — reuses the portal dashboard cards
          },
          {
            path: "subjects",
            element: <Subjects />,
          },
          {
            path: "student/clinicals/current-posting",
            element: <StudentClinicalsCurrentPosting />,
          },
          {
            path: "student/clinicals/team",
            element: <StudentClinicalTeamPage />,
          },
          {
            path: "student/clinicals/attendance",
            element: <StudentClinicalAttendancePage /> // PR E1 — reuse the real clinical attendance page
          },
          {
            path: "student/clinicals/history",
            element: <StudentRotationHistory />,
          },
          {
            path: "student/logbook/approved",
            element: <StudentLogbookDashboard mode="approved" />,
          },
          {
            path: "student/logbook/pending",
            element: <StudentLogbookDashboard mode="pending" />,
          },
          {
            path: "student/logbook/statistics",
            element: <StudentLogbookDashboard mode="statistics" />,
          },
          {
            path: "student/schedule/today",
            element: <StudentSection title="Today" description="Your schedule and highlights for today." />,
          },
          {
            path: "student/schedule/daily-activities",
            element: <StudentSection title="Daily activities" description="See the day’s clinical activities, supervisors, and attendance status." />,
          },
          {
            path: "student/schedule/week",
            element: <StudentSection title="This Week" description="View your schedule and key events for the current week." />,
          },
          {
            path: "student/schedule/calendar",
            element: <StudentSection title="Calendar" description="See your full academic calendar and important dates." />,
          },
          {
            path: "student/schedule/upcoming",
            element: <StudentUpcomingPage /> // PR E1 — reuses the portal upcoming cards (exams + posting windows + deadlines)
          },
          {
            path: "student/timetable/download",
            element: <StudentTimetableDownloadPage /> // PR E1 — client-side ICS + print-to-PDF export
          },
          {
            path: "student/attendance/academic",
            element: <StudentAcademicAttendancePage />,
          },
          {
            path: "student/attendance/clinical",
            element: <StudentClinicalAttendancePage />,
          },
          {
            path: "student/attendance/history",
            element: <StudentAttendanceHistory />,
          },
          {
            path: "rotation-schedule",
            element: <StudentRotationHistory />,
          },
          {
            path: "logbook-entries",
            element: <LogbookEntries />,
          },
          {
            path: "procedures",
            element: <Procedures />,
          },
          {
            path: "attendance",
            element: <Attendance />,
          },
          {
            path: "attendance/clinical",
            element: <SupervisorQrAttendancePage />,
          },
          {
            path: "attendance/overview",
            element: <AttendanceOverview />,
          },
          {
            path: "clinical-rotations",
            element: <ClinicalRotations />,
          },
          {
            path: "clinical-rotations/logbook-settings",
            element: <PostingLogbookSettings />,
          },
          {
            path: "department-logbooks",
            element: <DepartmentLogbooksRoute />, // PR B4
          },
          {
            path: "student/logbook",
            element: <MyLogbookRoute />, // PR B5 — new simplified logbook layout
          },
          {
            path: "clinical-rotations/posting-wizard",
            element: <PostingGenerationWizard />, // PR C2
          },
          {
            path: "grades/courses",
            element: <CourseResultsRoute />,
          }, // PR A1 (G1)
          {
            path: "grades/policy",
            element: <GradingPolicyRoute />,
          }, // PR A1 (G1)
          {
            path: "grades/my",
            element: <MyResultsRoute />,
          }, // PR A1 (G1)
          {
            path: "grades/eligibility",
            element: <EligibilityAdminRoute />,
          }, // PR A2 (G2)
          {
            path: "grades/progression",
            element: <ProgressionAdminRoute />,
          }, // PR A3 (G3)
          {
            path: "grades/report-cards",
            element: <ReportCardsRoute />,
          }, // PR A5
          {
            path: "rotation-teams",
            element: <ClinicalRotations />,
          },
          {
            path: "faculties",
            element: <AdminFaculties />,
          },
          {
            path: "departments",
            element: <AdminDepartments />,
          },
          {
            path: "units",
            element: <AdminUnits />,
          },
          {
            path: "clinical-activities",
            element: <ClinicalActivities />,
          },
          {
            path: "clinical-schedules",
            element: <ClinicalSchedules />,
          },
          {
            path: "staff-approvals",
            element: <StaffApprovals />,
          },
          { path: "rotation-schedules", element: <RotationSchedules /> },
          { path: "rotation-schedules/:id", element: <RotationScheduleDetail /> },
          {
            path: "approvals",
            element: <Approvals />,
          },
          {
            path: "reflections",
            element: <Reflections />,
          },
          {
            path: "notifications",
            element: <Notifications />,
          },
          {
            path: "school-profile",
            element: <SchoolProfile />,
          },
          {
            path: "settings/general",
            element: <SchoolSettings />,
          },
          {
            path: "settings/school",
            element: <SchoolSettingsHub />, // one page, tabs (General / Faculties / Departments / Units / Academic Years / Class Locations / Venues)
          },
          {
            path: "settings/roles",
            element: <RolesPage />,
          },
          {
            path: "settings/venues",
            element: <VenuesPage />,
          },
          {
            path: "settings/class-locations",
            element: <ClassLocationsPage />,
          },
          {
            path: "lms/assignments",
            element: <Assignments />,
          },
          {
            path: "lms/materials",
            element: <StudyMaterials />,
          },
          {
            path: "lms/materials/:classId/resources",
            element: <ClassCourseMaterialsPage />,
          },
          {
            path: "lms/materials/:classId/lesson-plan",
            element: <ClassLessonPlanPage />,
          },
          {
            path: "lms/materials/:classId/overview",
            element: <ClassOverviewPage />,
          },
          {
            path: "timetable",
            element: <Timetable />,
          },
          {
            path: "academic-calendar",
            element: <AcademicCalendar />,
          },
          {
            path: "semesters",
            element: <AcademicYear /> // PR E1 — semesters is an admin-only concept; students see academic-year display
          },
          {
            path: "timetable/calendar",
            element: <Timetable />,
          },
          {
            path: "settings/account",
            element: <Account />,
          },
          {
            path: "lms/exams",
            element: <Exams />,
          },
          {
            path: "lms/exams/:id",
            element: <Exam />,
          },
          {
            path: "*",
            element: <NotFound />,
          },
        ],
      },
    ],
  },
]);
