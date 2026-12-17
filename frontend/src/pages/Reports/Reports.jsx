import React, { useState } from "react";

import { Plus, X } from "lucide-react";

import StatsCards from "./StatsCards";
import ReportCategories, { reportCategories } from "./ReportCategories";
import RecentReports from "./RecentReports";
import ReportPreview from "./ReportPreview";

import styles from "./Reports.module.css";

// --------------------------------------------------
// SAMPLE REPORT DATA
// --------------------------------------------------

const reports = [
  {
    id: 1,
    name: "Academic Performance Report",
    category: "academic",
    date: "2026-12-08",
    details: [
      ["Average Marks", "78.4%"],
      ["Highest Subject Score", "90%"],
      ["Lowest Subject Score", "65%"],
      ["Subjects Evaluated", "6"],
    ],
  },

  {
    id: 2,
    name: "Attendance Summary Report",
    category: "attendance",
    date: "2026-12-07",
    details: [
      ["Total Lectures", "120"],
      ["Attended Lectures", "105"],
      ["Missed Lectures", "15"],
      ["Attendance", "87.5%"],
    ],
  },

  {
    id: 3,
    name: "AI Performance Prediction",
    category: "prediction",
    date: "2026-12-06",
    details: [
      ["Current Performance", "78.4%"],
      ["Predicted Performance", "82%"],
      ["Risk Level", "Low"],
      ["Performance Trend", "Positive"],
    ],
  },

  {
    id: 4,
    name: "Practice Test Analysis",
    category: "practice",
    date: "2026-12-05",
    details: [
      ["Available Tests", "12"],
      ["Completed Tests", "8"],
      ["Pending Tests", "4"],
      ["Average Score", "76%"],
    ],
  },

  {
    id: 5,
    name: "Class Performance Summary",
    category: "class",
    date: "2026-12-04",
    staffOnly: true,
    details: [
      ["Total Students", "85"],
      ["Average Marks", "76.8%"],
      ["Average Attendance", "84.5%"],
      ["At-Risk Students", "8"],
    ],
  },

  {
    id: 6,
    name: "At-Risk Student Analysis",
    category: "risk",
    date: "2026-12-03",
    staffOnly: true,
    details: [
      ["Students Evaluated", "85"],
      ["High Risk", "3"],
      ["Medium Risk", "5"],
      ["Low Risk", "77"],
    ],
  },
].map((report) => ({
  period: "Current Semester",
  format: "CSV",
  ...report,
  details: report.details.map(([label, value]) => ({
    label,
    value,
  })),
}));

// --------------------------------------------------
// ROLE DESCRIPTIONS
// --------------------------------------------------

const descriptions = {
  admin: "Manage and analyse academic reports across the college.",

  faculty: "View academic reports for your assigned students.",

  student: "View and download your academic performance reports.",
};

// --------------------------------------------------
// REPORT HELPER FUNCTIONS
// --------------------------------------------------

function getCategoryName(categoryId) {
  return (
    reportCategories.find((item) => item.id === categoryId)?.title || categoryId
  );
}

function formatDate(date) {
  return new Date(date + "T00:00:00").toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function escapeCSV(value) {
  return `"${String(value).replace(/"/g, '""')}"`;
}

// --------------------------------------------------
// DOWNLOAD REPORT AS CSV
// --------------------------------------------------

function downloadReport(report) {
  const rows = [
    ["GradeVision AI", "Demonstration Report"],
    ["Report Name", report.name],
    ["Report Date", report.date],
    ["Period", report.period],
    ["Data Type", "Sample Data"],
    [],
    ["Metric", "Value"],
    ...report.details.map(({ label, value }) => [label, value]),
  ];

  const csvContent = rows
    .map((row) => row.map(escapeCSV).join(","))
    .join("\r\n");

  const blob = new Blob(["\uFEFF", csvContent], {
    type: "text/csv;charset=utf-8;",
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;

  link.download = `GradeVisionAI_${report.name.replace(/\s+/g, "_")}.csv`;

  document.body.appendChild(link);
  link.click();
  link.remove();

  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// --------------------------------------------------
// REPORTS PAGE
// --------------------------------------------------

export default function Reports({ user }) {
  const role = user?.role || "student";
  const isAdmin = role === "admin";
  const isStaff = isAdmin || role === "faculty";

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [selectedReport, setSelectedReport] = useState(null);
  const [message, setMessage] = useState("");

  // --------------------------------------------------
  // REPORT VISIBILITY AND FILTERS
  // --------------------------------------------------

  const canView = (item) => !item.staffOnly || isStaff;

  const visibleCategories = reportCategories.filter(canView);
  const visibleReports = reports.filter(canView);

  const searchText = search.toLowerCase().trim();

  const filteredReports = visibleReports.filter(
    (report) =>
      report.name.toLowerCase().includes(searchText) &&
      (category === "all" || report.category === category),
  );

  // --------------------------------------------------
  // REPORT ACTIONS
  // --------------------------------------------------

  function selectCategory(id) {
    setCategory(id);
    setSearch("");
  }

  function closePreview() {
    setSelectedReport(null);
  }

  function handleGenerateReport() {
    setMessage(
      "Custom report generation will be available after the backend and database are connected.",
    );
  }

  // --------------------------------------------------
  // PAGE CONTENT
  // --------------------------------------------------

  return (
    <div className={styles.reports}>
      {/* PAGE HEADING */}
      <div className={styles.pageHeading}>
        <div>
          <h2>Reports & Analytics</h2>
          <p>{descriptions[role]}</p>
        </div>

        {isAdmin && (
          <button
            type="button"
            className={styles.generateButton}
            onClick={handleGenerateReport}
          >
            <Plus size={17} />
            Generate Report
          </button>
        )}
      </div>

      {/* STATISTICS CARDS */}
      <StatsCards role={role} />

      {/* REPORT CATEGORIES */}
      <ReportCategories
        visibleCategories={visibleCategories}
        selectCategory={selectCategory}
      />

      {/* RECENT REPORTS, FILTERS AND TABLE */}
      <RecentReports
        search={search}
        setSearch={setSearch}
        category={category}
        setCategory={setCategory}
        visibleCategories={visibleCategories}
        visibleReports={visibleReports}
        filteredReports={filteredReports}
        selectCategory={selectCategory}
        setSelectedReport={setSelectedReport}
        getCategoryName={getCategoryName}
        formatDate={formatDate}
        downloadReport={downloadReport}
      >
        {/* INFORMATION MESSAGE */}
        {message && (
          <div className={styles.messageBox} role="status">
            <span>{message}</span>

            <button
              type="button"
              aria-label="Close message"
              onClick={() => setMessage("")}
            >
              <X size={18} />
            </button>
          </div>
        )}
      </RecentReports>

      {/* REPORT PREVIEW */}
      <ReportPreview
        selectedReport={selectedReport}
        closePreview={closePreview}
        formatDate={formatDate}
        downloadReport={downloadReport}
      />

      {/* SAMPLE DATA DISCLAIMER */}
      <p className={styles.demoNote}>
        Currently displaying sample data for demonstration purposes.
      </p>
    </div>
  );
}
