import { Save } from "lucide-react";
import styles from "./Settings.module.css";

// --------------------------------------------------
// REUSABLE FORM FIELD
// --------------------------------------------------

export function FormField({ label, children, ...props }) {
  return (
    <div className={styles.formGroup}>
      <label>{label}</label>
      {children || <input {...props} />}
    </div>
  );
}

// --------------------------------------------------
// REUSABLE SECTION HEADER
// --------------------------------------------------

export function SectionHeader({ title, description }) {
  return (
    <div className={styles.sectionHeader}>
      <h3>{title}</h3>
      <p>{description}</p>
    </div>
  );
}

// --------------------------------------------------
// REUSABLE INFORMATION BOX
// --------------------------------------------------

export function InfoBox({ icon: Icon, size = 23, title, children }) {
  return (
    <div className={styles.infoBox}>
      <Icon size={size} />

      <div>
        <h4>{title}</h4>
        <p>{children}</p>
      </div>
    </div>
  );
}

// --------------------------------------------------
// REUSABLE TOGGLE
// --------------------------------------------------

export function Toggle({ checked, onChange, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className={`${styles.toggle} ${checked ? styles.toggleActive : ""}`}
      onClick={() => onChange(!checked)}
    >
      <span />
    </button>
  );
}

// --------------------------------------------------
// REUSABLE SETTING ROW
// --------------------------------------------------

export function SettingRow({ title, description, checked, onChange }) {
  return (
    <div className={styles.settingRow}>
      <div>
        <h4>{title}</h4>
        <p>{description}</p>
      </div>

      <Toggle label={title} checked={checked} onChange={onChange} />
    </div>
  );
}

// --------------------------------------------------
// REUSABLE SAVE BUTTON
// --------------------------------------------------

export function SaveButton({
  children,
  onClick,
  icon: Icon = Save,
  type = "button",
}) {
  return (
    <div className={styles.formActions}>
      <button type={type} className={styles.primaryButton} onClick={onClick}>
        <Icon size={17} />
        {children}
      </button>
    </div>
  );
}
