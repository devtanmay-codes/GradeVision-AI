import { Search, Files, FileText, Eye, Download } from "lucide-react";

import styles from "./Reports.module.css";

// --------------------------------------------------
// TABLE HEADERS
// --------------------------------------------------

const tableHeaders = ["Report Name", "Category", "Date", "Format", "Actions"];

// --------------------------------------------------
// RECENT REPORTS COMPONENT
// --------------------------------------------------

export default function RecentReports({
  search,
  setSearch,
  category,
  setCategory,
  visibleCategories,
  visibleReports,
  filteredReports,
  selectCategory,
  setSelectedReport,
  getCategoryName,
  formatDate,
  downloadReport,
  children,
}) {
  return (
    <>
      {/* RECENT REPORTS AND FILTERS */}
      <div className={styles.sectionHeader}>
        <div>
          <h3>Recent Reports</h3>
          <p>View and download available reports</p>
        </div>

        <div className={styles.filters}>
          {/* SEARCH BOX */}
          <div className={styles.searchBox}>
            <Search size={17} />

            <input
              type="text"
              placeholder="Search reports..."
              aria-label="Search reports"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          {/* CATEGORY FILTER */}
          <select
            className={styles.filterSelect}
            aria-label="Filter report category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            <option value="all">All Categories</option>

            {visibleCategories.map(({ id, title }) => (
              <option key={id} value={id}>
                {title}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* INFORMATION MESSAGE FROM MAIN FILE */}
      {children}

      {/* REPORTS TABLE */}
      <div className={styles.tableCard}>
        <div className={styles.tableWrapper}>
          <table className={styles.reportTable}>
            {/* TABLE HEADINGS */}
            <thead>
              <tr>
                {tableHeaders.map((header) => (
                  <th key={header}>{header}</th>
                ))}
              </tr>
            </thead>

            {/* TABLE CONTENT */}
            <tbody>
              {filteredReports.map((report) => (
                <tr key={report.id}>
                  {/* REPORT NAME */}
                  <td>
                    <div className={styles.reportName}>
                      <div className={styles.fileIcon}>
                        <FileText size={20} />
                      </div>

                      <div>
                        <h4>{report.name}</h4>
                        <span>{report.period}</span>
                      </div>
                    </div>
                  </td>

                  {/* REPORT CATEGORY */}
                  <td>{getCategoryName(report.category)}</td>

                  {/* REPORT DATE */}
                  <td>{formatDate(report.date)}</td>

                  {/* REPORT FORMAT */}
                  <td>
                    <span className={styles.formatBadge}>{report.format}</span>
                  </td>

                  {/* REPORT ACTIONS */}
                  <td>
                    <div className={styles.tableActions}>
                      <button
                        type="button"
                        className={styles.viewButton}
                        title="View Report"
                        aria-label={`View ${report.name}`}
                        onClick={() => setSelectedReport(report)}
                      >
                        <Eye size={18} />
                      </button>

                      <button
                        type="button"
                        className={styles.downloadButton}
                        title="Download Report"
                        aria-label={`Download ${report.name}`}
                        onClick={() => downloadReport(report)}
                      >
                        <Download size={18} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* EMPTY SEARCH RESULTS */}
        {filteredReports.length === 0 && (
          <div className={styles.emptyState}>
            <Files size={35} />

            <h3>No Reports Found</h3>
            <p>Try another report name or category.</p>

            <button type="button" onClick={() => selectCategory("all")}>
              Clear Filters
            </button>
          </div>
        )}

        {/* TABLE FOOTER */}
        <div className={styles.tableFooter}>
          Showing {filteredReports.length} of {visibleReports.length} sample
          reports
        </div>
      </div>
    </>
  );
}
