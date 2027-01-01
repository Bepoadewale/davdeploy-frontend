// Every request to www.davdeploy.tech (and any host other than the canonical one that
// Pages serves this project on) goes to https://davdeploy.tech with its path and query.
// Sign-in callbacks, cookies and CORS are all bound to the canonical origin.
const CANONICAL_HOST = 'davdeploy.tech';
const REDIRECTED_HOSTS = new Set(['www.davdeploy.tech']);

type Context = { request: Request; next: () => Promise<Response> };

export async function onRequest(context: Context): Promise<Response> {
  const url = new URL(context.request.url);
  if (REDIRECTED_HOSTS.has(url.hostname)) {
    url.hostname = CANONICAL_HOST;
    url.protocol = 'https:';
    url.port = '';
    return Response.redirect(url.toString(), 301);
  }
  return context.next();
}
