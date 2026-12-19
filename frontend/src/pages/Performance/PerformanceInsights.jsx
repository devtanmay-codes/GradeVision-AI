import { Brain } from "lucide-react";

import styles from "./Performance.module.css";

// AI PERFORMANCE INSIGHTS

export default function PerformanceInsights({ subjects = [] }) {
  // Collect actionable recommendations for each subject
  const insights = subjects.flatMap((subject) =>
    (subject.recommendations || [])
      .filter(
        (recommendation) =>
          recommendation !== "Maintain consistent performance.",
      )
      .map((recommendation) => `${subject.subject}: ${recommendation}`),
  );

  return (
    <div className={styles.insightsCard}>
      <div className={styles.insightsHeading}>
        <Brain size={23} />

        <div>
          <h3>AI Performance Insights</h3>
          <p>Personalised rule-based academic recommendations</p>
        </div>
      </div>

      {insights.length > 0 ? (
        insights.map((insight, index) => (
          <div className={styles.insightItem} key={index}>
            <span className={styles.insightDot} />
            <p>{insight}</p>
          </div>
        ))
      ) : (
        <div className={styles.insightItem}>
          <span className={styles.insightDot} />

          <p>
            Maintain consistent attendance, assignment performance and
            examination preparation.
          </p>
        </div>
      )}
    </div>
  );
}
