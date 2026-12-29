import { useEffect, useState } from "react";
import { RefreshCw, Plus } from "lucide-react";
import StatsCards from "./StatsCards";
import ReportCategories, { reportCategories } from "./ReportCategories";
import ReportPreview from "./ReportPreview";
import styles from "./Reports.module.css";

const descriptions = {
  admin: "Analyse academic performance across the college.",
  faculty: "View reports for your assigned student-subject records.",
  student: "View and download reports for your own academic enrollments.",
};
const emptyFilters = {
  academic_year: "",
  class_id: "",
  enrollment_id: "",
  subject_id: "",
};
const label = (r) =>
  `${r.course_code} · Semester ${r.semester} · Division ${r.division}`;
const uniqueBy = (rows, key) => [
  ...new Map(rows.map((r) => [String(r[key]), r])).values(),
];
function query(filters) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters))
    if (value) params.set(key, value);
  const result = params.toString();
  return result ? "?" + result : "";
}
async function readJson(url, signal) {
  const response = await fetch(url, {
    credentials: "same-origin",
    cache: "no-store",
    signal,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || "Unable to load reports.");
  return data;
}

export default function Reports({ user }) {
  const role = user?.role || "student";
  const [options, setOptions] = useState(null);
  const [filters, setFilters] = useState(emptyFilters);
  const [category, setCategory] = useState("academic");
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [reportLoading, setReportLoading] = useState(false);
  const [error, setError] = useState("");
  const [reportError, setReportError] = useState("");
  const [downloadError, setDownloadError] = useState("");
  const [downloading, setDownloading] = useState(false);
  const [reload, setReload] = useState(0);
  const [reportReload, setReportReload] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setOptions(null);
    setReport(null);
    setError("");
    setReportError("");
    setDownloadError("");
    readJson("/api/reports/options", controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        setOptions(data);
        setFilters({
          ...emptyFilters,
          academic_year: data.default_academic_year || "",
        });
        setCategory((old) =>
          data.categories.includes(old)
            ? old
            : data.categories[0] || "academic",
        );
      })
      .catch((err) => {
        if (!controller.signal.aborted) setError(err.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [user?.id, role, reload]);

  useEffect(() => {
    if (loading || !options?.can_view || !options.categories.includes(category))
      return;
    const controller = new AbortController();
    setReportLoading(true);
    setReport(null);
    setReportError("");
    setDownloadError("");
    readJson(
      `/api/reports/${encodeURIComponent(category)}${query(filters)}`,
      controller.signal,
    )
      .then((data) => {
        if (!controller.signal.aborted) setReport(data);
      })
      .catch((err) => {
        if (!controller.signal.aborted) setReportError(err.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setReportLoading(false);
      });
    return () => controller.abort();
  }, [loading, options, category, filters, reportReload]);

  function refreshAccess() {
    setLoading(true);
    setOptions(null);
    setReport(null);
    setReload((n) => n + 1);
  }
  function chooseCategory(id) {
    if (id === category) {
      setReportLoading(true);
      setReport(null);
      setReportReload((n) => n + 1);
    } else {
      setReportLoading(true);
      setReport(null);
      setCategory(id);
    }
  }
  function changeFilter(key, value) {
    setReport(null);
    setReportLoading(true);
    setFilters((previous) => {
      if (key === "academic_year")
        return { ...emptyFilters, academic_year: value };
      if (key === "class_id")
        return {
          ...previous,
          class_id: value,
          enrollment_id: "",
          subject_id: "",
        };
      if (key === "enrollment_id")
        return { ...previous, enrollment_id: value, subject_id: "" };
      return { ...previous, [key]: value };
    });
  }

  async function download() {
    if (
      !report ||
      !options?.can_download ||
      !report.can_download ||
      downloading
    )
      return;
    setDownloading(true);
    setDownloadError("");
    try {
      // Export is generated again by the server, where permission and scope
      // are checked at download time, instead of exporting cached browser data.
      const response = await fetch(
        `/api/reports/${encodeURIComponent(category)}/download${query(filters)}`,
        {
          credentials: "same-origin",
          cache: "no-store",
        },
      );
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.message || "Unable to download report.");
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `GradeVision_${category}_${report.filters.academic_year || "no-year"}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      setDownloadError(err.message);
    } finally {
      setDownloading(false);
    }
  }

  const canCustom = role !== "faculty" || options?.can_generate;
  const yearRows = (options?.choices || []).filter(
    (r) => r.academic_year === filters.academic_year,
  );
  const classRows = yearRows.filter(
    (r) => !filters.class_id || String(r.class_id) === filters.class_id,
  );
  const enrollmentRows = classRows.filter(
    (r) =>
      !filters.enrollment_id ||
      String(r.enrollment_id) === filters.enrollment_id,
  );
  const scopedRows = enrollmentRows.filter(
    (r) => !filters.subject_id || r.subject_id === filters.subject_id,
  );
  const visibleCategories = reportCategories.filter((c) =>
    options?.categories.includes(c.id),
  );

  return (
    <div className={styles.reports}>
      <div className={styles.pageHeading}>
        <div>
          <h2>Reports & Analytics</h2>
          <p>{descriptions[role] || descriptions.student}</p>
        </div>
        <button
          type="button"
          className={styles.generateButton}
          onClick={refreshAccess}
          disabled={loading || downloading}
        >
          <RefreshCw size={17} /> Refresh Access
        </button>
      </div>
      {loading ? (
        <div className={styles.tableCard}>
          <p className={styles.reportState} role="status">
            Loading reporting access…
          </p>
        </div>
      ) : error ? (
        <div className={styles.tableCard}>
          <p className={styles.reportError} role="alert">
            {error}
          </p>
        </div>
      ) : !options?.can_view ? (
        <div className={styles.tableCard}>
          <div className={styles.emptyState}>
            <h3>Reports access not granted</h3>
            <p>
              Ask your administrator to grant View Reports permission, then
              refresh.
            </p>
          </div>
        </div>
      ) : (
        <>
          <StatsCards
            role={role}
            records={scopedRows}
            categoryCount={visibleCategories.length}
          />
          <ReportCategories
            visibleCategories={visibleCategories}
            selectedCategory={category}
            selectCategory={chooseCategory}
            disabled={downloading}
          />
          <div className={styles.tableCard}>
            <div className={styles.reportFilterPanel}>
              <div className={styles.sectionHeader}>
                <div>
                  <h3>Report Filters</h3>
                  <p>Choose records within your authorized scope.</p>
                </div>
                <button
                  type="button"
                  className={styles.generateButton}
                  disabled={reportLoading || downloading}
                  onClick={() => chooseCategory(category)}
                >
                  {options.can_generate ? (
                    <Plus size={16} />
                  ) : (
                    <RefreshCw size={16} />
                  )}
                  {options.can_generate ? "Generate Report" : "Refresh Report"}
                </button>
              </div>
              <div className={styles.liveFilters}>
                <label>
                  Academic Year
                  <select
                    value={filters.academic_year}
                    onChange={(e) =>
                      changeFilter("academic_year", e.target.value)
                    }
                    disabled={downloading}
                  >
                    {options.academic_years.length === 0 && (
                      <option value="">No academic records</option>
                    )}
                    {options.academic_years.map((year) => (
                      <option key={year} value={year}>
                        {year}
                      </option>
                    ))}
                  </select>
                </label>
                {canCustom && (
                  <>
                    {role !== "student" && (
                      <label>
                        Class
                        <select
                          value={filters.class_id}
                          onChange={(e) =>
                            changeFilter("class_id", e.target.value)
                          }
                          disabled={downloading}
                        >
                          <option value="">All accessible classes</option>
                          {uniqueBy(yearRows, "class_id").map((r) => (
                            <option key={r.class_id} value={r.class_id}>
                              {label(r)}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                    <label>
                      {role === "student"
                        ? "My Enrollment"
                        : "Student & Enrollment"}
                      <select
                        value={filters.enrollment_id}
                        onChange={(e) =>
                          changeFilter("enrollment_id", e.target.value)
                        }
                        disabled={downloading}
                      >
                        <option value="">All accessible enrollments</option>
                        {uniqueBy(classRows, "enrollment_id").map((r) => (
                          <option key={r.enrollment_id} value={r.enrollment_id}>
                            {role === "student"
                              ? label(r)
                              : `${r.student_id} – ${r.student_name} · ${label(r)}`}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Subject
                      <select
                        value={filters.subject_id}
                        onChange={(e) =>
                          changeFilter("subject_id", e.target.value)
                        }
                        disabled={downloading}
                      >
                        <option value="">All accessible subjects</option>
                        {uniqueBy(enrollmentRows, "subject_id").map((r) => (
                          <option key={r.subject_id} value={r.subject_id}>
                            {r.subject_name}
                          </option>
                        ))}
                      </select>
                    </label>
                  </>
                )}
              </div>
              {role === "faculty" && !options.can_generate && (
                <p className={styles.reportHint}>
                  Standard reports are available. Generate Reports permission is
                  required for custom class, student and subject filters.
                </p>
              )}
              {role === "faculty" && !options.can_download && (
                <p className={styles.reportHint}>
                  Download Reports permission has not been granted.
                </p>
              )}
            </div>
          </div>
          {reportLoading ? (
            <p role="status" className={styles.reportState}>
              Generating live report…
            </p>
          ) : reportError ? (
            <p role="alert" className={styles.reportError}>
              {reportError} Refresh Access to reload your current permissions.
            </p>
          ) : (
            report && (
              <ReportPreview
                report={report}
                downloading={downloading}
                canDownload={options.can_download && report.can_download}
                onDownload={download}
                downloadError={downloadError}
              />
            )
          )}
          <p className={styles.demoNote}>
            Generated on request from live MySQL records. Reports are not stored
            as historical snapshots.
          </p>
        </>
      )}
    </div>
  );
}
