import assert from "node:assert/strict";
import test from "node:test";
import { restoreApiRequestUrl } from "./vercelHandler.js";

test("restores nested API paths and preserves request query parameters", () => {
  const req = { url: "/api/index?__apiPath=auth%2Flogin&next=%2Faccount" };

  restoreApiRequestUrl(req);

  assert.equal(req.url, "/api/auth/login?next=%2Faccount");
});

test("leaves direct API URLs unchanged", () => {
  const req = { url: "/api/cars?status=available" };

  restoreApiRequestUrl(req);

  assert.equal(req.url, "/api/cars?status=available");
});
