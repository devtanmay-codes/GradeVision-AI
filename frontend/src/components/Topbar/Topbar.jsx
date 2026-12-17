import { Search, Bell, ChevronDown } from "lucide-react";

import styles from "./Topbar.module.css";

export default function Topbar({ activePage, user }) {
  // --------------------------------------------------
  // GET USER NAME
  // --------------------------------------------------

  const userName = user?.name || "User";

  return (
    <header className={styles.topbar}>
      {/* --------------------------------------------------
          PAGE TITLE
      -------------------------------------------------- */}

      <div className={styles.pageTitle}>
        <h2>{activePage}</h2>
        <p>Welcome to your academic workspace</p>
      </div>

      {/* --------------------------------------------------
          TOPBAR ACTIONS
      -------------------------------------------------- */}

      <div className={styles.actions}>
        {/* Search */}

        <div className={styles.searchBox}>
          <Search size={17} />

          <input type="text" placeholder="Search anything..." />
        </div>

        {/* Notifications */}

        <button
          className={styles.notificationButton}
          aria-label="Notifications"
        >
          <Bell size={20} />
          <span className={styles.notificationDot}></span>
        </button>

        {/* User Profile */}

        <div className={styles.profile}>
          <div className={styles.avatar}>
            {userName.charAt(0).toUpperCase()}
          </div>

          <div className={styles.profileInfo}>
            <h4>{userName}</h4>
            <span>{user?.role || "student"}</span>
          </div>

          <ChevronDown size={16} />
        </div>
      </div>
    </header>
  );
}
