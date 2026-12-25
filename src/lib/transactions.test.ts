import assert from "node:assert/strict";
import { test } from "node:test";
import { calendarHref, dayCardLabel, recordedAtLabel, shortDayLabel } from "./transactions";

test("day card label", () => {
  assert.equal(dayCardLabel("2026-12-23", "2026-12-23"), "Hari ini");
  assert.equal(dayCardLabel("2026-12-22", "2026-12-23"), "Kemarin");
  assert.equal(dayCardLabel("2026-12-19", "2026-12-23"), "Sabtu, 19 Des");
  assert.equal(dayCardLabel("2025-12-31", "2026-01-02"), "Rabu, 31 Des 2025");
});

test("short day label and calendar links", () => {
  assert.equal(shortDayLabel("2026-12-24", "2026-12-25"), "Kam, 24 Des");
  assert.equal(shortDayLabel("2025-12-31", "2026-01-02"), "Rab, 31 Des 2025");
  assert.equal(calendarHref(), "/transactions?view=calendar");
  assert.equal(calendarHref({ date: "2026-12-09" }), "/transactions?view=calendar&date=2026-12-09");
  assert.equal(calendarHref({ cycle: "2026-10-28" }), "/transactions?view=calendar&cycle=2026-10-28");
});

test("recorded time: UTC from the database shown on WIB time", () => {
  assert.equal(recordedAtLabel("2026-12-22T14:55:10.123", "2026-12-23"), "22 Des, 21.55");
  assert.equal(recordedAtLabel("2026-12-22T14:55:10+00:00", "2026-12-23"), "22 Des, 21.55");
  // Late evening UTC is the next morning in WIB
  assert.equal(recordedAtLabel("2026-12-21T18:05:00", "2026-12-23"), "22 Des, 01.05");
  assert.equal(recordedAtLabel("2025-12-31T17:00:00", "2026-12-23"), "1 Jan, 00.00");
});
