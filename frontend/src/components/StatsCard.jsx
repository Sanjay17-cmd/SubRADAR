export default function StatsCard({ icon, value, label, color = 'indigo' }) {
    return (
        <div className={`stat-card ${color}`}>
            <div className={`stat-icon ${color}`}>{icon}</div>
            <div className="stat-info">
                <h3>{value}</h3>
                <p>{label}</p>
            </div>
        </div>
    )
}
