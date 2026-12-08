// room.scottfriedman.ooo: the old 3D room, kept as an unlisted legacy page.
// Only the Boston icon on scottfriedman.ooo links here. This passes every
// request to the `room` worker and tells search engines to stay out.
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/robots.txt')
      return new Response('User-agent: *\nDisallow: /\n', { headers: { 'Content-Type': 'text/plain' } });
    const res = await env.ROOM.fetch(request);
    const out = new Response(res.body, res);
    out.headers.set('X-Robots-Tag', 'noindex, nofollow');
    return out;
  },
};
