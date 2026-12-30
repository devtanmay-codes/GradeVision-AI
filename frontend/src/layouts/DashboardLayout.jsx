import React, { useState } from "react";

// --------------------------------------------------
// IMPORT DASHBOARD COMPONENTS
// --------------------------------------------------

import Sidebar from "../components/Sidebar/Sidebar";
import Topbar from "../components/Topbar/Topbar";

// --------------------------------------------------
// IMPORT ALL DASHBOARD PAGES
// --------------------------------------------------

import Dashboard from "../pages/Dashboard/Dashboard";
import Performance from "../pages/Performance/Performance";
import AcademicTasks from "../pages/AcademicTasks/AcademicTasks";
import Reports from "../pages/Reports/Reports";
import Settings from "../pages/Settings/Settings";

// --------------------------------------------------
// IMPORT CSS
// --------------------------------------------------

import styles from "./DashboardLayout.module.css";

// --------------------------------------------------
// DASHBOARD LAYOUT
// --------------------------------------------------

export default function DashboardLayout({ user, onLogout }) {
  // --------------------------------------------------
  // ACTIVE PAGE STATE
  // --------------------------------------------------

  const [activePage, setActivePage] = useState("Dashboard");

  // --------------------------------------------------
  // PAGE NAVIGATION
  // --------------------------------------------------

  function handleNavigation(page) {
    setActivePage(page);
  }

  // --------------------------------------------------
  // RENDER SELECTED PAGE
  // --------------------------------------------------

  function renderPage() {
    switch (activePage.toLowerCase()) {
      case "dashboard":
        return <Dashboard user={user} />;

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
        return <Dashboard user={user} />;
    }
  }

  // --------------------------------------------------
  // MAIN DASHBOARD STRUCTURE
  // --------------------------------------------------

  return (
    <div className={styles.dashboardLayout}>
      {/* LEFT SIDEBAR */}

      <div className={styles.sidebarContainer}>
        <Sidebar
          activePage={activePage}
          onNavigate={handleNavigation}
          user={user}
          onLogout={onLogout}
        />
      </div>

      {/* MAIN DASHBOARD AREA */}

      <div className={styles.mainContainer}>
        {/* TOP NAVIGATION BAR */}

        <div className={styles.topbarContainer}>
          <Topbar activePage={activePage} user={user} />
        </div>

        {/* ACTIVE PAGE CONTENT */}

        <main className={styles.pageContent} key={activePage}>
          {renderPage()}
        </main>
      </div>
    </div>
  );
}
