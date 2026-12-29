import { Download } from "lucide-react";
import ReportDataTable from "./RecentReports";
import styles from "./Reports.module.css";

export default function ReportPreview({
  report,
  onDownload,
  canDownload,
  downloading,
  downloadError,
}) {
  const date = new Date(report.generated_at).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
  return (
    <div className={styles.tableCard}>
      <div className={styles.reportFilterPanel}>
        <div className={styles.sectionHeader}>
          <div>
            <h3>{report.name}</h3>
            <p>
              {report.filters.academic_year || "No accessible academic year"} ·
              generated {date}
            </p>
          </div>
          {canDownload && (
            <button
              className={styles.generateButton}
              type="button"
              disabled={downloading}
              onClick={onDownload}
            >
              <Download size={17} />{" "}
              {downloading ? "Downloading…" : "Download CSV"}
            </button>
          )}
        </div>
        <div className={styles.liveMetricGrid}>
          {report.metrics.map(({ label, value }) => (
            <div className={styles.liveMetric} key={label}>
              <span>{label}</span>
              <strong>{value}</strong>
            </div>
          ))}
        </div>
        <p className={styles.reportHint}>{report.note}</p>
        {downloadError && (
          <p className={styles.reportError} role="alert">
            {downloadError}
          </p>
        )}
      </div>
      <ReportDataTable report={report} />
    </div>
  );
}
