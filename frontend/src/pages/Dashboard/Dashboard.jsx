import { CalendarDays } from "lucide-react";

import StatsCards from "./StatsCards";
import PerformanceOverview from "./PerformanceOverview";
import QuickOverview from "./QuickOverview";
import RoleInfo from "./RoleInfo";

import styles from "./Dashboard.module.css";

export default function Dashboard({ user }) {
  const role = user?.role || "student";

  const currentDate = new Date().toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  return (
    <div className={styles.dashboard}>
      {/* WELCOME SECTION */}
      <div className={styles.welcomeSection}>
        <div>
          <h2>Good Morning, {user?.name || "User"}!</h2>
          <p>Here's your academic overview for today.</p>
        </div>

        <div className={styles.dateBox}>
          <CalendarDays size={17} />
          <span>{currentDate}</span>
        </div>
      </div>

      {/* STATISTICS CARDS */}
      <StatsCards role={role} />

      {/* PERFORMANCE AND QUICK OVERVIEW */}
      <div className={styles.contentGrid}>
        <PerformanceOverview />
        <QuickOverview />
      </div>

      {/* ROLE-BASED INFORMATION */}
      <RoleInfo role={role} />

      {/* DEMO NOTE */}
      <p className={styles.demoNote}>
        Demo dashboard data – real academic information will be loaded from the
        database.
      </p>
    </div>
  );
}
