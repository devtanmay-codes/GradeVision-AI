import React, { useState } from "react";

import { Search, Plus, Pencil, UserX, UserCheck, X, Save } from "lucide-react";

import { FormField, SectionHeader } from "./SettingsComponents";

import styles from "./Settings.module.css";

const emptyUserForm = {
  name: "",
  email: "",
  role: "student",
};

// --------------------------------------------------
// USER MANAGEMENT
// --------------------------------------------------

export default function UserManagement({
  activeTab,
  isAdmin,
  users,
  setUsers,
  setFacultyPermissions,
  showMessage,
  bindField,
}) {
  const [userSearch, setUserSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [showUserModal, setShowUserModal] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [userForm, setUserForm] = useState(emptyUserForm);

  // --------------------------------------------------
  // SEARCH AND FILTER USERS
  // --------------------------------------------------

  const searchText = userSearch.toLowerCase().trim();

  const filteredUsers = users.filter(
    (item) =>
      (item.name.toLowerCase().includes(searchText) ||
        item.email.toLowerCase().includes(searchText)) &&
      (roleFilter === "all" || item.role === roleFilter),
  );

  // --------------------------------------------------
  // CREATE AND EDIT USER MODAL
  // --------------------------------------------------

  function openUserModal(item = null) {
    if (!isAdmin || item?.role === "admin") return;

    setEditingUser(item);

    setUserForm(
      item
        ? {
            name: item.name,
            email: item.email,
            role: item.role,
          }
        : emptyUserForm,
    );

    setShowUserModal(true);
  }

  function closeUserModal() {
    setShowUserModal(false);
  }

  // --------------------------------------------------
  // SAVE SAMPLE USER
  // --------------------------------------------------

  function handleUserSave(e) {
    e.preventDefault();

    if (!isAdmin) return;

    const name = userForm.name.trim();
    const email = userForm.email.trim().toLowerCase();
    const accountRole = userForm.role;

    if (!name || !email) {
      return showMessage("Please enter all required fields.", "error");
    }

    if (!["student", "faculty"].includes(accountRole)) {
      return showMessage("Invalid account role.", "error");
    }

    const duplicate = users.some(
      (item) =>
        item.email.toLowerCase() === email && item.id !== editingUser?.id,
    );

    if (duplicate) {
      return showMessage("An account with this email already exists.", "error");
    }

    const accountData = {
      name,
      email,
      role: accountRole,
    };

    if (editingUser) {
      setUsers((previous) =>
        previous.map((item) =>
          item.id === editingUser.id ? { ...item, ...accountData } : item,
        ),
      );

      // Remove old permissions when the account role changes.

      if (editingUser.role !== accountRole) {
        setFacultyPermissions((previous) => {
          const updated = { ...previous };

          delete updated[editingUser.id];

          return updated;
        });
      }

      showMessage("Sample user updated successfully.");
    } else {
      setUsers((previous) => [
        ...previous,
        {
          id: Date.now(),
          ...accountData,
          active: true,
        },
      ]);

      showMessage("Sample user added. No real login account has been created.");
    }

    closeUserModal();
  }

  // --------------------------------------------------
  // ACTIVATE OR DEACTIVATE USER
  // --------------------------------------------------

  function toggleUserStatus(item) {
    if (!isAdmin || item.role === "admin") return;

    const action = item.active ? "deactivate" : "activate";

    if (!window.confirm(`Are you sure you want to ${action} ${item.name}?`)) {
      return;
    }

    setUsers((previous) =>
      previous.map((account) =>
        account.id === item.id
          ? { ...account, active: !account.active }
          : account,
      ),
    );

    showMessage(`Sample account ${action}d successfully.`);
  }

  if (!isAdmin) return null;

  return (
    <>
      {/* USER MANAGEMENT SECTION */}

      {activeTab === "users" && (
        <div className={styles.contentCard}>
          <SectionHeader
            title="User Management"
            description="Create, edit and manage user accounts."
          />

          {/* USER STATISTICS */}

          <div className={styles.userStats}>
            {[
              ["Total Users", users.length],
              [
                "Faculty",
                users.filter((item) => item.role === "faculty").length,
              ],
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

          {/* SEARCH, FILTER AND ADD USER */}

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
              onClick={() => openUserModal()}
            >
              <Plus size={17} />
              Add User
            </button>
          </div>

          {/* USERS TABLE */}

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
                            {item.name[0].toUpperCase()}
                          </div>

                          <div>
                            <h4>{item.name}</h4>
                            <span>{item.email}</span>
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
                                className={styles.editButton}
                                title="Edit User"
                                aria-label={`Edit ${item.name}`}
                                onClick={() => openUserModal(item)}
                              >
                                <Pencil size={16} />
                              </button>

                              <button
                                type="button"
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

          {/* EMPTY STATE */}

          {filteredUsers.length === 0 && (
            <div className={styles.emptyState}>No matching users found.</div>
          )}

          <p className={styles.helpText}>
            Showing {filteredUsers.length} of {users.length} sample users.
          </p>
        </div>
      )}

      {/* CREATE / EDIT USER MODAL */}

      {showUserModal && (
        <div className={styles.modalOverlay} onClick={closeUserModal}>
          <div
            className={styles.modal}
            role="dialog"
            aria-modal="true"
            aria-labelledby="user-modal-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.modalHeader}>
              <div>
                <h3 id="user-modal-title">
                  {editingUser ? "Edit User" : "Create New User"}
                </h3>

                <p>Manage sample user account information.</p>
              </div>

              <button
                type="button"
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
                  placeholder="Enter full name"
                  {...bindField(userForm, setUserForm, "name")}
                />

                <FormField
                  label="Email Address"
                  type="email"
                  required
                  placeholder="Enter email address"
                  {...bindField(userForm, setUserForm, "email")}
                />

                <FormField label="Account Role">
                  <select {...bindField(userForm, setUserForm, "role")}>
                    <option value="student">Student</option>
                    <option value="faculty">Faculty</option>
                  </select>
                </FormField>
              </div>

              <p className={styles.helpText}>
                This form only manages preview accounts. Real account creation
                and password setup require backend integration.
              </p>

              <div className={styles.modalActions}>
                <button
                  type="button"
                  className={styles.secondaryButton}
                  onClick={closeUserModal}
                >
                  Cancel
                </button>

                <button type="submit" className={styles.primaryButton}>
                  <Save size={17} />

                  {editingUser ? "Save Changes" : "Create User"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
