/**
 * Prep/cook times for display: "45 min", "1 hr", "1 hr 30 min", "2 hr 5 min".
 * Stored values stay whole minutes; this only changes how they read.
 */
export function formatMinutes(minutes: number): string {
  const total = Math.max(0, Math.round(minutes));
  if (total < 60) return `${total} min`;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return m ? `${h} hr ${m} min` : `${h} hr`;
}
