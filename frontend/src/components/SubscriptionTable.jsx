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

export default function SubscriptionTable({ subscriptions, onDelete, sortBy, onSort }) {
    if (!subscriptions || subscriptions.length === 0) {
        return (
            <div className="empty-state">
                <div className="empty-icon">📭</div>
                <h3>No subscriptions yet</h3>
                <p>Click "Scan Inbox" to detect subscriptions from your Gmail, or try "Demo Scan" to see sample data.</p>
            </div>
        )
    }

    const columns = [
        { key: 'service_name', label: 'Service' },
        { key: 'amount_desc', label: 'Amount' },
        { key: 'billing_cycle', label: 'Cycle' },
        { key: 'next_payment', label: 'Next Payment' },
        { key: 'category', label: 'Category' },
    ]

    return (
        <div className="table-container">
            <table className="data-table">
                <thead>
                    <tr>
                        {columns.map(col => (
                            <th
                                key={col.key}
                                className={sortBy === col.key ? 'sorted' : ''}
                                onClick={() => onSort(col.key)}
                            >
                                {col.label} {sortBy === col.key ? '↓' : ''}
                            </th>
                        ))}
                        <th></th>
                    </tr>
                </thead>
                <tbody>
                    {subscriptions.map(sub => {
                        const initial = sub.service_name.charAt(0).toUpperCase()
                        const color = CATEGORY_COLORS[sub.category] || CATEGORY_COLORS.other
                        const icon = CATEGORY_ICONS[sub.category] || '📦'
                        const formattedDate = sub.next_payment
                            ? new Date(sub.next_payment + 'T00:00:00').toLocaleDateString('en-IN', {
                                month: 'short',
                                day: 'numeric',
                            })
                            : '—'

                        return (
                            <tr key={sub.id}>
                                <td>
                                    <div className="service-cell">
                                        <div
                                            className="service-icon"
                                            style={{ background: `${color}18`, color: color }}
                                        >
                                            {initial}
                                        </div>
                                        {sub.service_name}
                                    </div>
                                </td>
                                <td className="amount-cell">
                                    {sub.currency || '₹'}{Number(sub.amount).toLocaleString('en-IN')}
                                </td>
                                <td>
                                    <span className="cycle-pill">{sub.billing_cycle}</span>
                                </td>
                                <td style={{ fontWeight: 500 }}>{formattedDate}</td>
                                <td>
                                    <span className={`badge badge-${sub.category || 'other'}`}>
                                        {icon} {(sub.category || 'other').replace('_', ' ')}
                                    </span>
                                </td>
                                <td>
                                    {onDelete && (
                                        <button
                                            className="btn btn-danger btn-sm btn-icon"
                                            onClick={() => onDelete(sub.id)}
                                            title="Remove"
                                        >
                                            ✕
                                        </button>
                                    )}
                                </td>
                            </tr>
                        )
                    })}
                </tbody>
            </table>
        </div>
    )
}
