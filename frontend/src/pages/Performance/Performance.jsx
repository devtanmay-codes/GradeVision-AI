import StatsCards, { statistics } from "./StatsCards";
import SubjectPerformance from "./SubjectPerformance";
import PerformancePrediction from "./PerformancePrediction";
import PerformanceInsights from "./PerformanceInsights";

import styles from "./Performance.module.css";

// ROLE DESCRIPTIONS

const descriptions = {
  admin: "Monitor academic performance across the college.",
  faculty: "Monitor the performance of your assigned students.",
  student: "Track your academic progress and performance.",
};

// PERFORMANCE PAGE

export default function Performance({ user }) {
  const role = user?.role || "student";
  const stats = statistics[role] || statistics.student;
  const predictedScore = stats[2][1];

  return (
    <div className={styles.performance}>
      {/* PAGE HEADING */}
      <div className={styles.pageHeading}>
        <div>
          <h2>Academic Performance</h2>
          <p>{descriptions[role]}</p>
        </div>

        <div className={styles.period}>Current Semester</div>
      </div>

      {/* STATISTICS CARDS */}
      <StatsCards role={role} />

      {/* SUBJECT PERFORMANCE AND AI PREDICTION */}
      <div className={styles.contentGrid}>
        <SubjectPerformance />

        <PerformancePrediction predictedScore={predictedScore} />
      </div>

      {/* AI PERFORMANCE INSIGHTS */}
      <PerformanceInsights />

      {/* SAMPLE DATA DISCLAIMER */}
      <p className={styles.demoNote}>
        Currently displaying sample data for demonstration purposes.
      </p>
    </div>
  );
}
