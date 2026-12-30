import { useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpen,
  Brain,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Download,
  FileText,
  Plus,
  RefreshCw,
  Upload,
  X,
  ChevronDown,
  ChevronUp,
  Search,
  Pencil,
  AlertTriangle,
} from "lucide-react";
import styles from "./AcademicTasks.module.css";

const TYPES = {
  standard: "Standard Assignment",
  additional_practice: "Additional Practice Assignment",
};
const ACCEPT = ".pdf,.docx,.txt,.png,.jpg,.jpeg";
const MAX_BYTES = 5 * 1024 * 1024;
const classLabel = (r) =>
  `${r.course_code} · Semester ${r.semester} · Division ${r.division} · ${r.academic_year}`;
const prettyDate = (value) =>
  value
    ? new Date(value).toLocaleString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
      })
    : "—";
const unique = (rows, key) => [
  ...new Map(rows.map((r) => [String(r[key]), r])).values(),
];
const taskPath = (id, enrollment) =>
  `/api/tasks/${id}/submissions/${enrollment}`;

async function request(path, init = {}) {
  const response = await fetch(path, {
    credentials: "same-origin",
    cache: "no-store",
    ...init,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok)
    throw new Error(
      data.message || "Unable to complete the request. Refresh and try again.",
    );
  return data;
}
function validateFile(file) {
  if (!file) throw new Error("Choose a file to upload.");
  if (!file.size || file.size > MAX_BYTES)
    throw new Error("Choose a non-empty file no larger than 5 MB.");
  if (!/\.(pdf|docx|txt|png|jpg|jpeg)$/i.test(file.name))
    throw new Error("Allowed formats: PDF, DOCX, TXT, PNG, JPG/JPEG.");
}
async function downloadFile(href, name) {
  const response = await fetch(href, {
    credentials: "same-origin",
    cache: "no-store",
  });
  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.message || "Unable to download the file.");
  }
  const url = URL.createObjectURL(await response.blob());
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function Status({ value }) {
  const color =
    value === "Submitted" || value === "Evaluated"
      ? styles.good
      : value === "Late submission"
        ? styles.warn
        : value === "Not submitted"
          ? styles.bad
          : styles.neutral;
  return <span className={`${styles.badge} ${color}`}>{value}</span>;
}

