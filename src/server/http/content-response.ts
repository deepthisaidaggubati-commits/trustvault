import 'server-only';

function contentDisposition(
  type: 'inline' | 'attachment',
  name: string,
): string {
  const ascii = name.replace(/[^\x20-\x7E]/g, '_').replace(/["\\]/g, '_');
  const encoded = encodeURIComponent(name).replace(
    /['()*]/g,
    (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase(),
  );
  return `${type}; filename="${ascii}"; filename*=UTF-8''${encoded}`;
}

export function contentResponse(
  bytes: Uint8Array,
  doc: { filename: string; mimeType: string },
  disposition: 'inline' | 'attachment',
): Response {
  const isPdf = doc.mimeType === 'application/pdf';
  const body = new Uint8Array(bytes);

  return new Response(body, {
    status: 200,
    headers: {
      'Content-Type':
        doc.mimeType === 'text/plain'
          ? 'text/plain; charset=utf-8'
          : doc.mimeType,
      'Content-Length': String(bytes.byteLength),
      'Content-Disposition': contentDisposition(disposition, doc.filename),
      // Never cache document bytes in browser or CDN so revocation takes effect immediately.
      'Cache-Control': 'private, no-store, max-age=0',
      Pragma: 'no-cache',
      Vary: 'Cookie',
      'X-Content-Type-Options': 'nosniff',
      // Isolate served content so uploaded bytes cannot execute script in the app origin.
      'Content-Security-Policy': isPdf
        ? "default-src 'none'; frame-ancestors 'self'"
        : "default-src 'none'; style-src 'unsafe-inline'; img-src 'self'; frame-ancestors 'self'; sandbox",
      'Cross-Origin-Resource-Policy': 'same-origin',
      // Deliberately omit Accept-Ranges so one view/download request produces one audit entry.
    },
  });
}
