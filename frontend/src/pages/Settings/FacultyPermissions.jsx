import React, { useState } from "react";
import { KeyRound } from "lucide-react";

import {
  FormField,
  SectionHeader,
  InfoBox,
  SettingRow,
  SaveButton,
} from "./SettingsComponents";

import styles from "./Settings.module.css";

// --------------------------------------------------
// FACULTY PERMISSIONS
// --------------------------------------------------

const permissionList = [
  [
    "create_students",
    "Create Student Accounts",
    "Allow faculty to register new students.",
  ],
  [
    "create_faculty",
    "Create Faculty Accounts",
    "Allow faculty to register other faculty members.",
  ],
  [
    "edit_students",
    "Edit Student Records",
    "Allow editing of authorized student records.",
  ],
  [
    "edit_faculty",
    "Edit Faculty Accounts",
    "Allow editing of authorized faculty accounts.",
  ],
  [
    "deactivate_users",
    "Deactivate Accounts",
    "Allow deactivation of authorized accounts.",
  ],
  [
    "manage_attendance",
    "Manage Attendance",
    "Allow updating student attendance records.",
  ],
  [
    "manage_marks",
    "Manage Academic Marks",
    "Allow updating student examination marks.",
  ],
  [
    "manage_practice",
    "Manage Practice Tests",
    "Allow creating and assigning practice tests.",
  ],
  [
    "view_reports",
    "View Reports",
    "Allow viewing authorized academic reports.",
  ],
  [
    "generate_reports",
    "Generate Reports",
    "Allow generating academic reports.",
  ],
  [
    "download_reports",
    "Download Reports",
    "Allow downloading authorized reports.",
  ],
  [
    "import_data",
    "Import Student Data",
    "Allow importing authorized student records.",
  ],
  [
    "manage_academics",
    "Manage Academic Settings",
    "Allow managing academic configurations.",
  ],
  [
    "view_activity",
    "View Activity Logs",
    "Allow viewing authorized activity records.",
  ],
];

// --------------------------------------------------
// FACULTY PERMISSIONS COMPONENT
// --------------------------------------------------

export default function FacultyPermissions({
  activeTab,
  isAdmin,
  users,
  facultyPermissions,
  setFacultyPermissions,
  showMessage,
}) {
  const [selectedFaculty, setSelectedFaculty] = useState("2");

  // --------------------------------------------------
  // ACTIVE FACULTY MEMBERS
  // --------------------------------------------------

  const facultyMembers = users.filter(
    (item) => item.role === "faculty" && item.active,
  );

  const currentFaculty =
    facultyMembers.find((item) => String(item.id) === selectedFaculty) ||
    facultyMembers[0];

  const currentPermissions = facultyPermissions[currentFaculty?.id] || [];

  // --------------------------------------------------
  // TOGGLE PERMISSION
  // --------------------------------------------------

  function togglePermission(permissionId) {
    if (!isAdmin || !currentFaculty) return;

    const facultyId = currentFaculty.id;

    setFacultyPermissions((previous) => {
      const existing = previous[facultyId] || [];

      return {
        ...previous,
        [facultyId]: existing.includes(permissionId)
          ? existing.filter((item) => item !== permissionId)
          : [...existing, permissionId],
      };
    });
  }

  // --------------------------------------------------
  // SAVE PERMISSIONS
  // --------------------------------------------------

  function savePermissions() {
    if (!isAdmin || !currentFaculty) return;

    showMessage(
      `Preview permissions updated for ${currentFaculty.name}. Backend enforcement is pending.`,
    );
  }

  if (!isAdmin || activeTab !== "permissions") {
    return null;
  }

  return (
    <div className={styles.contentCard}>
      <SectionHeader
        title="Faculty Permissions"
        description="Manage access permissions individually for each faculty member."
      />

      <InfoBox icon={KeyRound} size={24} title="Individual Access Control">
        Permissions can be granted or revoked independently for each faculty
        member. Faculty cannot modify their own permissions.
      </InfoBox>

      {/* SELECT FACULTY MEMBER */}

      <FormField label="Select Faculty Member">
        <select
          value={currentFaculty?.id || ""}
          onChange={(e) => setSelectedFaculty(e.target.value)}
          disabled={facultyMembers.length === 0}
        >
          {facultyMembers.length === 0 && (
            <option value="">No active faculty members</option>
          )}

          {facultyMembers.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name} - {item.email}
            </option>
          ))}
        </select>
      </FormField>

      {currentFaculty && (
        <>
          {/* PERMISSION SUMMARY */}

          <div className={styles.permissionSummary}>
            <div>
              <h4>{currentFaculty.name}</h4>
              <p>{currentFaculty.email}</p>
            </div>

            <span>
              {currentPermissions.length} of {permissionList.length} enabled
            </span>
          </div>

          {/* PERMISSION LIST */}

          <div className={styles.permissionList}>
            {permissionList.map(([id, title, description]) => (
              <SettingRow
                key={id}
                title={title}
                description={description}
                checked={currentPermissions.includes(id)}
                onChange={() => togglePermission(id)}
              />
            ))}
          </div>

          <SaveButton onClick={savePermissions}>Save Permissions</SaveButton>
        </>
      )}
    </div>
  );
}
