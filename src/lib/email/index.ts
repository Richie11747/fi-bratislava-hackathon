import "server-only";
import { BRAND } from "@/lib/brand";

export { isEmailConfigured, sendEmail, sendEmailBatch } from "./send";

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

function layout(title: string, paragraphs: string[], cta?: { label: string; url: string }, code?: string) {
  const body = paragraphs.map((p) => `<p style="margin:0 0 14px;line-height:1.55">${escapeHtml(p)}</p>`).join("");
  const button = cta
    ? `<p style="margin:26px 0"><a href="${escapeHtml(cta.url)}" style="background:#10281a;color:#f4f7f1;padding:13px 24px;border-radius:999px;text-decoration:none;font-weight:600;display:inline-block">${escapeHtml(cta.label)}</a></p>`
    : "";
  const digits = code
    ? `<p style="margin:0 0 14px;font-size:32px;font-weight:700;letter-spacing:6px">${escapeHtml(code)}</p>`
    : "";
  return `<!doctype html><html><body style="margin:0;background:#f5f5f7;color:#0a0a0b;font-family:Arial,Helvetica,sans-serif">
<div style="max-width:560px;margin:0 auto;padding:36px 24px">
<p style="font-size:14px;font-weight:600;color:#55555a;margin:0 0 12px">${BRAND.name}</p>
<div style="background:#ffffff;border:1px solid #d2d2d7;border-radius:18px;padding:28px 24px">
<h1 style="font-size:24px;line-height:1.15;margin:0 0 18px">${escapeHtml(title)}</h1>${digits}${body}${button}</div>
<p style="font-size:12px;color:#55555a;margin-top:22px">Tento e-mail ti prišiel, lebo používaš ${BRAND.name}.</p></div></body></html>`;
}

export const emails = {
  /** Signs in an existing account and creates a new one: the same e-mail for both. */
  signIn: (p: { code: string; url: string }) => ({
    subject: `${p.code} je tvoj prihlasovací kód`,
    html: layout(
      "Prihlásenie",
      [
        "Opíš kód na stránke prihlásenia, alebo klikni na tlačidlo. Platí hodinu a iba raz.",
        "Ak o prihlásenie nežiadaš ty, tento e-mail ignoruj. Kód nikomu nedávaj.",
      ],
      { label: "Prihlásiť sa", url: p.url },
      p.code,
    ),
  }),
  submitted: (p: {
    teamName: string;
    projectTitle: string;
    hackathonTitle: string;
    receivedAt: string;
    url: string;
  }) => ({
    subject: `Projekt odovzdaný: ${p.projectTitle}`,
    html: layout(
      "Projekt je odovzdaný",
      [
        `Tím ${p.teamName} odovzdal projekt ${p.projectTitle} na hackathon ${p.hackathonTitle}.`,
        `Prijaté: ${p.receivedAt}. Tento e-mail je potvrdenie o včasnom odovzdaní, odlož si ho.`,
        "Do uzávierky ho môžete ešte upravovať. Po uzávierke ho uvidí porota.",
      ],
      { label: "Otvoriť odovzdanie", url: p.url },
    ),
  }),
  judgeAssigned: (p: { hackathonTitle: string; url: string }) => ({
    subject: `Si v porote: ${p.hackathonTitle}`,
    html: layout(
      "Pridali ťa do poroty",
      [
        `Organizátori ťa pridali do poroty hackathonu ${p.hackathonTitle}.`,
        "Hodnotenie sa otvorí po uzávierke odovzdania. Projekty a kritériá nájdeš na odkaze nižšie.",
      ],
      { label: "Otvoriť hodnotenie", url: p.url },
    ),
  }),
  resultsPublished: (p: { hackathonTitle: string; url: string; feedbackUrl: string | null }) => ({
    subject: `Výsledky: ${p.hackathonTitle}`,
    html: layout(
      "Výsledky sú vonku",
      [
        `Porota dohodnotila hackathon ${p.hackathonTitle} a poradie je zverejnené.`,
        p.feedbackUrl
          ? `Spätnú väzbu poroty pre tvoj tím nájdeš na stránke odovzdania: ${p.feedbackUrl}`
          : "Ďakujeme za účasť.",
      ],
      { label: "Pozrieť výsledky", url: p.url },
    ),
  }),
  registered: (p: { hackathonTitle: string; url: string }) => ({
    subject: `Registrácia potvrdená: ${p.hackathonTitle}`,
    html: layout(
      "Registrácia je potvrdená",
      [
        `Tvoja registrácia na hackathon ${p.hackathonTitle} je potvrdená.`,
        "Ďalší krok: vytvor si tím alebo sa pridaj k existujúcemu.",
      ],
      { label: "Otvoriť hackathon", url: p.url },
    ),
  }),
  teamInvite: (p: { teamName: string; hackathonTitle: string; inviterName: string; joinUrl: string }) => ({
    subject: `Pozvánka do tímu ${p.teamName}`,
    html: layout(
      `Pozvánka do tímu ${p.teamName}`,
      [
        `${p.inviterName} ťa pozýva do tímu ${p.teamName} na hackathone ${p.hackathonTitle}.`,
        "Odkaz platí, kým líder tímu nezmení kód.",
      ],
      { label: "Pridať sa do tímu", url: p.joinUrl },
    ),
  }),
  joinRequest: (p: { teamName: string; requesterName: string; url: string }) => ({
    subject: `Nová žiadosť o vstup do tímu ${p.teamName}`,
    html: layout("Niekto sa chce pridať k tvojmu tímu", [`${p.requesterName} žiada o vstup do tímu ${p.teamName}.`], {
      label: "Pozrieť žiadosť",
      url: p.url,
    }),
  }),
  joinDecision: (p: { teamName: string; accepted: boolean; url: string }) => ({
    subject: p.accepted ? `Si v tíme ${p.teamName}` : `Žiadosť do tímu ${p.teamName}`,
    html: layout(
      p.accepted ? "Žiadosť prijatá" : "Žiadosť zamietnutá",
      [
        p.accepted
          ? `Tím ${p.teamName} ťa prijal. Pustite sa do toho!`
          : `Tím ${p.teamName} tvoju žiadosť tentoraz neprijal. Skús iný tím alebo založ vlastný.`,
      ],
      { label: "Otvoriť", url: p.url },
    ),
  }),
  hostReviewRequested: (p: { title: string; url: string }) => ({
    subject: `Na schválenie: ${p.title}`,
    html: layout("Hackathon čaká na zverejnenie", [`Hostiteľ dokončil prípravu hackathonu ${p.title}.`], {
      label: "Skontrolovať",
      url: p.url,
    }),
  }),
  hostPublished: (p: { title: string; url: string }) => ({
    subject: `Zverejnené: ${p.title}`,
    html: layout("Tvoj hackathon je vonku", [`Hackathon ${p.title} je zverejnený. Pošli odkaz svojej komunite.`], {
      label: "Otvoriť stránku",
      url: p.url,
    }),
  }),
};
