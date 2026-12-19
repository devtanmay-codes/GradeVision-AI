import { useState } from "react";

import { Target, Search } from "lucide-react";

import PracticeOverview from "./PracticeOverview";
import PracticeFilters from "./PracticeFilters";
import PracticeTestCards, { practiceTests } from "./PracticeTestCards";

import styles from "./Practice.module.css";

// --------------------------------------------------
// ROLE DESCRIPTIONS
// --------------------------------------------------

const descriptions = {
  admin: "Review academic improvement recommendations across the college.",

  faculty: "Review recommended study areas for your assigned students.",

  student: "Strengthen your skills and improve academic performance.",
};

// --------------------------------------------------
// PRACTICE PAGE
// --------------------------------------------------

export default function Practice({ user }) {
  const role = user?.role || "student";

  const [search, setSearch] = useState("");
  const [difficulty, setDifficulty] = useState("all");

  // --------------------------------------------------
  // SEARCH AND DIFFICULTY FILTER
  // --------------------------------------------------

  const searchText = search.toLowerCase().trim();

  const filteredTests = practiceTests.filter(
    (test) =>
      (test.subject.toLowerCase().includes(searchText) ||
        test.topic.toLowerCase().includes(searchText)) &&
      (difficulty === "all" || test.difficulty.toLowerCase() === difficulty),
  );

  // --------------------------------------------------
  // CLEAR FILTERS
  // --------------------------------------------------

  function clearFilters() {
    setSearch("");
    setDifficulty("all");
  }

  // --------------------------------------------------
  // PAGE CONTENT
  // --------------------------------------------------

  return (
    <div className={styles.practice}>
      {/* PAGE HEADING */}
      <div className={styles.pageHeading}>
        <div>
          <h2>Practice & Improvement</h2>
          <p>{descriptions[role] || descriptions.student}</p>
        </div>

        <div className={styles.headingIcon}>
          <Target size={23} />
        </div>
      </div>

      {/* STATISTICS AND AI RECOMMENDATIONS */}
      <PracticeOverview role={role} practiceTests={practiceTests} />

      {/* PRACTICE SECTION AND FILTERS */}
      <PracticeFilters
        search={search}
        setSearch={setSearch}
        difficulty={difficulty}
        setDifficulty={setDifficulty}
      />

      {/* SUBJECT RECOMMENDATION CARDS */}
      <PracticeTestCards filteredTests={filteredTests} />

      {/* NO SEARCH RESULTS */}
      {filteredTests.length === 0 && (
        <div className={styles.emptyState}>
          <Search size={32} />

          <h3>No Subjects Found</h3>
          <p>Try another subject name or difficulty level.</p>

          <button type="button" onClick={clearFilters}>
            Clear Filters
          </button>
        </div>
      )}

      {/* SAMPLE DATA DISCLAIMER */}
      <p className={styles.demoNote}>
        Currently displaying sample data for demonstration purposes.
      </p>
    </div>
  );
}
