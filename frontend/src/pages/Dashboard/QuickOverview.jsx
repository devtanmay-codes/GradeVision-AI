import styles from "./Dashboard.module.css";

export default function QuickOverview({ role, metrics, criteria }) {
  const total = metrics.subject_records;
  const unknown = total - metrics.attendance_recorded;
  const overview = [
    [
      "Academic Progress",
      total
        ? `${metrics.marks_available} of ${total} subject records have usable marks; ${metrics.final_totals_recorded} have complete final totals.`
        : "No registered academic subject records yet.",
    ],
    [
      "Attendance Status",
      total
        ? `${metrics.attendance_warnings} of ${metrics.attendance_recorded} recorded subject attendance values are below ${criteria.attendance_below_percent}%. ${unknown} of ${total} are unknown.`
        : "No subject attendance records yet.",
    ],
    [
      "Study Surveys",
      role === "student"
        ? metrics.enrollment_count
          ? metrics.surveys_completed
            ? "Your study survey is completed."
            : "Your study survey has not been completed."
          : "No enrollment is linked to your account."
        : `${metrics.surveys_completed} of ${metrics.enrollment_count} accessible enrollments have completed study surveys.`,
    ],
  ];

  return (
    <div className={styles.activityCard}>
      <h3>Quick Overview</h3>
      <p className={styles.activitySubtitle}>
        {role === "faculty"
          ? "Assigned student-subject records"
          : role === "admin"
            ? "Academic records for the selected year"
            : "Your selected academic enrollment"}
      </p>
      {overview.map(([title, description]) => (
        <div className={styles.activityItem} key={title}>
          <div className={styles.activityDot} />
          <div>
            <h4>{title}</h4>
            <p>{description}</p>
          </div>
        </div>
      ))}
    </div>
  );
}
