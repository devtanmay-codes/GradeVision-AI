import { Files, GraduationCap, Brain, ArrowUpRight } from "lucide-react";

import styles from "./Reports.module.css";

// --------------------------------------------------
// ROLE-BASED STATISTICS
// --------------------------------------------------

const statDefinitions = [
  ["Total Reports", Files, "blue"],
  ["Academic Reports", GraduationCap, "green"],
  ["Prediction Reports", Brain, "purple"],
];

const statistics = {
  admin: ["98", "56", "42"],
  faculty: ["28", "16", "12"],
  student: ["8", "5", "3"],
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
