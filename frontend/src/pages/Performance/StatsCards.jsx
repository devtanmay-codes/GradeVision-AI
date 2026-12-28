import {
  GraduationCap,
  CalendarCheck,
  TrendingUp,
  AlertTriangle,
  ArrowUpRight,
} from "lucide-react";

import styles from "./Performance.module.css";

// CALCULATE AVERAGE

function average(values) {
  const valid = values.filter(Number.isFinite);

  if (valid.length === 0) return "Unavailable";

  const result = valid.reduce((sum, value) => sum + value, 0) / valid.length;

  return `${result.toFixed(1)}%`;
}

// STATISTICS CARDS

export default function StatsCards({ subjects = [] }) {
  // Current academic marks as a percentage of the assessment maximum.
  const currentMarks = subjects.map((subject) => {
    if (subject.internal_marks === null || subject.assignment_marks === null) {
      return null;
    }

    const maximum = subject.internal_max + subject.assignment_max;
    return maximum > 0
      ? ((subject.internal_marks + subject.assignment_marks) * 100) / maximum
      : null;
  });

  // Calculate subject-wise attendance average
  const attendance = subjects.map((subject) => subject.attendance_percentage);

  // Average predicted total marks out of 100
  const predictedMarks = subjects.map((subject) => subject.predicted_total);

  // Count low or critical attendance warnings
  const warnings = subjects.filter(
    (subject) =>
      subject.attendance_status === "Low" ||
      subject.attendance_status === "Critical",
  ).length;

  const unknownAttendance = attendance.filter((value) => value === null).length;

  const stats = [
    [
      "Current Marks Average",
      average(currentMarks),
      GraduationCap,
      "blue",
      `${currentMarks.filter(Number.isFinite).length}/${subjects.length} subjects`,
    ],
    [
      "Mean Subject Attendance",
      average(attendance),
      CalendarCheck,
      "green",
      `${attendance.filter(Number.isFinite).length}/${subjects.length} subjects`,
    ],
    [
      "Predicted Total Average",
      average(predictedMarks),
      TrendingUp,
      "purple",
      `${predictedMarks.filter(Number.isFinite).length}/${subjects.length} subjects`,
    ],
    [
      "Attendance Warnings",
      warnings,
      AlertTriangle,
      "orange",
      `${unknownAttendance} unknown`,
    ],
  ];

  return (
    <div className={styles.statsGrid}>
      {stats.map(([title, value, Icon, color, detail]) => (
        <div className={styles.statCard} key={title}>
          <div className={styles.statTop}>
            <div className={`${styles.statIcon} ${styles[color]}`}>
              <Icon size={22} />
            </div>

            <ArrowUpRight size={17} className={styles.cardArrow} />
          </div>

          <p>{title}</p>
          <h2>{value}</h2>
          <small>{detail}</small>
        </div>
      ))}
    </div>
  );
}
