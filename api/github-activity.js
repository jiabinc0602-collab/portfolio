import { fetchContributions } from '../lib/github-activity.js';

export async function GET() {
  try {
    const days = await fetchContributions();
    return Response.json({ days }, {
      headers: {
        'Cache-Control': 'public, max-age=60',
        'Vercel-CDN-Cache-Control': 's-maxage=900, stale-while-revalidate=3600',
      },
    });
  } catch {
    return Response.json({ error: 'GitHub activity is temporarily unavailable.' }, {
      status: 503,
      headers: { 'Cache-Control': 'no-store' },
    });
  }
}
