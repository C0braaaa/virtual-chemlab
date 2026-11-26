/**
 * ============================================================================
 * MODULE RAG HÓA HỌC (RETRIEVAL-AUGMENTED GENERATION) & BỘ LỌC CHỦ ĐỀ
 * - Xây dựng kho tri thức từ 118 nguyên tố, 38 hợp chất, 31 phản ứng SGK và
 *   kiến thức Hóa học phổ thông Việt Nam.
 * - Ràng buộc nghiêm ngặt: CHỈ cho phép hỏi & trả lời các chủ đề về HÓA HỌC.
 * ============================================================================
 */
class ChemistryRAG {
  constructor(periodicTable, chemicalsDb, reactionsTable) {
    this.periodicTable = periodicTable || [];
    this.chemicalsDb = chemicalsDb || [];
    this.reactionsTable = reactionsTable || [];
    this.chunks = [];
    this.buildKnowledgeBase();
  }

  buildKnowledgeBase() {
    this.chunks = [];

    // 1. Nạp kiến thức trọng tâm chương trình Hóa học Việt Nam (THCS & THPT)
    const curriculumDocs = [
      {
        id: 'doc_reactivity_series',
        title: 'Dãy hoạt động hóa học của kim loại',
        keywords: ['dãy hoạt động', 'kim loại', 'đứng trước', 'đứng sau', 'mạnh', 'yếu', 'đẩy', 'hcl', 'axit'],
        content: 'Dãy hoạt động hóa học: K, Na, Ca, Mg, Al, Zn, Fe, Ni, Sn, Pb, (H), Cu, Hg, Ag, Pt, Au. Kim loại đứng trước H đẩy được H₂ ra khỏi axit loãng (HCl, H₂SO₄ loãng). Kim loại kiềm/kiềm thổ (K, Na, Ca, Ba) tác dụng với nước ở nhiệt độ thường tạo kiềm + H₂. Kim loại từ Mg trở đi đẩy kim loại yếu hơn ra khỏi dung dịch muối.'
      },
      {
        id: 'doc_acid_safety',
        title: 'Quy tắc an toàn pha loãng Axit sunfuric đặc (H2SO4 đặc)',
        keywords: ['h2so4', 'đặc', 'axit', 'nước', 'rót', 'đổ', 'an toàn', 'bắn', 'nổ', 'bỏng'],
        content: 'H₂SO₄ đặc nặng hơn nước (D ≈ 1.83 g/cm³) và háo nước cực mạnh, tỏa nhiệt rất lớn khi hòa tan. Quy tắc bắt buộc: PHẢI RÓT TỪ TỪ AXIT VÀO NƯỚC dọc theo đũa thủy tinh và khuấy nhẹ. Tuyệt đối không đổ nước vào axit đặc vì nước nhẹ nổi lên trên, sôi đột ngột gây nổ bắn axit.'
      },
      {
        id: 'doc_passivation',
        title: 'Hiện tượng thụ động hóa kim loại',
        keywords: ['thụ động', 'fe', 'al', 'cr', 'sắt', 'nhôm', 'crom', 'h2so4 đặc', 'hno3 đặc', 'nguội'],
        content: 'Fe, Al, Cr bị thụ động hóa trong H₂SO₄ đặc nguội và HNO₃ đặc nguội do tạo màng oxit siêu bền bảo vệ bề mặt. Khi đun nóng, màng thụ động bị phá vỡ và kim loại phản ứng mạnh giải phóng khí SO₂ (với H₂SO₄ đặc) hoặc NO₂ màu nâu đỏ (với HNO₃).'
      },
      {
        id: 'doc_indicators',
        title: 'Nhận biết Axit, Bazơ, Muối và Khí',
        keywords: ['nhận biết', 'phân biệt', 'thuốc thử', 'quỳ tím', 'phenolphtalein', 'bacl2', 'agno3', 'nước vôi', 'co2', 'so4', 'cl'],
        content: 'Nhận biết: Axit làm quỳ tím hóa đỏ. Bazơ kiềm làm quỳ tím hóa xanh, phenolphtalein hóa hồng cánh sen. Ion SO₄²⁻ dùng BaCl₂/Ba(OH)₂ tạo kết tủa trắng BaSO₄ không tan trong axit. Ion Cl⁻ dùng AgNO₃ tạo kết tủa trắng AgCl. Khí CO₂/SO₂ làm đục nước vôi trong Ca(OH)₂.'
      },
      {
        id: 'doc_amphoteric',
        title: 'Chất lưỡng tính (Al, Zn, Al2O3, ZnO, Al(OH)3)',
        keywords: ['lưỡng tính', 'al', 'zn', 'al2o3', 'zno', 'naoh', 'koh', 'kiềm', 'tan'],
        content: 'Nhôm (Al), Kẽm (Zn) và các oxit/hiđroxit tương ứng (Al₂O₃, ZnO, Al(OH)₃, Zn(OH)₂) vừa tác dụng với axit mạnh vừa tác dụng với dung dịch kiềm mạnh (NaOH, KOH). Ví dụ: 2Al + 2NaOH + 2H₂O → 2NaAlO₂ + 3H₂↑.'
      },
      {
        id: 'doc_thermite_redox',
        title: 'Phản ứng Nhiệt nhôm & Khử oxit kim loại',
        keywords: ['nhiệt nhôm', 'khử', 'oxit', 'fe2o3', 'cuo', 'co', 'h2', 'al'],
        content: 'Ở nhiệt độ cao, H₂, CO, C, Al khử được oxit của các kim loại đứng sau Al (CuO, Fe₂O₃, Fe₃O₄). Đặc biệt phản ứng nhiệt nhôm: 2Al + Fe₂O₃ ―(t°)→ Al₂O₃ + 2Fe tỏa nhiệt >2500°C dùng hàn đường ray.'
      },
      {
        id: 'doc_organic',
        title: 'Hóa hữu cơ THCS (Rượu etylic, Axit axetic, Este, Glucozơ)',
        keywords: ['hữu cơ', 'rượu', 'ancol', 'c2h5oh', 'axit axetic', 'ch3cooh', 'giấm', 'este', 'glucozơ', 'c6h12o6', 'tráng gương'],
        content: 'Ancol etylic (C₂H₅OH) tác dụng với Na (chìm xuống đáy, sủi bọt H₂ êm dịu) và cháy với ngọn lửa xanh lam. Axit axetic (CH₃COOH) có tính axit yếu, tác dụng C₂H₅OH (xt H₂SO₄ đặc, t°) tạo este etyl axetat mùi thơm. Glucozơ (C₆H₁₂O₆) tham gia phản ứng tráng gương với AgNO₃/NH₃ tạo kết tủa bạc sáng bóng.'
      },
      {
        id: 'doc_noble_radio',
        title: 'Khí hiếm & Nguyên tố phóng xạ',
        keywords: ['khí hiếm', 'trơ', 'bát tử', 'octet', 'phóng xạ', 'hạt nhân', 'urani', 'radi', 'he', 'ne', 'ar'],
        content: 'Khí hiếm (He, Ne, Ar, Kr, Xe, Rn, Og) có lớp electron ngoài cùng bão hòa bền vững (2e với He, 8e với các khí hiếm khác) nên trơ hóa học. Các nguyên tố nặng (Z ≥ 84, Tc Z=43, Pm Z=61) có hạt nhân kém bền, tự phân rã phóng xạ α, β, γ.'
      }
    ];

    curriculumDocs.forEach(doc => {
      this.chunks.push({
        id: doc.id,
        type: 'curriculum',
        title: doc.title,
        text: `${doc.title}: ${doc.content}`,
        keywords: doc.keywords
      });
    });

    // 2. Nạp 118 nguyên tố từ PERIODIC_TABLE_118
    this.periodicTable.forEach(el => {
      this.chunks.push({
        id: `el_${el.sym}`,
        type: 'element',
        title: `Nguyên tố ${el.name} (${el.sym}, Z=${el.z})`,
        text: `Nguyên tố ${el.name}, ký hiệu ${el.sym}, số hiệu Z=${el.z}, M=${el.mass} g/mol, họ ${el.familyLabel}, chu kỳ ${el.period}, nhóm ${el.group}, thể ${el.state}. ${el.desc}`,
        keywords: [el.sym.toLowerCase(), el.name.toLowerCase(), `z=${el.z}`, `z ${el.z}`, String(el.z), el.familyLabel.toLowerCase()]
      });
    });

    // 3. Nạp 38 hợp chất từ CHEMICALS_DATABASE
    this.chemicalsDb.filter(c => c.category === 'compound').forEach(c => {
      this.chunks.push({
        id: `comp_${c.id}`,
        type: 'compound',
        title: `Hợp chất ${c.name} (${c.formula})`,
        text: `Hợp chất ${c.name} (${c.formula}, id=${c.id}), phân loại: ${c.subCategory}, trạng thái: ${c.stateLabel}. ${c.desc}`,
        keywords: [c.id.toLowerCase(), c.name.toLowerCase(), c.formula.toLowerCase(), c.subCategory.toLowerCase()]
      });
    });

    // 4. Nạp các phản ứng tiêu biểu từ REACTIONS_TABLE
    this.reactionsTable.forEach(r => {
      this.chunks.push({
        id: `rxn_${r.id}`,
        type: 'reaction',
        title: `Phản ứng: ${r.equation}`,
        text: `Phương trình: ${r.equation}. Hiện tượng: ${r.phenomenon}. Giải thích: ${r.explanation}. An toàn: ${r.safety}`,
        keywords: [...r.reactants.map(x => x.toLowerCase()), r.equation.toLowerCase()]
      });
    });
  }

