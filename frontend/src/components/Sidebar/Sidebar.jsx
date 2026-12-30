import {
  LayoutDashboard,
  ChartNoAxesCombined,
  ClipboardList,
  FileChartColumn,
  Settings,
  GraduationCap,
  LogOut,
} from "lucide-react";

import styles from "./Sidebar.module.css";

export default function Sidebar({ activePage, onNavigate, user, onLogout }) {
  // --------------------------------------------------
  // SIDEBAR NAVIGATION ITEMS
  // --------------------------------------------------

  const menuItems = [
    {
      name: "Dashboard",
      icon: LayoutDashboard,
    },
    {
      name: "Performance",
      icon: ChartNoAxesCombined,
    },
    {
      name: "Academic Tasks",
      icon: ClipboardList,
    },
    {
      name: "Reports",
      icon: FileChartColumn,
    },
    {
      name: "Settings",
      icon: Settings,
    },
  ];

  // --------------------------------------------------
  // USER ROLE DISPLAY
  // --------------------------------------------------

  const userRole = user?.role || "student";

  return (
    <aside className={styles.sidebar}>
      {/* --------------------------------------------------
          LOGO SECTION
      -------------------------------------------------- */}

      <div className={styles.logoSection}>
        <div className={styles.logoIcon}>
          <GraduationCap size={25} />
        </div>

        <div>
          <h2>GradeVision</h2>
          <span>AI Academic Platform</span>
        </div>
      </div>

      {/* --------------------------------------------------
          USER INFORMATION
      -------------------------------------------------- */}

      <div className={styles.userSection}>
        <div className={styles.userAvatar}>
          {user?.name?.charAt(0)?.toUpperCase() || "U"}
        </div>

        <div className={styles.userInfo}>
          <h4>{user?.name || "User"}</h4>
          <span>{userRole.toUpperCase()}</span>
        </div>
      </div>

      {/* --------------------------------------------------
          NAVIGATION MENU
      -------------------------------------------------- */}

      <div className={styles.menuSection}>
        <p className={styles.menuTitle}>MAIN MENU</p>

        {menuItems.map((item) => {
          const Icon = item.icon;

          return (
            <button
              key={item.name}
              className={`${styles.menuItem} ${
                activePage === item.name ? styles.active : ""
              }`}
              onClick={() => onNavigate(item.name)}
            >
              <Icon size={19} />

              <span>{item.name}</span>
            </button>
          );
        })}
      </div>

      {/* --------------------------------------------------
          LOGOUT SECTION
      -------------------------------------------------- */}

      <div className={styles.bottomSection}>
        <button className={styles.logoutButton} onClick={onLogout}>
          <LogOut size={19} />

          <span>Logout</span>
        </button>

        <p className={styles.version}>GradeVision AI v1.0</p>
      </div>
    </aside>
  );
}
