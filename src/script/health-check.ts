// Pings the API health endpoint. Used by the Render cron job to keep the
// service warm and to fail loudly if the API is down.
const baseUrl =
  process.env.API_URL ??
  process.env.BASE_URL ??
  `http://localhost:${process.env.PORT ?? 4000}`;

const url = new URL("/api/health", baseUrl);

try {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(30_000),
  });

  const body = await response.text();

  console.log(`${response.status} ${url.toString()} ${body}`);

  if (!response.ok) {
    process.exit(1);
  }
} catch (error) {
  console.error(`Health check failed for ${url.toString()}:`, error);
  process.exit(1);
}
