/**
 * Comprehensive verification suite for Smart CRM Email OTP Authentication,
 * Brevo v3 HTTPS API integration, Email Templates, Forgot Password, and Welcome Email.
 *
 * Run with: .\backend\node_modules\.bin\tsx.cmd backend\tests\authOtp.verify.ts
 * (Uses mocked Mongoose model methods and mocked fetch for Brevo API
 *  so it runs deterministically with zero external network or Atlas dependency.)
 */

import assert from "node:assert/strict";
import crypto from "node:crypto";

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-jwt-secret-key-at-least-32-chars-long";
process.env.JWT_REFRESH_SECRET = "test-refresh-secret-key-at-least-32-chars";
process.env.OTP_HASH_SECRET = "test-otp-hash-secret-key-at-least-32-chars";
process.env.BREVO_API_KEY = "test-brevo-api-key";
process.env.BREVO_SENDER_EMAIL = "hello@aauto.me";
process.env.BREVO_SENDER_NAME = "Smart CRM Test";
process.env.OTP_EXPIRY_MINUTES = "10";
process.env.OTP_RESEND_COOLDOWN_SECONDS = "60";
process.env.OTP_MAX_ATTEMPTS = "3";

// Loaded dynamically inside runTests() so process.env values are populated first.
let env: any;
let buildVerificationOtpEmail: any;
let buildPasswordResetOtpEmail: any;
let buildWelcomeEmail: any;
let sendEmail: any;
let generateNumericOtp: any;
let hashOtp: any;
let hashResetToken: any;
let registerSchema: any;
let verifyEmailSchema: any;
let resendOtpSchema: any;
let forgotPasswordSchema: any;
let verifyResetOtpSchema: any;
let resetPasswordSchema: any;
let registerAdmin: any;
let verifyRegistrationOtp: any;
let resendVerificationOtp: any;
let requestPasswordReset: any;
let resendPasswordResetOtp: any;
let verifyPasswordResetOtp: any;
let resetPasswordWithToken: any;
let loginAdmin: any;
let refreshAccessToken: any;
let loginDemoAdmin: any;
let Admin: any;
let Workspace: any;
let EmailOtp: any;
let hashPassword: any;
let comparePassword: any;

async function loadModules() {
  ({ env } = await import("../src/config/env"));
  ({
    buildVerificationOtpEmail,
    buildPasswordResetOtpEmail,
    buildWelcomeEmail,
  } = await import("../src/modules/email/templates"));
  ({ sendEmail } = await import("../src/modules/email/email.service"));
  ({ generateNumericOtp, hashOtp, hashResetToken } = await import("../src/modules/auth/otp.service"));
  ({
    registerSchema,
    verifyEmailSchema,
    resendOtpSchema,
    forgotPasswordSchema,
    verifyResetOtpSchema,
    resetPasswordSchema,
  } = await import("../src/modules/auth/auth.validation"));
  ({
    registerAdmin,
    verifyRegistrationOtp,
    resendVerificationOtp,
    requestPasswordReset,
    resendPasswordResetOtp,
    verifyPasswordResetOtp,
    resetPasswordWithToken,
    loginAdmin,
    refreshAccessToken,
    loginDemoAdmin,
  } = await import("../src/modules/auth/auth.service"));
  ({ Admin } = await import("../src/modules/auth/admin.model"));
  ({ Workspace } = await import("../src/modules/workspaces/workspace.model"));
  ({ EmailOtp } = await import("../src/modules/auth/otp.model"));
  ({ hashPassword, comparePassword } = await import("../src/common/utils/password"));
}

// ─── Lightweight in-memory store for Mongoose models ──────────────────────────
interface AnyDoc {
  _id: string;
  createdAt?: Date;
  updatedAt?: Date;
  [k: string]: any;
}

const db = {
  admins: [] as AnyDoc[],
  workspaces: [] as AnyDoc[],
  otps: [] as AnyDoc[],
};

const sentMails: any[] = [];
let shouldFailNextMail = false;
let failMailMessage = "Simulated Brevo outage";

const genId = () => crypto.randomBytes(12).toString("hex");

