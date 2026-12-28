import React, { useState } from "react";

import {
  UserRound,
  ShieldCheck,
  Bell,
  Users,
  KeyRound,
  GraduationCap,
  ClipboardList,
  History,
  Settings as SettingsIcon,
  X,
  CheckCircle2,
  Info,
} from "lucide-react";

import AccountSettings from "./AccountSettings";
import UserManagement from "./UserManagement";
import FacultyPermissions, { FacultyAccessSummary } from "./FacultyPermissions";
import AdministrationSettings from "./AdministrationSettings";
import AcademicSettings from "./AcademicSettings";
import StudySurveys from "./StudySurveys";
import ActivityLogs from "./ActivityLogs";

import styles from "./Settings.module.css";

// --------------------------------------------------
// SETTINGS NAVIGATION
// --------------------------------------------------

const settingsTabs = [
  ["profile", "My Profile", UserRound],
  ["security", "Account Security", ShieldCheck],
  ["notifications", "Notifications", Bell],
  ["users", "User Management", Users, true],
  ["permissions", "Faculty Permissions", KeyRound, true],
  ["my-access", "My Access", KeyRound, "faculty"],
  ["academic", "Academic Settings", GraduationCap, true],
  ["surveys", "Study Surveys", ClipboardList],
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
  // ROLE-BASED TAB VISIBILITY
  // --------------------------------------------------

  const visibleTabs = settingsTabs.filter(([, , , restriction]) =>
    restriction === "faculty" ? role === "faculty" : !restriction || isAdmin,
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

          {/* USER MANAGEMENT - connected to the database */}
          {isAdmin && activeTab === "users" && (
            <UserManagement
              isAdmin={isAdmin}
              showMessage={showMessage}
              bindField={bindField}
            />
          )}

          {/* Live faculty access management */}
          {isAdmin && activeTab === "permissions" && (
            <FacultyPermissions showMessage={showMessage} />
          )}

          {role === "faculty" && activeTab === "my-access" && (
            <FacultyAccessSummary />
          )}

          {isAdmin && activeTab === "academic" && <AcademicSettings />}
          {activeTab === "surveys" && <StudySurveys role={role} />}

          {/* SYSTEM SETTINGS */}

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
        User Management, Faculty Access, Academic Settings and Study Surveys are
        connected to MySQL. Profile, security, notifications, activity logs and
        system settings remain in preview mode.
      </p>
    </div>
  );
}
