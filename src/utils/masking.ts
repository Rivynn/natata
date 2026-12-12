/**
 * Utilitas masking untuk melindungi data sensitif peserta pada tampilan UI.
 */

export function maskNik(nik?: string | null): string {
  const clean = (nik || '').trim();
  if (!clean) return 'Belum diisi';
  if (clean.length <= 8) {
    return `${clean.slice(0, 2)}${'*'.repeat(Math.max(2, clean.length - 4))}${clean.slice(-2)}`;
  }
  return `${clean.slice(0, 6)}${'*'.repeat(Math.max(4, clean.length - 10))}${clean.slice(-4)}`;
}

export function maskPhone(phone?: string | null): string {
  const clean = (phone || '').trim();
  if (!clean) return 'Belum diisi';
  if (clean.length <= 6) {
    return `${clean.slice(0, 2)}****`;
  }
  return `${clean.slice(0, 4)}${'*'.repeat(Math.max(4, clean.length - 8))}${clean.slice(-4)}`;
}

export function maskEmail(email?: string | null): string {
  const clean = (email || '').trim();
  if (!clean) return '-';
  const atIndex = clean.indexOf('@');
  if (atIndex <= 0) return '***';
  const local = clean.slice(0, atIndex);
  const domain = clean.slice(atIndex);
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}***${domain}`;
}
