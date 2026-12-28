import { ArrowRight } from "lucide-react";
import styles from "./Dashboard.module.css";

const roleInformation = {
  admin: [
    "Academic Records & AI Predictions",
    "Review academic records across the college or generate live performance predictions.",
  ],
  faculty: [
    "Academic Records & AI Predictions",
    "Review your assigned student-subject records and live performance predictions.",
  ],
  student: [
    "My Academic Progress",
    "View your academic records and AI performance predictions.",
  ],
};

export default function RoleInfo({ role, onNavigate }) {
  const [roleTitle, roleDescription] =
    roleInformation[role] || roleInformation.student;
  return (
    <div className={`${styles.roleInfo} ${styles.roleAction}`}>
      <div>
        <h3>{roleTitle}</h3>
        <p>{roleDescription}</p>
      </div>
      <button
        type="button"
        className={styles.dashboardButton}
        onClick={() => onNavigate?.("Performance")}
      >
        Open Performance <ArrowRight size={15} />
      </button>
    </div>
  );
}
