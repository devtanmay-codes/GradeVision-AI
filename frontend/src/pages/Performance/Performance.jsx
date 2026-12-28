import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";

import AcademicRecords from "./AcademicRecords";
import StatsCards from "./StatsCards";
import SubjectPerformance from "./SubjectPerformance";
import PerformancePrediction from "./PerformancePrediction";
import PerformanceInsights from "./PerformanceInsights";
import styles from "./Performance.module.css";

const descriptions = {
  admin: "Monitor academic performance across the college.",
  faculty: "Monitor the performance of your assigned students and subjects.",
  student: "Track your academic progress and performance.",
};

const classLabel = (row) =>
  `${row.course_code} · Semester ${row.semester} · Division ${row.division} · ${row.academic_year}`;

async function fetchData(url, signal) {
  const response = await fetch(url, {
    credentials: "same-origin",
    cache: "no-store",
    signal,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || "Unable to load data.");
  return data;
}

function PredictionView({ user }) {
  const role = user?.role || "student";
  const [enrollments, setEnrollments] = useState([]);
  const [enrollmentId, setEnrollmentId] = useState("");
  const [prediction, setPrediction] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [predictionError, setPredictionError] = useState("");
  const [reload, setReload] = useState(0);

  // The database returns only enrollments the signed-in account can access,
  // including newly added students. Each enrollment has a separate identity.
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    setPrediction(null);
    setPredictionError("");
    fetchData("/api/ml/students", controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        setEnrollments(data.students);
        setEnrollmentId((previous) =>
          data.students.some((row) => String(row.enrollment_id) === previous)
            ? previous
            : data.students[0]
              ? String(data.students[0].enrollment_id)
              : "",
        );
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          setEnrollments([]);
          setEnrollmentId("");
          setError(err.message);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [user?.id, role, reload]);

  // Every request uses live data and the exact enrollment. Abort old requests
  // on selection changes or refreshes so a stale response cannot appear.
  useEffect(() => {
    if (!enrollmentId || loading) return;
    const controller = new AbortController();
    setPrediction(null);
    setPredictionError("");
    fetchData(
      `/api/ml/enrollments/${encodeURIComponent(enrollmentId)}/prediction`,
      controller.signal,
    )
      .then((data) => {
        if (!controller.signal.aborted) setPrediction(data);
      })
      .catch((err) => {
        if (!controller.signal.aborted) setPredictionError(err.message);
      });
    return () => controller.abort();
  }, [enrollmentId, user?.id, loading]);

  const subjects = prediction?.subjects || [];

  function refresh() {
    setLoading(true);
    setPrediction(null);
    setReload((previous) => previous + 1);
  }

  return (
    <div className={styles.performance}>
      <div className={styles.predictionNotice}>
        Predictions use current MySQL academic records and study survey inputs.
        The existing model was trained on synthetic data, so estimates are not
        official results.
      </div>

      <div className={styles.predictionControls}>
        {(role !== "student" || enrollments.length > 1) &&
          enrollments.length > 0 && (
            <label className={styles.predictionSelect}>
              {role === "student"
                ? "Select Enrolled Semester"
                : "Select Student & Semester"}
              <select
                value={enrollmentId}
                disabled={loading}
                onChange={(event) => {
                  setPrediction(null);
                  setPredictionError("");
                  setEnrollmentId(event.target.value);
                }}
              >
                {enrollments.map((row) => (
                  <option
                    key={row.enrollment_id}
                    value={String(row.enrollment_id)}
                  >
                    {row.student_id} – {row.student_name} ({classLabel(row)})
                  </option>
                ))}
              </select>
            </label>
          )}
        <button
          type="button"
          className={styles.recordSecondary}
          disabled={loading}
          onClick={refresh}
        >
          <RefreshCw size={15} /> Refresh Predictions
        </button>
      </div>

      {loading ? (
        <p>Loading student records…</p>
      ) : error ? (
        <p role="alert" className={styles.recordError}>
          {error}
        </p>
      ) : enrollments.length === 0 ? (
        <p>No student-subject records are assigned to your account.</p>
      ) : predictionError ? (
        <p role="alert" className={styles.recordError}>
          {predictionError}
        </p>
      ) : !prediction || String(prediction.enrollment_id) !== enrollmentId ? (
        <p>Generating performance predictions…</p>
      ) : (
        <>
          <div className={styles.predictionStudent}>
            <h3>
              {prediction.student_name} ({prediction.student_id})
            </h3>
            <p>{classLabel(prediction)}</p>
            {role === "faculty" && (
              <p>
                Statistics and predictions include only the subjects assigned to
                you.
              </p>
            )}
          </div>
          <StatsCards subjects={subjects} />
          <div className={styles.contentGrid}>
            <SubjectPerformance subjects={subjects} />
            <PerformancePrediction
              subjects={subjects}
              surveyCompleted={prediction.survey_completed}
            />
          </div>
          <PerformanceInsights subjects={subjects} />
          <p className={styles.demoNote}>
            Predictions are recalculated from MySQL on request. Actual
            end-semester marks are not model inputs. The model remains a
            synthetic-data prototype.
          </p>
        </>
      )}
    </div>
  );
}

export default function Performance({ user }) {
  const [view, setView] = useState("records");
  const role = user?.role || "student";
  return (
    <div className={styles.performance}>
      <div className={styles.pageHeading}>
        <div>
          <h2>Academic Performance</h2>
          <p>{descriptions[role]}</p>
        </div>
        <div className={styles.period}>
          {view === "records"
            ? "Live academic records"
            : "Live MySQL predictions"}
        </div>
      </div>
      <div
        className={styles.recordTabs}
        role="group"
        aria-label="Performance view"
      >
        <button
          type="button"
          className={
            view === "records" ? styles.recordTabActive : styles.recordTab
          }
          aria-pressed={view === "records"}
          onClick={() => setView("records")}
        >
          Academic Records
        </button>
        <button
          type="button"
          className={
            view === "predictions" ? styles.recordTabActive : styles.recordTab
          }
          aria-pressed={view === "predictions"}
          onClick={() => setView("predictions")}
        >
          AI Predictions
        </button>
      </div>
      {view === "records" ? (
        <AcademicRecords user={user} />
      ) : (
        <PredictionView user={user} />
      )}
    </div>
  );
}
