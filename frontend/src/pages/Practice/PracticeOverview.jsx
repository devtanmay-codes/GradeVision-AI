import {
  ClipboardList,
  Users,
  TrendingUp,
  Clock,
  CheckCircle2,
  ArrowUpRight,
  Brain,
} from "lucide-react";

import styles from "./Practice.module.css";

// --------------------------------------------------
// ROLE-BASED STATISTICS
// --------------------------------------------------

const statistics = {
  admin: [
    ["Total Practice Tests", "48", ClipboardList, "blue"],
    ["Active Students", "856", Users, "green"],
    ["Average Score", "74%", TrendingUp, "purple"],
    ["Pending Assignments", "24", Clock, "orange"],
  ],

  faculty: [
    ["Assigned Tests", "16", ClipboardList, "blue"],
    ["Completed Submissions", "64", CheckCircle2, "green"],
    ["Average Score", "72%", TrendingUp, "purple"],
    ["Pending Submissions", "21", Clock, "orange"],
  ],

  student: [
    ["Available Tests", "12", ClipboardList, "blue"],
    ["Completed Tests", "8", CheckCircle2, "green"],
    ["Average Score", "76%", TrendingUp, "purple"],
    ["Pending Tests", "4", Clock, "orange"],
  ],
};

// --------------------------------------------------
// ROLE-BASED RECOMMENDATIONS
// --------------------------------------------------

const recommendations = {
  admin:
    "Sample performance analysis suggests additional practice activities in Digital Security and Big Data.",

  faculty:
    "Sample class performance suggests assigning additional practice tests in Digital Security and Big Data.",

  student:
    "Based on your sample academic performance, focus on Digital Security and Big Data to improve your results.",
};

// --------------------------------------------------
// PRACTICE OVERVIEW COMPONENT
// --------------------------------------------------

export default function PracticeOverview({ role, practiceTests }) {
  const stats = statistics[role] || statistics.student;

  return (
    <>
      {/* STATISTICS CARDS */}
      <div className={styles.statsGrid}>
        {stats.map(([title, value, Icon, color]) => (
          <div className={styles.statCard} key={title}>
            <div className={styles.statTop}>
              <div className={`${styles.statIcon} ${styles[color]}`}>
                <Icon size={22} />
              </div>

              <ArrowUpRight size={17} className={styles.cardArrow} />
            </div>

            <p>{title}</p>
            <h2>{value}</h2>
          </div>
        ))}
      </div>

      {/* AI PRACTICE RECOMMENDATIONS */}
      <div className={styles.recommendationCard}>
        <div className={styles.recommendationIcon}>
          <Brain size={27} />
        </div>

        <div className={styles.recommendationContent}>
          <h3>AI Recommended Practice</h3>
          <p>{recommendations[role]}</p>

          <div className={styles.recommendedSubjects}>
            {practiceTests
              .filter((test) => test.recommended)
              .map((test) => (
                <span key={test.id}>{test.subject}</span>
              ))}
          </div>
        </div>
      </div>
    </>
  );
}
