import styles from "./Dashboard.module.css";

const roleInformation = {
  admin: [
    "College Overview",
    "Monitor overall academic activities and student performance across the college.",
  ],

  faculty: [
    "My Assigned Classes",
    "Monitor your assigned students and their academic progress.",
  ],

  student: [
    "My Academic Journey",
    "Track your academic progress and explore ways to improve your performance.",
  ],
};

export default function RoleInfo({ role }) {
  const [roleTitle, roleDescription] =
    roleInformation[role] || roleInformation.student;

  return (
    <div className={styles.roleInfo}>
      <h3>{roleTitle}</h3>
      <p>{roleDescription}</p>
    </div>
  );
}
