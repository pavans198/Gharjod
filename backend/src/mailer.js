// sends email through a Google Apps Script web app (Render free blocks SMTP)
export const mailReady = () => Boolean(process.env.MAIL_URL && process.env.MAIL_KEY);

export async function sendMail(to, subject, text) {
  const res = await fetch(process.env.MAIL_URL, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ key: process.env.MAIL_KEY, to, subject, text }),
    signal: AbortSignal.timeout(20000)
  });
  const data = await res.json().catch(() => null);
  if (!data?.ok) throw new Error('Mail service refused the message: ' + (data?.error || res.status));
}
