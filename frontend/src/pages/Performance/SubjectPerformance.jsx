import { BookOpen } from "lucide-react";

import styles from "./Performance.module.css";

// SUBJECT PERFORMANCE DATA

const subjects = [
  ["Data Science", 85],
  ["Python Programming", 90],
  ["Big Data", 74],
  ["Software Testing", 78],
  ["Digital Security", 65],
  ["R Programming", 78],
];

// SUBJECT PERFORMANCE COMPONENT

export default function SubjectPerformance() {
  return (
    <div className={styles.contentCard}>
      <div className={styles.sectionHeader}>
        <div>
          <h3>Subject-wise Performance</h3>
          <p>Academic performance across subjects</p>
        </div>

        <BookOpen size={20} />
      </div>

      <div className={styles.subjectList}>
        {subjects.map(([name, marks]) => (
          <div className={styles.subjectItem} key={name}>
            <div className={styles.subjectInfo}>
              <span>{name}</span>
              <strong>{marks}%</strong>
            </div>

            <div className={styles.progressTrack}>
              <div
                className={styles.progressBar}
                style={{ width: `${marks}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
