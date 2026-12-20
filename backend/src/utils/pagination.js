/**
 * Parses ?page=&limit=&sort=&order= into safe values.
 */
export function parsePagination(query = {}, { defaultLimit = 10, maxLimit = 200 } = {}) {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const rawLimit = parseInt(query.limit, 10);
  const limit = Math.min(maxLimit, Math.max(1, Number.isFinite(rawLimit) ? rawLimit : defaultLimit));
  const sortOrder = String(query.order || 'desc').toLowerCase() === 'asc' ? 1 : -1;
  return { page, limit, skip: (page - 1) * limit, sortOrder };
}

export function buildMeta({ total, page, limit }) {
  const totalPages = Math.max(1, Math.ceil(total / limit));
  return {
    total,
    page,
    limit,
    totalPages,
    hasNextPage: page < totalPages,
    hasPrevPage: page > 1,
  };
}

/** Escapes user input before using it inside a RegExp. */
export function escapeRegex(value = '') {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function buildSort(query = {}, allowed = [], fallback = 'createdAt') {
  const { sortOrder } = parsePagination(query);
  const field = allowed.includes(query.sort) ? query.sort : fallback;
  return { [field]: sortOrder };
}
