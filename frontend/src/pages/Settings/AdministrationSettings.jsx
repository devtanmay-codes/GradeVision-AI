import React, { useState } from "react";
import { Info } from "lucide-react";

import {
  FormField,
  SectionHeader,
  InfoBox,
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
  const [academicSettings, setAcademicSettings] = useState({
    academicYear: "2026-2027",
    semester: "1",
    minimumAttendance: "75",
    passingMarks: "40",
  });

  const [systemSettings, setSystemSettings] = useState({
    institutionName: "",
    applicationName: "GradeVision AI",
    maintenanceMode: false,
    allowRegistration: false,
  });

  if (!isAdmin) return null;

  return (
    <>
      {/* ACADEMIC SETTINGS */}

      {activeTab === "academic" && (
        <div className={styles.contentCard}>
          <SectionHeader
            title="Academic Settings"
            description="Configure academic rules and institutional requirements."
          />

          <form
            onSubmit={(e) =>
              previewSave(e, "Academic settings updated in this preview.")
            }
          >
            <div className={styles.formGrid}>
              <FormField
                label="Academic Year"
                type="text"
                required
                placeholder="2026-2027"
                {...bindField(
                  academicSettings,
                  setAcademicSettings,
                  "academicYear",
                )}
              />

              <FormField label="Current Semester">
                <select
                  {...bindField(
                    academicSettings,
                    setAcademicSettings,
                    "semester",
                  )}
                >
                  {Array.from({ length: 8 }, (_, index) => (
                    <option key={index + 1} value={index + 1}>
                      Semester {index + 1}
                    </option>
                  ))}
                </select>
              </FormField>

              {[
                ["minimumAttendance", "Minimum Attendance (%)"],
                ["passingMarks", "Passing Marks (%)"],
              ].map(([key, label]) => (
                <FormField
                  key={key}
                  label={label}
                  type="number"
                  min="0"
                  max="100"
                  required
                  {...bindField(academicSettings, setAcademicSettings, key)}
                />
              ))}
            </div>

            <InfoBox icon={Info} size={21} title="Academic Configuration">
              These values will be connected to academic analysis and
              performance evaluation during backend development.
            </InfoBox>

            <SaveButton type="submit">Save Academic Settings</SaveButton>
          </form>
        </div>
      )}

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
