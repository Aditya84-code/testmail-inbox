import { Files } from "files-sdk";
import { neon } from "files-sdk/neon";

// Neon Object Storage. Endpoint, region, and credentials come from the AWS_* vars
// that `neon deploy` pulls into .env. The bucket is declared in neon.ts.
export const BUCKET = "uploads";

export const files = new Files({ adapter: neon({ bucket: BUCKET }) });
