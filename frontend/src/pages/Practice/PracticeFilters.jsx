import { Search } from "lucide-react";

import styles from "./Practice.module.css";

// --------------------------------------------------
// DIFFICULTY LEVELS
// --------------------------------------------------

const difficulties = ["Easy", "Medium", "Hard"];

// --------------------------------------------------
// PRACTICE FILTERS COMPONENT
// --------------------------------------------------

export default function PracticeFilters({
  search,
  setSearch,
  difficulty,
  setDifficulty,
}) {
  return (
    <div className={styles.sectionHeader}>
      <div>
        <h3>Subject Recommendations</h3>
        <p>Explore subject-wise topics for academic improvement</p>
      </div>

      <div className={styles.filters}>
        {/* SEARCH BOX */}
        <div className={styles.searchBox}>
          <Search size={17} />

          <input
            type="text"
            placeholder="Search subjects..."
            aria-label="Search subjects"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {/* DIFFICULTY FILTER */}
        <select
          className={styles.filterSelect}
          aria-label="Filter by difficulty"
          value={difficulty}
          onChange={(e) => setDifficulty(e.target.value)}
        >
          <option value="all">All Difficulties</option>

          {difficulties.map((level) => (
            <option key={level} value={level.toLowerCase()}>
              {level}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
