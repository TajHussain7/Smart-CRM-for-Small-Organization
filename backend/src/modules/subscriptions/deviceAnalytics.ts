import { createHash } from "node:crypto";
import type { RequestHandler } from "express";
import { Schema, model } from "mongoose";
import { z } from "zod";
import { sendSuccess } from "../../common/utils/apiResponse";
import { BadRequestError } from "../../common/errors";

// The production Android binary family. Change the runtime when shipping a new native build.
const runtime = process.env.EXPO_ANDROID_RUNTIME || "71b0ada754ec29b9383d0cb6c64eb5d9e4f358f2";
const feed = "https://u.expo.dev/950e133f-065a-433f-956e-dd30ded881c9";
const report = z.object({
  installationId: z.uuidv4(),
  runtime: z.literal(runtime),
  updateId: z.uuid().nullable(),
  version: z.string().regex(/^\d{1,6}\.\d{1,6}\.\d{1,6}$/),
}).strict();

const installation = new Schema({
  _id: { type: String, required: true },
  runtime: { type: String, required: true },
  version: { type: String, required: true },
  updateId: { type: String, default: null },
  lastSeen: { type: Date, required: true },
});
installation.index({ lastSeen: 1 }, { expireAfterSeconds: 90 * 86400 });
export const Installation = model("MobileInstallation", installation);

export const checkIn: RequestHandler = async (req, res, next) => {
  try {
    const result = report.safeParse(req.body);
    if (!result.success) throw new BadRequestError("Invalid installation report.");
    const { installationId, ...data } = result.data;
    const _id = createHash("sha256").update(installationId.toLowerCase()).digest("hex");
    await Installation.updateOne({ _id }, {
      $set: { ...data, updateId: data.updateId?.toLowerCase() ?? null, lastSeen: new Date() },
    }, { upsert: true });
    sendSuccess(res, 200, "Recorded", null);
  } catch (error) { next(error); }
};

export async function productionRelease() {
  const response = await fetch(feed, {
    headers: {
      accept: "multipart/mixed",
      "expo-platform": "android",
      "expo-channel-name": "production",
      "expo-runtime-version": runtime,
      "expo-protocol-version": "1",
    },
    signal: AbortSignal.timeout(7000),
  });
  const type = response.headers.get("content-type") || "";
  if (!response.ok || !type.startsWith("multipart/mixed")) throw new Error("Manifest unavailable");
  const parts = await new Response(response.body, {
    headers: { "content-type": type.replace("multipart/mixed", "multipart/form-data") },
  }).formData();
  const manifest = z.object({
    id: z.uuid(), createdAt: z.iso.datetime(), runtimeVersion: z.literal(runtime),
  }).parse(JSON.parse(String(parts.get("manifest"))));
  return { id: manifest.id.toLowerCase(), published: manifest.createdAt };
}

type Release = Awaited<ReturnType<typeof productionRelease>>;
let cached: Promise<Release | null> | undefined;
let refreshAt = 0;
function latest() {
  if (!cached || Date.now() >= refreshAt) {
    refreshAt = Date.now() + 60000;
    cached = productionRelease().catch(() => null);
  }
  return cached;
}

export const deviceAnalytics: RequestHandler = async (_req, res, next) => {
  try {
    const release = await latest();
    const now = new Date();
    const ago = (days: number) => new Date(now.getTime() - days * 86400000);
    const [stats] = await Installation.aggregate([
      { $match: { runtime, lastSeen: { $gte: ago(90) } } },
      { $group: {
        _id: null,
        total: { $sum: 1 },
        active: { $sum: { $cond: [{ $gte: ["$lastSeen", ago(7)] }, 1, 0] } },
        updated: { $sum: { $cond: [{ $eq: ["$updateId", release?.id ?? "unknown"] }, 1, 0] } },
        embedded: { $sum: { $cond: [{ $eq: ["$updateId", null] }, 1, 0] } },
        lastSeen: { $max: "$lastSeen" },
      } },
    ]);
    const total = stats?.total ?? 0;
    const updated = release ? stats?.updated ?? 0 : null;
    sendSuccess(res, 200, "Android device analytics", {
      total, updated, active: stats?.active ?? 0, embedded: stats?.embedded ?? 0,
      pending: updated === null ? null : total - updated,
      lastSeen: stats?.lastSeen ?? null, release, checkedAt: now,
    });
  } catch (error) { next(error); }
};
