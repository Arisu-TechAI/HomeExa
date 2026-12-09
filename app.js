/**
 * HomeExa cPanel Node.js Selector Entry Point
 * Detects process.env.PORT automatically and boots the compiled production server.
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const compiledServerPath = path.join(__dirname, "server.js");

if (!process.env.NODE_ENV) {
  process.env.NODE_ENV = "production";
}

if (fs.existsSync(compiledServerPath)) {
  await import("./server.js");
} else {
  console.error(
    "Build output server.js not found. Please run `npm run build` before starting app.js.",
  );
  process.exit(1);
}
