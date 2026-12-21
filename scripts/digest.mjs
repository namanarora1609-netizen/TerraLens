// Local weekly-digest runner: hits the digest endpoint (cron-compatible).
const base = process.env.TERRALENS_URL ?? "http://localhost:3000";
const headers = process.env.CRON_SECRET ? { authorization: `Bearer ${process.env.CRON_SECRET}` } : {};
const res = await fetch(`${base}/api/cron/digest`, { headers });
const body = await res.text();
console.log(`digest: ${res.status} ${body}`);
