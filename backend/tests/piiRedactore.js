import test from "node:test";
import assert from "node:assert/strict";
import { redactPII } from "../src/utils/piiRedactor.js";

test("hides OTP and password values", () => {
  const { text, total } = redactPII("Your OTP is 482913. Login password: Sunshine@2024");
  assert.ok(!text.includes("482913"));
  assert.ok(!text.includes("Sunshine@2024"));
  assert.equal(total, 2);
});

test("hides valid card numbers but not random long numbers", () => {
  assert.ok(!redactPII("card 4111 1111 1111 1111").text.includes("4111"));
  assert.equal(redactPII("Order 1234567890123456 shipped").total, 0);
});

test("does not hide ordinary sentences", () => {
  const s = "Password is required for all admin accounts.";
  assert.equal(redactPII(s).text, s);
});