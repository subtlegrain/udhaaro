import type { Lang } from './format';
// Placeholder: AD dates. Replaced by Bikram Sambat on feature/i18n-bs-dates.
export function formatDate(ms: number, _lang: Lang): string {
  return new Date(ms).toISOString().slice(0, 10);
}
export function formatShortDate(ms: number, lang: Lang): string {
  return formatDate(ms, lang);
}
