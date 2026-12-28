import { useEffect, useState } from "react";
import { Info, RefreshCw, Save } from "lucide-react";
import { SectionHeader, InfoBox } from "./SettingsComponents";
import { liveSettingsRequest } from "./liveSettingsApi";
import styles from "./Settings.module.css";

const endpoint = "/api/admin/academic-settings";

const formFrom = (settings) => ({
  academic_year: settings.academic_year,
  current_semester: String(settings.current_semester),
  minimum_attendance: String(settings.minimum_attendance),
  risk_marks_threshold: String(settings.risk_marks_threshold),
});

export default function AcademicSettings() {
  const [saved, setSaved] = useState(null);
  const [form, setForm] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [reload, setReload] = useState(0);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setSaved(null);
    setForm(null);
    setError("");
    setMessage("");
    liveSettingsRequest(endpoint, { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) {
          setSaved(data.settings);
          setForm(formFrom(data.settings));
        }
      })
      .catch((err) => {
        if (!controller.signal.aborted) setError(err.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [reload]);

  const dirty =
    saved && form && JSON.stringify(form) !== JSON.stringify(formFrom(saved));
  const change = (key) => (event) =>
    setForm((previous) => ({ ...previous, [key]: event.target.value }));
  function refresh() {
    if (dirty && !window.confirm("Discard unsaved academic settings?")) return;
    setReload((n) => n + 1);
  }
  async function save(event) {
    event.preventDefault();
    if (saving || !saved || !form) return;
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const data = await liveSettingsRequest(endpoint, {
        method: "PUT",
        body: {
          academic_year: form.academic_year.trim(),
          current_semester: Number(form.current_semester),
          minimum_attendance: Number(form.minimum_attendance),
          risk_marks_threshold: Number(form.risk_marks_threshold),
          revision: saved.revision,
        },
      });
      setSaved(data.settings);
      setForm(formFrom(data.settings));
      setMessage(
        "Academic settings saved to MySQL. Reopen or refresh dashboard and Performance to apply the new rules.",
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className={styles.contentCard}>
      <SectionHeader
        title="Academic Settings"
        description="Configure the default academic term and warning thresholds."
      />
      <div className={styles.liveSettingsToolbar}>
        <span>
          {loading
            ? "Loading settings…"
            : dirty
              ? "Unsaved changes"
              : saved
                ? "Current academic policy"
                : "Settings unavailable"}
        </span>
        <button
          type="button"
          className={styles.secondaryButton}
          disabled={saving || loading}
          onClick={refresh}
        >
          <RefreshCw size={15} /> Refresh
        </button>
      </div>
      {error && (
        <p role="alert" className={styles.liveSettingsError}>
          {error}
        </p>
      )}
      {message && (
        <p role="status" className={styles.liveSettingsSuccess}>
          {message}
        </p>
      )}
      {form && (
        <form onSubmit={save}>
          <fieldset
            className={styles.accessFieldset}
            disabled={saving || loading}
          >
            <div className={styles.formGrid}>
              <label className={styles.liveField}>
                Preferred Academic Year
                <input
                  required
                  pattern="[0-9]{4}-[0-9]{4}"
                  placeholder="2026-2027"
                  value={form.academic_year}
                  onChange={change("academic_year")}
                />
              </label>
              <label className={styles.liveField}>
                Preferred Semester
                <select
                  value={form.current_semester}
                  onChange={change("current_semester")}
                >
                  {Array.from({ length: 8 }, (_, i) => (
                    <option key={i + 1} value={i + 1}>
                      Semester {i + 1}
                    </option>
                  ))}
                </select>
              </label>
              <label className={styles.liveField}>
                Minimum Attendance (%)
                <input
                  required
                  type="number"
                  min="50"
                  max="100"
                  step="0.01"
                  value={form.minimum_attendance}
                  onChange={change("minimum_attendance")}
                />
              </label>
              <label className={styles.liveField}>
                Marks Warning Threshold (%)
                <input
                  required
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  value={form.risk_marks_threshold}
                  onChange={change("risk_marks_threshold")}
                />
              </label>
            </div>
            <InfoBox icon={Info} title="How these rules are applied">
              The preferred term is selected where accessible; it does not
              create or move enrollments. Attendance below the minimum is
              flagged (below 50% remains Critical). The marks threshold is an
              academic warning rule, not an official passing grade.
            </InfoBox>
            <div className={styles.formActions}>
              <button
                type="submit"
                className={styles.primaryButton}
                disabled={!dirty || saving}
              >
                <Save size={17} />{" "}
                {saving ? "Saving…" : "Save Academic Settings"}
              </button>
            </div>
          </fieldset>
        </form>
      )}
    </div>
  );
}