function matchesQuery(doc: AnyDoc, query: Record<string, any>): boolean {
  for (const [key, cond] of Object.entries(query)) {
    // Dot-path lookup (e.g. "pendingRegistration.name")
    const val = key.includes(".")
      ? key.split(".").reduce<any>((acc, part) => (acc == null ? undefined : acc[part]), doc)
      : doc[key];

    if (cond && typeof cond === "object" && !(cond instanceof Date) && !(cond instanceof RegExp)) {
      if ("$ne" in cond && val === cond.$ne) return false;
      if ("$gt" in cond && !(val instanceof Date ? val > cond.$gt : val > cond.$gt)) return false;
      if ("$lt" in cond && !(val < cond.$lt)) return false;
      if ("$exists" in cond && (val !== undefined) !== cond.$exists) return false;
    } else if (cond instanceof RegExp) {
      if (typeof val !== "string" || !cond.test(val)) return false;
    } else if (cond === null) {
      if (val !== null && val !== undefined) return false;
    } else {
      if (String(val) !== String(cond)) return false;
    }
  }
  return true;
}

function makeQueryResult<T>(value: T) {
  const obj: any = {
    sort(spec: Record<string, number>) {
      if (Array.isArray(value)) {
        const [[field, dir]] = Object.entries(spec);
        value.sort((a: any, b: any) => {
          const av = a[field] instanceof Date ? a[field].getTime() : a[field];
          const bv = b[field] instanceof Date ? b[field].getTime() : b[field];
          return dir < 0 ? bv - av : av - bv;
        });
      }
      return obj;
    },
    select() {
      return obj;
    },
    lean() {
      return Promise.resolve(Array.isArray(value) ? value[0] ?? null : value);
    },
    then(resolve: any, reject: any) {
      return Promise.resolve(Array.isArray(value) ? value[0] ?? null : value).then(resolve, reject);
    },
    catch(reject: any) {
      return Promise.resolve(Array.isArray(value) ? value[0] ?? null : value).catch(reject);
    },
  };
  return obj;
}

function attachSave(doc: AnyDoc) {
  doc.save = async () => {
    doc.updatedAt = new Date();
    return doc;
  };
  return doc;
}

function applyUpdate(doc: AnyDoc, update: Record<string, any>) {
  if (update.$set) {
    for (const [k, v] of Object.entries(update.$set)) {
      doc[k] = v;
    }
  }
  if (update.$inc) {
    for (const [k, v] of Object.entries(update.$inc)) {
      doc[k] = (doc[k] || 0) + (v as number);
    }
  }
  doc.updatedAt = new Date();
}

