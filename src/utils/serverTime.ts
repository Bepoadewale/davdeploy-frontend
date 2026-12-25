/**
 * The API stores times in UTC but some responses omit the zone
 * (for example "2026-12-25T09:30:47.031678"). JavaScript reads a zone-less
 * ISO date-time as local time, which shifts it by the viewer's UTC offset.
 */
const ZONE_SUFFIX = /(Z|[+-]\d{2}:?\d{2})$/i;
const DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;

export function serverDate(value: string): Date {
  const text = value.trim();
  return new Date(DATE_TIME.test(text) && !ZONE_SUFFIX.test(text) ? `${text}Z` : text);
}

export function serverTime(value: string | null | undefined): number {
  return value ? serverDate(value).getTime() || 0 : 0;
}
