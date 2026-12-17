import {
  GraduationCap,
  CalendarCheck,
  Brain,
  Target,
  Users,
  AlertTriangle,
  ArrowRight,
} from "lucide-react";

import styles from "./Reports.module.css";

// --------------------------------------------------
// REPORT CATEGORIES
// --------------------------------------------------

export const reportCategories = [
  [
    "academic",
    "Academic Performance",
    "Marks, grades and subject-wise analysis.",
    GraduationCap,
    "blue",
  ],

  [
    "attendance",
    "Attendance Report",
    "Attendance records and participation.",
    CalendarCheck,
    "green",
  ],

  [
    "prediction",
    "AI Prediction Report",
    "Predicted results and performance insights.",
    Brain,
    "purple",
  ],

  [
    "practice",
    "Practice Performance",
    "Practice test scores and improvement.",
    Target,
    "orange",
  ],

  [
    "class",
    "Class Performance",
    "Class-wise academic performance analysis.",
    Users,
    "blue",
    true,
  ],

  [
    "risk",
    "At-Risk Students",
    "Students requiring additional academic support.",
    AlertTriangle,
    "orange",
    true,
  ],
].map(([id, title, description, icon, color, staffOnly = false]) => ({
  id,
  title,
  description,
  icon,
  color,
  staffOnly,
}));

// --------------------------------------------------
// REPORT CATEGORIES COMPONENT
// --------------------------------------------------

export default function ReportCategories({
  visibleCategories,
  selectCategory,
}) {
  return (
    <>
      {/* SECTION HEADING */}
      <div className={styles.sectionHeader}>
        <div>
          <h3>Report Categories</h3>
          <p>Explore different academic reports</p>
        </div>
      </div>

      {/* CATEGORY CARDS */}
      <div className={styles.categoryGrid}>
        {visibleCategories.map(
          ({ id, title, description, icon: Icon, color }) => (
            <div className={styles.categoryCard} key={id}>
              <div className={`${styles.categoryIcon} ${styles[color]}`}>
                <Icon size={24} />
              </div>

              <h3>{title}</h3>
              <p>{description}</p>

              <button
                type="button"
                className={styles.viewCategory}
                onClick={() => selectCategory(id)}
              >
                View Reports
                <ArrowRight size={15} />
              </button>
            </div>
          ),
        )}
      </div>
    </>
  );
}
