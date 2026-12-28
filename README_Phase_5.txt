GRADEVISION AI - PHASE 5: LIVE ROLE-BASED DASHBOARDS
===================================================

This incremental patch was built against GradeVisionAI_Project(4).zip.
Prerequisite: Phases 1 through 4 have been installed and verified.

INSTALLATION
1. Stop the frontend/backend with Ctrl+C.
2. Back up your current project (or commit current changes).
3. Extract these files into the existing GradeVisionAI_Project folder.
   Merge the backend and frontend folders and replace the named files.
   Do not delete other source files, venv, node_modules, .env or model.
4. From the existing frontend directory, run:
       npm run start
5. Open http://127.0.0.1:5173 and sign in.

No extra SQL migration, dependency installation, data import, model
retraining, API key or database reset is required. The three existing
dashboard API routes are enhanced (not three additional API routes):
  GET /api/admin/dashboard?academic_year=2026-2027
  GET /api/staff/dashboard?academic_year=2026-2027
  GET /api/student/dashboard?enrollment_id=<own enrollment ID>
Filters are optional. Default is latest accessible academic year or
latest accessible enrollment (year, then semester).

ADMIN
- Total Students: distinct enrolled student profiles in the selected academic
  year, not student login accounts. Historical academic records are kept
  even if a student's login is deactivated. Demo logins without enrollments
  are excluded. The original 15-student dataset should display 15 unless
  more students have been academically enrolled in that year.
- Total Faculty: active faculty profiles college-wide (not year-specific).
- Students At Risk: distinct students with one or more scoped subject
  records flagged under the attendance/marks criteria below.
- Quick Overview: actual marks coverage, attendance warnings and unknowns,
  completed surveys only for the selected academic year.

FACULTY
- Assigned Students: unique students associated with exact assigned
  student-subject records within selected academic year.
- Classes: unique class sections containing assigned records.
- Students At Risk and Quick Overview are calculated only from those
  assigned records, never the student's other subjects. A teacher without
  an edit grant may still read assigned records. Revoking assignments removes
  the data on refresh. Faculty with no assignments sees an empty state.

STUDENT
- Subjects: number of registered distinct subjects in selected enrollment.
- Study Hours: weekly study hours from that enrollment's completed survey.
  An incomplete/absent survey or unavailable hours displays Unavailable.
  An actual recorded zero stays zero.
- No additional attendance or marks statistic cards; the Quick Overview
  provides read-only progress and attendance record counts for own enrollment.
- Users with no linked academic enrollment receive a clear empty-state message.

AT-RISK DEFINITION
A student is flagged if any accessible subject has:
  - recorded attendance BELOW 75%, OR
  - recorded marks BELOW 50% of the applicable total possible.
Marks use the complete actual total if available; otherwise the combined
internal and assignment marks when BOTH are recorded. A legitimate zero
is preserved. Unknown values are not secretly replaced with zero. If
students exist but none have usable attendance or marks, risk is Unavailable.
Coverage is shown because a lack of warning is not proof of no risk.
These are transparent operational warning rules, not a clinical diagnosis
or an AI prediction. The original Phase 4 ML model and prediction page remain
unchanged. The dashboard does not invoke or retrain the synthetic-data model.

TESTS ON YOUR COMPUTER
1. Admin: compare enrolled student count to the database and verify active
   faculty profiles. Change the academic year if more than one is visible.
2. Faculty2: assigned students and class counts must match Faculty Permissions.
   If Faculty2 remains assigned to ST001 and ST002 for Big Data in the same
   class, expect 2 assigned students and 1 class. A new or unassigned faculty
   account should see zero assigned students and classes.
3. Update permitted attendance in Performance and return to Dashboard or
   press Refresh. At-risk and attendance warning counts must reflect the
   recorded thresholds; a student with other warnings may remain flagged.
4. Update marks and verify the same. Do not expect identical warnings for
   every subject or AI prediction; the dashboard uses the explicit rules above.
5. In Admin, change/revoke a faculty assignment, then refresh the faculty
   dashboard. Only the remaining assigned records should be counted.
6. Student: enrolled MCA Semester 1 student should see 5 subjects, correct
   survey-derived weekly hours (or Unavailable), and only their own overview.
7. Verify Open Performance navigates to the working Academic Records page.
8. Verify a disabled account cannot retrieve dashboard stats. Restore any
   synthetic test changes used only for verification.

LIMITATIONS / VERIFICATION
- Automated Flask tests ran against a disposable SQLite adapter simulating
  the MySQL schema, including live Phase 3 edits and faculty scope changes.
  Phase 4 live inference regression and JSX parsing also passed.
- Your running Windows MySQL database and Vite browser UI must be checked
  on your machine. This patch does not claim a full browser/production build.
- Dashboard data refreshes on page entry, filter change or manual Refresh;
  there is no background polling.
- The latest uploaded ZIP contains a zero-byte
  backend/migrations/001_academic_schema.sql. It is NOT modified or run by
  this patch. Your current MySQL database already works; retain/restore the
  original Phase 1 migration script before a fresh database setup.
