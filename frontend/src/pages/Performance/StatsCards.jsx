import {
  GraduationCap,
  CalendarCheck,
  TrendingUp,
  ShieldCheck,
  ArrowUpRight,
  AlertTriangle,
} from "lucide-react";

import styles from "./Performance.module.css";

// ROLE-BASED PERFORMANCE STATISTICS

export const statistics = {
  admin: [
    ["Average Marks", "78.4%", GraduationCap, "blue"],
    ["Average Attendance", "85.2%", CalendarCheck, "green"],
    ["Predicted Average", "82%", TrendingUp, "purple"],
    ["At-Risk Students", "42", AlertTriangle, "orange"],
  ],

  faculty: [
    ["Class Average", "76.8%", GraduationCap, "blue"],
    ["Class Attendance", "84.5%", CalendarCheck, "green"],
    ["Predicted Average", "80%", TrendingUp, "purple"],
    ["At-Risk Students", "8", AlertTriangle, "orange"],
  ],

  student: [
    ["Average Marks", "78.4%", GraduationCap, "blue"],
    ["Attendance", "87.5%", CalendarCheck, "green"],
    ["Predicted Score", "82%", TrendingUp, "purple"],
    ["Risk Level", "Low", ShieldCheck, "green"],
  ],
};

// STATISTICS CARDS

export default function StatsCards({ role }) {
  const stats = statistics[role] || statistics.student;

  return (
    <div className={styles.statsGrid}>
      {stats.map(([title, value, Icon, color]) => (
        <div className={styles.statCard} key={title}>
          <div className={styles.statTop}>
            <div className={`${styles.statIcon} ${styles[color]}`}>
              <Icon size={22} />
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
