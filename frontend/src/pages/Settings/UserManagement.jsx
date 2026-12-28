import { useEffect, useState } from "react";
import { Search, Plus, Pencil, UserX, UserCheck, X, Save } from "lucide-react";
import { FormField, SectionHeader } from "./SettingsComponents";
import styles from "./Settings.module.css";

const blankForm = {
  name: "",
  email: "",
  role: "student",
  password: "",
  student_id: "",
  roll_number: "",
  class_id: "",
  employee_code: "",
  department: "",
};

async function adminRequest(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    credentials: "same-origin",
    headers: options.body ? { "Content-Type": "application/json" } : undefined,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok)
    throw new Error(data.message || "The request could not be completed.");
  return data;
}

export default function UserManagement({ isAdmin, showMessage, bindField }) {
  const [users, setUsers] = useState([]);
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [reload, setReload] = useState(0);
  const [userSearch, setUserSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [showUserModal, setShowUserModal] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [userForm, setUserForm] = useState(blankForm);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState("");

  useEffect(() => {
    if (!isAdmin) return;
    const controller = new AbortController();
    setLoading(true);
    setLoadError("");
    Promise.all([
      adminRequest("/api/admin/users", { signal: controller.signal }),
      adminRequest("/api/admin/classes", { signal: controller.signal }),
    ])
      .then(([usersData, classData]) => {
        if (controller.signal.aborted) return;
        setUsers(usersData.users);
        setClasses(classData.classes);
      })
      .catch((error) => {
        if (!controller.signal.aborted) setLoadError(error.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [isAdmin, reload]);

  const searchText = userSearch.toLowerCase().trim();
  const filteredUsers = users.filter(
    (item) =>
      [
        item.name,
        item.email,
        item.student_id || "",
        item.employee_code || "",
      ].some((value) => value.toLowerCase().includes(searchText)) &&
      (roleFilter === "all" || item.role === roleFilter),
  );

  function openUserModal(item = null) {
    if (!isAdmin || busy || item?.role === "admin") return;
    setEditingUser(item);
    setFormError("");
    setUserForm(
      item
        ? { ...blankForm, name: item.name, email: item.email, role: item.role }
        : {
            ...blankForm,
            class_id: classes.length === 1 ? String(classes[0].class_id) : "",
          },
    );
    setShowUserModal(true);
  }

  function closeUserModal() {
    if (busy) return;
    setShowUserModal(false);
    setFormError("");
    setUserForm({ ...blankForm });
  }

  async function handleUserSave(event) {
    event.preventDefault();
    if (!isAdmin || busy) return;
    setFormError("");
    setBusy(true);
    try {
      const data = {
        name: userForm.name.trim(),
        email: userForm.email.trim().toLowerCase(),
      };
      if (!editingUser) {
        data.role = userForm.role;
        data.password = userForm.password;
        if (data.role === "student") {
          if (!userForm.class_id) throw new Error("Select an academic class.");
          data.student_id = userForm.student_id.trim();
          data.roll_number = userForm.roll_number.trim();
          data.class_id = Number(userForm.class_id);
        } else {
          data.employee_code = userForm.employee_code.trim();
          data.department = userForm.department.trim();
        }
      }
      const result = await adminRequest(
        editingUser ? `/api/admin/users/${editingUser.id}` : "/api/admin/users",
        {
          method: editingUser ? "PATCH" : "POST",
          body: JSON.stringify(data),
        },
      );
      setUsers((previous) =>
        editingUser
          ? previous.map((item) =>
              item.id === result.user.id ? result.user : item,
            )
          : [...previous, result.user],
      );
      setShowUserModal(false);
      setUserForm({ ...blankForm });
      showMessage(
        editingUser
          ? "User details updated successfully."
          : "Login account created successfully.",
      );
    } catch (error) {
      setFormError(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function toggleUserStatus(item) {
    if (!isAdmin || busy || item.role === "admin") return;
    const action = item.active ? "deactivate" : "activate";
    if (!window.confirm(`Are you sure you want to ${action} ${item.name}?`))
      return;
    setBusy(true);
    try {
      const result = await adminRequest(`/api/admin/users/${item.id}`, {
        method: "PATCH",
        body: JSON.stringify({ active: !item.active }),
      });
      setUsers((previous) =>
        previous.map((account) =>
          account.id === item.id ? result.user : account,
        ),
      );
      showMessage(
        `Account ${result.user.active ? "activated" : "deactivated"} successfully.`,
      );
    } catch (error) {
      showMessage(error.message, "error");
    } finally {
      setBusy(false);
    }
  }

  if (!isAdmin) return null;
  if (loading)
    return <div className={styles.contentCard}>Loading user accounts…</div>;
  if (loadError)
    return (
      <div className={styles.contentCard}>
        <p role="alert">{loadError}</p>
        <button
          type="button"
          className={styles.secondaryButton}
          onClick={() => setReload((value) => value + 1)}
        >
          Retry
        </button>
      </div>
    );

  return (
    <>
      <div className={styles.contentCard}>
        <SectionHeader
          title="User Management"
          description="Create, edit and manage user accounts."
        />
        <div className={styles.userStats}>
          {[
            ["Total Users", users.length],
            ["Faculty", users.filter((item) => item.role === "faculty").length],
            [
              "Students",
              users.filter((item) => item.role === "student").length,
            ],
          ].map(([title, value]) => (
            <div key={title}>
              <span>{title}</span>
              <h3>{value}</h3>
            </div>
          ))}
        </div>
        <div className={styles.userToolbar}>
          <div className={styles.searchBox}>
            <Search size={17} />
            <input
              type="text"
              placeholder="Search users..."
              aria-label="Search users"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
            />
          </div>
          <select
            className={styles.filterSelect}
            aria-label="Filter users by role"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
          >
            <option value="all">All Roles</option>
            <option value="admin">Admin</option>
            <option value="faculty">Faculty</option>
            <option value="student">Student</option>
          </select>
          <button
            type="button"
            className={styles.primaryButton}
            disabled={busy}
            onClick={() => openUserModal()}
          >
            <Plus size={17} /> Add User
          </button>
        </div>
        <div className={styles.tableWrapper}>
          <table className={styles.userTable}>
            <thead>
              <tr>
                {["User", "Role", "Status", "Actions"].map((title) => (
                  <th key={title}>{title}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filteredUsers.map((item) => {
                const StatusIcon = item.active ? UserX : UserCheck;
                const action = item.active ? "Deactivate" : "Activate";
                return (
                  <tr key={item.id}>
                    <td>
                      <div className={styles.userCell}>
                        <div className={styles.smallAvatar}>
                          {item.name.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <h4>{item.name}</h4>
                          <span>{item.email}</span>
                          {item.role === "student" && (
                            <div>
                              <span>
                                {item.student_id || "No academic profile"}
                              </span>
                            </div>
                          )}
                          {item.employee_code && (
                            <div>
                              <span>{item.employee_code}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className={styles.roleBadge}>{item.role}</span>
                    </td>
                    <td>
                      <span
                        className={
                          item.active
                            ? styles.activeStatus
                            : styles.inactiveStatus
                        }
                      >
                        {item.active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td>
                      <div className={styles.tableActions}>
                        {item.role !== "admin" ? (
                          <>
                            <button
                              type="button"
                              disabled={busy}
                              className={styles.editButton}
                              title="Edit User"
                              aria-label={`Edit ${item.name}`}
                              onClick={() => openUserModal(item)}
                            >
                              <Pencil size={16} />
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              className={
                                item.active
                                  ? styles.deactivateButton
                                  : styles.activateButton
                              }
                              title={`${action} User`}
                              aria-label={`${action} ${item.name}`}
                              onClick={() => toggleUserStatus(item)}
                            >
                              <StatusIcon size={17} />
                            </button>
                          </>
                        ) : (
                          <span className={styles.protectedText}>
                            Protected
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {filteredUsers.length === 0 && (
          <div className={styles.emptyState}>No matching users found.</div>
        )}
        <p className={styles.helpText}>
          Showing {filteredUsers.length} of {users.length} users.
        </p>
      </div>
      {showUserModal && (
        <div className={styles.modalOverlay} onClick={closeUserModal}>
          <div
            className={styles.modal}
            role="dialog"
            aria-modal="true"
            aria-labelledby="user-modal-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className={styles.modalHeader}>
              <div>
                <h3 id="user-modal-title">
                  {editingUser ? "Edit User" : "Create New User"}
                </h3>
                <p>
                  {editingUser
                    ? "Update account name and email."
                    : "Create a login and its academic profile."}
                </p>
              </div>
              <button
                type="button"
                disabled={busy}
                className={styles.closeButton}
                aria-label="Close user form"
                onClick={closeUserModal}
              >
                <X size={22} />
              </button>
            </div>
            <form onSubmit={handleUserSave}>
              <div className={styles.modalForm}>
                <FormField
                  label="Full Name"
                  type="text"
                  required
                  maxLength={120}
                  {...bindField(userForm, setUserForm, "name")}
                />
                <FormField
                  label="Email Address"
                  type="email"
                  required
                  maxLength={190}
                  {...bindField(userForm, setUserForm, "email")}
                />
                <FormField label="Account Role">
                  <select
                    disabled={!!editingUser}
                    {...bindField(userForm, setUserForm, "role")}
                  >
                    <option value="student">Student</option>
                    <option value="faculty">Faculty</option>
                  </select>
                </FormField>
                {!editingUser && (
                  <>
                    <FormField
                      label="Initial Password"
                      type="password"
                      autoComplete="new-password"
                      required
                      minLength={12}
                      maxLength={128}
                      placeholder="At least 12 characters"
                      {...bindField(userForm, setUserForm, "password")}
                    />
                    {userForm.role === "student" ? (
                      <>
                        <FormField
                          label="Student ID"
                          required
                          maxLength={20}
                          placeholder="e.g. ST016"
                          {...bindField(userForm, setUserForm, "student_id")}
                        />
                        <FormField
                          label="Roll Number"
                          required
                          maxLength={20}
                          {...bindField(userForm, setUserForm, "roll_number")}
                        />
                        <FormField label="Academic Class">
                          <select
                            required
                            {...bindField(userForm, setUserForm, "class_id")}
                          >
                            <option value="">Select class</option>
                            {classes.map((item) => (
                              <option
                                key={item.class_id}
                                value={String(item.class_id)}
                              >
                                {item.course_code} – Semester {item.semester} –
                                Division {item.division} ({item.academic_year})
                              </option>
                            ))}
                          </select>
                        </FormField>
                      </>
                    ) : (
                      <>
                        <FormField
                          label="Employee Code (optional)"
                          maxLength={30}
                          {...bindField(userForm, setUserForm, "employee_code")}
                        />
                        <FormField
                          label="Department (optional)"
                          maxLength={120}
                          {...bindField(userForm, setUserForm, "department")}
                        />
                      </>
                    )}
                  </>
                )}
              </div>
              {formError && (
                <p
                  role="alert"
                  className={styles.messageBox + " " + styles.errorMessage}
                >
                  {formError}
                </p>
              )}
              <p className={styles.helpText}>
                {editingUser
                  ? "Account roles and academic identifiers cannot be changed here."
                  : "The password is stored as a secure hash. Share the initial password privately."}
              </p>
              <div className={styles.modalActions}>
                <button
                  type="button"
                  disabled={busy}
                  className={styles.secondaryButton}
                  onClick={closeUserModal}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className={styles.primaryButton}
                >
                  <Save size={17} />
                  {busy
                    ? "Saving…"
                    : editingUser
                      ? "Save Changes"
                      : "Create User"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
