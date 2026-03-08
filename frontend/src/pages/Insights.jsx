import { useState, useEffect } from 'react'
import StatsCard from '../components/StatsCard'

const API_URL = 'http://localhost:8000'

const CATEGORY_COLORS = {
    entertainment: '#a855f7',
    productivity: '#6366f1',
    utilities: '#f59e0b',
    cloud_services: '#22d3ee',
    health: '#10b981',
    education: '#6366f1',
    finance: '#f97316',
    other: '#6b7280',
}

const CATEGORY_ICONS = {
    entertainment: '🎬',
    productivity: '🚀',
    utilities: '⚡',
    cloud_services: '☁️',
    health: '💪',
    education: '📚',
    finance: '💰',
    other: '📦',
}

export default function Insights() {
    const [insights, setInsights] = useState(null)
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        fetchInsights()
    }, [])

    const fetchInsights = async () => {
        try {
            const res = await fetch(`${API_URL}/api/insights`)
            const data = await res.json()
            setInsights(data)
        } catch (err) {
            console.error('Failed to fetch insights:', err)
        } finally {
            setLoading(false)
        }
    }

    if (loading) {
        return (
            <div>
                <div className="page-header">
                    <h2>💡 Financial Insights</h2>
                    <p>AI-powered spending analysis and recommendations</p>
                </div>
                <div className="loading-overlay">
                    <div className="loading-dots"><span></span><span></span><span></span></div>
                    <span className="loading-text">Generating insights...</span>
                </div>
            </div>
        )
    }

    if (!insights || insights.subscription_count === 0) {
        return (
            <div>
                <div className="page-header">
                    <h2>💡 Financial Insights</h2>
                </div>
                <div className="empty-state">
                    <div className="empty-icon">📉</div>
                    <h3>No data available</h3>
                    <p>Scan your inbox first to see financial insights.</p>
                </div>
            </div>
        )
    }

    const totalCategories = Object.values(insights.category_breakdown || {}).reduce((a, b) => a + b, 0) || 1
    const sortedCategories = Object.entries(insights.category_breakdown || {}).sort(([, a], [, b]) => b - a)

    return (
        <div>
            <div className="page-header">
                <h2>💡 Financial Insights</h2>
                <p>AI-powered spending analysis and recommendations</p>
            </div>

            <div className="stats-grid">
                <StatsCard icon="💳" value={`₹${Math.round(insights.total_monthly).toLocaleString('en-IN')}`} label="Total Monthly" color="indigo" />
                <StatsCard icon="📅" value={`₹${Math.round(insights.total_yearly).toLocaleString('en-IN')}`} label="Yearly Projection" color="emerald" />
                <StatsCard icon="📦" value={insights.subscription_count} label="Active Services" color="amber" />
                <StatsCard icon="💰" value={`₹${Math.round(insights.total_monthly / Math.max(insights.subscription_count, 1)).toLocaleString('en-IN')}`} label="Avg per Service" color="rose" />
            </div>

            <div className="insights-grid">
                <div className="card">
                    <div className="card-header">
                        <span className="card-title">Spending by Category</span>
                    </div>

                    <div className="category-bar">
                        {sortedCategories.map(([cat, amount]) => (
                            <div
                                key={cat}
                                className="category-bar-segment"
                                style={{
                                    width: `${(amount / totalCategories) * 100}%`,
                                    background: CATEGORY_COLORS[cat] || CATEGORY_COLORS.other,
                                }}
                                title={`${cat}: ₹${Math.round(amount)}/mo`}
                            />
                        ))}
                    </div>

                    <div className="category-legend">
                        {sortedCategories.map(([cat, amount]) => (
                            <div key={cat} className="legend-item">
                                <span className="legend-dot" style={{ background: CATEGORY_COLORS[cat] || CATEGORY_COLORS.other }} />
                                <span>{(CATEGORY_ICONS[cat] || '📦')} {cat.replace('_', ' ')}</span>
                                <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                                    ₹{Math.round(amount).toLocaleString('en-IN')}
                                </span>
                            </div>
                        ))}
                    </div>

                    <div style={{ marginTop: 24 }}>
                        {sortedCategories.map(([cat, amount]) => {
                            const pct = ((amount / totalCategories) * 100).toFixed(1)
                            return (
                                <div key={cat} style={{
                                    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                                    padding: '10px 0', borderBottom: '1px solid var(--border-color)',
                                }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                        <span>{CATEGORY_ICONS[cat] || '📦'}</span>
                                        <span style={{ textTransform: 'capitalize', fontWeight: 500 }}>
                                            {cat.replace('_', ' ')}
                                        </span>
                                    </div>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                                        <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{pct}%</span>
                                        <span style={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>
                                            ₹{Math.round(amount).toLocaleString('en-IN')}/mo
                                        </span>
                                    </div>
                                </div>
                            )
                        })}
                    </div>
                </div>

                <div className="card">
                    <div className="card-header">
                        <span className="card-title">🤖 AI Suggestions</span>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                        {(insights.suggestions || []).map((suggestion, i) => (
                            <div key={i} className="insight-suggestion">
                                <span className="suggestion-icon">💡</span>
                                <p>{suggestion}</p>
                            </div>
                        ))}
                        {(!insights.suggestions || insights.suggestions.length === 0) && (
                            <div className="empty-state" style={{ padding: '30px 20px' }}>
                                <p>Configure your AI API key in Settings to get personalized suggestions.</p>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    )
}
