import { defineConfig } from "@neon/config/v1";

export default defineConfig({
  buckets: {
    "patient-files": {
      access: "private",
    },
    uploads: { access: "private" },
  },
});
