import { NavLink } from 'react-router-dom'

export default function Sidebar({ urgentCount, user, onLogout }) {
    return (
        <aside className="sidebar">
            <div className="sidebar-brand">
                <h1>
                    <span className="brand-icon">📡</span>
                    <span>SubRadar</span>
                </h1>
                <p>Gmail Subscription Intelligence</p>
            </div>

            <nav className="sidebar-nav">
                <span className="nav-label">Overview</span>
                <NavLink to="/" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} end>
                    <span className="nav-icon">📊</span>
                    <span>Dashboard</span>
                </NavLink>

                <NavLink to="/notifications" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                    <span className="nav-icon">🔔</span>
                    <span>Notifications</span>
                    {urgentCount > 0 && <span className="nav-badge">{urgentCount}</span>}
                </NavLink>

                <NavLink to="/insights" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                    <span className="nav-icon">💡</span>
                    <span>Insights</span>
                </NavLink>

                <NavLink to="/emails" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                    <span className="nav-icon">📧</span>
                    <span>Emails</span>
                </NavLink>

                <span className="nav-label">System</span>
                <NavLink to="/settings" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                    <span className="nav-icon">⚙️</span>
                    <span>Settings</span>
                </NavLink>
            </nav>

            <div className="sidebar-footer">
                {user && (
                    <div style={{ marginBottom: 10 }}>
                        <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', fontWeight: 500 }}>
                            {user.name || user.email}
                        </p>
                    </div>
                )}
                <button
                    onClick={onLogout}
                    style={{
                        background: 'rgba(244, 63, 94, 0.1)',
                        border: '1px solid rgba(244, 63, 94, 0.2)',
                        color: 'var(--accent-rose)',
                        padding: '8px 16px',
                        borderRadius: 'var(--radius-sm)',
                        cursor: 'pointer',
                        fontSize: '0.78rem',
                        fontWeight: 600,
                        fontFamily: 'inherit',
                        width: '100%',
                    }}
                >
                    🚪 Sign Out
                </button>
                <p style={{ marginTop: 8 }}>
                    <span className="status-dot"></span>Agent Active
                </p>
            </div>
        </aside>
    )
}
