import { Link } from 'react-router';
import { CalendarDays, UserRound } from 'lucide-react';
import { CourseChip, PriorityBadge, StatusBadge } from '../ui/Badges';
import { excerpt, formatDate, formatRelative } from '../../utils/format';

/**
 * Announcement summary card.
 * @param {object}  announcement  backend Announcement object
 * @param {boolean} [linked=true] whole card links to the details page
 * @param {'default'|'highlight'} [variant]
 * @param {number}  [index]       used to stagger the entrance animation
 */
export default function AnnouncementCard({ announcement: a, linked = true, variant = 'default', index = 0, showStatus = false }) {
  const date = a.publishedAt || a.updatedAt || a.createdAt;
  const classes = [
    'announcement-card',
    `announcement-card--${a.priority}`,
    variant === 'highlight' && 'announcement-card--highlight',
    linked && 'announcement-card--interactive',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <article className={classes} style={{ animationDelay: `${Math.min(index, 8) * 45}ms` }}>
      <div className="announcement-card__meta">
        <CourseChip code={a.courseCode || 'COURSE'} />
        <PriorityBadge priority={a.priority} />
        {(showStatus || !a.isPublished) && <StatusBadge published={a.isPublished} />}
      </div>

      <div>
        <h3 className="announcement-card__title">
          {linked ? (
            <Link to={`/announcements/${a.id}`} className="stretched-link">
              {a.title}
            </Link>
          ) : (
            a.title || 'Untitled announcement'
          )}
        </h3>
        {a.courseName && <p className="announcement-card__course">{a.courseName}</p>}
      </div>

      <p className="announcement-card__excerpt">{excerpt(a.description) || 'No description yet.'}</p>

      <footer className="announcement-card__footer">
        <span className="meta-item">
          <UserRound size={14} aria-hidden="true" />
          {a.instructorName}
        </span>
        <span className="meta-item">
          <CalendarDays size={14} aria-hidden="true" />
          {date ? (
            <time dateTime={date} title={formatDate(date)}>
              {a.isPublished ? formatRelative(date) : `Edited ${formatRelative(date)}`}
            </time>
          ) : (
            'Not published yet'
          )}
        </span>
      </footer>
    </article>
  );
}
