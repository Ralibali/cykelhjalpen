// Bind mailbox-wide access to a link delivered by email. The instant receipt
// contains only a token for the single case and never receives this proof.
const lifetime = 7 * 24 * 3600;
const encoder = new TextEncoder();

function payload(caseId: string, email: string, expires: number) {
  return encoder.encode(JSON.stringify(['customer-mailbox-v1', caseId, email.trim().toLowerCase(), expires]));
}

async function signingKey(secret: string) {
  return await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

export async function mailboxLink(url: string, caseId: string, email: string, secret: string) {
  const expires = Math.floor(Date.now() / 1000) + lifetime;
  const bytes = await crypto.subtle.sign('HMAC', await signingKey(secret), payload(caseId, email, expires));
  const signature = Array.from(new Uint8Array(bytes), b => b.toString(16).padStart(2, '0')).join('');
  const link = new URL(url);
  link.hash = new URLSearchParams({ mailbox: `${expires}.${signature}` }).toString();
  return link.toString();
}

export async function verifiedMailbox(proof: string | undefined, caseId: string, email: string, secret: string) {
  const parts = /^(\d{10})\.([a-f0-9]{64})$/.exec(proof ?? '');
  if (!parts) return false;
  const expires = Number(parts[1]);
  const now = Math.floor(Date.now() / 1000);
  if (expires <= now || expires > now + lifetime) return false;
  const bytes = Uint8Array.from(parts[2].match(/../g)!, h => parseInt(h, 16));
  return await crypto.subtle.verify('HMAC', await signingKey(secret), bytes, payload(caseId, email, expires));
}
