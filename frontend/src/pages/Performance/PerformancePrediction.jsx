import { Brain, TrendingUp } from "lucide-react";

import styles from "./Performance.module.css";

// AI PERFORMANCE PREDICTION

export default function PerformancePrediction({ predictedScore }) {
  return (
    <div className={styles.contentCard}>
      <div className={styles.sectionHeader}>
        <div>
          <h3>AI Performance Prediction</h3>
          <p>Estimated academic performance</p>
        </div>

        <Brain size={22} />
      </div>

      <div className={styles.predictionSection}>
        <div className={styles.predictionCircle}>
          <h2>{predictedScore}</h2>
          <span>Predicted Score</span>
        </div>

        <div className={styles.predictionStatus}>
          <TrendingUp size={17} />
          Positive Performance Trend
        </div>

        <p>
          This is an illustrative prediction. Actual predictions will be
          generated using the machine learning model.
        </p>
      </div>
    </div>
  );
}
