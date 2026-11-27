const test = require("node:test");
const assert = require("node:assert/strict");
const {
  calculatePriority,
  estimateCaseTime,
  generateDailyCauseList
} = require("../utils/priorityEngine");

test("priority age is normalized over one year and never becomes invalid", () => {
  const priority = calculatePriority({
    caseType: "civil",
    stage: "evidence",
    createdAt: new Date(Date.now() - 400 * 24 * 60 * 60 * 1000)
  });

  assert.equal(priority.breakdown.age.factor, 1);
  assert.ok(Number.isFinite(priority.score));
});

test("cause lists exclude terminal cases and honor persisted duration", () => {
  const list = generateDailyCauseList([
    { caseType: "civil", stage: "admission", status: "Pending", scheduledMinutes: 45 },
    { caseType: "civil", stage: "arguments", status: "Disposed" },
    { caseType: "criminal", stage: "hearing", status: "Withdrawn" }
  ], 60);

  assert.equal(estimateCaseTime({ stage: "admission", scheduledMinutes: 45 }), 45);
  assert.equal(list.summary.casesFiled, 1);
  assert.equal(list.summary.casesScheduled, 1);
  assert.equal(list.dailyCauseList[0].estimatedTime, 45);
});

test("scheduler rejects invalid time budgets", () => {
  assert.throws(() => generateDailyCauseList([], 0), RangeError);
  assert.throws(() => generateDailyCauseList([], 30, 1), RangeError);
});

test("unknown categories and stages cannot resolve inherited object properties", () => {
  const priority = calculatePriority({ caseType: "constructor", stage: "__proto__" });

  assert.equal(priority.breakdown.category.factor, 0.5);
  assert.equal(priority.breakdown.stage.factor, 0.2);
  assert.ok(Number.isFinite(priority.score));
});
