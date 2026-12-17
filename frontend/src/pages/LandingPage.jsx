import { useState } from "react";
import {
  ArrowRight,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  ShieldCheck,
  GraduationCap,
  BriefcaseBusiness,
} from "lucide-react";

import logo from "../assets/gradevision-logo.png";
import styles from "./LandingPage.module.css";

export default function LandingPage({ onLoginSuccess }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(false);
  const [accountType, setAccountType] = useState("student");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [user, setUser] = useState(null);

  async function handleSubmit(event) {
    event.preventDefault();
    setMessage("");
    setLoading(true);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          email,
          password,
          remember,
          accountType,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to sign in.");
      }

      onLoginSuccess(data.user);
    } catch (error) {
      setMessage(
        error.message ||
          "Unable to connect to the server. Make sure the Flask backend is running.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleLogout() {
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "include",
      });

      setUser(null);
      setEmail("");
      setPassword("");
      setMessage("You have been signed out.");
    } catch {
      setMessage("Unable to sign out. Please try again.");
    }
  }

  return (
    <main className={styles.pageShell}>
      <div className={`${styles.ambient} ${styles.ambientOne}`} />
      <div className={`${styles.ambient} ${styles.ambientTwo}`} />

      <section className={styles.heroPanel} aria-label="GradeVision AI sign in">
        <div className={styles.gridTexture} />

        <div className={styles.heroInner}>
          <div className={styles.brandLockup}>
            <img
              className={styles.brandLogo}
              src={logo}
              alt="GradeVision AI - Predict. Analyze. Improve."
            />
          </div>

          <p className={styles.eyebrow}>
            <span className={styles.eyebrowDot} />
            STUDENT PERFORMANCE PREDICTION SYSTEM
          </p>

          <h1>
            Ready to Transform
            <br className={styles.desktopBreak} /> Your Academic Journey?
          </h1>

          <p className={styles.heroDescription}>
            Sign in to explore academic insights, track progress and make
            informed decisions with GradeVision AI.
          </p>

          <div className={styles.loginCard}>
            {user ? (
              <div className={styles.signedInState}>
                <div className={styles.successMark}>
                  <ShieldCheck size={28} />
                </div>

                <p className={styles.cardKicker}>WELCOME TO GRADEVISION AI</p>

                <h2>Hello, {user.name}</h2>

                <p className={styles.cardDescription}>
                  You are signed in with your{" "}
                  <strong>{user.displayRole}</strong> account.
                </p>

                <div className={styles.roleChip}>
                  {user.displayRole.toUpperCase()} ACCOUNT
                </div>

                <p className={`${styles.statusMessage} ${styles.success}`}>
                  {message}
                </p>

                <button className={styles.submitButton} onClick={handleLogout}>
                  Sign out <ArrowRight size={18} />
                </button>
              </div>
            ) : (
              <>
                <div className={styles.cardHeading}>
                  <span className={styles.cardIcon}>
                    <LockKeyhole size={19} />
                  </span>

                  <div>
                    <p className={styles.cardKicker}>YOUR COLLEGE PORTAL</p>

                    <h2>Sign in to your account</h2>

                    <p className={styles.cardDescription}>
                      Access your academic dashboard securely.
                    </p>
                  </div>
                </div>

                <form onSubmit={handleSubmit}>
                  {/* Account Type Selection */}

                  <label className={styles.fieldLabel}>
                    Select your account type
                  </label>

                  <div className={styles.roleSelector}>
                    {/* STUDENT ACCOUNT */}

                    <button
                      type="button"
                      className={`${styles.roleOption} ${
                        accountType === "student" ? styles.roleOptionActive : ""
                      }`}
                      aria-pressed={accountType === "student"}
                      onClick={() => {
                        setAccountType("student");
                        setMessage("");
                      }}
                    >
                      <GraduationCap size={21} />

                      <span>Student</span>

                      <small>Student portal</small>
                    </button>

                    {/* STAFF ACCOUNT */}

                    <button
                      type="button"
                      className={`${styles.roleOption} ${
                        accountType === "staff" ? styles.roleOptionActive : ""
                      }`}
                      aria-pressed={accountType === "staff"}
                      onClick={() => {
                        setAccountType("staff");
                        setMessage("");
                      }}
                    >
                      <BriefcaseBusiness size={21} />

                      <span>Staff Member</span>

                      <small>Staff portal</small>
                    </button>

                    {/* ADMIN ACCOUNT */}

                    <button
                      type="button"
                      className={`${styles.roleOption} ${
                        accountType === "admin" ? styles.roleOptionActive : ""
                      }`}
                      aria-pressed={accountType === "admin"}
                      onClick={() => {
                        setAccountType("admin");
                        setMessage("");
                      }}
                    >
                      <ShieldCheck size={21} />

                      <span>Admin</span>

                      <small>Admin portal</small>
                    </button>
                  </div>

                  {/* Email */}

                  <label className={styles.fieldLabel} htmlFor="email">
                    Email address
                  </label>

                  <div className={styles.inputWrap}>
                    <Mail size={19} />

                    <input
                      id="email"
                      type="email"
                      placeholder="Enter your college email"
                      autoComplete="username"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      required
                    />
                  </div>

                  {/* Password */}

                  <label
                    className={`${styles.fieldLabel} ${styles.passwordLabel}`}
                    htmlFor="password"
                  >
                    Password
                  </label>

                  <div className={styles.inputWrap}>
                    <LockKeyhole size={19} />

                    <input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      placeholder="Enter your password"
                      autoComplete="current-password"
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      required
                    />

                    <button
                      className={styles.visibilityButton}
                      type="button"
                      aria-label={
                        showPassword ? "Hide password" : "Show password"
                      }
                      onClick={() => setShowPassword(!showPassword)}
                    >
                      {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
                    </button>
                  </div>

                  {/* Form Options */}

                  <div className={styles.formOptions}>
                    <label className={styles.rememberOption}>
                      <input
                        type="checkbox"
                        checked={remember}
                        onChange={(event) => setRemember(event.target.checked)}
                      />

                      <span>Remember me</span>
                    </label>

                    <button
                      type="button"
                      className={styles.textLink}
                      onClick={() =>
                        setMessage(
                          "For password assistance, please contact your college administrator.",
                        )
                      }
                    >
                      Forgot password?
                    </button>
                  </div>

                  {/* Error Message */}

                  {message && (
                    <p
                      className={`${styles.statusMessage} ${styles.error}`}
                      role="alert"
                    >
                      {message}
                    </p>
                  )}

                  {/* Sign In */}

                  <button
                    className={styles.submitButton}
                    type="submit"
                    disabled={loading}
                  >
                    {loading ? "Signing in…" : "Sign In"}
                    <ArrowRight size={19} />
                  </button>
                </form>

                <div className={styles.secureNote}>
                  <ShieldCheck size={15} />
                  Authorized college users only
                </div>
              </>
            )}
          </div>

          <div className={styles.heroFooter}>
            <span>GRADEVISION AI</span>
            <i />
            <span>PREDICT. ANALYZE. IMPROVE.</span>
          </div>
        </div>
      </section>

      <footer className={styles.pageFooter}>
        © {new Date().getFullYear()} GradeVision AI
        <span>•</span>
        Student Performance Prediction System
      </footer>
    </main>
  );
}
