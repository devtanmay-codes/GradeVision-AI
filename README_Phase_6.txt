GRADEVISION AI - PHASE 6
PERSISTENT ACADEMIC POLICY AND STUDY SURVEYS
==========================================

Prerequisite: Phase 1 through Phase 5 installed and tested.
This incremental patch builds on GradeVisionAI_Project(4).zip plus Phase 5.

INSTALLATION
1. Stop the frontend/backend (Ctrl+C).
2. Back up your project source and the existing gradevision_ai MySQL database.
3. Extract this ZIP into the existing GradeVisionAI_Project folder, merging
   folders and replacing the named files. Keep your .env, venv, node_modules,
   original Excel workbook, existing trained model, and all other files.
4. MySQL Workbench: open the NEW file
       backend/migrations/002_academic_settings.sql
   Use the existing gradevision_ai connection. Execute the entire script
   (lightning bolt). It creates one academic_settings table and seeds one row
   only if it is missing. Rerunning does not overwrite saved preferences.
   On a first run, verify these values:
     settings_id=1
     academic_year=2026-2027
     current_semester=1
     minimum_attendance=75.00
     risk_marks_threshold=50.00
     revision=1
   There should be 15 academic/account tables in total if all previous
   14 tables exist. No existing academic data is modified.
   IMPORTANT: The previously uploaded 001_academic_schema.sql was empty.
   This patch restores its exact original Phase 1 content for future
   clean installations. DO NOT rerun 001 on your already-working database.
   Execute ONLY 002 for this update.
5. From the existing frontend directory run:
       npm run start
6. Open http://127.0.0.1:5173.
No new Python or npm packages, external APIs, API keys, data imports, or
model retraining required.

ADMIN - ACADEMIC SETTINGS
Settings > Academic Settings now loads and saves MySQL policy.
- Preferred academic year and semester: default selection when accessible;
  dashboard still shows the selected year's accessible classes, with
  manual year/enrollment choice. Performance initially prefers accessible
  records in configured term. If unavailable, falls back to accessible data.
  This preference does not create/reassign courses/classes/subjects or enrollments.
- Minimum Attendance: 50-100 percent. Below 50 is still Critical, below the
  configured minimum (but at least 50%) is Low, otherwise Satisfactory.
  Dashboard, Academic Records badges and AI prediction recommendations apply
  the configured minimum on next request.
- Marks Warning Threshold: 0-100 percent. Dashboard warnings use complete
  actual total if available, otherwise both recorded internal+assignment
  marks. AI recommendations use the configured warning percentage too.
  It is NOT a college passing grade policy. The old preview Passing Marks
  field was replaced because its 40% placeholder was not a verified rule.
- Changing policy changes warnings, not the numerical predictions/weights.
- Existing MySQL generated attendance_status column retains its original
  Phase 1 50/75 classification. APIs now compute the display classification
  from numeric attendance and saved policy; raw SQL column can differ if
  the threshold changes. No attendance records or generated columns are
  destructively altered.

STUDY SURVEYS
A new Settings > Study Surveys tab:
- Admin: views/edits surveys for any academic enrollment.
- Student: views, saves drafts, submits and revises ONLY own surveys.
- Faculty: read-only summary of completion and weekly study hours for
  EXACTLY assigned enrollments. No detailed answers, drafting, editing, or
  access to unassigned people; no new faculty permissions are auto-granted.
- Records are tied to enrollment IDs, so semesters/years stay separate.
  Saving a survey initializes a missing survey row if necessary.
- Home, library and practical study hours are separate weekly quantities.
  MySQL generates the total; combined hours must not exceed 168.
  Zero is a valid answer; blank values are unknown.
- Other optional fields: study days, concept understanding, preparation,
  revision, assignment habits, difficult subjects, doubt clearing,
  resources and schedule. Enter all three hour values to submit;
  optional fields can remain blank.
- Save Draft stores the form as Not submitted. Draft answers persist but
  their study hours are intentionally ignored by the dashboard and model
  until submitted. When a completed survey is saved as a draft, the UI
  asks for confirmation before changing its status.
- Submit/Update Survey sets Completed and submission timestamp. The saved
  weekly total becomes available on the next dashboard/prediction request.
  A completed survey with missing study hours from prior imports remains
  provisional until corrected. Existing numerical model weights are unchanged.
- Stale update prevention for policy/surveys avoids overwriting edits made
  after a form opened.

FIVE NEW CUSTOM REST API OPERATIONS
GET /api/admin/academic-settings            admin only
PUT /api/admin/academic-settings            admin only
GET /api/surveys                           scoped by authenticated role
GET /api/surveys/<enrollment_id>            admin or owner only
PUT /api/surveys/<enrollment_id>            admin or owner only
The project now has 26 API method/path operations. No external API services.

MANUAL ACCEPTANCE TESTS
1. Admin > Settings > Academic Settings. Save an attendance threshold of 80
   (if a record currently has between 75 and 79.99% attendance). Refresh
   the page and ensure it stays saved. Dashboard and Performance now use
   the threshold; an attendance record of 75% shows Low. Restore to 75%.
   Change the marks warning threshold and verify recorded risk rules on
   Dashboard. Restore the original configuration after test.
2. Sign in as an enrolled student (not a demo login without enrollment).
   Open Settings > Study Surveys. Enter home/library/practical 5, 3, 2 hours
   per week respectively, then Save Draft. Refresh and verify entered values
   persisted, status Not submitted; Dashboard Study Hours says Unavailable.
3. Submit Survey. Dashboard Study Hours shows 10 hrs/week. Performance >
   AI Predictions uses new survey input (compared on next request; score
   may be rounded/clipped). Survey submission does not retrain the model.
4. As Admin, edit the same student's survey (if using test data) and verify
   the student sees the updated weekly hours. Restore test values if needed.
5. As Faculty2, open Study Surveys. Only assigned enrollment summaries
   should be shown. No detailed survey or edit controls. Revoking assignment
   and refreshing removes it. Restore assignment after testing.
6. Test invalid hours: negative, >168 total, and missing required values.
   Completion is rejected while Save Draft permits unknown entries.
7. Verify Phase 3 academic edits, Phase 4 live ML and Phase 5 dashboards
   remain functional.

VERIFICATION / SCOPE LIMITATIONS
- Real Flask API tests used an isolated SQLite adapter with schema-equivalent
  survey generated totals and policy contents. The original saved model
  was used; prior Phase 3, 4 and 5 regression tests passed (dashboard
  default term tests updated to reflect the new configured preference).
- Python source compiled; all frontend JSX/JS parsed successfully.
  The actual MySQL migration and running Windows Vite UI still require your
  local verification. No claim of a full native browser test.
- Academic Settings is persistent configuration, NOT a course/class/subject
  creation or enrollment-transfer workflow. Such catalog workflows, account
  settings, activity logs, system settings and reports remain separate.
