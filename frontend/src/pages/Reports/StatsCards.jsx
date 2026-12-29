import { Users, GraduationCap, Files } from "lucide-react";
import styles from "./Reports.module.css";

export default function StatsCards({ role, records, categoryCount }) {
  const stats = [
    [
      role === "student" ? "My Enrollments" : "Accessible Students",
      new Set(
        records.map((r) =>
          role === "student" ? r.enrollment_id : r.student_id,
        ),
      ).size,
      Users,
      "blue",
    ],
    ["Subject Records", records.length, GraduationCap, "green"],
    ["Available Report Types", categoryCount, Files, "purple"],
  ];
  return (
    <div className={styles.statsGrid}>
      {stats.map(([title, value, Icon, color]) => (
        <div className={styles.statCard} key={title}>
          <div className={styles.statTop}>
            <div className={`${styles.statIcon} ${styles[color]}`}>
              <Icon size={22} />
            </div>
          </div>
          <p>{title}</p>
          <h2>{value.toLocaleString("en-IN")}</h2>
        </div>
      ))}
    </div>
  );
}
