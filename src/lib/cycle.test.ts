import { test } from "node:test";
import assert from "node:assert/strict";
import {
  getCycleRange,
  shiftCycle,
  cycleLength,
  isPartialCycle,
  addDays,
  isWeekend,
  targetFor,
  cycleShortRange,
  isDateString,
} from "./cycle";

test("weekend detection and per-day target", () => {
  assert.equal(isWeekend("2026-12-05"), true); // Saturday
  assert.equal(isWeekend("2026-12-06"), true); // Sunday
  assert.equal(isWeekend("2026-12-07"), false); // Monday
  assert.equal(isWeekend("2026-12-04"), false); // Friday
  const targets = { weekday: 100_000, weekend: 200_000 };
  assert.equal(targetFor("2026-12-05", targets), 200_000);
  assert.equal(targetFor("2026-12-07", targets), 100_000);
});

test("27th belongs to the previous cycle, 28th starts a new one", () => {
  assert.deepEqual(getCycleRange("2026-11-27"), { start: "2026-10-28", end: "2026-11-27" });
  assert.deepEqual(getCycleRange("2026-11-28"), { start: "2026-11-28", end: "2026-12-27" });
});

test("year rollover", () => {
  assert.deepEqual(getCycleRange("2026-12-31"), { start: "2026-12-28", end: "2027-01-27" });
  assert.deepEqual(getCycleRange("2027-01-01"), { start: "2026-12-28", end: "2027-01-27" });
  assert.deepEqual(getCycleRange("2027-01-27"), { start: "2026-12-28", end: "2027-01-27" });
  assert.deepEqual(getCycleRange("2027-01-28"), { start: "2027-01-28", end: "2027-02-27" });
});

test("February, including leap years", () => {
  assert.deepEqual(getCycleRange("2026-02-28"), { start: "2026-02-28", end: "2026-03-27" });
  assert.deepEqual(getCycleRange("2026-02-27"), { start: "2026-01-28", end: "2026-02-27" });
  assert.deepEqual(getCycleRange("2028-02-29"), { start: "2028-02-28", end: "2028-03-27" });
  assert.equal(cycleLength("2026-01-28"), 31); // 28 Jan – 27 Feb
  assert.equal(cycleLength("2026-02-28"), 28); // 28 Feb – 27 Mar (non-leap)
  assert.equal(cycleLength("2028-02-28"), 29); // leap year
});

test("example from the spec: 9 Dec 2026 is in 28 Nov – 27 Dec", () => {
  assert.deepEqual(getCycleRange("2026-12-09"), { start: "2026-11-28", end: "2026-12-27" });
});

test("shiftCycle crosses years both ways", () => {
  assert.equal(shiftCycle("2026-12-28", 1), "2027-01-28");
  assert.equal(shiftCycle("2027-01-28", -1), "2026-12-28");
  assert.equal(shiftCycle("2026-11-28", -5), "2026-06-28");
});

test("partial cycle before data start", () => {
  assert.equal(isPartialCycle("2026-02-28"), true);
  assert.equal(isPartialCycle("2026-03-28"), false);
});

test("addDays across month/year", () => {
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(addDays("2028-02-28", 1), "2028-02-29");
});

test("short cycle label spans the year end", () => {
  assert.equal(cycleShortRange("2026-11-28"), "28 Nov – 27 Des");
  assert.equal(cycleShortRange("2026-12-28"), "28 Des – 27 Jan");
});

test("isDateString accepts only YYYY-MM-DD", () => {
  assert.equal(isDateString("2026-12-28"), true);
  assert.equal(isDateString("2026-12"), false);
  assert.equal(isDateString("28-12-2026"), false);
  assert.equal(isDateString(undefined), false);
});
