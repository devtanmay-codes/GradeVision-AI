import React from "react";
import { History, Clock } from "lucide-react";

import { SectionHeader } from "./SettingsComponents";

import styles from "./Settings.module.css";

// --------------------------------------------------
// SAMPLE ACTIVITY LOGS
// --------------------------------------------------

const activityLogs = [
  [
    1,
    "Administrator signed in",
    "Administrator",
    "09 Dec 2026",
    "10:30 AM",
    "Login",
  ],
  [
    2,
    "New faculty account created",
    "Administrator",
    "08 Dec 2026",
    "04:15 PM",
    "User Management",
  ],
  [
    3,
    "Faculty permissions updated",
    "Administrator",
    "08 Dec 2026",
    "03:45 PM",
    "Permissions",
  ],
  [
    4,
    "Academic report generated",
    "Faculty Member 1",
    "08 Dec 2026",
    "02:20 PM",
    "Reports",
  ],
];

// --------------------------------------------------
// ACTIVITY LOGS COMPONENT
// --------------------------------------------------

export default function ActivityLogs({ activeTab, isAdmin }) {
  if (!isAdmin || activeTab !== "activity") {
    return null;
  }

  return (
    <div className={styles.contentCard}>
      <SectionHeader
        title="System Activity Logs"
        description="Monitor administrative and user activities."
      />

      <div className={styles.activityList}>
        {activityLogs.map(([id, action, name, date, time, type]) => (
          <div className={styles.activityItem} key={id}>
            <div className={styles.activityIcon}>
              <History size={21} />
            </div>

            <div className={styles.activityContent}>
              <h4>{action}</h4>

              <p>Performed by {name}</p>

              <span>
                <Clock size={13} />
                {date} • {time}
              </span>
            </div>

            <span className={styles.roleBadge}>{type}</span>
          </div>
        ))}
      </div>

      <p className={styles.helpText}>
        These are sample activity records. Actual logs will be recorded by
        Flask.
      </p>
    </div>
  );
}
