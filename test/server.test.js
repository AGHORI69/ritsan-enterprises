process.env.SENDGRID_API_KEY = process.env.SENDGRID_API_KEY || "SG.test-key-for-unit-tests";
process.env.TO_EMAIL = "to@example.com";
process.env.FROM_EMAIL = "from@example.com";
process.env.RATE_LIMIT_MAX = "1000";

const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const sgMail = require("@sendgrid/mail");

const sent = [];
sgMail.send = async (msg) => {
  sent.push(msg);
  return [{ statusCode: 202 }];
};

const { app } = require("../server");

let server;
let baseUrl;

before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}`;
});

after(() => {
  if (server) server.close();
});

function post(pathname, body) {
  return fetch(`${baseUrl}${pathname}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

test("GET / serves the homepage", async () => {
  const res = await fetch(`${baseUrl}/`);
  assert.equal(res.status, 200);
  const html = await res.text();
  assert.match(html, /Ritsan Enterprises/);
});

test("GET /send-email is not allowed", async () => {
  const res = await fetch(`${baseUrl}/send-email`);
  assert.equal(res.status, 404);
});

test("POST /send-email rejects missing fields", async () => {
  const res = await post("/send-email", { name: "A" });
  assert.equal(res.status, 400);
  const data = await res.json();
  assert.match(data.message, /required/i);
});

test("POST /send-email rejects invalid email", async () => {
  const res = await post("/send-email", {
    name: "Test",
    email: "not-an-email",
    message: "Hello",
  });
  assert.equal(res.status, 400);
});

test("POST /send-email sends escaped HTML", async () => {
  sent.length = 0;
  const res = await post("/send-email", {
    name: 'Evil <img src=x onerror=alert(1)>',
    email: "lead@example.com",
    message: "<script>alert('xss')</script>",
  });
  assert.equal(res.status, 200);
  assert.equal(sent.length, 1);
  const msg = sent[0];
  assert.equal(msg.to, "to@example.com");
  assert.equal(msg.from, "from@example.com");
  assert.ok(!msg.html.includes("<script>"));
  assert.ok(!msg.html.includes("<img src=x"));
  assert.ok(msg.html.includes("&lt;script&gt;"));
  assert.ok(!msg.subject.includes("\n"));
});

test("POST /send-email returns 500 when SendGrid fails", async () => {
  const original = sgMail.send;
  sgMail.send = async () => {
    const err = new Error("sg fail");
    err.response = { body: { message: "fail" } };
    throw err;
  };
  try {
    const res = await post("/send-email", {
      name: "Test",
      email: "lead@example.com",
      message: "Hello",
    });
    assert.equal(res.status, 500);
  } finally {
    sgMail.send = original;
  }
});

test("POST /prebook rejects missing fields", async () => {
  const res = await post("/prebook", { business: "Acme" });
  assert.equal(res.status, 400);
});

test("POST /prebook succeeds and omits empty requirements", async () => {
  sent.length = 0;
  const res = await post("/prebook", {
    business: "Acme Pvt Ltd",
    owner: "Ravi",
    email: "owner@acme.in",
    phone: "+91 9876543210",
    topic: "Smart Billing Pre-Booking",
  });
  assert.equal(res.status, 200);
  assert.equal(sent.length, 1);
  const msg = sent[0];
  assert.match(msg.subject, /Smart Billing Pre-Booking/);
  assert.ok(!msg.html.includes("undefined"));
  assert.ok(!msg.html.includes("Requirements"));
});

test("POST /prebook includes requirements when provided", async () => {
  sent.length = 0;
  const res = await post("/prebook", {
    business: "Acme",
    owner: "Ravi",
    email: "owner@acme.in",
    phone: "9876543210",
    requirements: "Need GST invoicing",
  });
  assert.equal(res.status, 200);
  assert.ok(sent[0].html.includes("GST invoicing"));
});

test("POST /prebook with topic uses custom subject and escapes HTML", async () => {
  sent.length = 0;
  const res = await post("/prebook", {
    business: 'Acme <b>bold</b>',
    owner: "Ravi",
    email: "owner@acme.in",
    phone: "9876543210",
    topic: "Auto Reply Trial Request",
    requirements: "Line1\nLine2",
  });
  assert.equal(res.status, 200);
  const msg = sent[0];
  assert.equal(msg.subject, "New Auto Reply Trial Request");
  assert.ok(!msg.html.includes("<b>bold</b>"));
  assert.ok(msg.html.includes("&lt;b&gt;bold&lt;/b&gt;"));
});

test("POST /send-email supports international enquiry with country and topic", async () => {
  sent.length = 0;
  const res = await post("/send-email", {
    name: "Ahmed",
    email: "ahmed@example.ae",
    country: "United Arab Emirates",
    topic: "International Enquiry",
    message: "Need a billing app for retail.",
  });
  assert.equal(res.status, 200);
  assert.equal(sent.length, 1);
  const msg = sent[0];
  assert.match(msg.subject, /International Enquiry/);
  assert.match(msg.subject, /Ahmed/);
  assert.ok(msg.html.includes("United Arab Emirates"));
  assert.ok(msg.html.includes("billing app for retail"));
});

test("POST /send-email rejects oversized payloads", async () => {
  const res = await post("/send-email", {
    name: "Test",
    email: "lead@example.com",
    message: "x".repeat(20000),
  });
  assert.ok(res.status === 413 || res.status === 400);
});
