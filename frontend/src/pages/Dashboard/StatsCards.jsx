import {
  Users,
  GraduationCap,
  AlertTriangle,
  ArrowUpRight,
  Clock,
} from "lucide-react";

import styles from "./Dashboard.module.css";

// --------------------------------------------------
// ROLE-BASED DASHBOARD STATISTICS
// --------------------------------------------------

const dashboardData = {
  admin: [
    ["Total Students", "1,250", Users, "blue"],
    ["Total Faculty", "48", GraduationCap, "purple"],
    ["Students At Risk", "42", AlertTriangle, "orange"],
  ],

  faculty: [
    ["Assigned Students", "85", Users, "blue"],
    ["Classes", "4", GraduationCap, "purple"],
    ["Students At Risk", "8", AlertTriangle, "orange"],
  ],

  student: [
    ["Subjects", "6", GraduationCap, "purple"],
    ["Study Hours", "24 hrs", Clock, "orange"],
  ],
};

// --------------------------------------------------
// STATISTICS CARDS COMPONENT
// --------------------------------------------------

export default function StatsCards({ role }) {
  const stats = dashboardData[role] || dashboardData.student;

  return (
    <div
      className={`${styles.statsGrid} ${
        stats.length === 2 ? styles.studentGrid : ""
      }`}
    >
      {stats.map(([title, value, Icon, color]) => (
        <div className={styles.statCard} key={title}>
          <div className={styles.statTop}>
            <div className={`${styles.statIcon} ${styles[color]}`}>
              <Icon size={21} />
            </div>

            <ArrowUpRight size={17} className={styles.cardArrow} />
          </div>

          <p>{title}</p>
          <h2>{value}</h2>
        </div>
      ))}
    </div>
  );
}
