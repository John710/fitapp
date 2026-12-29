import { APP_VERSION } from "@/lib/app-version";
import { env } from "@/lib/env";
import { createReleaseClient } from "@/lib/release-client";
export const fetchLatestReleaseVersion = createReleaseClient({
  repository: env.GITHUB_REPOSITORY,
  userAgent: `fitapp/${APP_VERSION}`,
});
