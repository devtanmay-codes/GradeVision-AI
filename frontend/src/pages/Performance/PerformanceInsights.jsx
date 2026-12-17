import { Brain } from "lucide-react";

import styles from "./Performance.module.css";

// AI INSIGHTS DATA

const insights = [
  "Digital Security requires additional attention and revision.",
  "Regular practice in Big Data may help improve overall academic performance.",
  "Maintaining consistent attendance and study hours may improve future results.",
];

// AI PERFORMANCE INSIGHTS

export default function PerformanceInsights() {
  return (
    <div className={styles.insightsCard}>
      <div className={styles.insightsHeading}>
        <Brain size={23} />

        <div>
          <h3>AI Performance Insights</h3>
          <p>Sample academic recommendations</p>
        </div>
      </div>

      {insights.map((insight) => (
        <div className={styles.insightItem} key={insight}>
          <span className={styles.insightDot} />
          <p>{insight}</p>
        </div>
      ))}
    </div>
  );
}
