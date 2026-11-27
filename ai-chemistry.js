/**
 * ============================================================================
 * MODULE TRỢ LÝ AI HÓA HỌC (GROQ API + RAG + RÀNG BUỘC CHUYÊN MÔN HÓA HỌC)
 * - Model mặc định: openai/gpt-oss-120b qua Groq API
 * - Đọc API Key từ .env (khi chạy HTTP) hoặc env.local.js (khi mở file://)
 * - Ràng buộc cứng: CHỈ trả lời các câu hỏi về Hóa học.
 * ============================================================================
 */
class ChemistryAIChat {
  constructor(labApp) {
    this.lab = labApp;
    this.rag = new ChemistryRAG(
      typeof PERIODIC_TABLE_118 !== 'undefined' ? PERIODIC_TABLE_118 : [],
      typeof CHEMICALS_DATABASE !== 'undefined' ? CHEMICALS_DATABASE : [],
      typeof REACTIONS_TABLE !== 'undefined' ? REACTIONS_TABLE : []
    );

    this.modal = document.getElementById('aiChatModal');
    this.messagesBox = document.getElementById('aiChatMessages');
    this.input = document.getElementById('aiChatInput');
    this.sendBtn = document.getElementById('aiChatSendBtn');
    this.contextPill = document.getElementById('aiChatContextPill');
    this.modeSubtitle = document.getElementById('aiModeSubtitle');

    this.history = [];
    this.apiUrl = 'https://api.groq.com/openai/v1/chat/completions';
    // Dán URL Cloudflare Worker của bạn vào đây để dùng trên GitHub Pages (không lộ API Key):
    this.proxyUrl = 'https://chemlab-groq-proxy.cobragaming0fo.workers.dev/';
    this.model = 'openai/gpt-oss-120b';
    this.apiKey = '';

    this.loadEnvConfig();
    this.bindEvents();
  }

  async loadEnvConfig() {
    // 1. Nạp từ window.__ENV__ (env.local.js - hỗ trợ mở trực tiếp file://)
    if (window.__ENV__) {
      if (window.__ENV__.GROQ_API_KEY) this.apiKey = window.__ENV__.GROQ_API_KEY;
      if (window.__ENV__.GROQ_MODEL) this.model = window.__ENV__.GROQ_MODEL;
      if (window.__ENV__.GROQ_API_URL) this.apiUrl = window.__ENV__.GROQ_API_URL;
      if (window.__ENV__.GROQ_PROXY_URL) this.proxyUrl = window.__ENV__.GROQ_PROXY_URL;
    }

    // 2. Nếu chạy qua HTTP/HTTPS server, ưu tiên đọc trực tiếp file .env
    if (typeof window !== 'undefined' && window.location && window.location.protocol.startsWith('http')) {
      try {
        const res = await fetch('.env', { cache: 'no-store' });
        if (res.ok) {
          const envText = await res.text();
          envText.split(/\r?\n/).forEach(line => {
            const trimmed = line.trim();
            if (!trimmed || trimmed.startsWith('#')) return;
            const eqIdx = trimmed.indexOf('=');
            if (eqIdx === -1) return;
            const k = trimmed.slice(0, eqIdx).trim();
            const v = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '');
            if (k === 'GROQ_API_KEY' && v) this.apiKey = v;
            if (k === 'GROQ_MODEL' && v) this.model = v;
            if (k === 'GROQ_API_URL' && v) this.apiUrl = v;
          });
        }
      } catch (e) {
        // Bỏ qua nếu không truy cập được .env
      }
    }

    // 3. Nếu người dùng tự nhập key trong UI (localStorage) thì ưu tiên key đó
    try {
      const saved = localStorage.getItem('chem_lab_groq_key');
      if (saved) this.apiKey = saved;
    } catch (e) {}

