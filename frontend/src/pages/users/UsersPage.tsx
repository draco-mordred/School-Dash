import { useState } from "react";
import UserManagementPage from "@/pages/users";

// Consolidated Users page (sidebar reorg): ONE page with role tabs replaces
// the five separate /users/* entries. Teachers and Staff were true duplicates
// (both rendered the teacher-scoped UserManagementPage), so they share a tab.

const TABS = [
  {
    key: "Students",
    role: "student",
    description: "Manage student directory and class assignments.",
  },
  {
    key: "Teachers & Staff",
    role: "teacher",
    description: "Manage teaching and unit staff.",
  },
  {
    key: "Administrators",
    role: "admin",
    description: "Manage administrator accounts.",
  },
] as const;

const UsersPage = () => {
  const [tab, setTab] = useState(0);
  const active = TABS[tab];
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
      <UserManagementPage
        role={active.role}
        title={active.key}
        description={active.description}
      />
    </div>
  );
};

export default UsersPage;
