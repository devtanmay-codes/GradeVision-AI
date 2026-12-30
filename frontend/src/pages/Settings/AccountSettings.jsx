import React, { useState } from "react";
import { ShieldCheck, Eye, EyeOff } from "lucide-react";

import {
  FormField,
  SectionHeader,
  InfoBox,
  SettingRow,
  SaveButton,
} from "./SettingsComponents";

import styles from "./Settings.module.css";

// --------------------------------------------------
// NOTIFICATION OPTIONS
// --------------------------------------------------

const notificationOptions = [
  ["academic", "Academic Updates", "Marks, attendance and academic changes."],
  ["practice", "Academic Task Reminders", "Upcoming and pending assignments."],
  [
    "predictions",
    "AI Prediction Updates",
    "New predictions and performance insights.",
  ],
  [
    "reports",
    "Report Notifications",
    "Updates about available academic reports.",
  ],
  [
    "system",
    "General System Notifications",
    "Application announcements and updates.",
  ],
];

const emptyPasswords = {
  current: "",
  newPassword: "",
  confirm: "",
};

// --------------------------------------------------
// ACCOUNT SETTINGS
// --------------------------------------------------

export default function AccountSettings({
  user,
  role,
  activeTab,
  showMessage,
  previewSave,
  bindField,
  updateField,
}) {
  const [profile, setProfile] = useState({
    name: user?.name || "",
    email: user?.email || "",
    phone: "",
    department: "",
  });

  const [passwords, setPasswords] = useState(emptyPasswords);
  const [showPassword, setShowPassword] = useState(false);

  const [notifications, setNotifications] = useState({
    academic: true,
    practice: true,
    predictions: true,
    reports: true,
    system: true,
  });

  const PasswordIcon = showPassword ? EyeOff : Eye;

  // --------------------------------------------------
  // PASSWORD VALIDATION
  // --------------------------------------------------

  function handlePasswordChange(e) {
    e.preventDefault();

    const { current, newPassword, confirm } = passwords;

    if (newPassword.length < 8) {
      return showMessage(
        "New password must contain at least 8 characters.",
        "error",
      );
    }

    if (newPassword !== confirm) {
      return showMessage(
        "New password and confirmation do not match.",
        "error",
      );
    }

    if (current === newPassword) {
      return showMessage(
        "New password must be different from your current password.",
        "error",
      );
    }

    showMessage(
      "Password validation passed. Your actual password has not been changed because the backend is not connected.",
    );

    setPasswords(emptyPasswords);
  }

  return (
    <>
      {/* PROFILE SETTINGS */}

      {activeTab === "profile" && (
        <div className={styles.contentCard}>
          <SectionHeader
            title="My Profile"
            description="View and update your personal information."
          />

          <div className={styles.profileSection}>
            <div className={styles.profileAvatar}>
              {profile.name ? profile.name[0].toUpperCase() : "U"}
            </div>

            <div>
              <h3>{profile.name || "User"}</h3>
              <span className={styles.roleBadge}>{role.toUpperCase()}</span>
            </div>
          </div>

          <form
            onSubmit={(e) =>
              previewSave(
                e,
                "Profile updated in this preview. Database integration is pending.",
              )
            }
          >
            <div className={styles.formGrid}>
              {[
                ["name", "Full Name", "text", true],
                ["email", "Email Address", "email", true],
                ["phone", "Phone Number", "tel", false, "Enter phone number"],
                ["department", "Department", "text", false, "Enter department"],
              ].map(([key, label, type, required, placeholder]) => (
                <FormField
                  key={key}
                  label={label}
                  type={type}
                  required={required}
                  placeholder={placeholder}
                  {...bindField(profile, setProfile, key)}
                />
              ))}

              <FormField
                label="Account Role"
                type="text"
                value={role.toUpperCase()}
                disabled
              />
            </div>

            <SaveButton type="submit">Save Changes</SaveButton>
          </form>
        </div>
      )}

      {/* ACCOUNT SECURITY */}

      {activeTab === "security" && (
        <div className={styles.contentCard}>
          <SectionHeader
            title="Account Security"
            description="Manage your password and account security."
          />

          <InfoBox icon={ShieldCheck} title="Keep your account secure">
            Use a strong and unique password for your GradeVision AI account.
          </InfoBox>

          <form onSubmit={handlePasswordChange}>
            <div className={styles.passwordForm}>
              {[
                ["current", "Current Password"],
                ["newPassword", "New Password"],
                ["confirm", "Confirm New Password"],
              ].map(([key, label]) => (
                <FormField key={key} label={label}>
                  <div className={styles.passwordInput}>
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      placeholder={label}
                      autoComplete={
                        key === "current" ? "current-password" : "new-password"
                      }
                      {...bindField(passwords, setPasswords, key)}
                    />

                    <button
                      type="button"
                      aria-label={
                        showPassword ? "Hide passwords" : "Show passwords"
                      }
                      onClick={() => setShowPassword(!showPassword)}
                    >
                      <PasswordIcon size={18} />
                    </button>
                  </div>
                </FormField>
              ))}
            </div>

            <p className={styles.helpText}>
              Password must contain at least 8 characters.
            </p>

            <SaveButton type="submit" icon={ShieldCheck}>
              Change Password
            </SaveButton>
          </form>
        </div>
      )}

      {/* NOTIFICATION SETTINGS */}

      {activeTab === "notifications" && (
        <div className={styles.contentCard}>
          <SectionHeader
            title="Notification Preferences"
            description="Choose which notifications you would like to receive."
          />

          {notificationOptions.map(([id, title, description]) => (
            <SettingRow
              key={id}
              title={title}
              description={description}
              checked={notifications[id]}
              onChange={(value) => updateField(setNotifications, id, value)}
            />
          ))}

          <SaveButton
            onClick={() =>
              showMessage("Notification preferences updated in this preview.")
            }
          >
            Save Preferences
          </SaveButton>
        </div>
      )}
    </>
  );
}
