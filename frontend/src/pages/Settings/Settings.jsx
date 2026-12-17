import React, { useState } from "react";

import {
  UserRound,
  ShieldCheck,
  Bell,
  Users,
  KeyRound,
  GraduationCap,
  History,
  Settings as SettingsIcon,
  X,
  CheckCircle2,
  Info,
} from "lucide-react";

import AccountSettings from "./AccountSettings";
import UserManagement from "./UserManagement";
import FacultyPermissions from "./FacultyPermissions";
import AdministrationSettings from "./AdministrationSettings";
import ActivityLogs from "./ActivityLogs";

import styles from "./Settings.module.css";

// --------------------------------------------------
// SAMPLE USERS
// --------------------------------------------------

const initialUsers = [
  [1, "Administrator", "admin@gradevision.ai", "admin"],
  [2, "Faculty Member 1", "faculty@gradevision.ai", "faculty"],
  [3, "Faculty Member 2", "faculty2@gradevision.ai", "faculty"],
  [4, "Student 1", "student1@gradevision.ai", "student"],
  [5, "Student 2", "student2@gradevision.ai", "student"],
].map(([id, name, email, role]) => ({
  id,
  name,
  email,
  role,
  active: true,
}));

// --------------------------------------------------
// SETTINGS NAVIGATION
// --------------------------------------------------

const settingsTabs = [
  ["profile", "My Profile", UserRound],
  ["security", "Account Security", ShieldCheck],
  ["notifications", "Notifications", Bell],
  ["users", "User Management", Users, true],
  ["permissions", "Faculty Permissions", KeyRound, true],
  ["academic", "Academic Settings", GraduationCap, true],
  ["activity", "Activity Logs", History, true],
  ["system", "System Settings", SettingsIcon, true],
];

// --------------------------------------------------
// UPDATE INDIVIDUAL STATE FIELD
// --------------------------------------------------

function updateField(setter, key, value) {
  setter((previous) => ({
    ...previous,
    [key]: value,
  }));
}

// --------------------------------------------------
// REUSABLE CONTROLLED INPUT PROPERTIES
// --------------------------------------------------

function bindField(state, setter, key) {
  return {
    value: state[key],
    onChange: (e) => updateField(setter, key, e.target.value),
  };
}

// --------------------------------------------------
// SETTINGS PAGE
// --------------------------------------------------

export default function Settings({ user }) {
  const role = user?.role || "student";
  const isAdmin = role === "admin";

  // --------------------------------------------------
  // PAGE STATES
  // --------------------------------------------------

  const [activeTab, setActiveTab] = useState("profile");
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("success");

  // --------------------------------------------------
  // SHARED USER STATE
  // --------------------------------------------------

  const [users, setUsers] = useState(initialUsers);

  // --------------------------------------------------
  // SHARED FACULTY PERMISSIONS STATE
  // --------------------------------------------------

  const [facultyPermissions, setFacultyPermissions] = useState({
    2: ["create_students", "manage_attendance", "manage_marks", "view_reports"],
    3: ["view_reports", "manage_practice"],
  });

  // --------------------------------------------------
  // ROLE-BASED TAB VISIBILITY
  // --------------------------------------------------

  const visibleTabs = settingsTabs.filter(
    ([, , , adminOnly]) => !adminOnly || isAdmin,
  );

  const MessageIcon = messageType === "error" ? Info : CheckCircle2;

  // --------------------------------------------------
  // INFORMATION MESSAGES
  // --------------------------------------------------

  function showMessage(text, type = "success") {
    setMessage(text);
    setMessageType(type);
  }

  function previewSave(e, text) {
    e.preventDefault();
    showMessage(text);
  }

  // --------------------------------------------------
  // CHANGE SETTINGS TAB
  // --------------------------------------------------

  function changeTab(id) {
    setActiveTab(id);
    setMessage("");
  }

  // --------------------------------------------------
  // PAGE CONTENT
  // --------------------------------------------------

  return (
    <div className={styles.settings}>
      {/* PAGE HEADING */}

      <div className={styles.pageHeading}>
        <div>
          <h2>Settings & Preferences</h2>

          <p>Manage your account and system preferences.</p>
        </div>

        <div className={styles.headingIcon}>
          <SettingsIcon size={23} />
        </div>
      </div>

      {/* INFORMATION MESSAGE */}

      {message && (
        <div
          className={`${styles.messageBox} ${
            messageType === "error"
              ? styles.errorMessage
              : styles.successMessage
          }`}
          role="status"
        >
          <div>
            <MessageIcon size={19} />
            <span>{message}</span>
          </div>

          <button
            type="button"
            aria-label="Close message"
            onClick={() => setMessage("")}
          >
            <X size={18} />
          </button>
        </div>
      )}

      <div className={styles.settingsLayout}>
        {/* SETTINGS NAVIGATION */}

        <div className={styles.settingsMenu}>
          <p className={styles.menuTitle}>ACCOUNT SETTINGS</p>

          {visibleTabs.map(([id, title, Icon]) => (
            <button
              type="button"
              key={id}
              className={`${styles.menuItem} ${
                activeTab === id ? styles.active : ""
              }`}
              onClick={() => changeTab(id)}
            >
              <Icon size={18} />
              {title}
            </button>
          ))}
        </div>

        {/* SETTINGS CONTENT */}

        <div className={styles.settingsContent}>
          {/* PROFILE, SECURITY AND NOTIFICATIONS */}

          <AccountSettings
            user={user}
            role={role}
            activeTab={activeTab}
            showMessage={showMessage}
            previewSave={previewSave}
            bindField={bindField}
            updateField={updateField}
          />

          {/* USER MANAGEMENT */}

          <UserManagement
            activeTab={activeTab}
            isAdmin={isAdmin}
            users={users}
            setUsers={setUsers}
            setFacultyPermissions={setFacultyPermissions}
            showMessage={showMessage}
            bindField={bindField}
          />

          {/* FACULTY PERMISSIONS */}

          <FacultyPermissions
            activeTab={activeTab}
            isAdmin={isAdmin}
            users={users}
            facultyPermissions={facultyPermissions}
            setFacultyPermissions={setFacultyPermissions}
            showMessage={showMessage}
          />

          {/* ACADEMIC AND SYSTEM SETTINGS */}

          <AdministrationSettings
            activeTab={activeTab}
            isAdmin={isAdmin}
            previewSave={previewSave}
            bindField={bindField}
            updateField={updateField}
          />

          {/* ACTIVITY LOGS */}

          <ActivityLogs activeTab={activeTab} isAdmin={isAdmin} />
        </div>
      </div>

      {/* SAMPLE DATA DISCLAIMER */}

      <p className={styles.demoNote}>
        Settings are currently running in frontend demonstration mode. Changes
        are not saved to the database.
      </p>
    </div>
  );
}
