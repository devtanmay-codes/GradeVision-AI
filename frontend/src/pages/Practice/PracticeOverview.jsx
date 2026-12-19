import { GraduationCap, Target, ArrowUpRight, Brain } from "lucide-react";

import styles from "./Practice.module.css";

// --------------------------------------------------
// ROLE-BASED RECOMMENDATIONS
// --------------------------------------------------

const recommendations = {
  admin:
    "Sample performance analysis suggests additional academic focus on Digital Security and Big Data.",

  faculty:
    "Sample class performance suggests focusing on Digital Security and Big Data to improve student results.",

  student:
    "Based on your sample academic performance, focus on Digital Security and Big Data to improve your results.",
};

// --------------------------------------------------
// PRACTICE OVERVIEW COMPONENT
// --------------------------------------------------

export default function PracticeOverview({ role, practiceTests }) {
  const recommendedSubjects = practiceTests.filter((test) => test.recommended);

  // SUBJECT STATISTICS
  const stats = [
    ["Available Subjects", practiceTests.length, GraduationCap, "blue"],
    ["Recommended Subjects", recommendedSubjects.length, Target, "purple"],
  ];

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

          <p>{recommendations[role] || recommendations.student}</p>

          <div className={styles.recommendedSubjects}>
            {recommendedSubjects.map((test) => (
              <span key={test.id}>{test.subject}</span>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