function installMocks() {
  // Mock global fetch for Brevo v3 HTTPS transactional email API
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    assert.equal(url, "https://api.brevo.com/v3/smtp/email", `Unexpected fetch URL: ${url}`);
    assert.equal(init?.method, "POST");
    const headers = (init?.headers || {}) as Record<string, string>;
    assert.equal(headers["api-key"], env.brevoApiKey);

    if (shouldFailNextMail) {
      shouldFailNextMail = false;
      return new Response(JSON.stringify({ message: failMailMessage, code: "service_unavailable" }), {
        status: 503,
        headers: { "Content-Type": "application/json" },
      });
    }

    const body = JSON.parse(String(init?.body || "{}"));
    sentMails.push({
      from: { address: body.sender?.email, name: body.sender?.name },
      to: body.to?.[0]?.email,
      subject: body.subject,
      html: body.htmlContent,
      text: body.textContent,
      tags: body.tags,
    });

    return new Response(JSON.stringify({ messageId: `<mock-${sentMails.length}@brevo.test>` }), {
      status: 201,
      headers: { "Content-Type": "application/json" },
    });
  }) as typeof fetch;

  // Mock Workspace model
  (Workspace as any).create = async (data: any) => {
    const doc = attachSave({
      _id: genId(),
      schoolEnabled: true,
      gymEnabled: true,
      barberEnabled: true,
      isDemo: false,
      createdAt: new Date(),
      updatedAt: new Date(),
      ...data,
    });
    db.workspaces.push(doc);
    return doc;
  };
  (Workspace as any).findById = (id: string) =>
    makeQueryResult(db.workspaces.find((w) => String(w._id) === String(id)) || null);
  (Workspace as any).findOne = (query: any) =>
    makeQueryResult(db.workspaces.find((w) => matchesQuery(w, query)) || null);
  (Workspace as any).deleteOne = async (query: any) => {
    const idx = db.workspaces.findIndex((w) => matchesQuery(w, query));
    if (idx >= 0) db.workspaces.splice(idx, 1);
    return { deletedCount: idx >= 0 ? 1 : 0 };
  };

  // Mock Admin model
  (Admin as any).create = async (data: any) => {
    const exists = db.admins.some((a) => a.email === data.email.toLowerCase());
    if (exists) {
      const err: any = new Error("E11000 duplicate key error");
      err.code = 11000;
      throw err;
    }
    const doc = attachSave({
      _id: genId(),
      isEmailVerified: true,
      emailVerifiedAt: null,
      passwordChangedAt: null,
      tokenVersion: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
      ...data,
      email: data.email.toLowerCase(),
    });
    db.admins.push(doc);
    return doc;
  };
  (Admin as any).findOne = (query: any) =>
    makeQueryResult(db.admins.find((a) => matchesQuery(a, query)) || null);
  (Admin as any).findById = (id: string) =>
    makeQueryResult(db.admins.find((a) => String(a._id) === String(id)) || null);
  (Admin as any).findOneAndUpdate = (query: any, update: any) => {
    const found = db.admins.find((a) => matchesQuery(a, query)) || null;
    if (found) applyUpdate(found, update);
    return makeQueryResult(found);
  };

  // Mock EmailOtp model
  (EmailOtp as any).create = async (data: any) => {
    const doc = attachSave({
      _id: genId(),
      attempts: 0,
      consumedAt: null,
      invalidatedAt: null,
      verifiedAt: null,
      resetTokenHash: null,
      resetTokenExpiresAt: null,
      resetTokenConsumedAt: null,
      pendingRegistration: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      ...data,
      email: data.email.toLowerCase(),
    });
    db.otps.push(doc);
    return doc;
  };
  (EmailOtp as any).findOne = (query: any) => {
    const matched = db.otps.filter((o) => matchesQuery(o, query));
    return makeQueryResult(matched);
  };
  (EmailOtp as any).findOneAndUpdate = (query: any, update: any) => {
    const found = db.otps.find((o) => matchesQuery(o, query)) || null;
    if (found) applyUpdate(found, update);
    return makeQueryResult(found);
  };
  (EmailOtp as any).updateOne = async (query: any, update: any) => {
    const found = db.otps.find((o) => matchesQuery(o, query));
    if (found) applyUpdate(found, update);
    return { modifiedCount: found ? 1 : 0 };
  };
  (EmailOtp as any).updateMany = async (query: any, update: any) => {
    let count = 0;
    for (const doc of db.otps) {
      if (matchesQuery(doc, query)) {
        applyUpdate(doc, update);
        count++;
      }
    }
    return { modifiedCount: count };
  };
  (EmailOtp as any).deleteOne = async (query: any) => {
    const idx = db.otps.findIndex((o) => matchesQuery(o, query));
    if (idx >= 0) db.otps.splice(idx, 1);
    return { deletedCount: idx >= 0 ? 1 : 0 };
  };
}

function extractOtpFromLastMail(): string {
  const mail = sentMails[sentMails.length - 1];
  assert.ok(mail, "Expected an email to have been sent");
  const match = String(mail.text).match(/\b(\d{6})\b/);
  assert.ok(match, `Expected a 6-digit OTP in email text: ${mail.text}`);
  return match[1];
}

