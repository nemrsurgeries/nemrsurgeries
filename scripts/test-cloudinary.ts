import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
dotenv.config();

import crypto from "crypto";
import {
  createPresignedDownloadUrl,
  deleteStoredObject,
} from "../src/lib/storage";

async function main() {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME!;
  const apiKey = process.env.CLOUDINARY_API_KEY!;
  const apiSecret = process.env.CLOUDINARY_API_SECRET!;

  const key = "tests/cloudinary-verify.png";
  const publicId = key.replace(/\.[^.]+$/, "");
  const timestamp = String(Math.floor(Date.now() / 1000));

  const toSign = `public_id=${publicId}&timestamp=${timestamp}&type=authenticated`;
  const signature = crypto
    .createHash("sha1")
    .update(`${toSign}${apiSecret}`)
    .digest("hex");

  // 1x1 transparent PNG
  const pngBytes = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
    "base64"
  );

  const fd = new FormData();
  fd.append("api_key", apiKey);
  fd.append("public_id", publicId);
  fd.append("timestamp", timestamp);
  fd.append("type", "authenticated");
  fd.append("signature", signature);
  fd.append("file", new Blob([pngBytes], { type: "image/png" }), "verify.png");

  const upRes = await fetch(
    `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
    { method: "POST", body: fd }
  );
  const upData = await upRes.json();
  if (!upRes.ok) {
    throw new Error(`Upload failed (${upRes.status}): ${JSON.stringify(upData)}`);
  }
  console.log("CLOUDINARY AUTHENTICATED UPLOAD: HTTP", upRes.status, upData.public_id);

  // Test signed read URL
  const signedUrl = await createPresignedDownloadUrl(key, "cloudinary", "image/png");
  const getRes = await fetch(signedUrl);
  console.log("CLOUDINARY SIGNED GET: HTTP", getRes.status, "bytes:", (await getRes.arrayBuffer()).byteLength);

  // Cleanup
  await deleteStoredObject(key, "cloudinary", "image/png");
  console.log("CLOUDINARY CLEANUP: deleted", publicId);
}

main().catch((err) => {
  console.error("Cloudinary test failed:", err);
  process.exit(1);
});
