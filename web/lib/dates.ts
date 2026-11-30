// This file has the date helpers: adding days, formatting dates, and checking a deadline.

import { Days } from "@/lib/types";

// A date input gives "2026-12-01". An empty one means today.
export function toDate(text: string) {
  if (text === "") return new Date();
  return new Date(`${text}T00:00`);
}

// Today as "2026-12-01", the way a date input wants it.
export function todayText() {
  return new Date().toLocaleDateString("en-CA");
}

export function addDays(date: Date, days: number) {
  const newDate = new Date(date);
  newDate.setDate(newDate.getDate() + days);
  return newDate;
}

// "Dec 1, 2026"
export function formatDate(date: Date) {
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

// "1 day", "1,200 days", or "Same day" for 0
export function daysText(days: number) {
  if (days === 0) return "Same day";
  return days === 1 ? "1 day" : `${days.toLocaleString("en-US")} days`;
}

// Compares the deadline with the three forecast dates.
export function checkDeadline(deadline: string, applyDate: string, days: Days) {
  const end = addDays(toDate(deadline), 1);
  const start = toDate(applyDate);

  if (end <= start) return "This is before the day you apply.";
  if (end > addDays(start, days["90"])) return "Safe. About 9 in 10 jobs like this are approved by then.";
  if (end > addDays(start, days["80"])) return "Tight. About 8 in 10 jobs like this are approved by then.";
  if (end > addDays(start, days["50"])) return "Risky. A bit more than half of jobs like this are approved by then.";
  return "Unlikely. Fewer than half of jobs like this are approved by then.";
}
