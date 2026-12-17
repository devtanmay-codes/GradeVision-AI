import {
  ShieldCheck,
  Database,
  Code2,
  ChartNoAxesCombined,
  ClipboardList,
  BookOpen,
  Brain,
  Clock,
  Play,
} from "lucide-react";

import styles from "./Practice.module.css";

// --------------------------------------------------
// SAMPLE PRACTICE TESTS
// --------------------------------------------------

export const practiceTests = [
  [
    1,
    "Digital Security",
    "Cryptography & Network Security",
    20,
    25,
    "Medium",
    ShieldCheck,
    "blue",
    true,
  ],

  [
    2,
    "Big Data",
    "Hadoop, HDFS & MapReduce",
    15,
    20,
    "Medium",
    Database,
    "purple",
    true,
  ],

  [
    3,
    "Python Programming",
    "Python Fundamentals",
    20,
    25,
    "Easy",
    Code2,
    "green",
    false,
  ],

  [
    4,
    "Data Science",
    "Machine Learning Fundamentals",
    25,
    30,
    "Hard",
    ChartNoAxesCombined,
    "orange",
    false,
  ],

  [
    5,
    "Software Testing",
    "Testing Techniques & Methods",
    15,
    20,
    "Easy",
    ClipboardList,
    "blue",
    false,
  ],

  [
    6,
    "R Programming",
    "Data Frames & Data Visualization",
    20,
    25,
    "Medium",
    BookOpen,
    "purple",
    false,
  ],
].map(
  ([
    id,
    subject,
    topic,
    questions,
    duration,
    difficulty,
    icon,
    color,
    recommended,
  ]) => ({
    id,
    subject,
    topic,
    questions,
    duration,
    difficulty,
    icon,
    color,
    recommended,
  }),
);

// --------------------------------------------------
// PRACTICE TEST CARDS COMPONENT
// --------------------------------------------------

export default function PracticeTestCards({
  filteredTests,
  isStudent,
  handlePractice,
}) {
  const ActionIcon = isStudent ? Play : ClipboardList;

  return (
    <div className={styles.practiceGrid}>
      {filteredTests.map(
        ({
          id,
          subject,
          topic,
          questions,
          duration,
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
                className={`${styles.difficulty} ${styles[difficulty.toLowerCase()]}`}
              >
                {difficulty}
              </span>
            </div>

            {/* SUBJECT INFORMATION */}
            <h3>{subject}</h3>
            <p>{topic}</p>

            {/* AI RECOMMENDATION BADGE */}
            <div className={styles.recommendedArea}>
              {recommended && (
                <span className={styles.recommendedBadge}>
                  <Brain size={13} />
                  AI Recommended
                </span>
              )}
            </div>

            {/* TEST DETAILS */}
            <div className={styles.testDetails}>
              <span>
                <ClipboardList size={15} />
                {questions} Questions
              </span>

              <span>
                <Clock size={15} />
                {duration} min
              </span>
            </div>

            {/* PRACTICE ACTION BUTTON */}
            <button
              type="button"
              className={styles.practiceButton}
              onClick={() => handlePractice({ subject })}
            >
              <ActionIcon size={15} />

              {isStudent ? "Start Practice" : "View Practice Test"}
            </button>
          </div>
        ),
      )}
    </div>
  );
}
