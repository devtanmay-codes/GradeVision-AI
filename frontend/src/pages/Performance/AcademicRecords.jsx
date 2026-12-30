import { useEffect, useState } from "react";
import { CalendarCheck, Pencil, RefreshCw, Save, X } from "lucide-react";
import styles from "./Performance.module.css";

const pairKey = (row) => `${row.enrollment_id}:${row.subject_id}`;
const classLabel = (row) =>
  `${row.course_code} · Semester ${row.semester} · Division ${row.division} · ${row.academic_year}`;
const formValue = (value) =>
  value === null || value === undefined ? "" : String(value);
const nullableNumber = (value) => (value.trim() === "" ? null : Number(value));
const examStatuses = ["Not recorded", "Present", "Absent", "Result pending"];
const assignmentStatuses = [
  "Not recorded",
  "Submitted",
  "Late submission",
  "Not submitted",
  "Not evaluated",
];
const markDefinitions = [
  {
    key: "internal",
    title: "Internal Examination",
    maxKey: "internal_max",
    statuses: examStatuses,
    scored: ["Present"],
  },
  {
    key: "assignment",
    title: "Assignment",
    maxKey: "assignment_max",
    statuses: assignmentStatuses,
    scored: ["Submitted", "Late submission"],
  },
  {
    key: "end_sem",
    title: "End-semester Examination",
    maxKey: "end_sem_max",
    statuses: examStatuses,
    scored: ["Present"],
  },
];

