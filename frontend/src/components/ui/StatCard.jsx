/** Dashboard statistic tile. tone: navy | gold | success | draft */
export default function StatCard({ icon: Icon, label, value, hint, tone = 'navy', delay = 0 }) {
  return (
    <div className={`stat-card stat-card--${tone}`} style={{ animationDelay: `${delay}ms` }}>
      <span className="stat-card__icon" aria-hidden="true">
        <Icon size={22} />
      </span>
      <div>
        <p className="stat-card__label">{label}</p>
        <p className="stat-card__value">{value}</p>
        {hint && <p className="stat-card__hint">{hint}</p>}
      </div>
    </div>
  );
}
