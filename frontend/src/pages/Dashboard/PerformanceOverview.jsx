import styles from "./Dashboard.module.css";

const performanceData = [
  ["Jul", 55],
  ["Aug", 68],
  ["Sep", 62],
  ["Oct", 78],
  ["Nov", 72],
  ["Dec", 88],
];

export default function PerformanceOverview() {
  return (
    <div className={styles.performanceCard}>
      <div className={styles.sectionHeader}>
        <div>
          <h3>Performance Overview</h3>
          <p>Academic performance trend</p>
        </div>

        <span className={styles.period}>Last 6 months</span>
      </div>

      <div className={styles.chart}>
        {performanceData.map(([month, height]) => (
          <div className={styles.barGroup} key={month}>
            <div className={styles.bar} style={{ height: `${height}%` }} />

            <span>{month}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
