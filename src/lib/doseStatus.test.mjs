import assert from "node:assert/strict";
import { test } from "node:test";

/** Contrato de resolveDoseStatus (medicationDaySlots). */
function resolveDoseStatus(admin, plannedMinutes, nowMin) {
  if (admin) {
    if (admin.status === "SKIPPED") return "skipped";
    if (admin.status === "DIFFERENT") return "different";
    if (admin.varianceFlags?.includes("LATE")) return "late";
    return "given";
  }
  if (plannedMinutes < nowMin - 5) return "overdue";
  return "pending";
}

test("overdue when past planned without admin", () => {
  assert.equal(resolveDoseStatus(undefined, 8 * 60, 12 * 60), "overdue");
});

test("pending near planned time", () => {
  assert.equal(resolveDoseStatus(undefined, 12 * 60, 12 * 60), "pending");
});

test("maps DIFFERENT SKIPPED LATE", () => {
  assert.equal(resolveDoseStatus({ status: "DIFFERENT" }, 0, 0), "different");
  assert.equal(resolveDoseStatus({ status: "SKIPPED" }, 0, 0), "skipped");
  assert.equal(
    resolveDoseStatus({ status: "AS_PLANNED", varianceFlags: ["LATE"] }, 0, 0),
    "late",
  );
  assert.equal(resolveDoseStatus({ status: "AS_PLANNED" }, 0, 0), "given");
});
