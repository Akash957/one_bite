// Validates required environment variables at server startup. Missing
// production secrets fail loudly here instead of failing silently at
// request time (for example, two-factor secrets cannot be stored without
// AUTH_SECRET).
export async function register() {
  const problems: string[] = [];
  for (const name of ["DATABASE_URL", "CLOUDINARY_URL"] as const)
    if (!process.env[name]) problems.push(name + " is not set.");
  if (process.env.NODE_ENV === "production") {
    if (!process.env.AUTH_SECRET)
      problems.push(
        "AUTH_SECRET is not set (required in production for two-factor secrets).",
      );
    if (!process.env.CRON_SECRET)
      problems.push(
        "CRON_SECRET is not set (the banner cleanup cron will reject requests).",
      );
  }
  for (const problem of problems) console.error("[startup] " + problem);
  if (process.env.NODE_ENV === "production" && !process.env.DATABASE_URL)
    throw new Error("DATABASE_URL is required in production.");
}
