import { Users, GraduationCap, AlertTriangle, Clock } from "lucide-react";
import styles from "./Dashboard.module.css";

const format = (value) =>
  value == null
    ? "Unavailable"
    : value.toLocaleString("en-IN", { maximumFractionDigits: 2 });

export default function StatsCards({ role, metrics, criteria }) {
  const {
    student_count,
    active_faculty_count,
    at_risk_students,
    risk_evaluated_students,
    class_count,
    subject_count,
    weekly_study_hours,
    surveys_completed,
  } = metrics;
  const risk = [
    "Students At Risk",
    format(at_risk_students),
    AlertTriangle,
    "orange",
    <span key="coverage">
      {risk_evaluated_students} of {student_count} students have usable
      attendance or marks
    </span>,
  ];
  const stats =
    role === "admin"
      ? [
          [
            "Total Students",
            format(student_count),
            Users,
            "blue",
            "Distinct enrolled students in selected academic year",
          ],
          [
            "Total Faculty",
            format(active_faculty_count),
            GraduationCap,
            "purple",
            "Active faculty profiles · college-wide",
          ],
          risk,
        ]
      : role === "faculty"
        ? [
            [
              "Assigned Students",
              format(student_count),
              Users,
              "blue",
              "Distinct students assigned to you",
            ],
            [
              "Classes",
              format(class_count),
              GraduationCap,
              "purple",
              "Assigned class sections in selected academic year",
            ],
            risk,
          ]
        : [
            [
              "Subjects",
              format(subject_count),
              GraduationCap,
              "purple",
              "Registered subjects in selected enrollment",
            ],
            [
              "Study Hours",
              weekly_study_hours == null
                ? "Unavailable"
                : `${format(weekly_study_hours)} hrs`,
              Clock,
              "orange",
              weekly_study_hours != null
                ? "Per week · completed study survey"
                : surveys_completed
                  ? "Weekly study hours not recorded"
                  : "No completed study survey",
            ],
          ];

  return (
    <>
      <div
        className={`${styles.statsGrid} ${stats.length === 2 ? styles.studentGrid : ""}`}
      >
        {stats.map(([title, value, Icon, color, detail]) => (
          <div className={styles.statCard} key={title}>
            <div className={styles.statTop}>
              <div className={`${styles.statIcon} ${styles[color]}`}>
                <Icon size={21} />
              </div>
            </div>
            <p>{title}</p>
            <h2>{value}</h2>
            <small className={styles.statDetail}>{detail}</small>
          </div>
        ))}
      </div>
      {role !== "student" && (
        <p className={styles.riskNote}>
          <AlertTriangle size={15} />
          <span>
            At risk means at least one accessible subject has recorded
            attendance below {criteria.attendance_below_percent}% or marks below{" "}
            {criteria.marks_below_percent}%. Marks use the completed actual
            total, otherwise recorded internal and assignment marks together.
            Missing values are not treated as zero.
          </span>
        </p>
      )}
    </>
  );
}