  /**
   * Bộ lọc kiểm tra câu hỏi có thuộc lĩnh vực HÓA HỌC hay không.
   * Trả về { allowed: boolean, reason: string }
   */
  isChemistryQuestion(rawQuery, beakerContext) {
    const q = (rawQuery || '').toLowerCase().trim();
    if (!q) return { allowed: false, reason: 'empty' };

    // Cho phép lời chào ngắn hoặc hỏi về chức năng trợ lý
    const greetings = ['xin chào', 'hello', 'hi', 'chào bạn', 'bạn là ai', 'giúp mình', 'help'];
    if (greetings.some(g => q === g || q.startsWith(g + ' '))) {
      return { allowed: true };
    }

    // Các chủ đề ngoài lề bị từ chối rõ ràng nếu không đi kèm từ khóa hóa học
    const offTopicPatterns = [
      /\b(code|python|javascript|html|css|java|c\+\+|react|sql|lập trình|phần mềm|hack)\b/i,
      /\b(bóng đá|world cup|euro|cầu thủ|game|liên quân|minecraft|valorant|anime|phim|ca sĩ|nhạc)\b/i,
      /\b(chính trị|bầu cử|tổng thống|chiến tranh|chứng khoán|crypto|bitcoin|giá vàng hôm nay)\b/i,
      /\b(thời tiết|nấu ăn|bún bò|phở|du lịch|tình yêu|bói toán|xổ số)\b/i
    ];

    const chemKeywords = [
      'hóa', 'hoá', 'nguyên tố', 'nguyên tử', 'phân tử', 'đơn chất', 'hợp chất', 'hỗn hợp',
      'phản ứng', 'phương trình', 'cân bằng', 'chất', 'axit', 'bazơ', 'bazo', 'kiềm', 'muối',
      'oxit', 'kim loại', 'phi kim', 'khí hiếm', 'halogen', 'lantan', 'actini', 'bảng tuần hoàn',
      'kết tủa', 'sủi bọt', 'bay hơi', 'nhiệt phân', 'oxi hóa', 'khử', 'điện phân', 'trung hòa',
      'este', 'ancol', 'rượu', 'glucozơ', 'glucozo', 'axetic', 'thụ động', 'nhiệt nhôm',
      'phóng xạ', 'hạt nhân', 'đồng vị', 'mol', 'khối lượng', 'thể tích', 'nồng độ', 'dung dịch',
      'nước cất', 'quỳ tím', 'phenolphtalein', 'chỉ thị', 'ph', 'đèn cồn', 'cốc', 'thí nghiệm',
      'nhận biết', 'tinh chế', 'điều chế', 'an toàn', 'hiện tượng', 'tỏa nhiệt', 'thu nhiệt',
      'dãy hoạt động', 'hóa trị', 'electron', 'proton', 'neutron', 'ion', 'liên kết',
      'vôi sống', 'nước vôi', 'đá vôi', 'giấm', 'thuốc tím', 'oxi già', 'muối ăn', 'baking soda',
      'hiđro', 'hydro', 'oxi', 'nitơ', 'clo', 'flo', 'brom', 'iot', 'sắt', 'đồng', 'kẽm',
      'nhôm', 'vàng', 'bạc', 'thủy ngân', 'chì', 'natri', 'kali', 'canxi', 'magie', 'lưu huỳnh',
      'cacbon', 'photpho', 'silic', 'bari', 'urani', 'heli', 'neon', 'argon', 'z='
    ];

    const hasChemKeyword = chemKeywords.some(kw => q.includes(kw));
    const hasFormulaOrPlus = q.includes('+') || /\b(h2o|hcl|h2so4|hno3|naoh|koh|cuso4|agno3|caco3|bacl2|fecl3|kmno4|h2o2|mno2|nh3|co2|so2|cao|cuo|fe2o3|al2o3|zno|ch3cooh|c2h5oh|c6h12o6)\b/i.test(q);
    const hasViElementName = this.periodicTable.some(el => {
      const viName = el.name.toLowerCase().split(' (')[0].trim();
      return viName.length >= 3 && new RegExp(`(^|\\s)${viName}($|\\s|[?.,!])`, 'i').test(q);
    });
    const asksAboutLab = q.includes('tại sao') && (beakerContext && beakerContext.contents.length > 0);

    // Chặn các chủ đề ngoài lề nếu không có từ khóa hóa học rõ ràng
    if (offTopicPatterns.some(rx => rx.test(q)) && !hasChemKeyword && !hasFormulaOrPlus) {
      return { allowed: false, reason: 'off_topic' };
    }

    if (hasChemKeyword || hasFormulaOrPlus || hasViElementName || asksAboutLab) {
      return { allowed: true };
    }

    // Nếu câu hỏi không có bất kỳ dấu hiệu nào liên quan đến Hóa học
    return { allowed: false, reason: 'non_chemistry' };
  }

