const test = require("node:test");
const assert = require("node:assert/strict");
const Case = require("../model/case");
const { reviewCase } = require("../controllers/dashboardController");

function responseMock() {
  return {
    statusCode: 200,
    body: undefined,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    }
  };
}

test("scrutiny review requires an objection reason", async () => {
  const res = responseMock();
  await reviewCase({ params: { caseId: "507f1f77bcf86cd799439011" }, body: { action: "object" } }, res);

  assert.equal(res.statusCode, 400);
  assert.match(res.body.error, /reason is required/i);
});

test("approving a filing moves it into the cause-list eligible status", async (t) => {
  const originalFindOneAndUpdate = Case.findOneAndUpdate;
  let updateQuery;
  let updateDocument;
  Case.findOneAndUpdate = async (query, update) => {
    updateQuery = query;
    updateDocument = update;
    return { status: "Pending" };
  };
  t.after(() => {
    Case.findOneAndUpdate = originalFindOneAndUpdate;
  });

  const res = responseMock();
  await reviewCase({
    params: { caseId: "507f1f77bcf86cd799439011" },
    body: { action: "approve" }
  }, res);

  assert.deepEqual(updateQuery.status, { $in: ["Under Scrutiny", "Under Objection"] });
  assert.equal(updateDocument.$set.status, "Pending");
  assert.equal(res.body.status, "Pending");
});

test("objecting to a filing stores the reason and a seven-day correction deadline", async (t) => {
  const originalFindOneAndUpdate = Case.findOneAndUpdate;
  let updateDocument;
  Case.findOneAndUpdate = async (_query, update) => {
    updateDocument = update;
    return { status: "Under Objection" };
  };
  t.after(() => {
    Case.findOneAndUpdate = originalFindOneAndUpdate;
  });

  const startedAt = Date.now();
  const res = responseMock();
  await reviewCase({
    params: { caseId: "507f1f77bcf86cd799439011" },
    body: { action: "object", reason: "Attach a signed affidavit" }
  }, res);

  assert.equal(updateDocument.$set.status, "Under Objection");
  assert.equal(updateDocument.$set.scrutinyReason, "Attach a signed affidavit");
  assert.ok(updateDocument.$set.scrutinyDeadline.getTime() >= startedAt + 7 * 86400000);
  assert.equal(res.body.status, "Under Objection");
});
