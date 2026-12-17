import styles from "./Dashboard.module.css";

const quickOverview = [
  ["Academic Progress", "Review your recent performance."],
  ["Attendance Status", "Check attendance records."],
  ["AI Performance Insights", "Explore academic improvement areas."],
];

export default function QuickOverview() {
  return (
    <div className={styles.activityCard}>
      <h3>Quick Overview</h3>

      <p className={styles.activitySubtitle}>Important academic information</p>

      {quickOverview.map(([title, description]) => (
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
