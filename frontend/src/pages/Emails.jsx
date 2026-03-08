import { useState, useEffect } from 'react'
import StatsCard from '../components/StatsCard'

const API_URL = 'http://localhost:8000'

export default function Emails() {
    const [emails, setEmails] = useState([])
    const [total, setTotal] = useState(0)
    const [billingCount, setBillingCount] = useState(0)
    const [loading, setLoading] = useState(true)
    const [filter, setFilter] = useState('all') // 'all', 'billing', 'other'
    const [search, setSearch] = useState('')
    const [expandedId, setExpandedId] = useState(null)

    useEffect(() => {
        fetchEmails()
    }, [])

    const fetchEmails = async () => {
        try {
            const res = await fetch(`${API_URL}/api/emails`)
            const data = await res.json()
            setEmails(data.emails || [])
            setTotal(data.total || 0)
            setBillingCount(data.billing_count || 0)
        } catch (err) {
            console.error('Failed to fetch emails:', err)
        } finally {
            setLoading(false)
        }
    }

    const filtered = emails.filter(em => {
        const matchesFilter =
            filter === 'all' ? true :
                filter === 'billing' ? em.is_billing === 1 :
                    em.is_billing === 0

        const matchesSearch = search
            ? (em.subject + ' ' + em.sender).toLowerCase().includes(search.toLowerCase())
            : true

        return matchesFilter && matchesSearch
    })

    return (
        <div>
            <div className="page-header">
                <h2>📧 All Fetched Emails</h2>
                <p>Showing all {total} emails from the last Gmail scan</p>
            </div>

            <div className="stats-grid">
                <StatsCard icon="📨" value={total} label="Total Emails Fetched" color="indigo" />
                <StatsCard icon="💳" value={billingCount} label="Billing / Subscription" color="emerald" />
                <StatsCard icon="📩" value={total - billingCount} label="Other Emails" color="amber" />
                <StatsCard icon="📊" value={total > 0 ? `${Math.round((billingCount / total) * 100)}%` : '0%'} label="Billing Ratio" color="rose" />
            </div>

            {/* Search + Filter */}
            <div style={{ display: 'flex', gap: 12, marginBottom: 20, alignItems: 'center', flexWrap: 'wrap' }}>
                <input
                    type="text"
                    className="form-input"
                    placeholder="🔍 Search by subject or sender..."
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                    style={{ maxWidth: 350 }}
                />
                <div className="filter-bar" style={{ marginBottom: 0 }}>
                    {[
                        { key: 'all', label: `🏷️ All (${total})` },
                        { key: 'billing', label: `💳 Billing (${billingCount})` },
                        { key: 'other', label: `📩 Other (${total - billingCount})` },
                    ].map(f => (
                        <button
                            key={f.key}
                            className={`filter-chip ${filter === f.key ? 'active' : ''}`}
                            onClick={() => setFilter(f.key)}
                        >
                            {f.label}
                        </button>
                    ))}
                </div>
            </div>

            {loading ? (
                <div className="loading-overlay">
                    <div className="loading-dots"><span></span><span></span><span></span></div>
                    <span className="loading-text">Loading emails...</span>
                </div>
            ) : filtered.length === 0 ? (
                <div className="empty-state">
                    <div className="empty-icon">📭</div>
                    <h3>{emails.length === 0 ? 'No emails fetched yet' : 'No emails match your filter'}</h3>
                    <p>{emails.length === 0 ? 'Go to Dashboard → Click "Scan Inbox" to fetch your last 200 emails.' : 'Try adjusting your search or filter.'}</p>
                </div>
            ) : (
                <div className="card">
                    <div className="card-header">
                        <span className="card-title">Emails ({filtered.length})</span>
                    </div>
                    <div className="table-container">
                        <table className="data-table">
                            <thead>
                                <tr>
                                    <th style={{ width: 40 }}>#</th>
                                    <th>Type</th>
                                    <th>Sender</th>
                                    <th>Subject</th>
                                    <th>Date</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filtered.map((em, idx) => {
                                    const senderName = em.sender.replace(/<.*>/, '').trim() || em.sender
                                    const isExpanded = expandedId === em.id

                                    return (
                                        <>
                                            <tr
                                                key={em.id}
                                                style={{ cursor: 'pointer' }}
                                                onClick={() => setExpandedId(isExpanded ? null : em.id)}
                                            >
                                                <td style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>{idx + 1}</td>
                                                <td>
                                                    {em.is_billing ? (
                                                        <span className="badge badge-finance">💳 Billing</span>
                                                    ) : (
                                                        <span className="badge badge-other">📩 Other</span>
                                                    )}
                                                </td>
                                                <td style={{ fontWeight: 500, maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                    {senderName}
                                                </td>
                                                <td style={{ maxWidth: 350, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                    {em.subject}
                                                </td>
                                                <td style={{ fontSize: '0.82rem', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                                                    {em.date ? em.date.split(',')[0] : '—'}
                                                </td>
                                            </tr>
                                            {isExpanded && (
                                                <tr key={`${em.id}-body`}>
                                                    <td colSpan={5} style={{
                                                        padding: '16px 20px',
                                                        background: 'var(--bg-glass)',
                                                        fontSize: '0.82rem',
                                                        color: 'var(--text-secondary)',
                                                        lineHeight: 1.6,
                                                        borderBottom: '1px solid var(--border-color)',
                                                    }}>
                                                        <div style={{ marginBottom: 6 }}>
                                                            <strong>From:</strong> {em.sender}
                                                        </div>
                                                        <div style={{ marginBottom: 6 }}>
                                                            <strong>Date:</strong> {em.date || '—'}
                                                        </div>
                                                        <div>
                                                            <strong>Preview:</strong><br />
                                                            {em.body_snippet || '(No body content)'}
                                                        </div>
                                                    </td>
                                                </tr>
                                            )}
                                        </>
                                    )
                                })}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
        </div>
    )
}
