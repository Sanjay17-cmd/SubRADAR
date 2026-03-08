import { useState, useEffect } from 'react'

const API_URL = 'http://localhost:8000'

export default function Notifications() {
    const [notifications, setNotifications] = useState([])
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        fetchNotifications()
    }, [])

    const fetchNotifications = async () => {
        try {
            const res = await fetch(`${API_URL}/api/notifications`)
            const data = await res.json()
            setNotifications(data.notifications || [])
        } catch (err) {
            console.error('Failed to fetch notifications:', err)
        } finally {
            setLoading(false)
        }
    }

    const urgencyLabels = {
        overdue: 'Overdue',
        critical: 'Due Tomorrow',
        warning: 'Due in 3 Days',
        soon: 'This Week',
        normal: 'Upcoming',
    }

    const urgencyOrder = ['overdue', 'critical', 'warning', 'soon', 'normal']

    const grouped = {}
    for (const n of notifications) {
        if (!grouped[n.urgency]) grouped[n.urgency] = []
        grouped[n.urgency].push(n)
    }

    const urgentCount = notifications.filter(
        n => n.urgency === 'critical' || n.urgency === 'overdue'
    ).length

    return (
        <div>
            <div className="page-header">
                <h2>🔔 Notifications</h2>
                <p>Upcoming payment alerts and billing reminders</p>
            </div>

            <div className="stats-grid" style={{ marginBottom: 28 }}>
                <div className="stat-card rose">
                    <div className="stat-icon rose">🚨</div>
                    <div className="stat-info">
                        <h3>{urgentCount}</h3>
                        <p>Urgent Payments</p>
                    </div>
                </div>
                <div className="stat-card amber">
                    <div className="stat-icon amber">⏰</div>
                    <div className="stat-info">
                        <h3>{notifications.filter(n => n.urgency === 'warning' || n.urgency === 'soon').length}</h3>
                        <p>Due This Week</p>
                    </div>
                </div>
                <div className="stat-card emerald">
                    <div className="stat-icon emerald">✅</div>
                    <div className="stat-info">
                        <h3>{notifications.filter(n => n.urgency === 'normal').length}</h3>
                        <p>Upcoming Later</p>
                    </div>
                </div>
            </div>

            {loading ? (
                <div className="loading-overlay">
                    <div className="loading-dots"><span></span><span></span><span></span></div>
                    <span className="loading-text">Loading notifications...</span>
                </div>
            ) : notifications.length === 0 ? (
                <div className="empty-state">
                    <div className="empty-icon">🔕</div>
                    <h3>No upcoming payments</h3>
                    <p>All clear! Scan your inbox first to detect subscriptions and their payment dates.</p>
                </div>
            ) : (
                <div>
                    {urgencyOrder.map(urgency => {
                        const items = grouped[urgency]
                        if (!items || items.length === 0) return null

                        return (
                            <div key={urgency} style={{ marginBottom: 28 }}>
                                <h3 style={{
                                    fontSize: '0.85rem', fontWeight: 700, textTransform: 'uppercase',
                                    letterSpacing: '0.05em', color: 'var(--text-muted)', marginBottom: 12,
                                }}>
                                    {urgencyLabels[urgency] || urgency}
                                </h3>
                                <div className="notification-list">
                                    {items.map(notif => {
                                        const formattedDate = notif.next_payment
                                            ? new Date(notif.next_payment + 'T00:00:00').toLocaleDateString('en-IN', {
                                                weekday: 'short', month: 'short', day: 'numeric',
                                            })
                                            : '—'

                                        const daysText = notif.days_until === 0
                                            ? 'Today'
                                            : notif.days_until === 1
                                                ? 'Tomorrow'
                                                : notif.days_until < 0
                                                    ? `${Math.abs(notif.days_until)} days overdue`
                                                    : `in ${notif.days_until} days`

                                        return (
                                            <div key={notif.id} className={`notification-item urgency-${notif.urgency}`}>
                                                <div className="urgency-indicator"></div>
                                                <div className="notif-info">
                                                    <div className="notif-service">{notif.service_name}</div>
                                                    <div className="notif-detail">{formattedDate} · {daysText}</div>
                                                </div>
                                                <div className="notif-amount">
                                                    {notif.currency || '₹'}{Number(notif.amount).toLocaleString('en-IN')}
                                                </div>
                                                <span className="notif-urgency-tag">{daysText}</span>
                                            </div>
                                        )
                                    })}
                                </div>
                            </div>
                        )
                    })}
                </div>
            )}
        </div>
    )
}
