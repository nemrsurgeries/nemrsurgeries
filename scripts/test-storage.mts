import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
dotenv.config();

import { Files } from "files-sdk";
import { neon } from "files-sdk/neon";

async function main() {
  const files = new Files({ adapter: neon({ bucket: "uploads" }) });

  const key = "tests/hello-nemrsurgeries.txt";
  const content =
    "Hello from NemrSurgeries Orthopedics!\nNeon Object Storage (uploads bucket) is live and verified.";

  // 1. Upload
  await files.upload(key, content, { contentType: "text/plain" });
  console.log("UPLOADED:", key);

  // 2. List bucket
  const listed = await files.list();
  console.log("BUCKET LIST:", JSON.stringify(listed, null, 2));

  // 3. Download & read back
  const downloaded = await files.download(key);
  const text = await downloaded.text();
  console.log("READ BACK CONTENT:");
  console.log(text);
}

main().catch((err) => {
  console.error("Storage test failed:", err);
  process.exit(1);
});
