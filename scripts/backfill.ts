import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd());

async function main() {
  const { backfillAll } = await import("../lib/sync");
  const status = await backfillAll();
  console.log(JSON.stringify(status, null, 2));
  process.exit(status.lastError ? 1 : 0);
}
main();
