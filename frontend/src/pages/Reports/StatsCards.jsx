import {
  Files,
  GraduationCap,
  Brain,
  ClipboardList,
  ArrowUpRight,
} from "lucide-react";

import styles from "./Reports.module.css";

// --------------------------------------------------
// ROLE-BASED STATISTICS
// --------------------------------------------------

const statDefinitions = [
  ["Total Reports", Files, "blue"],
  ["Academic Reports", GraduationCap, "green"],
  ["Prediction Reports", Brain, "purple"],
  ["Practice Reports", ClipboardList, "orange"],
];

const statistics = {
  admin: ["128", "56", "42", "30"],
  faculty: ["36", "16", "12", "8"],
  student: ["12", "5", "3", "4"],
};

// --------------------------------------------------
// STATISTICS CARDS
// --------------------------------------------------

export default function StatsCards({ role }) {
  const stats = statistics[role] || statistics.student;

  return (
    <div className={styles.statsGrid}>
      {statDefinitions.map(([title, Icon, color], index) => (
        <div className={styles.statCard} key={title}>
          <div className={styles.statTop}>
            <div className={`${styles.statIcon} ${styles[color]}`}>
              <Icon size={22} />
            </div>

            <ArrowUpRight size={17} className={styles.cardArrow} />
          </div>

          <p>{title}</p>
          <h2>{stats[index]}</h2>
        </div>
      ))}
    </div>
  );
}
