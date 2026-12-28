import { useEffect, useState } from "react";
import { RefreshCw, Save, Send } from "lucide-react";
import { SectionHeader } from "./SettingsComponents";
import { liveSettingsRequest } from "./liveSettingsApi";
import styles from "./Settings.module.css";

const HOURS = [
  ["home_hours_weekly", "Home / self-study hours per week"],
  ["library_hours_weekly", "Library study hours per week"],
  ["practical_hours_weekly", "Practical / practice study hours per week"],
];
const NUMBERS = [
  ["study_days_weekly", "Study days per week", 0, 7],
  ["concept_understanding_1_to_5", "Concept understanding (1–5)", 1, 5],
  ["exam_preparation_1_to_5", "Exam preparation (1–5)", 1, 5],
];
const TEXT = [
  ["revision_frequency", "Revision frequency", 100, "e.g. Weekly"],
  [
    "assignment_completion",
    "Assignment completion",
    100,
    "e.g. Usually on time",
  ],
  [
    "difficult_subjects",
    "Subjects/topics you find difficult",
    1000,
    "e.g. Statistics – probability",
  ],
  [
    "doubt_clearing",
    "How do you clear doubts?",
    100,
    "e.g. Faculty discussions",
  ],
  [
    "resource_access",
    "Study resources available",
    100,
    "e.g. Books and online resources",
  ],
  ["study_schedule", "Study schedule", 100, "e.g. Regular evening study"],
];
const FIELDS = [...HOURS, ...NUMBERS, ...TEXT];
const formFrom = (row) =>
  Object.fromEntries(
    FIELDS.map(([key]) => [key, row[key] == null ? "" : String(row[key])]),
  );
const numberOrNull = (value) => (value.trim() === "" ? null : Number(value));
const label = (row) =>
  `${row.course_code} · Semester ${row.semester} · Division ${row.division} · ${row.academic_year}`;
const recordLabel = (row, role) =>
  role === "student"
    ? label(row)
    : `${row.student_id} – ${row.student_name} · ${label(row)}`;
const hoursLabel = (value) =>
  value == null
    ? "Unavailable"
    : `${value.toLocaleString("en-IN", { maximumFractionDigits: 2 })} hrs/week`;

