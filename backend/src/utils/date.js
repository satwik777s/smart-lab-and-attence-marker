/**
 * Normalizes a date input (YYYY-MM-DD string, ISO string, or Date object)
 * to UTC midnight (00:00:00.000Z) so daily queries match consistently.
 */
function normalizeDate(input) {
  if (!input) {
    return null;
  }

  if (typeof input === 'string') {
    const trimmed = input.trim();
    const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
    if (dateOnlyMatch) {
      const year = Number(dateOnlyMatch[1]);
      const month = Number(dateOnlyMatch[2]);
      const day = Number(dateOnlyMatch[3]);
      const utcDate = new Date(Date.UTC(year, month - 1, day));
      if (
        utcDate.getUTCFullYear() !== year ||
        utcDate.getUTCMonth() !== month - 1 ||
        utcDate.getUTCDate() !== day
      ) {
        return null;
      }
      return utcDate;
    }
  }

  const parsed = new Date(input);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }

  return new Date(Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate()));
}

/**
 * Formats a Date object as YYYY-MM-DD in UTC.
 */
function formatDateKey(date) {
  const normalized = normalizeDate(date);
  return normalized ? normalized.toISOString().slice(0, 10) : null;
}

module.exports = { normalizeDate, formatDateKey };
