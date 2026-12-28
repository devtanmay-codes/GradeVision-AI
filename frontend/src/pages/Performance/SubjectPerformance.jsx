import { BookOpen } from "lucide-react";

import styles from "./Performance.module.css";

// SUBJECT PERFORMANCE COMPONENT

export default function SubjectPerformance({ subjects = [] }) {
  return (
    <div className={styles.contentCard}>
      <div className={styles.sectionHeader}>
        <div>
          <h3>Subject-wise Performance</h3>
          <p>Predicted end-semester examination marks</p>
        </div>

        <BookOpen size={20} />
      </div>

      <div className={styles.subjectList}>
        {subjects.map((subject) => (
          <div
            className={styles.subjectItem}
            key={subject.subject_id || subject.subject}
          >
            {/* SUBJECT AND PREDICTION */}
            <div className={styles.subjectInfo}>
              <span>{subject.subject}</span>

              <strong>
                {subject.predicted_end_sem !== null
                  ? `${subject.predicted_end_sem}/50`
                  : subject.prediction_status || "Insufficient data"}
              </strong>
            </div>

            {/* PREDICTED PERFORMANCE BAR */}
            {subject.predicted_end_sem !== null && (
              <div className={styles.progressTrack}>
                <div
                  className={styles.progressBar}
                  style={{
                    width: `${subject.predicted_end_sem * 2}%`,
                  }}
                />
              </div>
            )}

            {/* ACTUAL ACADEMIC RECORDS */}
            <small>
              Internal: {subject.internal_marks ?? "N/A"}/{subject.internal_max}
              {" | "}
              Assignment: {subject.assignment_marks ?? "N/A"}/
              {subject.assignment_max}
              {" | "}
              Attendance:{" "}
              {subject.attendance_percentage !== null
                ? `${subject.attendance_percentage}%`
                : "Unknown"}
            </small>

            <div>
              <small>
                Predicted Total:{" "}
                {subject.predicted_total !== null
                  ? `${subject.predicted_total}/100`
                  : "Unavailable"}
                {" | "}
                {subject.prediction_status}
              </small>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
