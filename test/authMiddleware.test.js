const test = require("node:test");
const assert = require("node:assert/strict");
const isAuth = require("../middlewares/isAuth");
const checkRole = require("../middlewares/checkRole");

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
    },
    render(view) {
      this.body = view;
      return this;
    },
    redirect(path) {
      this.body = path;
      return this;
    },
    flash() {}
  };
}

test("unauthenticated API requests receive a JSON 401", () => {
  const res = responseMock();
  isAuth({ path: "/api/cases", isAuthenticated: () => false }, res, () => {
    assert.fail("request should not pass authentication");
  });
  assert.equal(res.statusCode, 401);
  assert.deepEqual(res.body, { error: "Authentication required" });
});

test("role middleware denies wrong and disabled accounts", () => {
  const middleware = checkRole("COURTMASTER");
  for (const user of [{ role: "LAWYER" }, { role: "COURTMASTER", isActive: false }]) {
    const res = responseMock();
    middleware({ path: "/api/case-action", user }, res, () => {
      assert.fail("unauthorized account should not pass");
    });
    assert.equal(res.statusCode, 403);
    assert.deepEqual(res.body, { error: "This account is not authorized" });
  }
});

test("allowed role passes role middleware", () => {
  const req = { path: "/api/case-action", user: { role: "COURTMASTER", isActive: true } };
  const res = responseMock();
  let continued = false;
  checkRole("COURTMASTER")(req, res, () => { continued = true; });
  assert.equal(continued, true);
});