    this.updateSubtitleUI();
  }

  updateSubtitleUI() {
    if (this.modeSubtitle) {
      this.modeSubtitle.textContent = (this.apiKey || this.proxyUrl)
        ? `● Groq AI (${this.model}) + RAG Hóa Học`
        : '● Chế độ Offline Thông minh (RAG Hóa Học)';
    }
  }

  bindEvents() {
    const openBtn = document.getElementById('openAiChatBtn');
    const closeBtn = document.getElementById('closeAiChatBtn');

    if (openBtn) openBtn.addEventListener('click', () => this.open());
    if (closeBtn) closeBtn.addEventListener('click', () => this.close());
    if (this.modal) {
      this.modal.addEventListener('click', (e) => {
        if (e.target === this.modal) this.close();
      });
    }

    if (this.sendBtn) this.sendBtn.addEventListener('click', () => this.handleSend());
    if (this.input) {
      this.input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') this.handleSend();
      });
    }

    document.querySelectorAll('#aiQuickChips .ai-chip-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const q = btn.dataset.q;
        if (q && this.input) {
          this.input.value = q;
          this.handleSend();
        }
      });
    });
  }

  open() {
    this.updateContextPill();
    if (this.modal) this.modal.classList.add('active');
    if (this.input) setTimeout(() => this.input.focus(), 100);
  }

  close() {
    if (this.modal) this.modal.classList.remove('active');
  }

  getBeakerContext() {
    const contents = this.lab ? Array.from(this.lab.beakerContents) : [];
    const formulas = contents.map(id => {
      const c = CHEMICALS_DATABASE.find(x => x.id === id);
      return c ? `${c.name} (${c.formula})` : id;
    });
    return {
      contents,
      formulas,
      temperature: this.lab ? this.lab.temperature : 25.0,
      ph: this.lab ? this.lab.currentPH : 7.0,
      volume: this.lab ? this.lab.totalVolume : 0,
      equation: this.lab && this.lab.eqBox ? this.lab.eqBox.textContent : '',
      phenomenon: this.lab && this.lab.phenomenonBox ? this.lab.phenomenonBox.textContent : ''
    };
  }

  updateContextPill() {
    if (!this.contextPill) return;
    const ctx = this.getBeakerContext();
    const listStr = ctx.formulas.length > 0 ? ctx.formulas.join(', ') : 'Đang trống';
    this.contextPill.textContent = `🧪 Trong cốc: ${listStr} | ${ctx.temperature.toFixed(1)}°C | pH ${ctx.ph.toFixed(1)}`;
  }

  appendMessage(role, htmlText) {
    if (!this.messagesBox) return null;
    const wrap = document.createElement('div');
    wrap.className = `chat-msg ${role}`;
    const bubble = document.createElement('div');
    bubble.className = 'chat-bubble';
    bubble.innerHTML = htmlText;
    wrap.appendChild(bubble);
    this.messagesBox.appendChild(wrap);
    this.messagesBox.scrollTop = this.messagesBox.scrollHeight;
    return wrap;
  }

  async handleSend() {
    if (!this.input) return;
    const q = this.input.value.trim();
    if (!q) return;

    this.input.value = '';
    this.appendMessage('user', this.escapeHtml(q));
    this.updateContextPill();

    const beakerCtx = this.getBeakerContext();

    // RÀNG BUỘC CỨNG: CHỈ TRẢ LỜI VỀ HÓA HỌC
    const guard = this.rag.isChemistryQuestion(q, beakerCtx);
    if (!guard.allowed) {
      const refusal = `🚫 <strong>Xin lỗi!</strong> Mình là <strong>Trợ Lý AI chuyên biệt về Hóa Học</strong> nên chỉ hỗ trợ giải đáp các câu hỏi liên quan đến <strong>Hóa học</strong> (nguyên tố, hợp chất, phương trình phản ứng, hiện tượng thí nghiệm, bài tập Hóa và an toàn phòng lab).<br><br>💡 Bạn hãy đặt câu hỏi về Hóa học nhé (ví dụ: <em>"Fe + HCl tạo ra gì?"</em>, <em>"Tại sao Cu không tan trong HCl?"</em>, hoặc <em>"Phân tích cốc thí nghiệm hiện tại"</em>).`;
      this.appendMessage('ai', refusal);
      return;
    }

    // Truy xuất tri thức liên quan từ RAG
    const ragChunks = this.rag.retrieve(q, beakerCtx, 6);

    if ((this.apiKey || this.proxyUrl) && typeof fetch === 'function') {
      const loadingNode = this.appendMessage('ai', `<em>⏳ Đang truy xuất RAG &amp; hỏi Groq (${this.escapeHtml(this.model)})...</em>`);
      try {
        const replyHtml = await this.askGroqWithRAG(q, beakerCtx, ragChunks);
        if (loadingNode && loadingNode.parentNode) loadingNode.parentNode.removeChild(loadingNode);
        this.appendMessage('ai', replyHtml);
        return;
      } catch (err) {
        if (loadingNode && loadingNode.parentNode) loadingNode.parentNode.removeChild(loadingNode);
        const fallback = this.generateLocalAnswer(q, beakerCtx, ragChunks);
        this.appendMessage('ai', `<span style="font-size:0.72rem; color:#fbbf24;">⚠️ Không kết nối được Groq API (${this.escapeHtml(err.message)}), chuyển sang Trợ lý Offline:</span><br><br>${fallback}`);
        return;
      }
    }

    const localReply = this.generateLocalAnswer(q, beakerCtx, ragChunks);
    setTimeout(() => this.appendMessage('ai', localReply), 120);
  }

  async askGroqWithRAG(question, beakerCtx, ragChunks) {
    const ragContextText = ragChunks.length > 0
      ? ragChunks.map((c, idx) => `[Tài liệu ${idx + 1} - ${c.title}]: ${c.text}`).join('\n')
      : 'Không có tài liệu RAG khớp trực tiếp.';

    const systemPrompt = [
      'Bạn là Trợ Lý AI Giáo Dục Hóa Học (THCS & THPT Việt Nam) tích hợp trong Phòng Thí Nghiệm Hóa Học Ảo.',
      'QUY TẮC BẮT BUỘC (TUYỆT ĐỐI TUÂN THỦ):',
      '1. BẠN CHỈ ĐƯỢC PHÉP TRẢ LỜI CÁC CÂU HỎI VỀ HÓA HỌC (nguyên tố, hợp chất, phản ứng hóa học, cân bằng phương trình, tính toán mol/nồng độ, thí nghiệm, an toàn hóa chất, cấu tạo nguyên tử, bảng tuần hoàn, hóa vô cơ & hữu cơ).',
      '2. Nếu người dùng hỏi bất kỳ chủ đề nào KHÔNG PHẢI Hóa học (lập trình, tin học, toán học thuần túy không gắn với hóa học, chính trị, giải trí, thể thao, đời sống ngoài lề...), bạn PHẢI TỪ CHỐI LỊCH SỰ bằng tiếng Việt và yêu cầu họ hỏi về Hóa học.',
      '3. Trả lời bằng tiếng Việt rõ ràng, chính xác, sư phạm, dễ hiểu, có phương trình hóa học cân bằng chuẩn xác và lưu ý an toàn (nếu có).',
      '4. ĐỊNH DẠNG CÔNG THỨC HÓA HỌC CHUẨN SÁCH GIÁO KHOA VIỆT NAM: TUYỆT ĐỐI KHÔNG dùng cú pháp LaTeX (cấm dùng \\[...\\], \\(...\\), $...$, \\text{}, \\boxed{}, \\ce{}, \\longrightarrow, _, ^). Hãy viết trực tiếp bằng ký tự Unicode chuẩn: dùng chỉ số dưới (₀₁₂₃₄₅₆₇₈₉), chỉ số trên (⁺⁻²⁺), mũi tên (→, ↑, ↓, ⇄). Ví dụ đúng: Zn + 2HCl → ZnCl₂ + H₂↑ hoặc HCl + NaOH → NaCl + H₂O.',,
      '',
      '--- TRẠNG THÁI CỐC THÍ NGHIỆM HIỆN TẠI ---',
      `- Chất trong cốc: ${beakerCtx.formulas.length > 0 ? beakerCtx.formulas.join(', ') : 'Đang trống'}`,
      `- Nhiệt độ: ${beakerCtx.temperature.toFixed(1)}°C | pH: ${beakerCtx.ph.toFixed(1)} | Thể tích: ${Math.round(beakerCtx.volume)} ml`,
      `- Phương trình hiện tại trên bảng: ${beakerCtx.equation || 'Chưa có'}`,
      `- Hiện tượng hiện tại: ${beakerCtx.phenomenon || 'Chưa có'}`,
      '',
      '--- TRI THỨC HÓA HỌC TRUY XUẤT TỪ RAG ---',
      ragContextText
    ].join('\n');

    const messages = [
      { role: 'system', content: systemPrompt },
      ...this.history.slice(-6),
      { role: 'user', content: question }
    ];

    // Nếu có apiKey cục bộ (.env) thì gọi thẳng Groq; nếu chạy trên GitHub Pages thì gọi qua Cloudflare Worker (proxyUrl)
    const targetUrl = this.apiKey ? this.apiUrl : this.proxyUrl;
    const headers = { 'Content-Type': 'application/json' };
    if (this.apiKey) {
      headers['Authorization'] = `Bearer ${this.apiKey}`;
    }

    const res = await fetch(targetUrl, {
      method: 'POST',
      headers: headers,
      body: JSON.stringify({
        model: this.model,
        messages: messages,
        temperature: 0.35,
        max_tokens: 1024
      })
    });

    if (!res.ok) {
      let errMsg = `HTTP ${res.status}`;
      try {
        const errData = await res.json();
        if (errData && errData.error && errData.error.message) {
          errMsg = errData.error.message;
        }
      } catch (e) {}
      throw new Error(errMsg);
    }

    const data = await res.json();
    const answerText = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
    if (!answerText) throw new Error('Phản hồi trống từ Groq API');

    this.history.push({ role: 'user', content: question });
    this.history.push({ role: 'assistant', content: answerText });

    return this.formatMarkdownToHtml(answerText);
  }

  // Chuyển đổi các khối LaTeX (nếu AI lỡ sinh ra) sang công thức hóa học Unicode chuẩn sách vở
  cleanLatexToUnicodeChem(text) {
    const subMap = { '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄', '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉' };
    const supMap = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '+': '⁺', '-': '⁻' };

    const toSub = (s) => s.replace(/[0-9]/g, ch => subMap[ch] || ch);
    const toSup = (s) => s.replace(/[0-9+-]/g, ch => supMap[ch] || ch);

    let out = String(text);

    // Đánh dấu khối công thức dạng \[ ... \] hoặc $$ ... $$ thành thẻ phương trình đẹp
    out = out.replace(/\\\[([\s\S]*?)\\\]|\$\$([\s\S]*?)\$\$/g, (_, g1, g2) => {
      const inner = (g1 || g2 || '').trim();
      return `\n[EQ_BLOCK]${inner}[/EQ_BLOCK]\n`;
    });

    // Bỏ dấu \( ... \) và $ ... $
    out = out.replace(/\\\(([\s\S]*?)\\\)/g, '$1');
    out = out.replace(/\$([^$\n]+)\$/g, '$1');

    // Gỡ bỏ các hàm bọc LaTeX như \boxed{...}, \text{...}, \mathrm{...}, \ce{...} (lặp vài lần cho lồng nhau)
    for (let i = 0; i < 4; i++) {
      out = out.replace(/\\(?:boxed|text|mathrm|mathbf|ce)\{([^{}]*)\}/g, '$1');
    }

    // Thay thế mũi tên, ký hiệu & khoảng trắng LaTeX
    out = out
      .replace(/\\longrightarrow|\\xrightarrow(?:\[[^\]]*\])?(?:\{[^}]*\})?|\\rightarrow|\\to\b/g, '→')
      .replace(/\\longleftrightarrow|\\rightleftharpoons|\\leftrightarrow/g, '⇄')
      .replace(/\\uparrow/g, '↑')
      .replace(/\\downarrow/g, '↓')
      .replace(/\\approx/g, '≈')
      .replace(/\\times/g, '×')
      .replace(/\\cdot/g, '·')
      .replace(/\\circ/g, '°')
      .replace(/\\;|\\,|\\:|\\quad|\\qquad/g, ' ');

    // Chuyển chỉ số dưới _{...} và _2
    out = out.replace(/_\{([0-9]+)\}/g, (_, d) => toSub(d));
    out = out.replace(/_([0-9])/g, (_, d) => toSub(d));

    // Chuyển chỉ số trên ^{...} và ^+ / ^-
    out = out.replace(/\^\{([0-9+-]+)\}/g, (_, d) => toSup(d));
    out = out.replace(/\^([0-9+-])/g, (_, d) => toSup(d));

    // Dọn dẹp khoảng trắng thừa
    out = out.replace(/[ \t]{2,}/g, ' ');
    return out;
  }

  formatMarkdownToHtml(md) {
    const cleaned = this.cleanLatexToUnicodeChem(md);
    let safe = this.escapeHtml(cleaned);
    // Khối phương trình hóa học nổi bật
    safe = safe.replace(/\[EQ_BLOCK\]([\s\S]*?)\[\/EQ_BLOCK\]/g, (_, eq) => {
      return `<span class="chat-eq-tag">${eq.trim()}</span>`;
    });
    // Tiêu đề markdown ###
    safe = safe.replace(/^#{1,4}\s+(.+)$/gm, '<strong>$1</strong>');
    // Code blocks / inline code
    safe = safe.replace(/`([^`]+)`/g, '<code style="background:rgba(15,23,42,0.85); color:#38bdf8; padding:1px 5px; border-radius:4px; font-family:monospace;">$1</code>');
    // Bold
    safe = safe.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    // Italic
    safe = safe.replace(/\*([^*]+)\*/g, '<em>$1</em>');
    // Newlines (loại bỏ <br> thừa ngay quanh thẻ chat-eq-tag)
    safe = safe.replace(/\n*(<span class="chat-eq-tag">[\s\S]*?<\/span>)\n*/g, '$1');
    safe = safe.replace(/\n/g, '<br>');
    return safe;
  }

  escapeHtml(str) {
    return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  // CHẾ ĐỘ DỰ PHÒNG OFFLINE SỬ DỤNG TRỰC TIẾP TRI THỨC RAG
  generateLocalAnswer(rawQ, beakerCtx, ragChunks) {
    const q = rawQ.toLowerCase().trim();

    if (q.includes('cốc') || q.includes('hiện tại') || q.includes('đang có') || q.includes('phân tích')) {
      if (beakerCtx.formulas.length === 0) {
        return `Hiện tại cốc thí nghiệm <strong>đang trống</strong> (25.0°C, pH 7.0).<br>💡 Hãy thêm hóa chất vào cốc (vd: <code>Zn + HCl</code>, <code>Na + H₂O</code>, hoặc <code>CuSO₄ + NaOH</code>) rồi hỏi mình phân tích nhé!`;
      }
      return `<strong>📊 Phân tích cốc thí nghiệm hiện tại:</strong><br>• <strong>Thành phần:</strong> ${beakerCtx.formulas.join(', ')}<br>• <strong>Thông số:</strong> ${beakerCtx.temperature.toFixed(1)}°C | pH = ${beakerCtx.ph.toFixed(1)}<span class="chat-eq-tag">${this.escapeHtml(beakerCtx.equation || 'Chưa có phản ứng')}</span>• <strong>Hiện tượng:</strong> ${this.escapeHtml(beakerCtx.phenomenon)}`;
    }

    if (ragChunks && ragChunks.length > 0) {
      const top = ragChunks.slice(0, 3).map(c => `<strong>${this.escapeHtml(c.title)}</strong><br>${this.escapeHtml(c.text)}`).join('<br><br>');
      return `<strong>📚 Kết quả tra cứu từ kho tri thức Hóa học (RAG):</strong><br><br>${top}`;
    }

    return `Mình là <strong>Trợ Lý AI Hóa Học</strong>. Hãy hỏi mình bất kỳ câu hỏi nào về nguyên tố, hợp chất, phản ứng hóa học (vd: <code>Fe + HCl</code>, <code>Z=79</code>) hoặc bấm vào các nút gợi ý nhanh nhé!`;
  }
}

window.ChemistryAIChat = ChemistryAIChat;
