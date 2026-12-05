import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
dotenv.config();

import {
  createPresignedDownloadUrl,
  createPresignedUploadUrl,
  deleteStoredObject,
} from "../src/lib/storage";

async function main() {
  const key = "tests/backblaze-verify.txt";
  const body =
    "Backblaze B2 (nemrsurgeries-patients) presigned upload & download verified!";

  // 1. Generate presigned PUT URL (same flow as browser upload)
  const { uploadUrl, mode } = await createPresignedUploadUrl({
    key,
    contentType: "text/plain",
  });
  console.log("MODE:", mode);

  // 2. Upload via HTTP PUT to the presigned URL
  const putRes = await fetch(uploadUrl, {
    method: "PUT",
    headers: { "Content-Type": "text/plain" },
    body,
  });
  if (!putRes.ok) {
    const errText = await putRes.text();
    throw new Error(`PUT failed (${putRes.status}): ${errText}`);
  }
  console.log("PRESIGNED PUT: HTTP", putRes.status);

  // 3. Generate presigned GET URL and read back
  const downloadUrl = await createPresignedDownloadUrl(key);
  const getRes = await fetch(downloadUrl);
  if (!getRes.ok) {
    throw new Error(`GET failed (${getRes.status})`);
  }
  const text = await getRes.text();
  console.log("PRESIGNED GET CONTENT:", text);

  // 4. Clean up test object
  await deleteStoredObject(key);
  console.log("CLEANUP: deleted", key);
}

main().catch((err) => {
  console.error("Backblaze B2 test failed:", err);
  process.exit(1);
});