async function runTests() {
  await loadModules();
  installMocks();
  let passed = 0;
  const test = async (name: string, fn: () => Promise<void> | void) => {
    await fn();
    passed++;
    console.log(`  PASS  ${name}`);
  };

  console.log("\nRunning Smart CRM Email OTP Verification Tests...\n");

  // ── Unit: Email Templates & Branding ──────────────────────────────────────
  await test("Templates: Verification OTP, Reset OTP, Welcome email contain branding, expiry, and escape XSS", () => {
    const verify = buildVerificationOtpEmail({
      name: "<script>alert(1)</script>",
      otp: "482910",
      expiresInMinutes: 10,
      businessName: "Sunrise & Co",
      appName: "Smart CRM",
      supportEmail: "hello@aauto.me",
    });
    assert.match(verify.subject, /482910/);
    assert.match(verify.html, /482910/);
    assert.match(verify.html, /10 minutes/);
    assert.match(verify.html, /Smart CRM/);
    assert.ok(!verify.html.includes("<script>"), "Must escape HTML in user name");
    assert.match(verify.html, /Sunrise &amp; Co/);

    const reset = buildPasswordResetOtpEmail({
      name: "Ali",
      otp: "739201",
      expiresInMinutes: 10,
      appName: "Smart CRM",
      supportEmail: "hello@aauto.me",
    });
    assert.match(reset.subject, /739201/);
    assert.match(reset.html, /Password Reset Code/);
    assert.match(reset.html, /10 minutes/);
    assert.match(reset.text, /739201/);

    const welcome = buildWelcomeEmail({
      name: "Ali",
      businessName: "Sunrise Academy",
      email: "ali@sunrise.edu",
      appName: "Smart CRM",
      supportEmail: "hello@aauto.me",
      dashboardUrl: "http://localhost:5173/#school-dashboard",
    });
    assert.match(welcome.subject, /Welcome to Smart CRM/);
    assert.match(welcome.html, /Sunrise Academy/);
    assert.match(welcome.html, /School/);
    assert.match(welcome.html, /Gym/);
    assert.match(welcome.html, /Barber/);
    assert.match(welcome.html, /http:\/\/localhost:5173\/#school-dashboard/);
  });

  // ── Unit: OTP Crypto & Hashing ────────────────────────────────────────────
  await test("Security: OTP generation is 6-digit numeric and HMAC hash is purpose/email scoped", () => {
    const otp = generateNumericOtp(6);
    assert.match(otp, /^\d{6}$/);
    const h1 = hashOtp("a@b.com", "email_verification", otp);
    const h2 = hashOtp("A@B.COM ", "email_verification", otp);
    const h3 = hashOtp("a@b.com", "password_reset", otp);
    const h4 = hashOtp("other@b.com", "email_verification", otp);
    assert.equal(h1, h2, "Email normalization must yield identical hash");
    assert.notEqual(h1, h3, "Different purposes must yield distinct hashes");
    assert.notEqual(h1, h4, "Different emails must yield distinct hashes");
    assert.notEqual(h1, otp, "Hash must never equal plaintext OTP");
    assert.equal(hashResetToken("a@b.com", "tok"), hashResetToken("A@B.COM", "tok"));
  });

  // ── Unit: Zod Validation ──────────────────────────────────────────────────
  await test("Validation: Password complexity & OTP format enforced", () => {
    assert.equal(registerSchema.safeParse({
      name: "Ali",
      email: "ali@school.edu",
      password: "weak",
      businessName: "Sunrise",
    }).success, false);
    assert.equal(verifyEmailSchema.safeParse({ email: "ali@school.edu", otp: "12a456" }).success, false);
    assert.equal(resendOtpSchema.safeParse({ email: "not-an-email" }).success, false);
    assert.equal(forgotPasswordSchema.safeParse({ email: "ali@school.edu" }).success, true);
    assert.equal(verifyResetOtpSchema.safeParse({ email: "ali@school.edu", otp: "123456" }).success, true);
    assert.equal(resetPasswordSchema.safeParse({
      email: "ali@school.edu",
      resetToken: "a".repeat(64),
      newPassword: "StrongPassword1!",
    }).success, true);
  });

  // ── Unit: Email Service Sender & Error Handling ───────────────────────────
  await test("EmailService: Uses Brevo sender and handles API failures cleanly", async () => {
    const res = await sendEmail({
      to: "probe@example.com",
      subject: "Test",
      html: "<p>Hi</p>",
      text: "Hi",
      category: "Test",
    });
    assert.ok(res.messageId);
    assert.equal(sentMails[sentMails.length - 1].from.address, env.brevoSenderEmail);
    assert.equal(sentMails[sentMails.length - 1].from.name, env.brevoSenderName);
    assert.deepEqual(sentMails[sentMails.length - 1].tags, ["Test"]);

    shouldFailNextMail = true;
    await assert.rejects(
      () => sendEmail({ to: "x@y.com", subject: "Fail", html: "x", text: "x" }),
      (err: any) => err.statusCode === 503 && err.code === "EMAIL_DELIVERY_FAILED"
    );
  });

  // ── Scenario 1: Register & receive OTP (no Workspace/Admin created yet) ──
  let regOtp = "";
  await test("1. Register new account sends verification OTP without prematurely creating Admin/Workspace", async () => {
    const beforeMailCount = sentMails.length;
    const res = await registerAdmin({
      name: "Ayesha Khan",
      email: "Ayesha@Sunrise.edu",
      password: "Password1!",
      businessName: "Sunrise School",
    });
    assert.equal(res.requiresVerification, true);
    assert.equal(res.email, "ayesha@sunrise.edu");
    assert.equal(sentMails.length, beforeMailCount + 1);
    assert.equal(db.admins.length, 0, "Admin must NOT be created before OTP verification");
    assert.equal(db.workspaces.length, 0, "Workspace must NOT be created before OTP verification");
    assert.equal(db.otps.length, 1);
    regOtp = extractOtpFromLastMail();
    assert.notEqual(db.otps[0].otpHash, regOtp, "OTP must be stored hashed, never plaintext");
  });

  // ── Scenario 5a: Resend cooldown enforced ─────────────────────────────────
  await test("5a. Resend OTP enforces cooldown restriction", async () => {
    await assert.rejects(
      () => resendVerificationOtp("ayesha@sunrise.edu"),
      (err: any) => err.statusCode === 429 && err.code === "OTP_COOLDOWN" && err.data.retryAfterSeconds > 0
    );
  });

  // ── Scenario 11a: Failed resend preserves previous valid OTP ──────────────
  await test("11a. Failed email delivery on resend rolls back new OTP and preserves previous valid OTP", async () => {
    // Expire cooldown on existing OTP
    db.otps[0].resendAvailableAt = new Date(Date.now() - 1000);
    shouldFailNextMail = true;
    await assert.rejects(
      () => resendVerificationOtp("ayesha@sunrise.edu"),
      (err: any) => err.statusCode === 503 && err.code === "EMAIL_DELIVERY_FAILED"
    );
    assert.equal(db.otps.length, 1, "Failed resend record must be deleted");
    assert.equal(db.otps[0].invalidatedAt, null, "Previous valid OTP must remain active");
  });

  // ── Scenario 5b: Successful resend invalidates previous OTP ───────────────
  await test("5b. Successful resend issues new OTP and invalidates previous OTP", async () => {
    const oldOtp = regOtp;
    const before = sentMails.length;
    await resendVerificationOtp("ayesha@sunrise.edu");
    assert.equal(sentMails.length, before + 1);
    regOtp = extractOtpFromLastMail();
    assert.equal(db.otps.length, 2);
    assert.ok(db.otps[0].invalidatedAt, "Old OTP must be invalidated after new OTP succeeds");
    if (oldOtp !== regOtp) {
      await assert.rejects(
        () => verifyRegistrationOtp("ayesha@sunrise.edu", oldOtp),
        (err: any) => err.code === "OTP_INVALID"
      );
      // Reset attempts on the active OTP so subsequent tests start cleanly
      db.otps[1].attempts = 0;
    }
  });

  // ── Scenario 3: Incorrect OTP & max attempts lockout ──────────────────────
  await test("3. Incorrect OTP increments attempts and locks out after OTP_MAX_ATTEMPTS", async () => {
    const wrongOtp = regOtp === "000000" ? "999999" : "000000";
    await assert.rejects(
      () => verifyRegistrationOtp("ayesha@sunrise.edu", wrongOtp),
      (err: any) => err.code === "OTP_INVALID" && err.data.remainingAttempts === 2
    );
    await assert.rejects(
      () => verifyRegistrationOtp("ayesha@sunrise.edu", wrongOtp),
      (err: any) => err.code === "OTP_INVALID" && err.data.remainingAttempts === 1
    );
    await assert.rejects(
      () => verifyRegistrationOtp("ayesha@sunrise.edu", wrongOtp),
      (err: any) => err.statusCode === 429 && err.code === "OTP_MAX_ATTEMPTS"
    );
    // Even the correct OTP must now fail because the record is locked out
    await assert.rejects(
      () => verifyRegistrationOtp("ayesha@sunrise.edu", regOtp),
      (err: any) => err.code === "OTP_MAX_ATTEMPTS"
    );
  });

  // ── Scenario 4: Expired OTP rejected ──────────────────────────────────────
  await test("4. Expired OTP is rejected with OTP_EXPIRED", async () => {
    db.otps[1].resendAvailableAt = new Date(Date.now() - 1000);
    await resendVerificationOtp("ayesha@sunrise.edu");
    regOtp = extractOtpFromLastMail();
    db.otps[2].expiresAt = new Date(Date.now() - 1000);
    await assert.rejects(
      () => verifyRegistrationOtp("ayesha@sunrise.edu", regOtp),
      (err: any) => err.code === "OTP_EXPIRED"
    );
  });

  // ── Scenario 2 & 6: Verify OTP succeeds, prevents reuse, sends Welcome Email
  await test("2 & 6. Verify OTP activates account, prevents reuse, and sends welcome email AFTER verification", async () => {
    db.otps[2].resendAvailableAt = new Date(Date.now() - 1000);
    await resendVerificationOtp("ayesha@sunrise.edu");
    regOtp = extractOtpFromLastMail();
    const beforeVerifyMails = sentMails.length;

    const result = await verifyRegistrationOtp("ayesha@sunrise.edu", regOtp);
    assert.ok(result.accessToken);
    assert.ok(result.refreshToken);
    assert.equal(result.welcomeEmailSent, true);
    assert.equal(db.admins.length, 1);
    assert.equal(db.workspaces.length, 1);
    assert.equal(db.admins[0].isEmailVerified, true);
    assert.equal(sentMails.length, beforeVerifyMails + 1);
    assert.match(sentMails[sentMails.length - 1].subject, /Welcome to Smart CRM/);

    // Reuse attempt must fail
    await assert.rejects(
      () => verifyRegistrationOtp("ayesha@sunrise.edu", regOtp),
      (err: any) => err.statusCode === 400
    );
  });

  // ── Scenario 11b: Duplicate registration prevents email enumeration ───────
  await test("11b. Re-registering verified email returns uniform anti-enumeration response with no email sent", async () => {
    const before = sentMails.length;
    const res = await registerAdmin({
      name: "Attacker",
      email: "ayesha@sunrise.edu",
      password: "AnotherPassword1!",
      businessName: "Fake School",
    });
    assert.equal(res.requiresVerification, true);
    assert.equal(sentMails.length, before, "Must not send email or overwrite verified account");
    assert.equal(db.admins.length, 1);
  });

  // ── Scenario 11c: Failed initial registration email leaves no orphan DB rows
  await test("11c. Email delivery failure during initial registration cleans up pending OTP cleanly", async () => {
    const otpCountBefore = db.otps.length;
    shouldFailNextMail = true;
    await assert.rejects(
      () =>
        registerAdmin({
          name: "Temp User",
          email: "temp@fail.edu",
          password: "Password1!",
          businessName: "Temp Org",
        }),
      (err: any) => err.statusCode === 503 && err.code === "EMAIL_DELIVERY_FAILED"
    );
    assert.equal(db.otps.length, otpCountBefore);
    assert.equal(db.admins.find((a) => a.email === "temp@fail.edu"), undefined);
  });

  // ── Scenario 7: Forgot password anti-enumeration ──────────────────────────
  let resetOtp = "";
  await test("7. Forgot password sends OTP for existing user and returns identical response for unknown email", async () => {
    const before = sentMails.length;
    const unknownRes = await requestPasswordReset("nobody@nowhere.edu");
    assert.equal(sentMails.length, before, "No email should be sent for unknown account");

    const knownRes = await requestPasswordReset("ayesha@sunrise.edu");
    assert.equal(sentMails.length, before + 1);
    assert.deepEqual(Object.keys(unknownRes).sort(), Object.keys(knownRes).sort());
    resetOtp = extractOtpFromLastMail();
  });

  // ── Scenario 8: Verify password-reset OTP returns single-use resetToken ───
  let resetToken = "";
  await test("8. Verify password-reset OTP consumes OTP and issues single-use resetToken", async () => {
    const res = await verifyPasswordResetOtp("ayesha@sunrise.edu", resetOtp);
    assert.ok(res.resetToken && res.resetToken.length === 64);
    resetToken = res.resetToken;

    // Resend cooldown test on reset OTP endpoint
    await assert.rejects(
      () => resendPasswordResetOtp("ayesha@sunrise.edu"),
      (err: any) => err.statusCode === 429 && err.code === "OTP_COOLDOWN"
    );

    // OTP cannot be reused
    await assert.rejects(
      () => verifyPasswordResetOtp("ayesha@sunrise.edu", resetOtp),
      (err: any) => err.statusCode === 400
    );
  });

  // ── Scenario 9 & 10: Reset password, block old password & old refresh token
  await test("9 & 10. Reset password updates hash, blocks old password, revokes old refresh token, prevents token reuse", async () => {
    const oldLogin = await loginAdmin("ayesha@sunrise.edu", "Password1!");
    assert.ok(oldLogin.refreshToken);

    await resetPasswordWithToken("ayesha@sunrise.edu", resetToken, "NewStrongPass2@");

    // Reset token cannot be reused
    await assert.rejects(
      () => resetPasswordWithToken("ayesha@sunrise.edu", resetToken, "ThirdPass3#"),
      (err: any) => err.statusCode === 401
    );

    // Old password no longer works
    await assert.rejects(
      () => loginAdmin("ayesha@sunrise.edu", "Password1!"),
      (err: any) => err.statusCode === 401
    );

    // Old refresh token is revoked
    await assert.rejects(
      () => refreshAccessToken(oldLogin.refreshToken),
      (err: any) => err.statusCode === 401
    );

    // New password works
    const newLogin = await loginAdmin("ayesha@sunrise.edu", "NewStrongPass2@");
    assert.ok(newLogin.accessToken);
    assert.ok(await comparePassword("NewStrongPass2@", db.admins[0].password));
  });

  // ── Scenario 12: Backward compatibility (existing admin + unverified guard + demo)
  await test("12. Existing admin without isEmailVerified can still log in; unverified admin is blocked; demo login works", async () => {
    const legacyWs = await Workspace.create({ name: "Legacy School", isDemo: true });
    await Admin.create({
      workspaceId: legacyWs._id,
      name: "Legacy Admin",
      email: "legacy@school.edu",
      password: await hashPassword("LegacyPass1!"),
    });
    // Simulate legacy Mongo document where field was never stored
    delete db.admins[db.admins.length - 1].isEmailVerified;

    const legacyLogin = await loginAdmin("legacy@school.edu", "LegacyPass1!");
    assert.ok(legacyLogin.accessToken);

    const demoLogin = await loginDemoAdmin();
    assert.ok(demoLogin.accessToken);

    // Explicitly unverified account cannot sign in
    await Admin.create({
      workspaceId: legacyWs._id,
      name: "Pending Admin",
      email: "pending@school.edu",
      password: await hashPassword("PendingPass1!"),
      isEmailVerified: false,
    });
    await assert.rejects(
      () => loginAdmin("pending@school.edu", "PendingPass1!"),
      (err: any) => err.statusCode === 403 && err.code === "EMAIL_NOT_VERIFIED"
    );
  });

  console.log(`\nALL ${passed} TESTS PASSED SUCCESSFULLY!\n`);
}

runTests().catch((err) => {
  console.error("\nTEST FAILED:", err);
  process.exit(1);
});
