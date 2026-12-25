/**
 * Cloudflare Pages Function: same-origin /api/* proxy to the existing Worker.
 *
 * Frontend + native app now call https://sayitforme.pages.dev/api/generate and
 * /api/detect-language. This function forwards every /api/* request (method,
 * path, query string, headers, body) unchanged to the sayitforme-worker Worker,
 * so sayitforme.pages.dev works on ordinary Wi-Fi without touching workers.dev.
 */

const WORKER_ORIGIN = 'https://sayitforme-worker.sayitforme.workers.dev';

interface ProxyContext {
  request: Request;
}

/** Copy request headers minus hop-by-hop / host-specific ones that must not be relayed. */
function buildUpstreamHeaders(source: Headers): Headers {
  const headers = new Headers(source);
  headers.delete('host');
  headers.delete('content-length');
  headers.delete('connection');
  headers.delete('keep-alive');
  headers.delete('transfer-encoding');
  headers.delete('upgrade');
  headers.delete('accept-encoding');
  return headers;
}

export const onRequest = async (context: ProxyContext): Promise<Response> => {
  const { request } = context;
  const incoming = new URL(request.url);

  // /api/<path>?<query> -> https://sayitforme-worker.sayitforme.workers.dev/api/<path>?<query>
  const target = new URL(incoming.pathname + incoming.search, WORKER_ORIGIN);

  const method = request.method.toUpperCase();
  const hasBody = method !== 'GET' && method !== 'HEAD';

  try {
    const upstream = await fetch(target.toString(), {
      method,
      headers: buildUpstreamHeaders(request.headers),
      body: hasBody ? request.body : undefined,
      redirect: 'manual',
    });

    // Pass the Worker's response through untouched (status, CORS headers, X-Model-Used, body stream).
    return new Response(upstream.body, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers: upstream.headers,
    });
  } catch {
    return new Response(
      JSON.stringify({
        error: 'Upstream service unavailable. Please try again.',
        code: 'PROXY_UPSTREAM_ERROR',
      }),
      {
        status: 502,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Access-Control-Allow-Origin': '*',
        },
      }
    );
  }
};
