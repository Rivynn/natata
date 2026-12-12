const APP_ORIGIN = 'https://natasyadvn.my.id';

export type ParsedQrAction =
  | { kind: 'ATTENDANCE'; code: string; trainingId?: string; raw: string }
  | { kind: 'CERTIFICATE_WEB'; url: string; code?: string; raw: string }
  | { kind: 'SIGNATURE_WEB'; url: string; publicId?: string; raw: string }
  | { kind: 'WEB_URL'; url: string; raw: string }
  | { kind: 'UNKNOWN'; raw: string };

function normalizeWebUrl(rawUrl: string): URL | null {
  try {
    if (rawUrl.startsWith('/')) {
      return new URL(`${APP_ORIGIN}${rawUrl}`);
    }
    const parsed = new URL(rawUrl);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function toWebDocumentUrl(parsed: URL, fallbackKind: 'certificate' | 'signature'): string {
  const path = parsed.pathname;

  // Jangan pernah membuka JSON API mentah; konversi ke halaman web dokumen
  if (path.startsWith('/api/certificates/verify/')) {
    const id = path.replace('/api/certificates/verify/', '').replace(/\/+$/, '');
    return `${parsed.origin}/verify/certificate/${encodeURIComponent(id)}`;
  }
  if (path.startsWith('/api/certificates/') && path.endsWith('/print')) {
    return parsed.toString();
  }
  if (path.startsWith('/api/signatures/') || path.startsWith('/api/signature/')) {
    const id = path
      .replace(/^\/api\/signatures?\//, '')
      .replace(/\/verify\/?$/, '')
      .replace(/\/+$/, '');
    return id
      ? `${parsed.origin}/verify/signature/${encodeURIComponent(id)}`
      : parsed.toString();
  }
  if (path.startsWith('/api/')) {
    const cleanPath = path.replace(/^\/api/, '');
    if (fallbackKind === 'certificate' && !cleanPath.includes('verify')) {
      const seg = cleanPath.split('/').filter(Boolean).pop() || '';
      return `${parsed.origin}/verify/certificate/${encodeURIComponent(seg)}`;
    }
    return `${parsed.origin}${cleanPath}${parsed.search}`;
  }

  return parsed.toString();
}

/**
 * Menganalisis hasil scan QR secara universal:
 * - QR Absensi (JSON, URL absen dengan query code/token, atau kode langsung)
 * - QR Sertifikat (URL verifikasi sertifikat / nomor sertifikat)
 * - QR Tanda Tangan Pelatih (URL TTD digital / kode SIG-/TTD-)
 * - Tautan web dokumen lainnya
 */
export function parseUniversalQr(rawInput: string): ParsedQrAction {
  const raw = rawInput.trim();
  if (!raw) {
    return { kind: 'UNKNOWN', raw: rawInput };
  }

  // 1. JSON payload
  if (raw.startsWith('{') && raw.endsWith('}')) {
    try {
      const obj = JSON.parse(raw) as Record<string, unknown>;
      const certUrl =
        (typeof obj.certificateUrl === 'string' && obj.certificateUrl) ||
        (typeof obj.verifyUrl === 'string' && obj.verifyUrl) ||
        null;
      if (certUrl) {
        const u = normalizeWebUrl(certUrl);
        return {
          kind: 'CERTIFICATE_WEB',
          url: u ? toWebDocumentUrl(u, 'certificate') : certUrl,
          raw,
        };
      }

      if (typeof obj.certificateNumber === 'string' && obj.certificateNumber.trim()) {
        const code = obj.certificateNumber.trim();
        return {
          kind: 'CERTIFICATE_WEB',
          url: `${APP_ORIGIN}/verify/certificate/${encodeURIComponent(code)}`,
          code,
          raw,
        };
      }

      const sigUrl =
        (typeof obj.signatureUrl === 'string' && obj.signatureUrl) ||
        (typeof obj.ttdUrl === 'string' && obj.ttdUrl) ||
        null;
      if (sigUrl) {
        const u = normalizeWebUrl(sigUrl);
        return {
          kind: 'SIGNATURE_WEB',
          url: u ? toWebDocumentUrl(u, 'signature') : sigUrl,
          raw,
        };
      }

      const sigId =
        (typeof obj.signatureId === 'string' && obj.signatureId) ||
        (typeof obj.signaturePublicId === 'string' && obj.signaturePublicId) ||
        null;
      if (sigId) {
        return {
          kind: 'SIGNATURE_WEB',
          url: `${APP_ORIGIN}/verify/signature/${encodeURIComponent(sigId.trim())}`,
          publicId: sigId.trim(),
          raw,
        };
      }

      const attCode =
        (typeof obj.attendanceCode === 'string' && obj.attendanceCode) ||
        (typeof obj.code === 'string' && obj.code) ||
        (typeof obj.token === 'string' && obj.token) ||
        null;
      const trainingId =
        typeof obj.trainingId === 'string' && obj.trainingId.trim()
          ? obj.trainingId.trim()
          : undefined;

      if (attCode && attCode.trim()) {
        return {
          kind: 'ATTENDANCE',
          code: attCode.trim(),
          trainingId,
          raw,
        };
      }
    } catch {
      // Lanjut cek format URL / plain text
    }
  }

  // 2. URL (http/https atau relative path)
  const parsedUrl = normalizeWebUrl(raw);
  if (parsedUrl) {
    const lowerPath = parsedUrl.pathname.toLowerCase();
    const queryCode =
      parsedUrl.searchParams.get('code') ||
      parsedUrl.searchParams.get('attendanceCode') ||
      parsedUrl.searchParams.get('token') ||
      parsedUrl.searchParams.get('qr') ||
      '';
    const trainingMatch = parsedUrl.pathname.match(/\/trainings\/([^/]+)/i);
    const extractedTrainingId =
      parsedUrl.searchParams.get('trainingId') ||
      (trainingMatch?.[1] ? decodeURIComponent(trainingMatch[1]) : undefined);

    if (
      queryCode.trim() &&
      (lowerPath.includes('attend') ||
        lowerPath.includes('absen') ||
        lowerPath.includes('check-in') ||
        lowerPath.includes('checkin') ||
        lowerPath.includes('learning') ||
        lowerPath.includes('scan'))
    ) {
      return {
        kind: 'ATTENDANCE',
        code: queryCode.trim(),
        trainingId: extractedTrainingId,
        raw,
      };
    }

    if (
      lowerPath.includes('certificate') ||
      lowerPath.includes('sertifikat') ||
      lowerPath.includes('sertif')
    ) {
      return {
        kind: 'CERTIFICATE_WEB',
        url: toWebDocumentUrl(parsedUrl, 'certificate'),
        raw,
      };
    }

    if (
      lowerPath.includes('signature') ||
      lowerPath.includes('ttd') ||
      lowerPath.includes('sign')
    ) {
      return {
        kind: 'SIGNATURE_WEB',
        url: toWebDocumentUrl(parsedUrl, 'signature'),
        raw,
      };
    }

    if (queryCode.trim() && !lowerPath.includes('verify')) {
      return {
        kind: 'ATTENDANCE',
        code: queryCode.trim(),
        trainingId: extractedTrainingId,
        raw,
      };
    }

    return {
      kind: 'WEB_URL',
      url: parsedUrl.toString(),
      raw,
    };
  }

  // 3. Plain text kode sertifikat
  const upper = raw.toUpperCase();
  if (
    upper.startsWith('CERT-') ||
    upper.startsWith('SERT-') ||
    upper.startsWith('NAT-') ||
    upper.includes('/CERT/')
  ) {
    return {
      kind: 'CERTIFICATE_WEB',
      url: `${APP_ORIGIN}/verify/certificate/${encodeURIComponent(raw)}`,
      code: raw,
      raw,
    };
  }

  // 4. Plain text kode tanda tangan pelatih
  if (upper.startsWith('SIG-') || upper.startsWith('TTD-')) {
    return {
      kind: 'SIGNATURE_WEB',
      url: `${APP_ORIGIN}/verify/signature/${encodeURIComponent(raw)}`,
      publicId: raw,
      raw,
    };
  }

  // 5. Kode absensi langsung (contoh: ATT-XYZ123, SESI-01, NATATA26, token pendek)
  if (!/\s/.test(raw) && raw.length >= 3 && raw.length <= 80) {
    return {
      kind: 'ATTENDANCE',
      code: raw,
      raw,
    };
  }

  return { kind: 'UNKNOWN', raw };
}
