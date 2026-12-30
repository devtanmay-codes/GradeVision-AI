import { useEffect, useState } from "react";
import { KeyRound, Save } from "lucide-react";
import {
  FormField,
  SectionHeader,
  InfoBox,
  SettingRow,
} from "./SettingsComponents";
import styles from "./Settings.module.css";

const descriptions = {
  create_students:
    "Register new student accounts when registration is available to faculty.",
  edit_students: "Edit academic student records within assigned scope.",
  manage_attendance: "Update attendance for assigned student-subject records.",
  manage_marks: "Update marks for assigned student-subject records.",
  manage_practice:
    "Post standard assignments and optional study resources for assigned students. Standard posting and evaluation also require Manage Academic Marks.",
  view_reports: "View authorized academic reports.",
  generate_reports: "Generate authorized academic reports.",
  download_reports: "Download authorized academic reports.",
  import_data: "Import authorized student records.",
};

const pairKey = (row) => `${row.enrollment_id}:${row.subject_id}`;
const classLabel = (row) =>
  `${row.course_code} • Sem ${row.semester} • Div ${row.division} • ${row.academic_year}`;

async function requestData(path, options = {}) {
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

function ErrorState({ message, onRetry }) {
  return (
    <div className={styles.contentCard}>
      <p role="alert">{message}</p>
      <button
        type="button"
        className={styles.secondaryButton}
        onClick={onRetry}
      >
        Retry
      </button>
    </div>
  );
}

export default function FacultyPermissions({ showMessage }) {
  const [options, setOptions] = useState(null);
  const [facultyId, setFacultyId] = useState("");
  const [optionError, setOptionError] = useState("");
  const [detailError, setDetailError] = useState("");
  const [optionReload, setOptionReload] = useState(0);
  const [detailReload, setDetailReload] = useState(0);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [version, setVersion] = useState("");
  const [permissions, setPermissions] = useState(new Set());
  const [assignments, setAssignments] = useState(new Set());
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [classId, setClassId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [search, setSearch] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    setOptionError("");
    setOptions(null);
    requestData("/api/admin/faculty-access/options", {
      signal: controller.signal,
    })
      .then((data) => {
        if (controller.signal.aborted) return;
        setOptions(data);
        setFacultyId(data.faculty[0] ? String(data.faculty[0].id) : "");
        const first = data.registrations[0];
        setClassId(first ? String(first.class_id) : "");
        setSubjectId(first?.subject_id || "");
      })
      .catch((error) => {
        if (!controller.signal.aborted) setOptionError(error.message);
      });
    return () => controller.abort();
  }, [optionReload]);

  function loadDraft(data) {
    setPermissions(new Set(data.permission_codes));
    setAssignments(new Set(data.assignments.map(pairKey)));
    setVersion(data.version);
    setDirty(false);
  }

  useEffect(() => {
    if (!facultyId) return;
    const controller = new AbortController();
    setLoadingDetail(true);
    setDetailError("");
    setVersion("");
    setDirty(false);
    requestData(`/api/admin/faculty-access/${facultyId}`, {
      signal: controller.signal,
    })
      .then((data) => {
        if (!controller.signal.aborted) loadDraft(data);
      })
      .catch((error) => {
        if (!controller.signal.aborted) setDetailError(error.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingDetail(false);
      });
    return () => controller.abort();
  }, [facultyId, detailReload]);

  function chooseFaculty(id) {
    if (
      saving ||
      (dirty &&
        !window.confirm("Discard the unsaved changes for this faculty member?"))
    )
      return;
    setVersion("");
    setFacultyId(id);
  }

  function togglePermission(code) {
    if (saving || !version) return;
    setPermissions((previous) => {
      const next = new Set(previous);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });
    setDirty(true);
  }

  function updateAssignments(keys, checked) {
    if (saving || !version) return;
    setAssignments((previous) => {
      const next = new Set(previous);
      for (const key of keys) {
        if (checked) next.add(key);
        else next.delete(key);
      }
      return next;
    });
    setDirty(true);
  }

  async function saveAccess() {
    if (!version || !dirty || saving) return;
    setSaving(true);
    setDetailError("");
    try {
      const selected = options.registrations
        .filter((row) => assignments.has(pairKey(row)))
        .map(({ enrollment_id, subject_id }) => ({
          enrollment_id,
          subject_id,
        }));
      if (selected.length !== assignments.size) {
        throw new Error(
          "Registration records changed. Reload access before saving.",
        );
      }
      const data = await requestData(`/api/admin/faculty-access/${facultyId}`, {
        method: "PUT",
        body: JSON.stringify({
          permission_codes: [...permissions],
          assignments: selected,
          version,
        }),
      });
      loadDraft(data);
      showMessage("Faculty permissions and assignments saved successfully.");
    } catch (error) {
      // Keep unsaved selection visible; the admin can explicitly reload if stale.
      showMessage(error.message, "error");
    } finally {
      setSaving(false);
    }
  }

  if (optionError)
    return (
      <ErrorState
        message={optionError}
        onRetry={() => setOptionReload((n) => n + 1)}
      />
    );
  if (!options)
    return <div className={styles.contentCard}>Loading faculty access…</div>;

  const currentFaculty = options.faculty.find(
    (row) => String(row.id) === facultyId,
  );
  const classes = [
    ...new Map(
      options.registrations.map((row) => [String(row.class_id), row]),
    ).values(),
  ];
  const classRows = options.registrations.filter(
    (row) => String(row.class_id) === classId,
  );
  const subjects = [
    ...new Map(classRows.map((row) => [row.subject_id, row])).values(),
  ];
  const searchText = search.trim().toLowerCase();
  const visibleRows = classRows.filter(
    (row) =>
      (!subjectId || subjectId === row.subject_id) &&
      [row.student_id, row.student_name, row.roll_number].some((value) =>
        String(value).toLowerCase().includes(searchText),
      ),
  );
  const allSelected =
    visibleRows.length > 0 &&
    visibleRows.every((row) => assignments.has(pairKey(row)));
  const allowedCount = options.permissions.filter(
    (item) => item.grantable,
  ).length;
  const selectedRows = options.registrations.filter((row) =>
    assignments.has(pairKey(row)),
  );
  const studentCount = new Set(selectedRows.map((row) => row.student_id)).size;

  function chooseClass(id) {
    setClassId(id);
    setSubjectId(
      options.registrations.find((row) => String(row.class_id) === id)
        ?.subject_id || "",
    );
  }

  return (
    <div className={styles.contentCard}>
      <SectionHeader
        title="Faculty Permissions"
        description="Control faculty access to student records and academic actions."
      />
      <InfoBox icon={KeyRound} title="Individual access control">
        Assignments grant read access to the selected student and subject.
        Manage Attendance and Manage Academic Marks also enable the
        corresponding live editors. Other action grants are saved for future
        workflows.
      </InfoBox>
      <FormField label="Select Faculty Member">
        <select
          value={facultyId}
          onChange={(event) => chooseFaculty(event.target.value)}
          disabled={saving || options.faculty.length === 0}
        >
          {options.faculty.length === 0 && (
            <option value="">No faculty profiles found</option>
          )}
          {options.faculty.map((row) => (
            <option key={row.id} value={row.id}>
              {row.name} – {row.email}
              {!row.active ? " (Inactive)" : ""}
            </option>
          ))}
        </select>
      </FormField>
      {loadingDetail && <p>Loading saved access…</p>}
      {detailError && (
        <div>
          <p role="alert">{detailError}</p>
          <button
            className={styles.secondaryButton}
            type="button"
            onClick={() => setDetailReload((n) => n + 1)}
          >
            Retry
          </button>
        </div>
      )}
      {currentFaculty && !loadingDetail && version && (
        <>
          <div className={styles.permissionSummary}>
            <div>
              <h4>{currentFaculty.name}</h4>
              <p>
                {currentFaculty.email}
                {!currentFaculty.active ? " • Inactive account" : ""}
              </p>
            </div>
            <span>
              {permissions.size} of {allowedCount} permissions
            </span>
          </div>

          <h3 className={styles.accessHeading}>Action permissions</h3>
          <p className={styles.helpText}>
            A grant does not automatically assign student records. Admin-only
            actions cannot be delegated.
          </p>
          <fieldset disabled={saving} className={styles.accessFieldset}>
            <div className={styles.permissionList}>
              {options.permissions.map((item) =>
                item.grantable ? (
                  <SettingRow
                    key={item.permission_code}
                    title={item.permission_name}
                    description={descriptions[item.permission_code]}
                    checked={permissions.has(item.permission_code)}
                    onChange={() => togglePermission(item.permission_code)}
                  />
                ) : (
                  <div key={item.permission_code} className={styles.settingRow}>
                    <div>
                      <h4>{item.permission_name}</h4>
                      <p>Reserved for administrators.</p>
                    </div>
                    <span className={styles.protectedText}>Admin only</span>
                  </div>
                ),
              )}
            </div>
          </fieldset>

          <h3 className={styles.accessHeading}>
            Student &amp; subject assignments
          </h3>
          <div className={styles.permissionSummary}>
            <div>
              <h4>{studentCount} students selected</h4>
              <p>
                Selections are kept when you change the class or subject filter.
              </p>
            </div>
            <span>{assignments.size} student-subject pairs</span>
          </div>
          {classes.length ? (
            <>
              <div className={styles.accessFilters}>
                <FormField label="Academic Class">
                  <select
                    value={classId}
                    onChange={(event) => chooseClass(event.target.value)}
                    disabled={saving}
                  >
                    {classes.map((row) => (
                      <option key={row.class_id} value={row.class_id}>
                        {classLabel(row)}
                      </option>
                    ))}
                  </select>
                </FormField>
                <FormField label="Subject">
                  <select
                    value={subjectId}
                    onChange={(event) => setSubjectId(event.target.value)}
                    disabled={saving}
                  >
                    <option value="">All Subjects</option>
                    {subjects.map((row) => (
                      <option key={row.subject_id} value={row.subject_id}>
                        {row.subject_name}
                      </option>
                    ))}
                  </select>
                </FormField>
                <FormField
                  label="Find Student"
                  type="search"
                  placeholder="Name, ID or roll number"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  disabled={saving}
                />
              </div>

              <div className={styles.tableWrapper}>
                <table className={styles.userTable}>
                  <thead>
                    <tr>
                      <th>
                        <label className={styles.assignmentCheck}>
                          <input
                            type="checkbox"
                            aria-label="Select all visible assignments"
                            checked={allSelected}
                            disabled={saving || visibleRows.length === 0}
                            onChange={(event) =>
                              updateAssignments(
                                visibleRows.map(pairKey),
                                event.target.checked,
                              )
                            }
                          />
                          All
                        </label>
                      </th>
                      <th>Student</th>
                      <th>Roll No.</th>
                      <th>Subject</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleRows.map((row) => (
                      <tr key={pairKey(row)}>
                        <td>
                          <input
                            type="checkbox"
                            className={styles.assignmentCheckbox}
                            aria-label={`Assign ${row.student_name} for ${row.subject_name}`}
                            checked={assignments.has(pairKey(row))}
                            disabled={saving}
                            onChange={(event) =>
                              updateAssignments(
                                [pairKey(row)],
                                event.target.checked,
                              )
                            }
                          />
                        </td>
                        <td>
                          <strong>{row.student_name}</strong>
                          <div>{row.student_id}</div>
                        </td>
                        <td>{row.roll_number}</td>
                        <td>{row.subject_name}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {visibleRows.length === 0 && (
                <p className={styles.emptyState}>No matching registrations.</p>
              )}
            </>
          ) : (
            <p>No student-subject registrations exist yet.</p>
          )}
          <div className={styles.accessSaveBar}>
            <span className={styles.helpText}>
              {dirty ? "Unsaved changes" : "Access is up to date"}
            </span>
            <button
              type="button"
              className={styles.secondaryButton}
              disabled={saving}
              onClick={() => {
                if (
                  !dirty ||
                  window.confirm("Discard the current unsaved changes?")
                ) {
                  setVersion("");
                  setDetailReload((n) => n + 1);
                }
              }}
            >
              Reload saved access
            </button>
            <button
              type="button"
              className={styles.primaryButton}
              disabled={!dirty || saving}
              onClick={saveAccess}
            >
              <Save size={17} />
              {saving ? "Saving…" : "Save Access"}
            </button>
          </div>
        </>
      )}
    </div>
  );
}

// Read-only view for faculty. The server identifies the faculty by session ID.
export function FacultyAccessSummary() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setData(null);
    setError("");
    requestData("/api/faculty/access", { signal: controller.signal })
      .then((result) => {
        if (!controller.signal.aborted) setData(result);
      })
      .catch((error) => {
        if (!controller.signal.aborted) setError(error.message);
      });
    return () => controller.abort();
  }, [reload]);
  if (error)
    return (
      <ErrorState message={error} onRetry={() => setReload((n) => n + 1)} />
    );
  if (!data)
    return <div className={styles.contentCard}>Loading your access…</div>;

  return (
    <div className={styles.contentCard}>
      <SectionHeader
        title="My Access"
        description="Permissions and academic assignments granted by your administrator."
      />
      <div className={styles.permissionSummary}>
        <div>
          <h4>{data.permissions.length} granted permissions</h4>
          <p>
            {new Set(data.assignments.map((row) => row.student_id)).size}{" "}
            assigned students
          </p>
        </div>
        <span>{data.assignments.length} student-subject pairs</span>
      </div>
      <h3 className={styles.accessHeading}>Action permissions</h3>
      {!data.permissions.length ? (
        <p>No action permissions have been granted.</p>
      ) : (
        <ul className={styles.accessGrantList}>
          {data.permissions.map((row) => (
            <li key={row.permission_code}>{row.permission_name}</li>
          ))}
        </ul>
      )}
      <p className={styles.helpText}>
        Manage Attendance and Manage Academic Marks control editing in Academic
        Records. Other action permissions will enable their corresponding
        workflows when implemented.
      </p>
      <h3 className={styles.accessHeading}>Assigned student records</h3>
      {!data.assignments.length ? (
        <p>No academic records have been assigned.</p>
      ) : (
        <div className={styles.tableWrapper}>
          <table className={styles.userTable}>
            <thead>
              <tr>
                <th>Student</th>
                <th>Subject</th>
                <th>Class</th>
              </tr>
            </thead>
            <tbody>
              {data.assignments.map((row) => (
                <tr key={pairKey(row)}>
                  <td>
                    <strong>{row.student_name}</strong>
                    <div>{row.student_id}</div>
                  </td>
                  <td>{row.subject_name}</td>
                  <td>{classLabel(row)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div className={styles.formActions}>
        <button
          type="button"
          className={styles.secondaryButton}
          onClick={() => setReload((n) => n + 1)}
        >
          Refresh Access
        </button>
      </div>
    </div>
  );
}
