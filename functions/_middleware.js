/**
 * Cloudflare Pages Middleware: resolves Open Graph / Twitter / canonical URLs
 * to the exact live request origin (works on *.pages.dev or any custom domain)
 * so social media and messaging unfurlers always receive valid absolute URLs.
 */

export async function onRequest(context) {
  const response = await context.next();
  const contentType = response.headers.get("content-type") || "";
  if (!contentType.includes("text/html") || typeof HTMLRewriter === "undefined") {
    return response;
  }

  const reqUrl = new URL(context.request.url);
  const origin = reqUrl.origin;
  const pageUrl = `${origin}${reqUrl.pathname === "/index.html" ? "/" : reqUrl.pathname}`;
  const ogImageUrl = `${origin}/og-image.png`;

  return new HTMLRewriter()
    .on('meta[property="og:url"]', {
      element(el) {
        el.setAttribute("content", pageUrl);
      },
    })
    .on('meta[property="og:image"], meta[name="twitter:image"]', {
      element(el) {
        el.setAttribute("content", ogImageUrl);
      },
    })
    .on('link[rel="canonical"]', {
      element(el) {
        el.setAttribute("href", pageUrl);
      },
    })
    .transform(response);
}
