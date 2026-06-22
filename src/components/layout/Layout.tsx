import { Outlet, Link } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { BottomNav } from './BottomNav';
import styles from './Layout.module.css';

export function Layout() {
  return (
    <div className={styles.root}>
      <Sidebar />
      <div className={styles.main}>
        <header className={styles.header}>
          <div className={styles.headerBrand}>Life Portal</div>
          <Link to="/settings" aria-label="Settings" className={styles.gear}>
            ⚙️
          </Link>
        </header>
        <main className={styles.content}>
          <Outlet />
        </main>
      </div>
      <BottomNav />
    </div>
  );
}
