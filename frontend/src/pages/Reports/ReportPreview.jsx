import { FileText, Download, X } from "lucide-react";

import styles from "./Reports.module.css";

// --------------------------------------------------
// REPORT PREVIEW COMPONENT
// --------------------------------------------------

export default function ReportPreview({
  selectedReport,
  closePreview,
  formatDate,
  downloadReport,
}) {
  if (!selectedReport) {
    return null;
  }

  return (
    <div className={styles.modalOverlay} onClick={closePreview}>
      <div
        className={styles.modal}
        role="dialog"
        aria-modal="true"
        aria-labelledby="report-preview-title"
        onClick={(e) => e.stopPropagation()}
      >
        {/* MODAL HEADER */}
        <div className={styles.modalHeader}>
          <div>
            <h3 id="report-preview-title">Report Preview</h3>
            <p>{selectedReport.name}</p>
          </div>

          <button
            type="button"
            className={styles.closeButton}
            aria-label="Close report preview"
            onClick={closePreview}
          >
            <X size={22} />
          </button>
        </div>

        {/* REPORT INFORMATION */}
        <div className={styles.modalInfo}>
          <FileText size={35} />

          <h3>{selectedReport.name}</h3>

          <p>
            {selectedReport.period} • {formatDate(selectedReport.date)}
          </p>
        </div>

        {/* REPORT DETAILS */}
        <div className={styles.reportDetails}>
          {selectedReport.details.map(({ label, value }) => (
            <div className={styles.detailRow} key={label}>
              <span>{label}</span>
              <strong>{value}</strong>
            </div>
          ))}
        </div>

        {/* SAMPLE DATA NOTE */}
        <p className={styles.previewNote}>
          This report contains sample data for demonstration purposes.
        </p>

        {/* MODAL ACTIONS */}
        <div className={styles.modalActions}>
          <button
            type="button"
            className={styles.cancelButton}
            onClick={closePreview}
          >
            Close
          </button>

          <button
            type="button"
            className={styles.generateButton}
            onClick={() => downloadReport(selectedReport)}
          >
            <Download size={17} />
            Download CSV
          </button>
        </div>
      </div>
    </div>
  );
}