async function academicRequest(path, options = {}) {
  const response = await fetch(path, {
    credentials: "same-origin",
    ...options,
    headers: options.body ? { "Content-Type": "application/json" } : undefined,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok)
    throw new Error(data.message || "Unable to complete the request.");
  return data;
}

function MarkCell({ value, status, max }) {
  return (
    <td>
      <strong>{value === null ? "—" : `${value}/${max}`}</strong>
      <small className={styles.recordDetail}>{status}</small>
    </td>
  );
}

function AttendanceCell({ row }) {
  const status =
    row.attendance_status === "Satisfactory"
      ? styles.recordGood
      : row.attendance_status === "Critical"
        ? styles.recordCritical
        : row.attendance_status === "Low"
          ? styles.recordLow
          : styles.recordUnknown;
  return (
    <td>
      <strong>
        {row.attendance_percentage === null
          ? "Unknown"
          : `${row.attendance_percentage}%`}
      </strong>
      <small className={styles.recordDetail}>
        {row.lectures_attended ?? "—"} / {row.lectures_conducted ?? "—"}{" "}
        lectures
      </small>
      <span className={`${styles.recordStatus} ${status}`}>
        {row.attendance_status}
      </span>
    </td>
  );
}

function RecordEditor({ edit, saving, error, onClose, onSave }) {
  const { row, kind } = edit;
  const [form, setForm] = useState(() =>
    kind === "attendance"
      ? {
          lectures_conducted: formValue(row.lectures_conducted),
          lectures_attended: formValue(row.lectures_attended),
        }
      : Object.fromEntries(
          markDefinitions.flatMap(({ key }) => [
            [`${key}_marks`, formValue(row[`${key}_marks`])],
            [`${key}_status`, row[`${key}_status`]],
          ]),
        ),
  );

  useEffect(() => {
    const handleKey = (event) => {
      if (event.key === "Escape" && !saving) onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [saving, onClose]);

  const setValue = (key, value) =>
    setForm((previous) => ({ ...previous, [key]: value }));

  function changeStatus(def, status) {
    setForm((previous) => ({
      ...previous,
      [`${def.key}_status`]: status,
      [`${def.key}_marks`]: def.scored.includes(status)
        ? previous[`${def.key}_marks`]
        : "",
    }));
  }

  function submit(event) {
    event.preventDefault();
    if (saving) return;
    if (kind === "attendance") {
      onSave({
        lectures_conducted: nullableNumber(form.lectures_conducted),
        lectures_attended: nullableNumber(form.lectures_attended),
        version: row.attendance_version,
      });
    } else {
      const payload = { version: row.marks_version };
      for (const { key } of markDefinitions) {
        payload[`${key}_marks`] = nullableNumber(form[`${key}_marks`]);
        payload[`${key}_status`] = form[`${key}_status`];
      }
      onSave(payload);
    }
  }

  let attendancePreview = null;
  if (kind === "attendance") {
    const conducted = nullableNumber(form.lectures_conducted);
    const attended = nullableNumber(form.lectures_attended);
    if (
      Number.isInteger(conducted) &&
      Number.isInteger(attended) &&
      conducted > 0 &&
      attended >= 0 &&
      attended <= conducted
    ) {
      attendancePreview = ((attended / conducted) * 100).toFixed(2);
    }
  }

  return (
    <div
      className={styles.recordModalOverlay}
      onClick={saving ? undefined : onClose}
    >
      <section
        className={styles.recordModal}
        role="dialog"
        aria-modal="true"
        aria-labelledby="record-edit-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className={styles.recordModalHeader}>
          <div>
            <h3 id="record-edit-title">
              {kind === "attendance"
                ? "Update Attendance"
                : "Update Academic Marks"}
            </h3>
            <p>
              {row.student_name} ({row.student_id}) · {row.subject_name}
            </p>
            <p>{classLabel(row)}</p>
          </div>
          <button
            type="button"
            disabled={saving}
            className={styles.recordIconButton}
            aria-label="Close"
            onClick={onClose}
          >
            <X size={21} />
          </button>
        </div>
        <form onSubmit={submit}>
          {kind === "attendance" ? (
            <>
              <div className={styles.recordFormGrid}>
                <label>
                  Lectures Conducted
                  <input
                    autoFocus
                    type="number"
                    min="0"
                    max="65535"
                    step="1"
                    value={form.lectures_conducted}
                    disabled={saving}
                    onChange={(event) =>
                      setValue("lectures_conducted", event.target.value)
                    }
                  />
                </label>
                <label>
                  Lectures Attended
                  <input
                    type="number"
                    min="0"
                    max="65535"
                    step="1"
                    value={form.lectures_attended}
                    disabled={saving}
                    onChange={(event) =>
                      setValue("lectures_attended", event.target.value)
                    }
                  />
                </label>
              </div>
              <div className={styles.recordPreview}>
                <span>Attendance percentage</span>
                <strong>
                  {attendancePreview === null
                    ? "Unknown"
                    : attendancePreview + "%"}
                </strong>
              </div>
              <p className={styles.recordHelp}>
                Leave unknown lecture counts blank. Enter 0 only when the actual
                number is zero. The database calculates attendance
                automatically.
              </p>
            </>
          ) : (
            <>
              {markDefinitions.map((def, index) => {
                const status = form[`${def.key}_status`];
                const scored = def.scored.includes(status);
                const managed =
                  def.key === "assignment" && row.assignment_managed;
                return (
                  <div className={styles.recordMarkGroup} key={def.key}>
                    <h4>
                      {def.title} / {row[def.maxKey]}
                    </h4>
                    {managed && (
                      <p className={styles.recordHelp}>
                        Managed by Academic Tasks. Evaluate this assignment
                        there.
                      </p>
                    )}
                    <div className={styles.recordFormGrid}>
                      <label>
                        Status
                        <select
                          autoFocus={index === 0}
                          value={status}
                          disabled={saving || managed}
                          onChange={(event) =>
                            changeStatus(def, event.target.value)
                          }
                        >
                          {def.statuses.map((value) => (
                            <option key={value} value={value}>
                              {value}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        Marks
                        <input
                          type="number"
                          min="0"
                          max={row[def.maxKey]}
                          step="0.01"
                          value={form[`${def.key}_marks`]}
                          required={scored}
                          disabled={saving || !scored || managed}
                          placeholder={scored ? "Enter marks" : "Not recorded"}
                          onChange={(event) =>
                            setValue(`${def.key}_marks`, event.target.value)
                          }
                        />
                      </label>
                    </div>
                  </div>
                );
              })}
              <p className={styles.recordHelp}>
                Zero is a valid assessed mark. Missing, absent or pending
                results are stored as NULL. Changing to an unscored status
                clears the mark when saved.
              </p>
            </>
          )}
          {error && (
            <p role="alert" className={styles.recordError}>
              {error}
            </p>
          )}
          <div className={styles.recordModalActions}>
            <button
              type="button"
              className={styles.recordSecondary}
              disabled={saving}
              onClick={onClose}
            >
              Cancel
            </button>
            <button
              type="submit"
              className={styles.recordPrimary}
              disabled={saving}
            >
              <Save size={16} />{" "}
              {saving
                ? "Saving…"
                : kind === "attendance"
                  ? "Save Attendance"
                  : "Save Marks"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

export default function AcademicRecords({ user }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [message, setMessage] = useState("");
  const [reload, setReload] = useState(0);
  const [classId, setClassId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [studentSearch, setStudentSearch] = useState("");
  const [edit, setEdit] = useState(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setLoadError("");
    academicRequest("/api/academic/records", { signal: controller.signal })
      .then((result) => {
        if (controller.signal.aborted) return;
        setData(result);
        setClassId((previous) =>
          result.records.some((row) => String(row.class_id) === previous)
            ? previous
            : result.records[0]
              ? String(result.records[0].class_id)
              : "",
        );
        setSubjectId("");
      })
      .catch((error) => {
        if (!controller.signal.aborted) setLoadError(error.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [user?.id, reload]);

  function openEditor(row, kind) {
    setSaveError("");
    setMessage("");
    setEdit({ row, kind });
  }

  function closeEditor() {
    if (!saving) {
      setEdit(null);
      setSaveError("");
    }
  }

  async function saveRecord(payload) {
    if (!edit || saving) return;
    setSaving(true);
    setSaveError("");
    try {
      const { row, kind } = edit;
      const result = await academicRequest(
        `/api/academic/records/${row.enrollment_id}/${encodeURIComponent(row.subject_id)}/${kind}`,
        { method: "PATCH", body: JSON.stringify(payload) },
      );
      setData((previous) => ({
        ...previous,
        records: previous.records.map((item) =>
          pairKey(item) === pairKey(result.record) ? result.record : item,
        ),
      }));
      setMessage(
        `${kind === "attendance" ? "Attendance" : "Academic marks"} saved for ${row.student_name} – ${row.subject_name}.`,
      );
      setEdit(null);
    } catch (error) {
      setSaveError(error.message);
    } finally {
      setSaving(false);
    }
  }

  if (loading)
    return <div className={styles.contentCard}>Loading academic records…</div>;
  if (loadError || !data)
    return (
      <div className={styles.contentCard}>
        <p role="alert" className={styles.recordError}>
          {loadError || "Unable to load records."}
        </p>
        <button
          type="button"
          className={styles.recordSecondary}
          onClick={() => setReload((n) => n + 1)}
        >
          Retry
        </button>
      </div>
    );

  const canAttendance = data.can_manage_attendance;
  const canMarks = data.can_manage_marks;
  const canEdit = canAttendance || canMarks;
  const classes = [
    ...new Map(data.records.map((row) => [String(row.class_id), row])).values(),
  ];
  const classRows = data.records.filter(
    (row) => String(row.class_id) === classId,
  );
  const subjects = [
    ...new Map(classRows.map((row) => [row.subject_id, row])).values(),
  ];
  const search = studentSearch.trim().toLowerCase();
  const records = classRows.filter(
    (row) =>
      (!subjectId || row.subject_id === subjectId) &&
      [row.student_name, row.student_id, row.roll_number].some((value) =>
        String(value).toLowerCase().includes(search),
      ),
  );

  return (
    <div className={styles.contentCard}>
      <div className={styles.recordHeader}>
        <div>
          <h3>Academic Records</h3>
          <p>
            {user.role === "student"
              ? "View your actual attendance and marks."
              : user.role === "faculty"
                ? "View and manage only the student-subject records assigned to you."
                : "View and manage enrolled students' actual academic records."}
          </p>
        </div>
        <button
          type="button"
          className={styles.recordSecondary}
          disabled={saving}
          onClick={() => {
            setMessage("");
            setReload((n) => n + 1);
          }}
        >
          <RefreshCw size={15} /> Refresh
        </button>
      </div>

      {message && (
        <p className={styles.recordSuccess} role="status">
          {message}
        </p>
      )}
      {user.role !== "student" && (
        <div className={styles.recordPermissions}>
          <span
            className={canAttendance ? styles.recordGood : styles.recordUnknown}
          >
            Attendance: {canAttendance ? "Can edit" : "View only"}
          </span>
          <span className={canMarks ? styles.recordGood : styles.recordUnknown}>
            Marks: {canMarks ? "Can edit" : "View only"}
          </span>
        </div>
      )}
      <p className={styles.recordHelp}>
        Attendance warning threshold: {data.attendance_warning_threshold}%.
        Critical attendance remains below 50%.
      </p>
      {data.records.length === 0 ? (
        <p className={styles.recordEmpty}>
          {user.role === "faculty"
            ? "No student-subject records are assigned to your account."
            : "No academic records are available."}
        </p>
      ) : (
        <>
          <div className={styles.recordFilters}>
            <label>
              Academic Class
              <select
                value={classId}
                onChange={(event) => {
                  setClassId(event.target.value);
                  setSubjectId("");
                }}
              >
                {classes.map((row) => (
                  <option key={row.class_id} value={row.class_id}>
                    {classLabel(row)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Subject
              <select
                value={subjectId}
                onChange={(event) => setSubjectId(event.target.value)}
              >
                <option value="">All Subjects</option>
                {subjects.map((row) => (
                  <option key={row.subject_id} value={row.subject_id}>
                    {row.subject_name}
                  </option>
                ))}
              </select>
            </label>
            {user.role !== "student" && (
              <label>
                Find Student
                <input
                  type="search"
                  placeholder="Name, ID or roll number"
                  value={studentSearch}
                  onChange={(event) => setStudentSearch(event.target.value)}
                />
              </label>
            )}
          </div>
          <div className={styles.recordsTableWrapper}>
            <table className={styles.recordsTable}>
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Subject</th>
                  <th>Attendance</th>
                  <th>Internal</th>
                  <th>Assignment</th>
                  <th>End Sem</th>
                  <th>Actual Total</th>
                  {canEdit && <th>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {records.map((row) => (
                  <tr key={pairKey(row)}>
                    <td>
                      <strong>{row.student_name}</strong>
                      <small className={styles.recordDetail}>
                        {row.student_id} · Roll {row.roll_number}
                      </small>
                    </td>
                    <td>
                      <strong>{row.subject_name}</strong>
                      <small className={styles.recordDetail}>
                        {row.subject_id}
                      </small>
                    </td>
                    <AttendanceCell row={row} />
                    <MarkCell
                      value={row.internal_marks}
                      status={row.internal_status}
                      max={row.internal_max}
                    />
                    <MarkCell
                      value={row.assignment_marks}
                      status={row.assignment_status}
                      max={row.assignment_max}
                    />
                    <MarkCell
                      value={row.end_sem_marks}
                      status={row.end_sem_status}
                      max={row.end_sem_max}
                    />
                    <td>
                      <strong>
                        {row.actual_total === null
                          ? "Incomplete"
                          : `${row.actual_total}/${row.total_max}`}
                      </strong>
                    </td>
                    {canEdit && (
                      <td>
                        <div className={styles.recordRowActions}>
                          {canAttendance && (
                            <button
                              type="button"
                              className={styles.recordSecondary}
                              aria-label={`Edit attendance for ${row.student_name} ${row.subject_name}`}
                              onClick={() => openEditor(row, "attendance")}
                            >
                              <CalendarCheck size={15} /> Attendance
                            </button>
                          )}
                          {canMarks && (
                            <button
                              type="button"
                              className={styles.recordSecondary}
                              aria-label={`Edit marks for ${row.student_name} ${row.subject_name}`}
                              onClick={() => openEditor(row, "marks")}
                            >
                              <Pencil size={15} /> Marks
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {records.length === 0 && (
            <p className={styles.recordEmpty}>No matching records.</p>
          )}
          <p className={styles.recordHelp}>
            Showing {records.length} of {data.records.length} accessible
            student-subject records. Actual records are retrieved from MySQL.
          </p>
        </>
      )}
      {edit && (
        <RecordEditor
          key={`${pairKey(edit.row)}:${edit.kind}`}
          edit={edit}
          saving={saving}
          error={saveError}
          onClose={closeEditor}
          onSave={saveRecord}
        />
      )}
    </div>
  );
}
