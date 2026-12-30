import { useState, useEffect } from "react";

// --------------------------------------------------
// IMPORT LOGIN PAGE
// --------------------------------------------------

import LandingPage from "./pages/LandingPage";

// --------------------------------------------------
// IMPORT DASHBOARD PAGES
// --------------------------------------------------

import Dashboard from "./pages/Dashboard/Dashboard";
import Performance from "./pages/Performance/Performance";
import AcademicTasks from "./pages/AcademicTasks/AcademicTasks";
import Reports from "./pages/Reports/Reports";
import Settings from "./pages/Settings/Settings";

// --------------------------------------------------
// IMPORT DASHBOARD COMPONENTS
// --------------------------------------------------

import Sidebar from "./components/Sidebar/Sidebar";
import Topbar from "./components/Topbar/Topbar";

import styles from "./App.module.css";

// --------------------------------------------------
// MAIN APPLICATION
// --------------------------------------------------

export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activePage, setActivePage] = useState("Dashboard");

  // --------------------------------------------------
  // CHECK EXISTING LOGIN SESSION
  // --------------------------------------------------

  useEffect(() => {
    async function checkSession() {
      try {
        const response = await fetch("/api/auth/me", {
          method: "GET",
          credentials: "include",
        });

        if (response.ok) {
          const data = await response.json();
          setUser(data.user);
        }
      } catch (error) {
        console.error("Session check failed:", error);
      } finally {
        setLoading(false);
      }
    }

    checkSession();
  }, []);

  // --------------------------------------------------
  // LOGIN SUCCESS
  // --------------------------------------------------

  function handleLoginSuccess(loggedInUser) {
    setUser(loggedInUser);
    setActivePage("Dashboard");
  }

  // --------------------------------------------------
  // LOGOUT
  // --------------------------------------------------

  async function handleLogout() {
    try {
      const response = await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "include",
      });

      if (!response.ok) {
        throw new Error("Logout failed.");
      }

      setUser(null);
      setActivePage("Dashboard");
    } catch (error) {
      console.error("Logout failed:", error);
      alert("Unable to logout. Please try again.");
    }
  }

  // --------------------------------------------------
  // LOADING SCREEN
  // --------------------------------------------------

  if (loading) {
    return (
      <div className={styles.loadingScreen}>
        <div className={styles.spinner}></div>
        <h2>GradeVision AI</h2>
        <p>Loading your academic workspace...</p>
      </div>
    );
  }

  // --------------------------------------------------
  // SHOW LOGIN PAGE IF USER IS NOT LOGGED IN
  // --------------------------------------------------

  if (!user) {
    return <LandingPage onLoginSuccess={handleLoginSuccess} />;
  }

  // --------------------------------------------------
  // DASHBOARD PAGE NAVIGATION
  // --------------------------------------------------

  function renderPage() {
    switch (activePage.toLowerCase()) {
      case "dashboard":
        return <Dashboard user={user} onNavigate={setActivePage} />;

      case "performance":
        return <Performance user={user} />;

      case "academic tasks":
      case "practice":
        return <AcademicTasks user={user} />;

      case "reports":
        return <Reports user={user} />;

      case "settings":
        return <Settings user={user} />;

      default:
        return <Dashboard user={user} onNavigate={setActivePage} />;
    }
  }

  // --------------------------------------------------
  // MAIN DASHBOARD LAYOUT
  // --------------------------------------------------

  return (
    <div className={styles.appLayout}>
      {/* SIDEBAR */}

      <Sidebar
        activePage={activePage}
        onNavigate={setActivePage}
        user={user}
        onLogout={handleLogout}
      />

      {/* MAIN SECTION */}

      <div className={styles.mainSection}>
        {/* TOPBAR */}

        <Topbar activePage={activePage} user={user} />

        {/* SELECTED PAGE CONTENT */}

        <main className={styles.pageContent} key={activePage}>
          {renderPage()}
        </main>
      </div>
    </div>
  );
}
