/** Sends one test e-mail with the settings from .env.local: npm run email:test -- you@email.sk. Never prints the key. */
import { config } from "dotenv";

config({ path: ".env.local", quiet: true });
const to = process.argv[2];
const { RESEND_API_KEY: key, EMAIL_FROM: from } = process.env;

const problem = !to?.includes("@")
  ? "Napíš, komu to poslať: npm run email:test -- tvoj@email.sk"
  : !key
    ? "V .env.local chýba RESEND_API_KEY."
    : !from || from.includes("YOUR-DOMAIN")
      ? "V .env.local nastav EMAIL_FROM na adresu na doméne overenej v Resend."
      : null;
if (problem) {
  console.error(`✗ ${problem}`);
  process.exit(1);
}

const res = await fetch("https://api.resend.com/emails", {
  method: "POST",
  headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
  body: JSON.stringify({
    from,
    to,
    subject: "FI Bratislava Hackathon: skúška e-mailu",
    html: "<p>E-maily fungujú.</p>",
  }),
});
const body = await res.json().catch(() => ({}));
if (res.ok) console.log(`✓ Resend prijal e-mail pre ${to}. Pozri aj spam.`);
else {
  console.error(`✗ Resend odmietol e-mail (${res.status}): ${body.message ?? "bez vysvetlenia"}`);
  process.exitCode = 1;
}
