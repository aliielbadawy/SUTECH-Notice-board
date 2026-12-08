'use strict';

/**
 * Data access for announcements. All SQL uses parameterised queries.
 *
 * Visibility rules:
 *   - Students see published announcements only.
 *   - Instructors see all published announcements plus their own drafts
 *     (scope "all"), or only their own announcements (scope "mine").
 *   - Only the owning instructor may edit, publish/unpublish or delete.
 */

const db = require('../db/pool');

const BASE_SELECT = `
  SELECT a.id, a.title, a.description, a.course_code, a.course_name, a.priority,
         a.is_published, a.published_at, a.created_at, a.updated_at,
         a.instructor_id, u.full_name AS instructor_name
    FROM announcements a
    JOIN users u ON u.id = a.instructor_id`;

function toAnnouncement(row) {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    courseCode: row.course_code,
    courseName: row.course_name,
    priority: row.priority,
    isPublished: row.is_published,
    publishedAt: row.published_at,
    instructorId: row.instructor_id,
    instructorName: row.instructor_name,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function canView(row, viewer) {
  if (row.is_published) return true;
  return viewer.role === 'instructor' && row.instructor_id === viewer.id;
}

async function list(viewer, filters) {
  const where = [];
  const params = [];
  const param = (value) => {
    params.push(value);
    return `$${params.length}`;
  };

  if (viewer.role !== 'instructor') {
    where.push('a.is_published = TRUE');
  } else if (filters.scope === 'mine') {
    where.push(`a.instructor_id = ${param(viewer.id)}`);
  } else {
    where.push(`(a.is_published = TRUE OR a.instructor_id = ${param(viewer.id)})`);
  }
  if (filters.course) where.push(`a.course_code = ${param(filters.course)}`);
  if (filters.priority) where.push(`a.priority = ${param(filters.priority)}`);

  const whereSql = `WHERE ${where.join(' AND ')}`;

  const countResult = await db.query(`SELECT COUNT(*)::int AS total FROM announcements a ${whereSql}`, params);

  const rowsResult = await db.query(
    `${BASE_SELECT}
     ${whereSql}
     ORDER BY COALESCE(a.published_at, a.created_at) DESC, a.id DESC
     LIMIT ${param(filters.limit)} OFFSET ${param(filters.offset)}`,
    params,
  );

  return {
    announcements: rowsResult.rows.map(toAnnouncement),
    pagination: { total: countResult.rows[0].total, limit: filters.limit, offset: filters.offset },
  };
}

async function findById(id) {
  const { rows } = await db.query(`${BASE_SELECT} WHERE a.id = $1`, [id]);
  return rows[0] || null;
}

/** Returns the announcement if `viewer` may see it, otherwise null. */
async function findVisibleById(id, viewer) {
  const row = await findById(id);
  return row && canView(row, viewer) ? toAnnouncement(row) : null;
}

/**
 * Explains why an owner-scoped write matched no row.
 * @returns {'not_found'|'forbidden'}
 */
async function ownershipFailure(id) {
  const { rows } = await db.query('SELECT 1 FROM announcements WHERE id = $1', [id]);
  return rows.length === 0 ? 'not_found' : 'forbidden';
}

async function create(instructorId, data) {
  const { rows } = await db.query(
    `INSERT INTO announcements
       (title, description, course_code, course_name, priority, is_published, published_at, instructor_id)
     VALUES ($1, $2, $3, $4, $5, $6, CASE WHEN $6 THEN NOW() END, $7)
     RETURNING id`,
    [data.title, data.description, data.courseCode, data.courseName, data.priority, data.publish, instructorId],
  );
  return toAnnouncement(await findById(rows[0].id));
}

/** @returns {Promise<object|'not_found'|'forbidden'>} */
async function update(id, instructorId, data) {
  const { rowCount } = await db.query(
    `UPDATE announcements
        SET title = $1, description = $2, course_code = $3, course_name = $4,
            priority = $5, updated_at = NOW()
      WHERE id = $6 AND instructor_id = $7`,
    [data.title, data.description, data.courseCode, data.courseName, data.priority, id, instructorId],
  );
  if (rowCount === 0) return ownershipFailure(id);
  return toAnnouncement(await findById(id));
}

/**
 * Publishing sets the publication date (kept if already published);
 * unpublishing returns the announcement to draft and clears the date.
 * @returns {Promise<object|'not_found'|'forbidden'>}
 */
async function setPublished(id, instructorId, published) {
  const { rowCount } = await db.query(
    `UPDATE announcements
        SET is_published = $1,
            published_at = CASE
                             WHEN NOT $1 THEN NULL
                             WHEN is_published THEN published_at
                             ELSE NOW()
                           END,
            updated_at = NOW()
      WHERE id = $2 AND instructor_id = $3`,
    [published, id, instructorId],
  );
  if (rowCount === 0) return ownershipFailure(id);
  return toAnnouncement(await findById(id));
}

/** @returns {Promise<true|'not_found'|'forbidden'>} */
async function remove(id, instructorId) {
  const { rowCount } = await db.query('DELETE FROM announcements WHERE id = $1 AND instructor_id = $2', [
    id,
    instructorId,
  ]);
  if (rowCount === 0) return ownershipFailure(id);
  return true;
}

module.exports = { list, findVisibleById, create, update, setPublished, remove };
