import "dotenv/config";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { spawn } from "node:child_process";
import { app } from "./src/app.js";

async function run() {
  const mongod = await MongoMemoryServer.create();
  const uri = mongod.getUri();

  process.env.ACCESS_TOKEN_SECRET ||= "test_access_secret_key_for_memory_suite";
  process.env.REFRESH_TOKEN_SECRET ||= "test_refresh_secret_key_for_memory_suite";

  await mongoose.connect(uri);
  const port = process.env.PORT || 5000;
  const server = await new Promise((resolve) => {
    const s = app.listen(port, () => resolve(s));
  });

  console.log(`In-memory test server running on http://localhost:${port}`);

  const exitCode = await new Promise((resolve) => {
    const child = spawn(process.execPath, ["test-api.mjs"], {
      stdio: "inherit",
      env: process.env,
    });
    child.on("close", (code) => resolve(code ?? 1));
  });

  await new Promise((resolve) => server.close(resolve));
  await mongoose.disconnect();
  await mongod.stop();
  process.exit(exitCode);
}

run().catch((err) => {
  console.error("In-memory test runner failed:", err);
  process.exit(1);
});