  /**
   * Truy xuất top-K đoạn tri thức liên quan nhất từ kho dữ liệu RAG
   */
  retrieve(query, beakerContext, topK = 6) {
    const q = (query || '').toLowerCase();
    const tokens = q.split(/[\s,.;:!?()]+/).filter(t => t.length >= 1);
    const activeIds = (beakerContext && beakerContext.contents) ? beakerContext.contents.map(x => x.toLowerCase()) : [];

    const scored = this.chunks.map(chunk => {
      let score = 0;

      for (const kw of chunk.keywords) {
        if (q.includes(kw)) {
          score += kw.length >= 4 ? 8 : 4;
        }
        for (const tok of tokens) {
          if (kw === tok) score += 6;
        }
      }

      // Ưu tiên tri thức liên quan trực tiếp đến các chất đang có trong cốc
      for (const actId of activeIds) {
        if (chunk.id === `el_${actId}` || chunk.id === `comp_${actId}`) {
          score += 5;
        }
        if (chunk.type === 'reaction' && chunk.keywords.includes(actId)) {
          score += 4;
        }
      }

      return { chunk, score };
    });

    scored.sort((a, b) => b.score - a.score);
    return scored.filter(x => x.score > 0).slice(0, topK).map(x => x.chunk);
  }
}

window.ChemistryRAG = ChemistryRAG;
