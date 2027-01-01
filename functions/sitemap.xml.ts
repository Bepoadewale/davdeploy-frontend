// The sitemap: the public pages, plus every published blog post.
// If the API cannot answer, the pages are still listed.
const ORIGIN = 'https://davdeploy.tech';
const POSTS_URL = 'https://api.davdeploy.tech/api/v1/blog/posts';
export const PUBLIC_PATHS = [
  '/',
  '/pricing',
  '/faq',
  '/about',
  '/team',
  '/blog',
  '/security',
  '/support',
  '/status',
  '/disconnect',
  '/terms',
  '/privacy',
  '/acceptable-use',
  '/subprocessors',
];

async function publishedPosts(): Promise<{ path: string; modified?: string }[]> {
  try {
    const response = await fetch(POSTS_URL, { signal: AbortSignal.timeout(8_000) });
    const posts: unknown = response.ok ? await response.json() : [];
    if (!Array.isArray(posts)) return [];
    return posts.flatMap((post: { slug?: unknown; published_at?: unknown }) => {
      if (typeof post?.slug !== 'string' || !/^[a-z0-9-]+$/.test(post.slug)) return [];
      const date = typeof post.published_at === 'string' ? post.published_at.slice(0, 10) : '';
      return [
        {
          path: `/blog/${post.slug}`,
          modified: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : undefined,
        },
      ];
    });
  } catch {
    return [];
  }
}

export async function onRequestGet(): Promise<Response> {
  const posts = await publishedPosts();
  const entries: { path: string; modified?: string }[] = [
    ...PUBLIC_PATHS.map((path) => ({ path })),
    ...posts,
  ];
  const urls = entries.map(
    ({ path, modified }) =>
      `  <url>\n    <loc>${ORIGIN}${path}</loc>\n` +
      (modified ? `    <lastmod>${modified}</lastmod>\n` : '') +
      '  </url>',
  );
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`,
    {
      headers: {
        'Content-Type': 'application/xml; charset=utf-8',
        // A list without posts means the API was unavailable, so it is not kept.
        'Cache-Control': posts.length ? 'public, max-age=3600' : 'no-store',
      },
    },
  );
}
