/** Today as an ISO date (YYYY-MM-DD) in local time, the format of the review date. */
export function isoDate(date = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/**
 * Whether the last review is more than a year ago, as the policy requires a review at least once a year.
 * An asset that was never reviewed is overdue.
 */
export function isReviewOverdue(asset: { lastReviewed?: string }, today = isoDate()): boolean {
  if (!asset.lastReviewed) return true;
  const [year, rest] = [asset.lastReviewed.slice(0, 4), asset.lastReviewed.slice(4)];
  return today > `${Number(year) + 1}${rest}`;
}

/** An error for a review date that is no ISO date or lies in the future, otherwise undefined. */
export function validateReview(lastReviewed: string | undefined, today = isoDate()): string | undefined {
  if (lastReviewed === undefined) return undefined;
  const date = new Date(`${lastReviewed}T00:00:00`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(lastReviewed) || Number.isNaN(date.getTime()) || isoDate(date) !== lastReviewed) {
    return `Review date is not a date: ${lastReviewed}`;
  }
  return lastReviewed > today ? "Review date lies in the future" : undefined;
}
