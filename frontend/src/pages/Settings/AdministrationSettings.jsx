import React, { useState } from "react";

import {
  FormField,
  SectionHeader,
  SettingRow,
  SaveButton,
} from "./SettingsComponents";

import styles from "./Settings.module.css";

// --------------------------------------------------
// SYSTEM OPTIONS
// --------------------------------------------------

const systemOptions = [
  [
    "maintenanceMode",
    "Maintenance Mode",
    "Temporarily restrict normal application access.",
  ],
  [
    "allowRegistration",
    "Allow Public Registration",
    "Allow new users to request account registration.",
  ],
];

// --------------------------------------------------
// ADMINISTRATION SETTINGS
// --------------------------------------------------

export default function AdministrationSettings({
  activeTab,
  isAdmin,
  previewSave,
  bindField,
  updateField,
}) {
  const [systemSettings, setSystemSettings] = useState({
    institutionName: "",
    applicationName: "GradeVision AI",
    maintenanceMode: false,
    allowRegistration: false,
  });

  if (!isAdmin) return null;

  return (
    <>
      {/* SYSTEM SETTINGS */}

      {activeTab === "system" && (
        <div className={styles.contentCard}>
          <SectionHeader
            title="System Settings"
            description="Manage application and institution configurations."
          />

          <form
            onSubmit={(e) =>
              previewSave(
                e,
                "System settings updated in this preview. Application behavior has not changed.",
              )
            }
          >
            <div className={styles.formGrid}>
              <FormField
                label="Institution Name"
                type="text"
                placeholder="Enter college name"
                required
                {...bindField(
                  systemSettings,
                  setSystemSettings,
                  "institutionName",
                )}
              />

              <FormField
                label="Application Name"
                type="text"
                required
                {...bindField(
                  systemSettings,
                  setSystemSettings,
                  "applicationName",
                )}
              />
            </div>

            {systemOptions.map(([id, title, description]) => (
              <SettingRow
                key={id}
                title={title}
                description={description}
                checked={systemSettings[id]}
                onChange={(value) => updateField(setSystemSettings, id, value)}
              />
            ))}

            <SaveButton type="submit">Save System Settings</SaveButton>
          </form>
        </div>
      )}
    </>
  );
}
