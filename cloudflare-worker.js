/**
 * ============================================================================
 * CLOUDFLARE WORKER PROXY CHO GROQ API (GIẤU KÍN GROQ_API_KEY)
 * Cách dùng:
 * 1. Vào https://dash.cloudflare.com -> Workers & Pages -> Create -> Create Worker
 * 2. Dán toàn bộ code file này vào trình soạn thảo Worker rồi bấm Deploy.
 * 3. Vào Settings -> Variables and Secrets -> Add:
 *    - Type: Secret | Variable name: GROQ_API_KEY | Value: <key gsk_... của bạn>
 * 4. Copy URL của Worker (dạng https://ten-worker.ten-ban.workers.dev) dán vào
 *    biến this.proxyUrl trong file ai-chemistry.js.
 * ============================================================================
 */
export default {
  async fetch(request, env) {
    const corsHeaders = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    };

    // Xử lý CORS Preflight từ trình duyệt
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    // Kiểm tra nhanh khi mở URL Worker trực tiếp trên trình duyệt
    if (request.method === 'GET') {
      return new Response(
        JSON.stringify({
          status: 'OK',
          service: 'Virtual ChemLab Groq Proxy',
          hasKey: Boolean(env.GROQ_API_KEY),
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (request.method !== 'POST') {
      return new Response('Method Not Allowed', { status: 405, headers: corsHeaders });
    }

    if (!env.GROQ_API_KEY) {
      return new Response(
        JSON.stringify({ error: { message: 'Chưa cấu hình Secret GROQ_API_KEY trên Cloudflare Worker' } }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    try {
      const body = await request.json();
      const groqRes = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${env.GROQ_API_KEY}`,
        },
        body: JSON.stringify({
          model: body.model || 'openai/gpt-oss-120b',
          messages: body.messages || [],
          temperature: typeof body.temperature === 'number' ? body.temperature : 0.35,
          max_tokens: body.max_tokens || 1024,
        }),
      });

      const data = await groqRes.text();
      return new Response(data, {
        status: groqRes.status,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    } catch (err) {
      return new Response(
        JSON.stringify({ error: { message: err.message || 'Proxy error' } }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
  },
};
