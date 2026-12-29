import test from "node:test";
import assert from "node:assert/strict";
import { canonicalPhone } from "./phone.js";

test("canonicalizes Pakistani mobile number formats to one value", () => {
  assert.equal(canonicalPhone("0333 1765130"), "+923331765130");
  assert.equal(canonicalPhone("0333-1765130"), "+923331765130");
  assert.equal(canonicalPhone("+923331765130"), "+923331765130");
  assert.equal(canonicalPhone("0092 333 1765130"), "+923331765130");
});

test("rejects too short or punctuation-only phone values", () => {
  assert.equal(canonicalPhone("+++++++"), "");
  assert.equal(canonicalPhone("12345"), "");
});
