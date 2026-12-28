import { useEffect, useState } from "react";
import { CalendarDays, RefreshCw } from "lucide-react";

import StatsCards from "./StatsCards";
import QuickOverview from "./QuickOverview";
import RoleInfo from "./RoleInfo";
import styles from "./Dashboard.module.css";

const endpoints = {
  admin: "/api/admin/dashboard",
  faculty: "/api/staff/dashboard",
  student: "/api/student/dashboard",
};

const enrollmentLabel = (row) =>
  `${row.course_code} · Semester ${row.semester} · Division ${row.division} · ${row.academic_year}`;

export default function Dashboard({ user, onNavigate }) {
  const role = user?.role || "student";
  const [selection, setSelection] = useState("");
  const [reload, setReload] = useState(0);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setData(null);
    setError("");
    const params = new URLSearchParams();
    if (selection)
      params.set(
        role === "student" ? "enrollment_id" : "academic_year",
        selection,
      );
    const query = params.toString();
    const url =
      (endpoints[role] || endpoints.student) + (query ? "?" + query : "");

    async function loadDashboard() {
      try {
        const response = await fetch(url, {
          credentials: "same-origin",
          cache: "no-store",
          signal: controller.signal,
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok)
          throw new Error(
            result.message || "Unable to load dashboard statistics.",
          );
        if (!result.metrics || result.role !== role)
          throw new Error(
            "Invalid dashboard response. Restart the updated backend.",
          );
        if (!controller.signal.aborted) setData(result);
      } catch (err) {
        if (!controller.signal.aborted) setError(err.message);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    loadDashboard();
    return () => controller.abort();
  }, [role, user?.id, selection, reload]);

  const currentDate = new Date().toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  function changeSelection(value) {
    setLoading(true);
    setData(null);
    // If the user selects the currently displayed fallback, a new request is
    // still safe even when the prior requested selection has been revoked.
    setSelection(value);
    setReload((n) => n + 1);
  }

  function refresh() {
    const current =
      role === "student"
        ? data?.selected_enrollment_id
        : data?.selected_academic_year;
    setSelection(current == null ? "" : String(current));
    setLoading(true);
    setData(null);
    setReload((n) => n + 1);
  }

  const options =
    role === "student" ? data?.enrollments || [] : data?.academic_years || [];
  const selectedValue =
    role === "student"
      ? data?.selected_enrollment_id
      : data?.selected_academic_year;
  const hasAcademicScope = Boolean(selectedValue);

  return (
    <div className={styles.dashboard}>
      <div className={styles.welcomeSection}>
        <div>
          <h2>Welcome, {user?.name || "User"}!</h2>
          <p>Here's your academic overview.</p>
        </div>
        <div className={styles.dateBox}>
          <CalendarDays size={17} />
          <span>{currentDate}</span>
        </div>
      </div>

      <div className={styles.dashboardControls}>
        {options.length > 0 && (
          <label className={styles.dashboardFilter}>
            {role === "student" ? "Academic Enrollment" : "Academic Year"}
            <select
              value={selectedValue == null ? "" : String(selectedValue)}
              disabled={loading}
              onChange={(event) => changeSelection(event.target.value)}
            >
              {role === "student"
                ? options.map((row) => (
                    <option
                      key={row.enrollment_id}
                      value={String(row.enrollment_id)}
                    >
                      {enrollmentLabel(row)}
                    </option>
                  ))
                : options.map((year) => (
                    <option key={year} value={year}>
                      {year}
                    </option>
                  ))}
            </select>
          </label>
        )}
        <button
          type="button"
          className={styles.dashboardButton}
          disabled={loading}
          onClick={refresh}
        >
          <RefreshCw size={16} /> {loading ? "Loading…" : "Refresh"}
        </button>
      </div>

      {loading ? (
        <div className={styles.stateCard} role="status">
          Loading live dashboard statistics…
        </div>
      ) : error ? (
        <div className={styles.stateCard} role="alert">
          <h3>Dashboard unavailable</h3>
          <p>{error}</p>
          <button
            type="button"
            className={styles.dashboardButton}
            onClick={refresh}
          >
            Try again
          </button>
        </div>
      ) : (
        data && (
          <>
            {data.selection_reset && (
              <div className={styles.stateCard} role="status">
                Your previous academic year is no longer available. Showing your
                current accessible records.
              </div>
            )}
            <StatsCards
              role={role}
              metrics={data.metrics}
              criteria={data.risk_criteria}
            />

            {!hasAcademicScope && (
              <div className={styles.stateCard} role="status">
                {role === "faculty"
                  ? "No student-subject records are assigned to your account. Contact your administrator."
                  : role === "student"
                    ? "No academic enrollment is linked to your account. Contact your administrator."
                    : "No academic enrollments are available yet."}
              </div>
            )}

            <div className={styles.contentGrid}>
              <QuickOverview
                role={role}
                metrics={data.metrics}
                criteria={data.risk_criteria}
              />
            </div>
            <RoleInfo role={role} onNavigate={onNavigate} />
            <p className={styles.demoNote}>
              Live MySQL data · refreshed on request
            </p>
          </>
        )
      )}
    </div>
  );
}
