require("dotenv").config();

const path = require("path");
const express = require("express");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const sgMail = require("@sendgrid/mail");

const app = express();

// Security headers. CSP left off so Google AdSense / Fonts keep working;
// add a tuned CSP once the production domain is known.
app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
  })
);

app.use(express.json({ limit: "10kb" }));
app.use(express.static(path.join(__dirname, "public")));

const TO_EMAIL = process.env.TO_EMAIL || "ritsan.enterprises1711@gmail.com";
const FROM_EMAIL = process.env.FROM_EMAIL || "ritsan.enterprises1711@gmail.com";

if (process.env.SENDGRID_API_KEY) {
  sgMail.setApiKey(process.env.SENDGRID_API_KEY);
}

const emailLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: Number(process.env.RATE_LIMIT_MAX) || 20,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { message: "Too many requests, please try again later." },
});

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function trimmedString(value, max) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > max) return null;
  return trimmed;
}

function optionalString(value, max) {
  if (value === undefined || value === null || value === "") return "";
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (trimmed.length > max) return null;
  return trimmed;
}

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function subjectSafe(value) {
  return String(value)
    .replace(/[\r\n]+/g, " ")
    .trim()
    .slice(0, 120);
}

function buildEmail({ subject, lines }) {
  const body = lines
    .map(([label, value]) =>
      label
        ? `<p><strong>${escapeHtml(label)}:</strong> ${escapeHtml(value)}</p>`
        : `<p>${escapeHtml(value)}</p>`
    )
    .join("\n      ");
  return `
      <div style="font-family:Arial;padding:20px;">
        <h2>${escapeHtml(subject)}</h2>
        <hr/>
        ${body}
        <hr/>
        <small>This email was sent from Ritsan Enterprises Website</small>
      </div>
    `;
}

// Contact form (also used by international enquiry — optional country/topic)
app.post("/send-email", emailLimiter, async (req, res) => {
  const { name, email, message, country, topic } = req.body || {};

  const validName = trimmedString(name, 100);
  const validEmail = trimmedString(email, 200);
  const validMessage = trimmedString(message, 5000);
  const validCountry = optionalString(country, 80);
  const validTopic = optionalString(topic, 120);

  if (!validName || !validEmail || !validMessage) {
    return res.status(400).json({ message: "All fields required" });
  }
  if (!isValidEmail(validEmail)) {
    return res.status(400).json({ message: "Please enter a valid email address" });
  }
  if (validCountry === null || validTopic === null) {
    return res.status(400).json({ message: "Invalid optional field" });
  }

  const subject = subjectSafe(
    validTopic
      ? `New ${validTopic} from ${validName}`
      : `New Business Inquiry from ${validName}`
  );

  const lines = [
    ["Name", validName],
    ["Email", validEmail],
  ];
  if (validCountry) {
    lines.push(["Country", validCountry]);
  }
  lines.push([null, validMessage]);

  const msg = {
    to: TO_EMAIL,
    from: FROM_EMAIL,
    subject,
    html: buildEmail({
      subject: validTopic || "New Client Inquiry",
      lines,
    }),
    text: lines
      .map(([label, value]) => (label ? `${label}: ${value}` : value))
      .join("\n"),
  };

  try {
    await sgMail.send(msg);
    res.status(200).json({ message: "Email sent successfully" });
  } catch (error) {
    console.error("SENDGRID ERROR:", error.response?.body || error);
    res.status(500).json({ message: "Email failed to send" });
  }
});

// Business forms: pre-book, trial, demo, contact
app.post("/prebook", emailLimiter, async (req, res) => {
  const { business, owner, email, phone, requirements, topic } = req.body || {};

  const validBusiness = trimmedString(business, 150);
  const validOwner = trimmedString(owner, 100);
  const validEmail = trimmedString(email, 200);
  const validPhone = trimmedString(phone, 30);
  const validRequirements = optionalString(requirements, 5000);
  const validTopic = trimmedString(topic, 120);

  if (!validBusiness || !validOwner || !validEmail || !validPhone) {
    return res.status(400).json({ message: "All fields required" });
  }
  if (!isValidEmail(validEmail)) {
    return res.status(400).json({ message: "Please enter a valid email address" });
  }
  if (validRequirements === null) {
    return res.status(400).json({ message: "Invalid requirements field" });
  }

  const subject = subjectSafe(
    validTopic ? `New ${validTopic}` : "New Smart Billing Pre-Booking"
  );

  const lines = [
    ["Business Name", validBusiness],
    ["Owner Name", validOwner],
    ["Email", validEmail],
    ["Phone", validPhone],
  ];
  if (validRequirements) {
    lines.push(["Requirements", validRequirements]);
  }

  const msg = {
    to: TO_EMAIL,
    from: FROM_EMAIL,
    subject,
    html: buildEmail({ subject, lines }),
    text: lines
      .map(([label, value]) => (label ? `${label}: ${value}` : value))
      .join("\n"),
  };

  try {
    await sgMail.send(msg);
    res.status(200).json({ message: "Pre-booking successful! We will contact you soon." });
  } catch (error) {
    console.error("PREBOOK ERROR:", error.response?.body || error);
    res.status(500).json({ message: "Pre-booking failed" });
  }
});

// 404 for unknown API routes (static files handled above)
app.use((req, res) => {
  res.status(404).json({ message: "Not found" });
});

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.type === "entity.too.large") {
    return res.status(413).json({ message: "Payload too large" });
  }
  if (err.type === "entity.parse.failed") {
    return res.status(400).json({ message: "Invalid JSON body" });
  }
  console.error("UNHANDLED ERROR:", err);
  res.status(500).json({ message: "Internal server error" });
});

function start() {
  if (!process.env.SENDGRID_API_KEY) {
    console.error(
      "Missing SENDGRID_API_KEY. Copy .env.example to .env and fill in your values."
    );
    process.exit(1);
  }

  const port = Number(process.env.PORT) || 5000;
  app.listen(port, () => console.log(`Server running on port ${port}`));
}

if (require.main === module) {
  start();
}

module.exports = { app, start };