function CreateTask({ options, initial, onClose, onPosted }) {
  const formRef = useRef(null);
  useEffect(() => {
    formRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  }, []);
  const registrations = options.registrations;
  const defaultType =
    initial?.type ||
    (options.can_post_standard ? "standard" : "additional_practice");
  const [type, setType] = useState(defaultType);
  const [classId, setClassId] = useState(initial?.classId || "");
  const [subject, setSubject] = useState(initial?.subject || "");
  const [selected, setSelected] = useState(
    new Set(initial?.enrollment ? [initial.enrollment] : []),
  );
  const [title, setTitle] = useState("");
  const [instructions, setInstructions] = useState("");
  const [due, setDue] = useState("");
  const [file, setFile] = useState(null);
  const [confirm, setConfirm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const classRows = registrations.filter(
    (r) => !classId || String(r.class_id) === classId,
  );
  const available = classRows.filter(
    (r) =>
      r.subject_id === subject &&
      (type !== "standard" || !r.assignment_managed),
  );
  const selectedRows = available.filter((r) => selected.has(r.enrollment_id));
  const hasPrevious =
    type === "standard" && selectedRows.some((r) => r.has_previous_assignment);
  function toggle(id) {
    setSelected((curr) => {
      const next = new Set(curr);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
    setConfirm(false);
  }
  function clearSelection() {
    setSelected(new Set());
    setConfirm(false);
  }
  async function post(event) {
    event.preventDefault();
    if (saving) return;
    setError("");
    try {
      if (!subject || !selectedRows.length)
        throw new Error("Select a subject and at least one eligible student.");
      if (hasPrevious && !confirm)
        throw new Error("Confirm replacement of existing assignment results.");
      if (file) validateFile(file);
      const form = new FormData();
      form.append("task_type", type);
      form.append("subject_id", subject);
      form.append(
        "enrollment_ids",
        JSON.stringify(selectedRows.map((r) => r.enrollment_id)),
      );
      form.append("title", title);
      form.append("instructions", instructions);
      if (type === "standard") {
        const date = new Date(due);
        if (
          !due ||
          !Number.isFinite(date.getTime()) ||
          date.getTime() <= Date.now()
        )
          throw new Error("Choose a future deadline.");
        form.append("due_at", date.toISOString());
      }
      form.append("replace_existing", confirm ? "true" : "false");
      if (file) form.append("attachment", file);
      setSaving(true);
      const result = await request("/api/tasks", {
        method: "POST",
        body: form,
      });
      onPosted(result.message, type);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }
  return (
    <section className={styles.panel} ref={formRef}>
      <div className={styles.sectionHeader}>
        <div>
          <h3>Post an academic task</h3>
          <p>Choose a subject and the students who should receive it.</p>
        </div>
        <button
          type="button"
          className={styles.iconButton}
          onClick={onClose}
          disabled={saving}
          aria-label="Close posting form"
        >
          <X size={19} />
        </button>
      </div>
      <form onSubmit={post} className={styles.createForm}>
        <div className={styles.formGrid}>
          <label>
            Assignment Type
            <select
              value={type}
              disabled={saving}
              onChange={(e) => {
                setType(e.target.value);
                setDue("");
                clearSelection();
              }}
            >
              {options.can_post_standard && (
                <option value="standard">Standard Assignment</option>
              )}
              <option value="additional_practice">
                Additional Practice Assignment
              </option>
            </select>
          </label>
          <label>
            Academic Class
            <select
              value={classId}
              disabled={saving}
              onChange={(e) => {
                setClassId(e.target.value);
                setSubject("");
                clearSelection();
              }}
            >
              <option value="">All accessible classes</option>
              {unique(registrations, "class_id").map((r) => (
                <option value={r.class_id} key={r.class_id}>
                  {classLabel(r)}
                </option>
              ))}
            </select>
          </label>
          <label>
            Subject
            <select
              value={subject}
              required
              disabled={saving}
              onChange={(e) => {
                setSubject(e.target.value);
                clearSelection();
              }}
            >
              <option value="">Choose subject</option>
              {unique(classRows, "subject_id").map((r) => (
                <option value={r.subject_id} key={r.subject_id}>
                  {r.subject_name}
                </option>
              ))}
            </select>
          </label>
          {type === "standard" && (
            <label>
              Submission Deadline
              <input
                type="datetime-local"
                value={due}
                onChange={(e) => setDue(e.target.value)}
                required
                disabled={saving}
              />
            </label>
          )}
        </div>
        <div className={styles.info}>
          {type === "standard"
            ? "Official assessment out of 20 marks. Students submit a file, and authorized staff evaluate it. One standard assignment per registered subject."
            : "Study resource only. No deadline, student submission, evaluation or change to academic marks."}
        </div>
        <label>
          Task Title
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={160}
            required
            disabled={saving}
            placeholder="e.g. Big Data — MapReduce exercises"
          />
        </label>
        <label>
          Instructions
          <textarea
            value={instructions}
            onChange={(e) => setInstructions(e.target.value)}
            rows={4}
            maxLength={12000}
            required
            disabled={saving}
            placeholder="Describe what students should study or complete…"
          />
        </label>
        <label>
          Attachment (optional)
          <input
            type="file"
            accept={ACCEPT}
            disabled={saving}
            onChange={(e) => setFile(e.target.files[0] || null)}
          />
          <small>PDF, DOCX, TXT, PNG or JPG/JPEG · maximum 5 MB.</small>
        </label>
        <div className={styles.recipientBox}>
          <div className={styles.sectionHeader}>
            <div>
              <h4>Select Students</h4>
              <p>
                {selectedRows.length} selected of {available.length} eligible
              </p>
            </div>
            <label className={styles.checkInline}>
              <input
                type="checkbox"
                checked={
                  available.length > 0 &&
                  selectedRows.length === available.length
                }
                disabled={!available.length || saving}
                onChange={(e) => {
                  setSelected(
                    e.target.checked
                      ? new Set(available.map((r) => r.enrollment_id))
                      : new Set(),
                  );
                  setConfirm(false);
                }}
              />{" "}
              Select all
            </label>
          </div>
          {!subject ? (
            <p className={styles.muted}>
              Select a subject to view eligible students.
            </p>
          ) : !available.length ? (
            <p className={styles.muted}>
              No eligible students. Standard assignments already posted for a
              student cannot be duplicated.
            </p>
          ) : (
            <div className={styles.recipientList}>
              {available.map((r) => (
                <label key={r.enrollment_id} className={styles.recipient}>
                  <input
                    type="checkbox"
                    checked={selected.has(r.enrollment_id)}
                    onChange={() => toggle(r.enrollment_id)}
                    disabled={saving}
                  />
                  <span>
                    <strong>
                      {r.student_name} · {r.student_id}
                    </strong>
                    <small>{classLabel(r)}</small>
                  </span>
                  {type === "standard" && r.has_previous_assignment && (
                    <span className={`${styles.badge} ${styles.warn}`}>
                      Existing result
                    </span>
                  )}
                </label>
              ))}
            </div>
          )}
        </div>
        {hasPrevious && (
          <label className={styles.confirmReplace}>
            <input
              type="checkbox"
              checked={confirm}
              onChange={(e) => setConfirm(e.target.checked)}
              disabled={saving}
              required
            />
            <span>
              <strong>
                Replace existing assignment results for selected students.
              </strong>{" "}
              Posting clears only their assignment marks/status for the new
              official task and retains the previous values in the database for
              reference. Internal and end-semester results are untouched.
            </span>
          </label>
        )}
        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}
        <div className={styles.actions}>
          <button
            type="button"
            className={styles.secondary}
            onClick={onClose}
            disabled={saving}
          >
            Cancel
          </button>
          <button
            type="submit"
            className={styles.primary}
            disabled={
              saving || !selectedRows.length || (hasPrevious && !confirm)
            }
          >
            <Plus size={17} />
            {saving ? "Posting…" : "Post Assignment"}
          </button>
        </div>
      </form>
    </section>
  );
}

function UploadSubmission({ task, student, onDone }) {
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event) {
    event.preventDefault();
    setError("");
    try {
      validateFile(file);
      setBusy(true);
      const form = new FormData();
      form.append("file", file);
      form.append("revision", String(student.revision));
      const result = await request(
        taskPath(task.assignment_id, student.enrollment_id) + "/upload",
        { method: "POST", body: form },
      );
      onDone(result.message);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className={styles.uploadBox} onSubmit={submit}>
      <label>
        {student.submission_name
          ? "Replace Submitted File"
          : "Upload Assignment"}
        <input
          type="file"
          accept={ACCEPT}
          onChange={(e) => setFile(e.target.files[0] || null)}
          disabled={busy}
          required
        />
        <small>PDF, DOCX, TXT, PNG or JPG/JPEG · maximum 5 MB.</small>
      </label>
      <p className={styles.muted}>
        {student.submission_name
          ? "Replacing a file records a new submission timestamp. Evaluated submissions are locked."
          : "You can submit after the deadline; it will be recorded as a late submission."}
      </p>
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      <button type="submit" className={styles.primary} disabled={busy || !file}>
        <Upload size={16} />
        {busy ? "Uploading…" : "Submit Assignment"}
      </button>
    </form>
  );
}

function Evaluation({ task, student, onDone, onClose }) {
  const [score, setScore] = useState(
    student.score == null ? "" : String(student.score),
  );
  const [feedback, setFeedback] = useState(student.feedback || "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  async function save(event) {
    event.preventDefault();
    setError("");
    if (
      score === "" ||
      !Number.isFinite(Number(score)) ||
      Number(score) < 0 ||
      Number(score) > 20
    ) {
      setError("Enter a score between 0 and 20.");
      return;
    }
    setSaving(true);
    try {
      const result = await request(
        taskPath(task.assignment_id, student.enrollment_id) + "/evaluation",
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            score: Number(score),
            feedback,
            revision: student.revision,
          }),
        },
      );
      onDone(result.message);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }
  return (
    <form className={styles.evaluation} onSubmit={save}>
      <div className={styles.sectionHeader}>
        <h4>Evaluate {student.student_name}</h4>
        <button
          type="button"
          className={styles.iconButton}
          onClick={onClose}
          disabled={saving}
          aria-label="Close evaluation"
        >
          <X size={18} />
        </button>
      </div>
      <label>
        Assignment Marks (/20)
        <input
          type="number"
          min="0"
          max="20"
          step=".01"
          value={score}
          onChange={(e) => setScore(e.target.value)}
          required
          disabled={saving}
        />
      </label>
      <label>
        Feedback
        <textarea
          rows={3}
          value={feedback}
          maxLength={5000}
          onChange={(e) => setFeedback(e.target.value)}
          disabled={saving}
          placeholder="Feedback for this student (optional)"
        />
      </label>
      <p className={styles.muted}>
        Saving updates the official assignment marks, preserves the actual
        submission status, and refreshes the inputs to AI predictions.
      </p>
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      <div className={styles.actions}>
        <button
          type="button"
          className={styles.secondary}
          onClick={onClose}
          disabled={saving}
        >
          Cancel
        </button>
        <button type="submit" className={styles.primary} disabled={saving}>
          {saving ? "Saving…" : "Save Evaluation"}
        </button>
      </div>
    </form>
  );
}

function FileButton({ path, name, label }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  if (!name) return null;
  return (
    <div className={styles.fileControl}>
      <button
        type="button"
        className={styles.secondary}
        disabled={loading}
        onClick={async () => {
          setLoading(true);
          setError("");
          try {
            await downloadFile(path, name);
          } catch (err) {
            setError(err.message);
          } finally {
            setLoading(false);
          }
        }}
      >
        <Download size={15} />
        {loading ? "Downloading…" : label || name}
      </button>
      {error && (
        <small className={styles.error} role="alert">
          {error}
        </small>
      )}
    </div>
  );
}

function TaskCard({ task, role, onDone, refreshKey }) {
  const standard = task.task_type === "standard";
  const [expanded, setExpanded] = useState(role === "student");
  const [evaluation, setEvaluation] = useState(null);
  const submitted = task.students.filter((s) => s.submitted_at).length;
  const evaluated = task.students.filter((s) => s.evaluated_at).length;
  return (
    <article className={styles.taskCard}>
      <div className={styles.taskHead}>
        <div
          className={`${styles.taskIcon} ${standard ? styles.blue : styles.purple}`}
        >
          {standard ? <ClipboardList size={22} /> : <BookOpen size={22} />}
        </div>
        <div className={styles.taskTitle}>
          <span className={styles.typeLabel}>{TYPES[task.task_type]}</span>
          <h3>{task.title}</h3>
          <p>
            {task.subject_name} · {task.subject_id}
          </p>
        </div>
        {role !== "student" && (
          <button
            type="button"
            className={styles.secondary}
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
          >
            {expanded
              ? "Hide details"
              : standard
                ? "View submissions"
                : "View recipients"}{" "}
            {expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>
        )}
      </div>
      <div className={styles.taskMeta}>
        <span>
          <FileText size={14} /> Posted by {task.author_name} ·{" "}
          {prettyDate(task.created_at)}
        </span>
        {standard ? (
          <span>
            <CalendarClock size={15} /> Due {prettyDate(task.due_at)} · 20 marks
          </span>
        ) : (
          <span>
            <Brain size={15} /> Study resource · no submission or grade
          </span>
        )}
        {role !== "student" && (
          <span>
            {task.students.length} assigned students
            {standard
              ? ` · ${submitted} submitted · ${evaluated} evaluated`
              : ""}
          </span>
        )}
      </div>
      <p className={styles.instructions}>{task.instructions}</p>
      {task.attachment_name && (
        <FileButton
          path={`/api/tasks/${task.assignment_id}/attachment`}
          name={task.attachment_name}
          label={"Download " + task.attachment_name}
        />
      )}
      {expanded && standard && (
        <div className={styles.submissionList}>
          {task.students.map((s) => (
            <div className={styles.submission} key={s.enrollment_id}>
              <div className={styles.submissionTop}>
                <div>
                  <strong>
                    {role === "student"
                      ? "Your Assignment"
                      : s.student_name + " · " + s.student_id}
                  </strong>
                  <small>{classLabel(s)}</small>
                </div>
                <div className={styles.statusGroup}>
                  <Status value={s.submission_status} />
                  {s.evaluated_at && <Status value="Evaluated" />}
                </div>
              </div>
              <div className={styles.submissionMeta}>
                <span>Submitted: {prettyDate(s.submitted_at)}</span>
                <span>
                  <strong>{s.score == null ? "—" : s.score + "/20"}</strong>{" "}
                  marks
                </span>
                {s.evaluated_at && (
                  <span>
                    Evaluated by {s.evaluator_name} ·{" "}
                    {prettyDate(s.evaluated_at)}
                  </span>
                )}
              </div>
              {s.submission_name && (
                <FileButton
                  path={taskPath(task.assignment_id, s.enrollment_id) + "/file"}
                  name={s.submission_name}
                  label={"Download " + s.submission_name}
                />
              )}
              {s.evaluated_at && s.feedback && (
                <div className={styles.feedback}>
                  <strong>Faculty feedback</strong>
                  <p>{s.feedback}</p>
                </div>
              )}
              {role === "student" && s.can_submit && (
                <UploadSubmission
                  key={s.revision + ":" + refreshKey}
                  task={task}
                  student={s}
                  onDone={onDone}
                />
              )}
              {role !== "student" &&
                s.can_evaluate &&
                evaluation !== s.enrollment_id && (
                  <button
                    type="button"
                    className={styles.secondary}
                    onClick={() => setEvaluation(s.enrollment_id)}
                  >
                    <Pencil size={15} />
                    {s.evaluated_at ? "Edit Evaluation" : "Evaluate Submission"}
                  </button>
                )}
              {role !== "student" &&
                s.can_evaluate &&
                evaluation === s.enrollment_id && (
                  <Evaluation
                    key={s.revision}
                    task={task}
                    student={s}
                    onClose={() => setEvaluation(null)}
                    onDone={(msg) => {
                      setEvaluation(null);
                      onDone(msg);
                    }}
                  />
                )}
            </div>
          ))}
        </div>
      )}
      {expanded && !standard && role !== "student" && (
        <div className={styles.resourceRecipients}>
          {task.students.map((s) => (
            <div key={s.enrollment_id}>
              <strong>
                {s.student_name} · {s.student_id}
              </strong>
              <small>{classLabel(s)}</small>
            </div>
          ))}
        </div>
      )}
    </article>
  );
}

function Recommendations({ role, options, refreshKey, onCreate }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    setData(null);
    setError("");
    request("/api/tasks/recommendations", { signal: controller.signal })
      .then((result) => {
        if (!controller.signal.aborted) setData(result);
      })
      .catch((err) => {
        if (!controller.signal.aborted) setError(err.message);
      });
    return () => controller.abort();
  }, [refreshKey]);
  return (
    <section className={styles.panel}>
      <div className={styles.sectionHeader}>
        <div>
          <h3>Study Support Recommendations</h3>
          <p>Identify subjects where additional practice may be helpful.</p>
        </div>
        <Brain size={24} className={styles.recommendIcon} />
      </div>
      {error ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : !data ? (
        <p role="status" className={styles.muted}>
          Loading live academic recommendations…
        </p>
      ) : (
        <>
          <p className={styles.info}>
            {data.note}
            {!data.model_available &&
              " Model estimates are unavailable for some records; available academic indicators are still used."}{" "}
            Recommendations are not official grades.
          </p>
          {!data.recommendations.length ? (
            <div className={styles.empty}>
              <CheckCircle2 size={27} />
              <h4>No current support flags</h4>
              <p>Missing records do not count as low marks.</p>
            </div>
          ) : (
            <div className={styles.recommendations}>
              {data.recommendations.map((r) => {
                const registration = options?.registrations.find(
                  (x) =>
                    x.enrollment_id === r.enrollment_id &&
                    x.subject_id === r.subject_id,
                );
                return (
                  <div
                    className={styles.recommendation}
                    key={r.enrollment_id + ":" + r.subject_id}
                  >
                    <div>
                      <h4>{r.subject_name}</h4>
                      <p>
                        {role !== "student" &&
                          r.student_name + " · " + r.student_id + " · "}
                        {classLabel(r)}
                      </p>
                      <div className={styles.reasonList}>
                        {r.reasons.map((reason) => (
                          <span
                            className={`${styles.badge} ${styles.warn}`}
                            key={reason}
                          >
                            {reason}
                          </span>
                        ))}
                      </div>
                      <p>
                        Predicted total:{" "}
                        <strong>
                          {r.predicted_total == null
                            ? "Unavailable"
                            : r.predicted_total + "/100"}
                        </strong>{" "}
                        · Recorded marks:{" "}
                        <strong>
                          {r.recorded_percent == null
                            ? "Unavailable"
                            : r.recorded_percent + "%"}
                        </strong>{" "}
                        · Attendance:{" "}
                        <strong>
                          {r.attendance_percentage == null
                            ? "Unavailable"
                            : r.attendance_percentage + "%"}
                        </strong>
                      </p>
                    </div>
                    {role !== "student" &&
                      options?.can_post_practice &&
                      registration && (
                        <button
                          className={styles.secondary}
                          type="button"
                          onClick={() =>
                            onCreate({
                              type: "additional_practice",
                              classId: String(registration.class_id),
                              subject: r.subject_id,
                              enrollment: r.enrollment_id,
                            })
                          }
                        >
                          <Plus size={16} /> Post Practice Resource
                        </button>
                      )}
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </section>
  );
}

export default function AcademicTasks({ user }) {
  const role = user?.role || "student";
  const [data, setData] = useState(null);
  const [options, setOptions] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [tab, setTab] = useState("all");
  const [search, setSearch] = useState("");
  const [subject, setSubject] = useState("");
  const [create, setCreate] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    Promise.all([
      request("/api/tasks", { signal: controller.signal }),
      request("/api/tasks/options", { signal: controller.signal }),
    ])
      .then(([tasks, opts]) => {
        if (!controller.signal.aborted) {
          setData(tasks);
          setOptions(opts);
        }
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          setError(err.message);
          setData(null);
          setOptions(null);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [user?.id, role, refreshKey]);
  const tasks = data?.tasks || [];
  const subjects = unique(tasks, "subject_id");
  const visible = useMemo(
    () =>
      tasks.filter(
        (t) =>
          (tab === "all" || t.task_type === tab) &&
          (!subject || t.subject_id === subject) &&
          (!search.trim() ||
            `${t.title} ${t.subject_name} ${t.subject_id} ${t.students.map((s) => s.student_name + " " + s.student_id).join(" ")}`
              .toLowerCase()
              .includes(search.trim().toLowerCase())),
      ),
    [tasks, tab, search, subject],
  );
  function refresh(msg = "") {
    setMessage(msg);
    setCreate(null);
    setRefreshKey((n) => n + 1);
  }
  function posted(msg, type) {
    setTab(type);
    setSubject("");
    setSearch("");
    refresh(msg);
  }
  function startCreate(initial = {}) {
    setCreate(initial);
    setMessage("");
  }
  const standardTasks = tasks.filter((t) => t.task_type === "standard");
  const standardStudents = standardTasks.flatMap((t) => t.students);
  const stats = [
    [ClipboardList, "Standard Assignments", standardTasks.length, styles.blue],
    [
      BookOpen,
      "Additional Practice",
      tasks.length - standardTasks.length,
      styles.purple,
    ],
    [
      CalendarClock,
      role === "student" ? "Awaiting Submission" : "Awaiting Evaluation",
      standardStudents.filter((s) =>
        role === "student"
          ? !s.submitted_at
          : s.submitted_at && !s.evaluated_at,
      ).length,
      styles.amber,
    ],
    [
      CheckCircle2,
      "Evaluated",
      standardStudents.filter((s) => s.evaluated_at).length,
      styles.green,
    ],
  ];
  return (
    <div className={styles.page}>
      <div className={styles.heading}>
        <div>
          <h2>Academic Tasks</h2>
          <p>
            {role === "student"
              ? "Submit standard assignments and access additional study resources."
              : role === "faculty"
                ? "Post tasks and evaluate assignments for your assigned students."
                : "Manage academic assignments and study resources across the college."}
          </p>
        </div>
        <div className={styles.actions}>
          <button
            className={styles.secondary}
            type="button"
            disabled={loading}
            onClick={() => refresh()}
          >
            <RefreshCw size={17} /> Refresh
          </button>
          {options?.can_post_practice && !loading && (
            <button
              className={styles.primary}
              type="button"
              onClick={() => startCreate()}
            >
              <Plus size={18} /> Post Assignment
            </button>
          )}
        </div>
      </div>
      {message && (
        <p className={styles.success} role="status">
          {message}
        </p>
      )}
      {loading ? (
        <div className={styles.panel}>
          <p role="status" className={styles.muted}>
            Loading Academic Tasks…
          </p>
        </div>
      ) : error ? (
        <div className={styles.panel}>
          <p role="alert" className={styles.error}>
            {error}
          </p>
        </div>
      ) : !data?.can_view ? (
        <section className={styles.panel}>
          <div className={styles.empty}>
            <AlertTriangle size={26} />
            <h3>Academic Tasks access not granted</h3>
            <p>
              Ask your administrator to grant Manage Academic Tasks, then
              refresh.
            </p>
          </div>
        </section>
      ) : (
        <>
          {create && options?.can_post_practice && (
            <CreateTask
              key={
                create.type +
                ":" +
                (create.enrollment || "new") +
                ":" +
                (create.subject || "")
              }
              options={options}
              initial={create}
              onClose={() => setCreate(null)}
              onPosted={posted}
            />
          )}
          <div className={styles.stats}>
            {stats.map(([Icon, label, count, color]) => (
              <div className={styles.stat} key={label}>
                <span className={`${styles.statIcon} ${color}`}>
                  <Icon size={21} />
                </span>
                <div>
                  <p>{label}</p>
                  <strong>{count}</strong>
                </div>
              </div>
            ))}
          </div>
          <div className={styles.tabBar}>
            {[
              ["all", "All Tasks"],
              ["standard", "Standard Assignments"],
              ["additional_practice", "Additional Practice Assignments"],
              ["recommendations", "Study Support"],
            ].map(([id, label]) => (
              <button
                type="button"
                key={id}
                aria-pressed={tab === id}
                className={tab === id ? styles.activeTab : styles.tab}
                onClick={() => setTab(id)}
              >
                {id === "recommendations" && <Brain size={17} />} {label}
              </button>
            ))}
          </div>
          {tab === "recommendations" ? (
            <Recommendations
              role={role}
              options={options}
              refreshKey={refreshKey}
              onCreate={startCreate}
            />
          ) : (
            <>
              <div className={styles.filters}>
                <label className={styles.search}>
                  <Search size={18} />
                  <input
                    aria-label="Search academic tasks"
                    placeholder="Search title, subject or student…"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </label>
                <select
                  aria-label="Filter by subject"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                >
                  <option value="">All Subjects</option>
                  {subjects.map((s) => (
                    <option key={s.subject_id} value={s.subject_id}>
                      {s.subject_name}
                    </option>
                  ))}
                </select>
              </div>
              {!visible.length ? (
                <section className={styles.panel}>
                  <div className={styles.empty}>
                    <ClipboardList size={29} />
                    <h3>No matching academic tasks</h3>
                    <p>
                      {tasks.length
                        ? "Change the selected filters."
                        : role === "student"
                          ? "Assignments and practice resources posted for you will appear here."
                          : "Post an assignment to get started."}
                    </p>
                  </div>
                </section>
              ) : (
                <div className={styles.taskList}>
                  {visible.map((task) => (
                    <TaskCard
                      key={task.assignment_id}
                      task={task}
                      role={role}
                      onDone={refresh}
                      refreshKey={refreshKey}
                    />
                  ))}
                </div>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}
