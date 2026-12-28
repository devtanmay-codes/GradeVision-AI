import { Brain, CheckCircle2, AlertTriangle } from "lucide-react";

import styles from "./Performance.module.css";

// AI PERFORMANCE PREDICTION

export default function PerformancePrediction({
  subjects = [],
  surveyCompleted,
}) {
  const predictions = subjects
    .map((subject) => subject.predicted_end_sem)
    .filter(Number.isFinite);

  const predictedScore =
    predictions.length > 0
      ? (
          predictions.reduce((sum, value) => sum + value, 0) /
          predictions.length
        ).toFixed(2)
      : null;

  const provisional = subjects.some(
    (subject) => subject.prediction_status !== "Available",
  );

  return (
    <div className={styles.contentCard}>
      <div className={styles.sectionHeader}>
        <div>
          <h3>AI Performance Prediction</h3>
          <p>Linear Regression model</p>
        </div>

        <Brain size={22} />
      </div>

      <div className={styles.predictionSection}>
        {/* PREDICTION SCORE */}
        <div className={styles.predictionCircle}>
          <h2>{predictedScore !== null ? `${predictedScore}/50` : "N/A"}</h2>

          <span>Avg. Predicted End Sem</span>
        </div>

        {/* PREDICTION STATUS */}
        <div className={styles.predictionStatus}>
          {provisional ? (
            <AlertTriangle size={17} />
          ) : (
            <CheckCircle2 size={17} />
          )}

          {predictedScore === null
            ? subjects.length > 0 &&
              subjects.every(
                (subject) =>
                  subject.prediction_status === "Model not applicable",
              )
              ? "Model not applicable"
              : "Insufficient data"
            : provisional
              ? "Provisional Prediction"
              : "Prediction Generated"}
        </div>

        <p>
          Prediction based on {predictions.length} of {subjects.length}{" "}
          subjects.
        </p>

        {surveyCompleted === false && (
          <p>
            Student survey is incomplete or unavailable. Predictions with
            missing inputs are provisional.
          </p>
        )}
      </div>
    </div>
  );
}
