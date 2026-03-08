import { useState, useEffect } from 'react'
import StatsCard from '../components/StatsCard'
import SubscriptionTable from '../components/SubscriptionTable'

const API_URL = 'http://localhost:8000'

const CATEGORIES = ['all', 'entertainment', 'productivity', 'utilities', 'cloud_services', 'health', 'finance', 'other']

export default function Dashboard({ accessToken }) {
    const [subscriptions, setSubscriptions] = useState([])
    const [loading, setLoading] = useState(true)
    const [scanning, setScanning] = useState(false)
    const [scanStep, setScanStep] = useState(0)
    const [sortBy, setSortBy] = useState('next_payment')
    const [filterCat, setFilterCat] = useState('all')
    const [toast, setToast] = useState(null)

    useEffect(() => {
        fetchSubscriptions()
    }, [sortBy, filterCat])

    const fetchSubscriptions = async () => {
        try {
            const params = new URLSearchParams({ sort_by: sortBy })
            if (filterCat && filterCat !== 'all') params.append('category', filterCat)
            const res = await fetch(`${API_URL}/api/subscriptions?${params}`)
            const data = await res.json()
            setSubscriptions(data.subscriptions || [])
        } catch (err) {
            console.error('Failed to fetch subscriptions:', err)
        } finally {
            setLoading(false)
        }
    }

    const handleScan = async () => {
        setScanning(true)
        setScanStep(1)
        try {
            await new Promise(r => setTimeout(r, 800))
            setScanStep(2)
            await new Promise(r => setTimeout(r, 600))
            setScanStep(3)

            const res = await fetch(`${API_URL}/api/subscriptions/scan`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ access_token: accessToken }),
            })

            if (!res.ok) {
                const errData = await res.json()
                throw new Error(errData.detail || 'Scan failed')
            }

            const data = await res.json()
            setScanStep(4)
            await new Promise(r => setTimeout(r, 500))

            showToast(`Scanned ${data.emails_scanned} emails. Found ${data.subscriptions_found} subscriptions!`, 'success')
            fetchSubscriptions()
        } catch (err) {
            showToast(err.message, 'error')
        } finally {
            setScanning(false)
            setScanStep(0)
        }
    }

    const handleDemoScan = async () => {
        setScanning(true)
        setScanStep(1)
        try {
            await new Promise(r => setTimeout(r, 600))
            setScanStep(2)
            await new Promise(r => setTimeout(r, 500))
            setScanStep(3)

            const res = await fetch(`${API_URL}/api/subscriptions/demo-scan`, {
                method: 'POST',
            })

            if (!res.ok) {
                const errData = await res.json()
                throw new Error(errData.detail || 'Demo scan failed')
            }

            const data = await res.json()
            setScanStep(4)
            await new Promise(r => setTimeout(r, 400))

            showToast(`Processed ${data.emails_scanned} sample emails → Found ${data.subscriptions_found} subscriptions!`, 'success')
            fetchSubscriptions()
        } catch (err) {
            showToast(err.message, 'error')
        } finally {
            setScanning(false)
            setScanStep(0)
        }
    }

    const handleDelete = async (id) => {
        try {
            await fetch(`${API_URL}/api/subscriptions/${id}`, { method: 'DELETE' })
            setSubscriptions(prev => prev.filter(s => s.id !== id))
            showToast('Subscription removed', 'success')
        } catch (err) {
            showToast('Failed to delete', 'error')
        }
    }

    const handleClearData = async () => {
        if (!window.confirm('Are you sure? This will remove ALL subscriptions, scan history, and fetched emails. Settings will be kept.')) return
        try {
            const res = await fetch(`${API_URL}/api/clear-data`, { method: 'POST' })
            if (res.ok) {
                setSubscriptions([])
                showToast('All data cleared successfully!', 'success')
            } else {
                showToast('Failed to clear data', 'error')
            }
        } catch (err) {
            showToast('Connection error', 'error')
        }
    }

    const showToast = (message, type = 'info') => {
        setToast({ message, type })
        setTimeout(() => setToast(null), 4000)
    }

    const monthlyTotal = subscriptions.reduce((sum, s) => {
        if (s.billing_cycle === 'monthly') return sum + s.amount
        if (s.billing_cycle === 'yearly') return sum + s.amount / 12
        if (s.billing_cycle === 'weekly') return sum + s.amount * 4.33
        if (s.billing_cycle === 'quarterly') return sum + s.amount / 3
        return sum
    }, 0)

    const yearlyTotal = subscriptions.reduce((sum, s) => {
        if (s.billing_cycle === 'monthly') return sum + s.amount * 12
        if (s.billing_cycle === 'yearly') return sum + s.amount
        if (s.billing_cycle === 'weekly') return sum + s.amount * 52
        if (s.billing_cycle === 'quarterly') return sum + s.amount * 4
        return sum
    }, 0)

    const upcomingCount = subscriptions.filter(s => {
        if (!s.next_payment) return false
        const days = (new Date(s.next_payment) - new Date()) / (1000 * 60 * 60 * 24)
        return days <= 7 && days >= 0
    }).length

    return (
        <div>
            <div className="page-header">
                <div className="page-header-row">
                    <div>
                        <h2>📊 Dashboard</h2>
                        <p>Your subscription overview at a glance</p>
                    </div>
                    <div style={{ display: 'flex', gap: 10 }}>
                        <button
                            className="btn btn-danger"
                            onClick={handleClearData}
                            disabled={scanning}
                            title="Remove all subscriptions, emails, and scan data"
                            style={{ background: 'rgba(244, 63, 94, 0.1)', border: '1px solid rgba(244, 63, 94, 0.3)', color: 'var(--accent-rose)' }}
                        >
                            🗑️ Clear Data
                        </button>
                        <button
                            className="btn btn-secondary"
                            onClick={handleDemoScan}
                            disabled={scanning}
                            title="Test with sample billing emails — no real email needed!"
                        >
                            {scanning ? <><span className="spinner"></span> Scanning...</> : <>🧪 Demo Scan</>}
                        </button>
                        <button
                            className="btn btn-primary"
                            onClick={handleScan}
                            disabled={scanning}
                        >
                            {scanning ? <><span className="spinner"></span> Scanning...</> : <>📡 Scan Inbox</>}
                        </button>
                    </div>
                </div>
            </div>

            {scanning && (
                <div className="card" style={{ marginBottom: 24 }}>
                    <div className="scan-progress">
                        <div className="scan-icon">📡</div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'flex-start', maxWidth: 300, margin: '0 auto' }}>
                            <div className={`scan-step ${scanStep >= 1 ? (scanStep > 1 ? 'done' : 'active') : ''}`}>
                                <span className="step-indicator">{scanStep > 1 ? '✓' : '1'}</span>
                                Connecting to Gmail API...
                            </div>
                            <div className={`scan-step ${scanStep >= 2 ? (scanStep > 2 ? 'done' : 'active') : ''}`}>
                                <span className="step-indicator">{scanStep > 2 ? '✓' : '2'}</span>
                                Fetching billing emails (last 200)...
                            </div>
                            <div className={`scan-step ${scanStep >= 3 ? (scanStep > 3 ? 'done' : 'active') : ''}`}>
                                <span className="step-indicator">{scanStep > 3 ? '✓' : '3'}</span>
                                AI analyzing subscriptions...
                            </div>
                            <div className={`scan-step ${scanStep >= 4 ? 'done' : ''}`}>
                                <span className="step-indicator">{scanStep >= 4 ? '✓' : '4'}</span>
                                Updating database...
                            </div>
                        </div>
                    </div>
                </div>
            )}

            <div className="stats-grid">
                <StatsCard icon="💳" value={`₹${Math.round(monthlyTotal).toLocaleString('en-IN')}`} label="Monthly Spend" color="indigo" />
                <StatsCard icon="📆" value={`₹${Math.round(yearlyTotal).toLocaleString('en-IN')}`} label="Yearly Projection" color="emerald" />
                <StatsCard icon="📦" value={subscriptions.length} label="Active Subscriptions" color="amber" />
                <StatsCard icon="⚠️" value={upcomingCount} label="Due This Week" color="rose" />
            </div>

            <div className="filter-bar">
                {CATEGORIES.map(cat => (
                    <button
                        key={cat}
                        className={`filter-chip ${filterCat === cat ? 'active' : ''}`}
                        onClick={() => setFilterCat(cat)}
                    >
                        {cat === 'all' ? '🏷️ All' : cat.replace('_', ' ')}
                    </button>
                ))}
            </div>

            <div className="card">
                <div className="card-header">
                    <span className="card-title">Active Subscriptions</span>
                    <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                        {subscriptions.length} total
                    </span>
                </div>
                {loading ? (
                    <div className="loading-overlay">
                        <div className="loading-dots"><span></span><span></span><span></span></div>
                        <span className="loading-text">Loading subscriptions...</span>
                    </div>
                ) : (
                    <SubscriptionTable
                        subscriptions={subscriptions}
                        onDelete={handleDelete}
                        sortBy={sortBy}
                        onSort={setSortBy}
                    />
                )}
            </div>

            {toast && (
                <div className={`toast toast-${toast.type}`}>
                    {toast.type === 'success' ? '✅' : toast.type === 'error' ? '❌' : 'ℹ️'} {toast.message}
                </div>
            )}
        </div>
    )
}
