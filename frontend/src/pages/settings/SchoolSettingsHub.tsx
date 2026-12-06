import { useState } from "react";
import AdminFaculties from "@/pages/admin/AdminFaculties";
import AdminDepartments from "@/pages/admin/AdminDepartments";
import AdminUnits from "@/pages/admin/AdminUnits";
import SchoolSettings from "@/pages/settings/General";
import AcademicYear from "@/pages/settings/academic-year";
import ClassLocationsPage from "@/pages/settings/ClassLocations";
import VenuesPage from "@/pages/settings/Venues";

// Consolidated School Settings hub (sidebar reorg): one page with tabs
// replaces the separate Faculties / Departments / Units / School Settings /
// Academic Years / Class Locations / Venues sidebar entries. The standalone
// routes stay registered for backward compatibility.

const TABS = [
  { key: "General", node: <SchoolSettings /> },
  { key: "Faculties", node: <AdminFaculties /> },
  { key: "Departments", node: <AdminDepartments /> },
  { key: "Units", node: <AdminUnits /> },
  { key: "Academic Years", node: <AcademicYear /> },
  { key: "Class Locations", node: <ClassLocationsPage /> },
  { key: "Venues", node: <VenuesPage /> },
];

const SchoolSettingsHub = () => {
  const [tab, setTab] = useState(0);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {TABS.map((t, i) => (
          <button
            key={t.key}
            onClick={() => setTab(i)}
            className={
              "rounded-full border px-4 py-1.5 text-sm transition-colors " +
              (i === tab
                ? "border-primary bg-primary text-primary-foreground"
                : "bg-background text-muted-foreground hover:bg-muted")
            }
          >
            {t.key}
          </button>
        ))}
      </div>
      <div>{TABS[tab].node}</div>
    </div>
  );
};

export default SchoolSettingsHub;
