/** Pure helpers for filtering, sorting and summarising announcements. */

import { PRIORITY_RANK } from './constants';

const timestamp = (a) => new Date(a.publishedAt || a.updatedAt || a.createdAt).getTime() || 0;

export function sortByDateDesc(list) {
  return [...list].sort((a, b) => timestamp(b) - timestamp(a) || b.id - a.id);
}

export function sortByPriorityThenDate(list) {
  return [...list].sort(
    (a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] || timestamp(b) - timestamp(a),
  );
}

/** Unique courses as [{ code, name }] sorted by code. */
export function uniqueCourses(list) {
  const map = new Map();
  for (const a of list) if (!map.has(a.courseCode)) map.set(a.courseCode, a.courseName);
  return [...map.entries()]
    .map(([code, name]) => ({ code, name }))
    .sort((a, b) => a.code.localeCompare(b.code));
}

/**
 * @param {object[]} list
 * @param {{search?: string, course?: string, priority?: string, status?: 'published'|'draft'|''}} filters
 */
export function filterAnnouncements(list, { search = '', course = '', priority = '', status = '' } = {}) {
  const terms = search.toLowerCase().split(/\s+/).filter(Boolean);
  return list.filter((a) => {
    if (course && a.courseCode !== course) return false;
    if (priority && a.priority !== priority) return false;
    if (status === 'published' && !a.isPublished) return false;
    if (status === 'draft' && a.isPublished) return false;
    if (terms.length === 0) return true;
    const haystack = `${a.title} ${a.description} ${a.courseCode} ${a.courseName} ${a.instructorName}`.toLowerCase();
    return terms.every((term) => haystack.includes(term));
  });
}
