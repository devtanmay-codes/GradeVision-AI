GRADEVISION AI - PHASE 4: LIVE ML PREDICTIONS
=============================================

Prerequisite: Phases 1, 2A, 2B and 3 are installed and working.

INSTALLATION
1. Stop the running frontend/backend using Ctrl+C.
2. Back up your current project folder (or commit your local changes).
3. Extract the ZIP contents into the existing GradeVisionAI_Project folder.
   Merge the backend and frontend folders; replace files when prompted.
   Do not replace the whole project or delete other files.
4. In the backend terminal (venv active), run:
       python -m pip install -r requirements.txt
   The updated requirements explicitly include the ML runtime dependencies.
5. Keep backend/ml/performance_model.joblib from the existing project.
   This patch DOES NOT replace or retrain your trained model.
6. From the frontend folder run:
       npm run start
7. Open http://127.0.0.1:5173 and sign in.

No database migration, data reimport, account changes or new API keys needed.
No database credentials, student datasets, passwords or model file are included.

WHAT CHANGED
- Prediction input records now come from MySQL, not the original Excel workbook.
- The existing NumPy linear regression model uses internal marks (30),
  assignment marks (20), attendance (0-1 fraction), weekly study hours,
  and the survey completion flag.
- Predicts end-semester marks (0-50); predicted total is the internal plus
  assignment marks plus predicted end-semester marks. Actual end-sem marks
  are never input to this prediction or overwritten by it.
- Selecting a student now selects a specific academic enrollment, preventing
  a different year's records from being substituted.
- Admin sees all registered student-subject records. Faculty sees only the
  exact student-subject pairs assigned; students see only their own records.
- Missing records and incomplete surveys are clearly labeled. With fewer
  than two academic inputs present, no estimate is shown. A missing component
  is not treated as zero, and real zero remains a valid observation.
- The model is limited to MCA semester 1, MCA101-MCA105, with the 30/20/50
  marks scheme. Unsupported courses, subjects and schemes do not get estimates.
- A teacher's edits take effect in the next prediction request. Switch to the
  AI Predictions tab or click Refresh Predictions; there is no background
  polling or automatic model retraining. Training still uses Excel offline.
- Existing user management, faculty permission, academic record actions and
  student read-only access are preserved.

TEST ON YOUR PC
1. Sign in as Faculty2 and open Performance > AI Predictions. Note the
   Big Data values for ST001 and ST002 and their predicted marks.
2. Switch to Academic Records. For an assigned synthetic student, update
   Internal marks within the valid range and save. Change attendance too
   if you want to test it. Note the original values first.
3. Switch back to AI Predictions, choose the same student/semester.
   Current marks and attendance should match the MySQL changes.
   Predictions are calculated anew using the saved model. Depending on
   model coefficients, clipping and rounding, not every edit must visibly
   change the predicted score.
4. Update only actual end-semester marks, then reload the same prediction.
   If all prediction inputs are unchanged, the estimate should be identical.
5. Check admin sees all enrolled student-subjects; faculty sees only assigned
   subjects; student can see only their own enrollment(s) and cannot edit records.
6. Revoke or change the teacher's assignment in Admin Settings; click Refresh
   Predictions in the faculty account and verify updated scope.
7. Restore any data changes made solely for testing.

VALIDATION / LIMITATIONS
- Automated Flask tests with a disposable SQLite test adapter exercised the
  existing saved model, academic edit APIs, target exclusion, missing/zero
  values, enrollment isolation, role scope and revocation.
- Python compilation and JSX parsing passed. Your Windows MySQL database and
  running Vite UI have not been tested directly here; follow the tests above.
- Live data improves freshness, not trained model accuracy. The model remains
  a prototype based on a small synthetic dataset, not an official assessment.
- Dashboard, Reports and survey-management workflows are not changed here.
