import {
  ShieldCheck,
  Database,
  Code2,
  ChartNoAxesCombined,
  ClipboardList,
  BookOpen,
  Brain,
} from "lucide-react";

import styles from "./Practice.module.css";

// --------------------------------------------------
// SAMPLE SUBJECT RECOMMENDATIONS
// --------------------------------------------------

export const practiceTests = [
  [
    1,
    "Digital Security",
    "Cryptography & Network Security",
    "Medium",
    ShieldCheck,
    "blue",
    true,
  ],

  [
    2,
    "Big Data",
    "Hadoop, HDFS & MapReduce",
    "Medium",
    Database,
    "purple",
    true,
  ],

  [
    3,
    "Python Programming",
    "Python Fundamentals",
    "Easy",
    Code2,
    "green",
    false,
  ],

  [
    4,
    "Data Science",
    "Machine Learning Fundamentals",
    "Hard",
    ChartNoAxesCombined,
    "orange",
    false,
  ],

  [
    5,
    "Software Testing",
    "Testing Techniques & Methods",
    "Easy",
    ClipboardList,
    "blue",
    false,
  ],

  [
    6,
    "R Programming",
    "Data Frames & Data Visualization",
    "Medium",
    BookOpen,
    "purple",
    false,
  ],
].map(([id, subject, topic, difficulty, icon, color, recommended]) => ({
  id,
  subject,
  topic,
  difficulty,
  icon,
  color,
  recommended,
}));

// --------------------------------------------------
// PRACTICE SUBJECT CARDS COMPONENT
// --------------------------------------------------

export default function PracticeTestCards({ filteredTests }) {
  return (
    <div className={styles.practiceGrid}>
      {filteredTests.map(
        ({
          id,
          subject,
          topic,
          difficulty,
          icon: Icon,
          color,
          recommended,
        }) => (
          <div className={styles.practiceCard} key={id}>
            {/* SUBJECT ICON AND DIFFICULTY */}
            <div className={styles.practiceCardTop}>
              <div className={`${styles.subjectIcon} ${styles[color]}`}>
                <Icon size={24} />
              </div>

              <span
                className={`${styles.difficulty} ${
                  styles[difficulty.toLowerCase()]
                }`}
              >
                {difficulty}
              </span>
            </div>

            {/* SUBJECT INFORMATION */}
            <h3>{subject}</h3>
            <p>{topic}</p>

            {/* AI RECOMMENDATION BADGE */}
            {recommended && (
              <div className={styles.recommendedArea}>
                <span className={styles.recommendedBadge}>
                  <Brain size={13} />
                  AI Recommended
                </span>
              </div>
            )}
          </div>
        ),
      )}
    </div>
  );
}
