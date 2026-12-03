import { describe, expect, it } from "vitest";
import { isoDate, isReviewOverdue, validateReview } from "../review";

describe("review", () => {
  it("formats dates in local time", () => {
    expect(isoDate(new Date(2026, 0, 5))).toBe("2026-01-05");
  });

  it("is overdue more than a year after the last review, or without one", () => {
    expect(isReviewOverdue({ lastReviewed: "2025-12-03" }, "2026-12-03")).toBe(false);
    expect(isReviewOverdue({ lastReviewed: "2025-12-02" }, "2026-12-03")).toBe(true);
    expect(isReviewOverdue({}, "2026-12-03")).toBe(true);
  });

  it("accepts past ISO dates only", () => {
    expect(validateReview(undefined)).toBeUndefined();
    expect(validateReview("2026-12-03", "2026-12-03")).toBeUndefined();
    expect(validateReview("2026-12-04", "2026-12-03")).toBe("Review date lies in the future");
    expect(validateReview("03.12.2026")).toBe("Review date is not a date: 03.12.2026");
    expect(validateReview("2026-02-30")).toBe("Review date is not a date: 2026-02-30");
  });
});