export default function StudySurveys({ role }) {
  const [list, setList] = useState(null);
  const [choice, setChoice] = useState("");
  const [detail, setDetail] = useState(null);
  const [form, setForm] = useState(null);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [reload, setReload] = useState(0);
  const [listError, setListError] = useState("");
  const [detailError, setDetailError] = useState("");
  const [message, setMessage] = useState("");
  const [search, setSearch] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setList(null);
    setDetail(null);
    setForm(null);
    setListError("");
    setDetailError("");
    setMessage("");
    liveSettingsRequest("/api/surveys", { signal: controller.signal })
      .then((data) => {
        if (controller.signal.aborted) return;
        setList(data);
        setChoice((old) =>
          data.surveys.some((row) => String(row.enrollment_id) === old)
            ? old
            : data.surveys[0]
              ? String(data.surveys[0].enrollment_id)
              : "",
        );
      })
      .catch((err) => {
        if (!controller.signal.aborted) setListError(err.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [role, reload]);

  const canEdit = list?.can_edit === true && role !== "faculty";
  useEffect(() => {
    if (loading || !canEdit || !choice) return;
    const controller = new AbortController();
    setDetail(null);
    setForm(null);
    setDetailLoading(true);
    setDetailError("");
    liveSettingsRequest(`/api/surveys/${encodeURIComponent(choice)}`, {
      signal: controller.signal,
    })
      .then((data) => {
        if (!controller.signal.aborted) {
          setDetail(data.survey);
          setForm(formFrom(data.survey));
        }
      })
      .catch((err) => {
        if (!controller.signal.aborted) setDetailError(err.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setDetailLoading(false);
      });
    return () => controller.abort();
  }, [choice, canEdit, loading]);

  const rows = list?.surveys || [];
  const completed = rows.filter(
    (row) => row.survey_status === "Completed",
  ).length;
  const visibleRows = rows.filter((row) =>
    `${row.student_id} ${row.student_name} ${label(row)}`
      .toLowerCase()
      .includes(search.trim().toLowerCase()),
  );
  const dirty =
    detail && form && JSON.stringify(form) !== JSON.stringify(formFrom(detail));
  const currentDetail = detail && String(detail.enrollment_id) === choice;
  const change = (key) => (event) =>
    setForm((previous) => ({ ...previous, [key]: event.target.value }));

  function choose(value) {
    if (dirty && !window.confirm("Discard the unsaved survey changes?")) return;
    setMessage("");
    setDetailError("");
    setDetail(null);
    setForm(null);
    setChoice(value);
  }

  function refresh() {
    if (dirty && !window.confirm("Discard the unsaved survey changes?")) return;
    setReload((n) => n + 1);
  }

  async function save(status) {
    if (!form || !currentDetail || saving) return;
    if (
      status === "Not submitted" &&
      detail.survey_status === "Completed" &&
      !window.confirm(
        "Save as draft and mark this completed survey as not submitted? Study hours will be excluded from predictions until it is submitted again.",
      )
    )
      return;
    setSaving(true);
    setMessage("");
    setDetailError("");
    try {
      const body = { survey_status: status, version: detail.version };
      for (const [key] of [...HOURS, ...NUMBERS])
        body[key] = numberOrNull(form[key]);
      for (const [key] of TEXT) body[key] = form[key].trim() || null;
      const data = await liveSettingsRequest(
        `/api/surveys/${encodeURIComponent(choice)}`,
        { method: "PUT", body },
      );
      const survey = data.survey;
      setDetail(survey);
      setForm(formFrom(survey));
      setList((old) => ({
        ...old,
        surveys: old.surveys.map((row) =>
          row.enrollment_id === survey.enrollment_id
            ? {
                ...row,
                survey_status: survey.survey_status,
                weekly_study_hours: survey.weekly_study_hours,
              }
            : row,
        ),
      }));
      setMessage(
        status === "Completed"
          ? "Study survey submitted. The live dashboard and AI predictions will use the saved study hours."
          : "Draft saved. Study hours stay excluded from model inputs until the survey is submitted.",
      );
    } catch (err) {
      setDetailError(err.message);
    } finally {
      setSaving(false);
    }
  }

  const total =
    form && HOURS.every(([key]) => form[key] !== "")
      ? Math.round(
          HOURS.reduce((sum, [key]) => sum + Number(form[key]), 0) * 100,
        ) / 100
      : null;
  const title =
    role === "student"
      ? "My Study Survey"
      : role === "faculty"
        ? "Assigned Study Surveys"
        : "Study Survey Management";

  return (
    <div className={styles.contentCard}>
      <SectionHeader
        title={title}
        description={
          role === "student"
            ? "Record your study habits for the selected academic enrollment."
            : role === "faculty"
              ? "View survey completion and weekly hours for your assigned enrollments."
              : "Review and record study surveys for enrolled students."
        }
      />
      <div className={styles.liveSettingsToolbar}>
        <span>
          {loading
            ? "Loading study surveys…"
            : list
              ? `${completed} of ${rows.length} enrollments completed`
              : "Surveys unavailable"}
        </span>
        <button
          type="button"
          className={styles.secondaryButton}
          disabled={saving || loading}
          onClick={refresh}
        >
          <RefreshCw size={15} /> Refresh
        </button>
      </div>
      {listError && (
        <p className={styles.liveSettingsError} role="alert">
          {listError}
        </p>
      )}
      {!loading && list && rows.length === 0 && (
        <p className={styles.liveSettingsHint}>
          No accessible academic enrollments.
        </p>
      )}

      {!loading && list && role === "faculty" && rows.length > 0 && (
        <>
          <label className={styles.liveField}>
            Find student or class
            <input
              type="search"
              value={search}
              placeholder="Name, student ID or class"
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          <div className={styles.tableWrapper}>
            <table className={styles.surveyTable}>
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Academic enrollment</th>
                  <th>Status</th>
                  <th>Study hours</th>
                </tr>
              </thead>
              <tbody>
                {visibleRows.map((row) => (
                  <tr key={row.enrollment_id}>
                    <td>
                      <strong>{row.student_name}</strong>
                      <small>{row.student_id}</small>
                    </td>
                    <td>{label(row)}</td>
                    <td>
                      <span
                        className={
                          row.survey_status === "Completed"
                            ? styles.activeStatus
                            : styles.inactiveStatus
                        }
                      >
                        {row.survey_status}
                      </span>
                    </td>
                    <td>{hoursLabel(row.weekly_study_hours)}</td>
                  </tr>
                ))}
                {visibleRows.length === 0 && (
                  <tr>
                    <td colSpan="4">No matching enrollments.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <p className={styles.liveSettingsHint}>
            Faculty access is read-only. Detailed survey answers and edits are
            restricted to the student and administrator.
          </p>
        </>
      )}

      {!loading && canEdit && rows.length > 0 && (
        <>
          <label className={styles.liveField}>
            {role === "student"
              ? "Select Academic Enrollment"
              : "Select Student & Academic Enrollment"}
            <select
              value={choice}
              disabled={saving}
              onChange={(event) => choose(event.target.value)}
            >
              {rows.map((row) => (
                <option
                  key={row.enrollment_id}
                  value={String(row.enrollment_id)}
                >
                  {recordLabel(row, role)} · {row.survey_status}
                </option>
              ))}
            </select>
          </label>
          {detailLoading && (
            <p role="status" className={styles.liveSettingsHint}>
              Loading survey…
            </p>
          )}
          {detailError && (
            <p role="alert" className={styles.liveSettingsError}>
              {detailError}
            </p>
          )}
          {message && (
            <p role="status" className={styles.liveSettingsSuccess}>
              {message}
            </p>
          )}
          {currentDetail && form && (
            <form
              onSubmit={(event) => {
                event.preventDefault();
                save("Completed");
              }}
            >
              <fieldset
                className={styles.accessFieldset}
                disabled={saving || detailLoading}
              >
                <div className={styles.surveyStatusBox}>
                  <div>
                    <strong>
                      {detail.student_name} ({detail.student_id})
                    </strong>
                    <small>{label(detail)}</small>
                  </div>
                  <span
                    className={
                      detail.survey_status === "Completed"
                        ? styles.activeStatus
                        : styles.inactiveStatus
                    }
                  >
                    {detail.survey_status}
                  </span>
                </div>

                <h4 className={styles.accessHeading}>Weekly study time</h4>
                <p className={styles.liveSettingsHint}>
                  Enter hours per week, not per day. Enter 0 only if no time was
                  spent. Use Save Draft if any value is unknown.
                </p>
                <div className={styles.formGrid}>
                  {HOURS.map(([key, title]) => (
                    <label className={styles.liveField} key={key}>
                      {title}
                      <input
                        required
                        type="number"
                        min="0"
                        max="168"
                        step="0.01"
                        value={form[key]}
                        onChange={change(key)}
                      />
                    </label>
                  ))}
                </div>
                <div className={styles.surveyTotal}>
                  <span>Total weekly study hours</span>
                  <strong>
                    {total == null
                      ? "Incomplete"
                      : `${total.toLocaleString("en-IN", { maximumFractionDigits: 2 })} hrs`}
                  </strong>
                </div>
                {total != null && total > 168 && (
                  <p role="alert" className={styles.liveSettingsError}>
                    Total weekly hours cannot exceed 168.
                  </p>
                )}

                <h4 className={styles.accessHeading}>
                  Study habits (optional)
                </h4>
                <div className={styles.formGrid}>
                  {NUMBERS.map(([key, title, min, max]) => (
                    <label className={styles.liveField} key={key}>
                      {title}
                      <select value={form[key]} onChange={change(key)}>
                        <option value="">Not answered</option>
                        {Array.from({ length: max - min + 1 }, (_, i) => (
                          <option key={min + i} value={min + i}>
                            {min + i}
                          </option>
                        ))}
                      </select>
                    </label>
                  ))}
                  {TEXT.map(([key, title, max, placeholder]) => (
                    <label className={styles.liveField} key={key}>
                      {title}
                      {key === "difficult_subjects" ? (
                        <textarea
                          rows={3}
                          maxLength={max}
                          placeholder={placeholder}
                          value={form[key]}
                          onChange={change(key)}
                        />
                      ) : (
                        <input
                          type="text"
                          maxLength={max}
                          placeholder={placeholder}
                          value={form[key]}
                          onChange={change(key)}
                        />
                      )}
                    </label>
                  ))}
                </div>
                <div className={styles.accessSaveBar}>
                  <span className={styles.liveSettingsHint}>
                    {dirty ? "Unsaved changes" : "Saved record"}
                  </span>
                  <button
                    type="button"
                    className={styles.secondaryButton}
                    disabled={saving}
                    onClick={() => save("Not submitted")}
                  >
                    <Save size={16} /> Save Draft
                  </button>
                  <button
                    type="submit"
                    className={styles.primaryButton}
                    disabled={saving || total == null || total > 168}
                  >
                    <Send size={16} />{" "}
                    {saving
                      ? "Saving…"
                      : detail.survey_status === "Completed"
                        ? "Update Survey"
                        : "Submit Survey"}
                  </button>
                </div>
              </fieldset>
            </form>
          )}
        </>
      )}
    </div>
  );
}
