// Dev convenience: hit the re-check scheduler (same endpoint Vercel Cron uses).
// Usage: BASE_URL=http://localhost:3000 npm run recheck
const base = process.env.BASE_URL || "http://localhost:3000";
const secret = process.env.CRON_SECRET;
const res = await fetch(`${base}/api/cron/recheck`, {
  headers: secret ? { Authorization: `Bearer ${secret}` } : {},
});
console.log(res.status, await res.text());
