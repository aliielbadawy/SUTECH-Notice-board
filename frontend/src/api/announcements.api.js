/**
 * Announcement endpoints (see backend/README.md -> "Announcements").
 *
 *   GET    /api/announcements?course=&priority=&scope=all|mine&limit=1..100&offset=
 *            -> { announcements: Announcement[], pagination: { total, limit, offset } }
 *   GET    /api/announcements/:id            -> { announcement }
 *   POST   /api/announcements                -> 201 { announcement }
 *            body { title, description, courseCode, courseName, priority?, publish? }
 *   PUT    /api/announcements/:id            -> { announcement }
 *            body { title, description, courseCode, courseName, priority? }
 *   PATCH  /api/announcements/:id/publish    -> { announcement }   body { published }
 *   DELETE /api/announcements/:id            -> 204
 */

import { apiRequest } from './client';

const PAGE_SIZE = 100; // backend maximum
const MAX_PAGES = 20; // safety cap: 2,000 announcements

export function listAnnouncements(query, signal) {
  return apiRequest('/announcements', { query, signal });
}

/**
 * Fetches every page for the given filters. The backend has no free-text
 * search, so the UI loads the visible set once and searches it client-side.
 */
export async function listAllAnnouncements(query = {}, signal) {
  const all = [];
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const { announcements, pagination } = await listAnnouncements(
      { ...query, limit: PAGE_SIZE, offset: page * PAGE_SIZE },
      signal,
    );
    all.push(...announcements);
    if (announcements.length < PAGE_SIZE || all.length >= pagination.total) break;
  }
  return all;
}

export async function getAnnouncement(id, signal) {
  const { announcement } = await apiRequest(`/announcements/${encodeURIComponent(id)}`, { signal });
  return announcement;
}

/** @param {{title, description, courseCode, courseName, priority, publish}} data */
export async function createAnnouncement(data) {
  const { announcement } = await apiRequest('/announcements', { method: 'POST', body: data });
  return announcement;
}

/** @param {{title, description, courseCode, courseName, priority}} data */
export async function updateAnnouncement(id, data) {
  const { announcement } = await apiRequest(`/announcements/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: data,
  });
  return announcement;
}

export async function setAnnouncementPublished(id, published) {
  const { announcement } = await apiRequest(`/announcements/${encodeURIComponent(id)}/publish`, {
    method: 'PATCH',
    body: { published },
  });
  return announcement;
}

export async function deleteAnnouncement(id) {
  await apiRequest(`/announcements/${encodeURIComponent(id)}`, { method: 'DELETE' });
}
