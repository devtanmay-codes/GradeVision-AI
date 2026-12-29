import styles from "./Reports.module.css";

function cell(value) {
  if (value == null) return "—";
  if (typeof value === "number")
    return value.toLocaleString("en-IN", { maximumFractionDigits: 2 });
  return String(value);
}

export default function ReportDataTable({ report }) {
  if (!report.rows.length) {
    return (
      <div className={styles.emptyState}>
        <h3>No matching report records</h3>
        <p>No records satisfy the selected report and filters.</p>
      </div>
    );
  }
  return (
    <>
      <div className={styles.tableWrapper}>
        <table className={styles.reportTable}>
          <thead>
            <tr>
              {report.columns.map((col) => (
                <th key={col.key} scope="col">
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {report.rows.map((row, index) => (
              <tr key={index}>
                {report.columns.map((col) => (
                  <td key={col.key}>{cell(row[col.key])}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className={styles.tableFooter}>
        Showing {report.rows.length} live report rows
      </div>
    </>
  );
}
