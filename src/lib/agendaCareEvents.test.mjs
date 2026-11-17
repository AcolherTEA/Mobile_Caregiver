import assert from "node:assert/strict";
import { test } from "node:test";

/** Espelha o filtro de care events em agendaDayItems (timezone Fortaleza). */
function fortalezaDateKey(iso) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Fortaleza",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(iso));
}

function minutesOnDay(iso) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "America/Fortaleza",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date(iso));
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
  const minute = Number(parts.find((p) => p.type === "minute")?.value ?? "0");
  return hour * 60 + minute;
}

function careEventsForDay(careEvents, dateKey) {
  return careEvents
    .filter((o) => fortalezaDateKey(o.effectiveAt) === dateKey)
    .map((o) => ({
      kind: "care_event",
      title: o.title,
      startMin: minutesOnDay(o.effectiveAt),
      status: o.status,
    }))
    .sort((a, b) => a.startMin - b.startMin);
}

test("care events filter by Fortaleza day key", () => {
  const items = careEventsForDay(
    [
      {
        title: "ABA",
        effectiveAt: "2026-11-17T17:00:00.000Z",
        status: "PENDING",
      },
      {
        title: "Outro",
        effectiveAt: "2026-11-18T17:00:00.000Z",
        status: "PENDING",
      },
    ],
    "2026-11-17",
  );
  assert.equal(items.length, 1);
  assert.equal(items[0].title, "ABA");
  assert.equal(items[0].kind, "care_event");
  assert.equal(items[0].startMin, 14 * 60); // 17:00Z = 14:00 Fortaleza
});

test("care events sort by start time", () => {
  const items = careEventsForDay(
    [
      {
        title: "Tarde",
        effectiveAt: "2026-11-17T18:00:00.000Z",
        status: "ATTENDED",
      },
      {
        title: "Manhã",
        effectiveAt: "2026-11-17T12:00:00.000Z",
        status: "PENDING",
      },
    ],
    "2026-11-17",
  );
  assert.equal(items.map((i) => i.title).join(","), "Manhã,Tarde");
});
