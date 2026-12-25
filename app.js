(function () {
  const DATA = window.KIDMAP_DATA;
  if (!DATA) {
    document.body.innerHTML = "<p style='padding:40px;color:red'>無法載入資料檔 data/kidmap_data.js，請確認檔案完整。</p>";
    return;
  }

  const state = {
    subjectId: DATA.subjects[0].id,
    tier: "全體",
    quickFilter: "all",
    unit: "all",
    ability: "all",
    search: "",
    sortBy: "misDesc",
    selectedQ: null,
    viewingPageOffset: 0
  };

  const els = {
    subjectTabs: document.getElementById("subjectTabs"),
    kpiGrid: document.getElementById("kpiGrid"),
    tierGroup: document.getElementById("tierGroup"),
    chipGroup: document.getElementById("chipGroup"),
    unitSelect: document.getElementById("unitSelect"),
    abilitySelect: document.getElementById("abilitySelect"),
    sortSelect: document.getElementById("sortSelect"),
    searchInput: document.getElementById("searchInput"),
    listCount: document.getElementById("listCount"),
    questionList: document.getElementById("questionList"),
    detailPanel: document.getElementById("detailPanel"),
    footerNote: document.getElementById("footerNote"),
    unitModal: document.getElementById("unitModal"),
    unitModalBody: document.getElementById("unitModalBody"),
    trendModal: document.getElementById("trendModal"),
    trendBody: document.getElementById("trendBody"),
    guideModal: document.getElementById("guideModal"),
    plcModal: document.getElementById("plcModal"),
    plcBody: document.getElementById("plcBody"),
    lightboxModal: document.getElementById("lightboxModal"),
    lightboxImg: document.getElementById("lightboxImg"),
  };

  els.footerNote.textContent = DATA.meta.note + `（資料產生日期：${DATA.meta.generatedAt}）`;

  function getSubject() {
    return DATA.subjects.find(s => s.id === state.subjectId) || DATA.subjects[0];
  }

  function getFilteredQuestions() {
    const subj = getSubject();
    let list = subj.questions.filter(q => {
      const g = q.groups[state.tier];
      if (!g) return false;
      if (state.unit !== "all" && q.unit !== state.unit) return false;
      if (state.ability !== "all" && q.ability !== state.ability) return false;
      if (state.quickFilter === "highMis" && g.misPct < 20) return false;
      if (state.quickFilter === "concentrated" && g.pattern !== "集中型迷思") return false;
      if (state.quickFilter === "dispersed" && g.pattern !== "分散型猜題") return false;
      if (state.quickFilter === "belowCounty" && (q.diffCty === null || q.diffCty >= 0)) return false;
      if (state.search.trim()) {
        const kw = state.search.trim().toLowerCase();
        const hay = `q${q.q} 第${q.q}題 ${q.unit || ""} ${q.subDomain || ""} ${q.basis || ""} ${q.ability} ${q.objective}`.toLowerCase();
        if (!hay.includes(kw)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      const ga = a.groups[state.tier];
      const gb = b.groups[state.tier];
      if (state.sortBy === "misDesc") return (gb.misPct - ga.misPct) || (a.q - b.q);
      if (state.sortBy === "distDesc") return (gb.topDistPct - ga.topDistPct) || (gb.misPct - ga.misPct);
      if (state.sortBy === "diffCtyAsc") return ((a.diffCty ?? 99) - (b.diffCty ?? 99)) || (gb.misPct - ga.misPct);
      return a.q - b.q;
    });
    return list;
  }

  function patternPill(pattern) {
    if (pattern === "集中型迷思") return `<span class="pill pill-concentrated">🔥 集中型迷思</span>`;
    if (pattern === "次集中型") return `<span class="pill pill-semi">⚠ 次集中型</span>`;
    if (pattern === "分散型猜題") return `<span class="pill pill-dispersed">🧩 分散型猜題</span>`;
    return `<span class="pill pill-low">✓ 低迷思</span>`;
  }

  function fmtPct(v) {
    return (v === null || v === undefined) ? "--" : `${Math.round(v * 100)}%`;
  }

  function fmtDiff(v) {
    if (v === null || v === undefined) return "";
    const pct = Math.round(v * 100);
    if (pct > 0) return `<div class="pr-diff pos">▲ +${pct}%</div>`;
    if (pct < 0) return `<div class="pr-diff neg">▼ ${pct}%</div>`;
    return `<div class="pr-diff">持平 0%</div>`;
  }

  function buildDiagnosisText(q, g) {
    const tierHint = {
      "全體": "全校共同教學提醒",
      "精熟": "精熟組排雷／拔尖班深化討論",
      "基礎": "基礎組「固 B 升 A」核心突破點",
      "待加強": "待加強組「減 C」優先補救與學習扶助暖身題"
    }[state.tier] || "";

    if (g.misN === 0 || g.misPct < 10) {
      return {
        cls: "green",
        html: `<strong>✓ 表現穩定（低迷思）：</strong>在【${state.tier}】群組中，本題迷思比例僅 <strong>${g.misPct}%（${g.misN}人）</strong>。若答錯人數偏多，主要屬於「合理錯（${g.wrongPct}%）」，建議先穩固其他高迷思基礎題。`
      };
    }
    if (g.pattern === "集中型迷思") {
      return {
        cls: "red",
        html: `<strong>🔥 高度集中誘答（教學 CP 值最高！）：</strong>【${state.tier}】群組有 <strong>${g.misPct}%（${g.misN}人）</strong> 能力達標卻答錯，且高達 <strong>${g.topDistPct}%</strong> 一面倒誤選 <strong>(${g.topDistOpt})</strong>！<br>👉 <strong>建議場域：</strong>${tierHint}。課堂上建議直接帶學生做「錯誤選項辨析」，讓學生說出「為什麼 (${g.topDistOpt}) 是錯的」，點破單一盲點即可快速提分。`
      };
    }
    if (g.pattern === "次集中型") {
      return {
        cls: "amber",
        html: `<strong>⚠ 明顯誘答傾向：</strong>【${state.tier}】群組有 <strong>${g.misPct}%（${g.misN}人）</strong> 出現迷思，以誤選 <strong>(${g.topDistOpt})（${g.topDistPct}%）</strong> 最多。<br>👉 <strong>建議場域：</strong>${tierHint}。可搭配原題檢視學生在「${q.unit || q.ability}」上的概念混淆點。`
      };
    }
    return {
      cls: "",
      html: `<strong>🧩 分散型猜題特徵：</strong>【${state.tier}】群組迷思比例達 <strong>${g.misPct}%（${g.misN}人）</strong>，但各錯誤選項分布較平均（最高為 (${g.topDistOpt}) ${g.topDistPct}%），顯示學生可能未讀懂題意、關鍵字詞或解題入口而隨機猜答。<br>👉 <strong>建議場域：</strong>${tierHint}。對策應著重強化「${q.unit || q.ability}」的基礎詞彙／閱讀理解與拆題步驟。`
    };
  }

  function renderSubjectTabs() {
    els.subjectTabs.innerHTML = DATA.subjects.map(s => `
      <button class="subject-tab ${s.id === state.subjectId ? "active" : ""}" data-id="${s.id}">
        ${s.name}
        <span class="count">${s.questions.length}題</span>
      </button>
    `).join("");

    els.subjectTabs.querySelectorAll(".subject-tab").forEach(btn => {
      btn.addEventListener("click", () => {
        state.subjectId = btn.dataset.id;
        const subj = getSubject();
        if (!subj.groups.includes(state.tier)) state.tier = "全體";
        state.unit = "all";
        state.ability = "all";
        state.selectedQ = null;
        state.viewingPageOffset = 0;
        renderAll();
      });
    });
  }

  function renderTierAndFilters() {
    const subj = getSubject();
    const tierDesc = {
      "全體": "全體",
      "精熟": "精熟（衝A++）",
      "基礎": "基礎（固B升A）",
      "待加強": "待加強（減C）"
    };

    els.tierGroup.innerHTML = `<span class="group-label">能力分群：</span>` + subj.groups.map(g => `
      <button class="tier-btn ${g === state.tier ? "active" : ""}" data-tier="${g}">${tierDesc[g] || g}</button>
    `).join("");

    els.tierGroup.querySelectorAll(".tier-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        state.tier = btn.dataset.tier;
        els.tierGroup.querySelectorAll(".tier-btn").forEach(b => {
          b.classList.toggle("active", b.dataset.tier === state.tier);
        });
        renderKPIs();
        renderList();
        renderDetail();
      });
    });

    const units = [...new Set(subj.questions.map(q => q.unit).filter(Boolean))];
    els.unitSelect.innerHTML = `<option value="all">全部單元主題（${units.length}類）</option>` +
      units.map(u => `<option value="${u}" ${state.unit === u ? "selected" : ""}>${u}</option>`).join("");

    const abilities = [...new Set(subj.questions.map(q => q.ability).filter(Boolean))];
    els.abilitySelect.innerHTML = `<option value="all">全部分項能力（${abilities.length}項）</option>` +
      abilities.map(ab => `<option value="${ab}" ${state.ability === ab ? "selected" : ""}>${ab}</option>`).join("");
  }

  function computeUnitStats(subj, tier) {
    const map = {};
    for (const q of subj.questions) {
      const g = q.groups[tier];
      if (!g) continue;
      const key = q.unit || "其他";
      if (!map[key]) map[key] = { unit: key, qs: [], misSum: 0, highCnt: 0, concCnt: 0 };
      map[key].qs.push({ q: q.q, misPct: g.misPct, misN: g.misN, topOpt: g.topDistOpt, topPct: g.topDistPct, pattern: g.pattern });
      map[key].misSum += g.misPct;
      if (g.misPct >= 20) map[key].highCnt++;
      if (g.pattern === "集中型迷思") map[key].concCnt++;
    }
    return Object.values(map).map(u => {
      u.avgMis = Math.round((u.misSum / u.qs.length) * 10) / 10;
      u.qs.sort((a, b) => b.misPct - a.misPct);
      return u;
    }).sort((a, b) => b.avgMis - a.avgMis);
  }

  function renderKPIs() {
    const subj = getSubject();
    const allInTier = subj.questions.filter(q => q.groups[state.tier]);
    const highMis = allInTier.filter(q => q.groups[state.tier].misPct >= 20);
    const concentrated = allInTier.filter(q => q.groups[state.tier].pattern === "集中型迷思");
    const topUnit = computeUnitStats(subj, state.tier)[0];
    const schScore = DATA.meta.school.subjects[subj.name];

    const scoreStr = schScore
      ? (schScore.a !== null
          ? `精熟 ${schScore.a}%｜基礎 ${schScore.b}%｜待加強 ${schScore.c}%`
          : `基礎 ${schScore.b}%｜待加強 ${schScore.c}%`)
      : "—";

    els.kpiGrid.innerHTML = `
      <div class="kpi-card">
        <div class="kpi-label">${subj.name}｜總題數（${state.tier}）</div>
        <div class="kpi-value">${allInTier.length} 題</div>
        <div class="kpi-sub">本校 115 成績：${scoreStr}</div>
      </div>
      <div class="kpi-card red">
        <div class="kpi-label">高迷思警示題（迷思 ≥ 20%）</div>
        <div class="kpi-value">${highMis.length} 題</div>
        <div class="kpi-sub">集中型迷思（單一誘答 ≥ 50%）：${concentrated.length} 題</div>
      </div>
      <div class="kpi-card amber" style="cursor:pointer" id="kpiTopUnitCard" title="點擊開啟各等級單元回推總覽">
        <div class="kpi-label">【${state.tier}】最須補強單元主題 ↗</div>
        <div class="kpi-value" style="font-size:15px;line-height:1.3;padding-top:4px">${topUnit ? topUnit.unit : "—"}</div>
        <div class="kpi-sub">${topUnit ? `平均迷思 ${topUnit.avgMis}%（代表題 Q${topUnit.qs[0].q}：${topUnit.qs[0].misPct}%）` : ""}</div>
      </div>
      <div class="kpi-card blue" style="cursor:pointer" id="kpiOpenUnitsCard" title="點擊開啟三等級單元對照">
        <div class="kpi-label">108 課綱單元主題回推</div>
        <div class="kpi-value" style="font-size:16px;padding-top:6px;color:#0d9488">🧭 查看精／基／待三層弱點 →</div>
        <div class="kpi-sub">依 108 課綱命題依據自動歸納各程度不熟單元</div>
      </div>
    `;

    document.getElementById("kpiTopUnitCard")?.addEventListener("click", openUnitModal);
    document.getElementById("kpiOpenUnitsCard")?.addEventListener("click", openUnitModal);
  }

  function renderList() {
    const filtered = getFilteredQuestions();
    els.listCount.textContent = `顯示 ${filtered.length} 題（點擊查看單題深度診斷與原題）`;

    if (filtered.length === 0) {
      els.questionList.innerHTML = `<div class="empty-state">目前篩選條件下沒有符合的試題，請切換條件或清除搜尋關鍵字。</div>`;
      state.selectedQ = null;
      return;
    }

    if (!state.selectedQ || !filtered.some(q => q.q === state.selectedQ)) {
      state.selectedQ = filtered[0].q;
      state.viewingPageOffset = 0;
    }

    els.questionList.innerHTML = filtered.map(q => {
      const g = q.groups[state.tier];
      const isSelected = q.q === state.selectedQ;
      const isHigh = g.misPct >= 20;
      const totalPct = (g.rightPct + g.advPct + g.wrongPct + g.misPct) || 100;
      return `
        <div class="q-item ${isSelected ? "selected" : ""} ${isHigh ? "high-mis" : ""}" data-q="${q.q}">
          <div class="q-num-badge">
            Q${q.q}
            <span>答 ${q.ans}</span>
          </div>
          <div>
            <div class="q-meta-top">
              ${q.subDomain ? `<span class="pill pill-unit">${q.subDomain}</span>` : ""}
              ${q.ability ? `<span class="pill pill-ability">${q.ability}</span>` : ""}
              ${patternPill(g.pattern)}
              ${q.audio ? `<span class="pill pill-audio">🎧 音檔</span>` : ""}
            </div>
            <div class="q-obj" title="${q.objective}">${q.objective || "（無評量目標描述）"}</div>
            <div class="quad-bar" title="合理對 ${g.rightPct}%｜優勢 ${g.advPct}%｜合理錯 ${g.wrongPct}%｜迷思 ${g.misPct}%">
              <div class="quad-seg right" style="width:${(g.rightPct / totalPct) * 100}%"></div>
              <div class="quad-seg adv" style="width:${(g.advPct / totalPct) * 100}%"></div>
              <div class="quad-seg wrong" style="width:${(g.wrongPct / totalPct) * 100}%"></div>
              <div class="quad-seg mis" style="width:${(g.misPct / totalPct) * 100}%"></div>
            </div>
          </div>
          <div class="q-stat-right">
            <div class="q-mis-pct ${g.misPct < 10 ? "low" : ""}">${g.misPct}%</div>
            <div class="q-dist-mini">
              ${g.misN > 0 ? `最常選 <strong>(${g.topDistOpt})</strong> ${g.topDistPct}%` : `無迷思人數`}
            </div>
          </div>
        </div>
      `;
    }).join("");

    els.questionList.querySelectorAll(".q-item").forEach(el => {
      el.addEventListener("click", () => {
        state.selectedQ = Number(el.dataset.q);
        state.viewingPageOffset = 0;
        els.questionList.querySelectorAll(".q-item").forEach(x => x.classList.remove("selected"));
        el.classList.add("selected");
        renderDetail();
      });
    });
  }

  function renderDetail() {
    const subj = getSubject();
    const q = subj.questions.find(x => x.q === state.selectedQ);
    if (!q) {
      els.detailPanel.innerHTML = `<div class="empty-state">請從左側點選任一試題查看詳細診斷。</div>`;
      return;
    }
    const g = q.groups[state.tier];
    const diag = buildDiagnosisText(q, g);

    const distHtml = ["A", "B", "C", "D"].map(opt => {
      const isAns = opt === q.ans;
      const isTop = !isAns && opt === g.topDistOpt && g.misN > 0;
      const pct = g.distPcts[opt] || 0;
      const cnt = g.distCounts[opt] || 0;
      return `
        <div class="dist-row">
          <div class="dist-opt ${isAns ? "correct" : isTop ? "top" : ""}">
            選項 (${opt}) ${isAns ? "✓" : isTop ? "★" : ""}
          </div>
          <div class="dist-track">
            <div class="dist-fill ${isAns ? "correct" : isTop ? "top" : ""}" style="width:${isAns ? 0 : pct}%"></div>
          </div>
          <div class="dist-val">${isAns ? "正確答案" : `${pct}% (${cnt}人)`}</div>
        </div>
      `;
    }).join("") +
    ((g.distCounts.none > 0 || g.distCounts.multi > 0)
      ? `<div style="font-size:11.5px;color:#64748b;margin-top:4px">另含：未作答 ${g.distCounts.none} 人（${g.distPcts.none}%）、複選 ${g.distCounts.multi} 人（${g.distPcts.multi}%）</div>`
      : "");

    const targetPage = Math.max(2, Math.min(subj.totalPages, q.page + state.viewingPageOffset));
    const currentImg = `assets/pages/${subj.id}_p${targetPage}.jpg`;

    els.detailPanel.innerHTML = `
      <div class="detail-header">
        <div>
          <div class="detail-title">
            ${subj.name} 第 ${q.q} 題
            <span class="ans-badge">正確答案 (${q.ans})</span>
            ${patternPill(g.pattern)}
          </div>
          <div class="detail-obj">
            <strong>分項能力：</strong>${q.ability || "—"}　｜　<strong>評量目標：</strong>${q.objective || "—"}
          </div>
          <div class="basis-line">
            📚 <strong>所屬單元主題：</strong>${q.unit || "—"}　｜　<strong>108 課綱依據：</strong>${q.basis || "—"}${q.disc !== null && q.disc !== undefined ? `　｜　<strong>鑑別度：</strong>${q.disc}` : ""}
          </div>
        </div>
      </div>

      <div class="diag-box ${diag.cls}">${diag.html}</div>

      ${q.audio ? `
        <div class="audio-box">
          <label>🎧 115 年會考英語聽力第 ${q.q} 題原音播放</label>
          <audio controls preload="none" src="${q.audio}"></audio>
        </div>
      ` : ""}

      <div class="section-box">
        <h3><span>📊 南崗國中 vs. 縣市／全國 試題通過率</span><span style="font-size:11.5px;color:#64748b">官方 084502 數據</span></h3>
        <div class="pr-grid">
          <div class="pr-cell">
            <div class="lbl">全國通過率</div>
            <div class="val">${fmtPct(q.prNat)}</div>
            <div class="pr-diff" style="color:#64748b">基準線</div>
          </div>
          <div class="pr-cell">
            <div class="lbl">南投縣市通過率</div>
            <div class="val">${fmtPct(q.prCty)}</div>
            <div class="pr-diff" style="color:#64748b">區域基準</div>
          </div>
          <div class="pr-cell school">
            <div class="lbl">南崗國中通過率</div>
            <div class="val">${fmtPct(q.prSch)}</div>
            ${fmtDiff(q.diffCty)}
          </div>
        </div>
      </div>

      <div class="section-box">
        <h3><span>🧭 KIDMAP 四象限分布（${state.tier}群組）</span><span style="font-size:11.5px;color:#64748b">共 ${g.rightN + g.wrongN + g.advN + g.misN} 人</span></h3>
        <div class="quad-grid">
          <div class="quad-box">
            <div class="ql" style="color:#059669">合理對</div>
            <div class="qv">${g.rightPct}%</div>
            <div class="qn">${g.rightN} 人</div>
          </div>
          <div class="quad-box">
            <div class="ql" style="color:#0284c7">優勢</div>
            <div class="qv">${g.advPct}%</div>
            <div class="qn">${g.advN} 人</div>
          </div>
          <div class="quad-box">
            <div class="ql">合理錯</div>
            <div class="qv">${g.wrongPct}%</div>
            <div class="qn">${g.wrongN} 人</div>
          </div>
          <div class="quad-box mis">
            <div class="ql">★ 迷思</div>
            <div class="qv">${g.misPct}%</div>
            <div class="qn">${g.misN} 人</div>
          </div>
        </div>
      </div>

      <div class="section-box">
        <h3><span>🎯 迷思學生誘答選項分布（${g.misN} 人）</span><span style="font-size:11.5px;color:#64748b">★ 為最大誘答選項</span></h3>
        ${g.misN > 0 ? distHtml : `<div style="font-size:13px;color:#64748b">此能力分群於本題無迷思人數。</div>`}
      </div>

      <div class="exam-preview-box">
        <div class="exam-toolbar">
          <strong style="font-size:13px;color:#162e4e">📄 115 會考原題試卷（第 ${targetPage} 頁 / 共 ${subj.totalPages} 頁）</strong>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            <button class="btn btn-outline btn-sm" id="prevPageBtn" ${targetPage <= 2 ? "disabled" : ""}>◀ 上一頁</button>
            <button class="btn btn-outline btn-sm" id="nextPageBtn" ${targetPage >= subj.totalPages ? "disabled" : ""}>下一頁 ▶</button>
            <button class="btn btn-outline btn-sm" id="zoomImgBtn">🔍 放大檢視</button>
            <a class="btn btn-outline btn-sm" href="${subj.pdfRel}" target="_blank">完整 PDF</a>
          </div>
        </div>
        <div class="exam-img-wrap" id="examImgWrap" title="點擊放大檢視試卷">
          <img src="${currentImg}" alt="${subj.name} 第 ${q.q} 題試卷第 ${targetPage} 頁" />
        </div>
      </div>
    `;

    document.getElementById("prevPageBtn")?.addEventListener("click", () => { state.viewingPageOffset--; renderDetail(); });
    document.getElementById("nextPageBtn")?.addEventListener("click", () => { state.viewingPageOffset++; renderDetail(); });
    const openZoom = () => { els.lightboxImg.src = currentImg; els.lightboxModal.classList.add("open"); };
    document.getElementById("zoomImgBtn")?.addEventListener("click", openZoom);
    document.getElementById("examImgWrap")?.addEventListener("click", openZoom);
  }

  // NEW Modal: Unit / Concept Traceback by Tier
  function openUnitModal() {
    const subj = getSubject();
    const tiers = [
      { key: "待加強", cls: "c-tier", title: "待加強組（減 C 優先補強單元）" },
      { key: "基礎",   cls: "b-tier", title: "基礎組（固 B 升 A 關鍵單元）" },
      { key: "精熟",   cls: "a-tier", title: "精熟組（衝刺 A++ 排雷單元）" }
    ].filter(t => subj.groups.includes(t.key));

    const subjBtns = DATA.subjects.map(s => `
      <button class="chip ${s.id === subj.id ? "active" : ""}" data-modal-subj="${s.id}">${s.name}</button>
    `).join("");

    const colsHtml = tiers.map(t => {
      const units = computeUnitStats(subj, t.key);
      const cards = units.map((u, idx) => {
        const qPills = u.qs.slice(0, 5).map(item => `
          <span class="unit-q-pill ${item.misPct >= 20 ? "hot" : ""}" data-jump-tier="${t.key}" data-jump-unit="${u.unit}" data-jump-q="${item.q}" title="點擊直接跳轉檢視第 ${item.q} 題">
            Q${item.q} (${item.misPct}%)
          </span>
        `).join("");
        return `
          <div class="unit-card">
            <div class="unit-card-title">${idx + 1}. ${u.unit}</div>
            <div class="unit-card-stat">
              平均迷思 <strong>${u.avgMis}%</strong>｜共 ${u.qs.length} 題｜高迷思(≥20%)：${u.highCnt} 題｜集中誘答：${u.concCnt} 題
            </div>
            <div class="unit-q-pills">${qPills}</div>
            <button class="btn btn-outline btn-sm no-print" data-filter-tier="${t.key}" data-filter-unit="${u.unit}">🔍 篩選此單元全部試題</button>
          </div>
        `;
      }).join("");

      return `
        <div class="unit-tier-col ${t.cls}">
          <div class="unit-col-head">${t.title}</div>
          <div class="unit-col-body">${cards}</div>
        </div>
      `;
    }).join("");

    els.unitModalBody.innerHTML = `
      <div class="no-print" style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px">
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
          <span style="font-size:13px;font-weight:700;color:#475569">切換科目：</span>${subjBtns}
        </div>
        <button class="btn btn-amber btn-sm" onclick="window.print()">🖨️ 列印本科三層單元診斷表</button>
      </div>
      <div id="unitPrintArea">
        <p style="font-size:13px;color:#475569;background:#f8fafc;border:1px solid #e2e8f0;padding:8px 12px;border-radius:8px">
          <strong>【${subj.name}】各等級薄弱單元回推說明：</strong>系統依據 115 會考官方「108 課綱學習內容代碼」，將各等級學生的迷思百分比彙整回推至所屬單元主題（依平均迷思％由高到低排序）。<strong>點選任一題號膠囊或「篩選此單元」即可直接對照原題！</strong>
        </p>
        <div class="unit-tier-grid" style="${tiers.length === 2 ? "grid-template-columns:repeat(2,1fr)" : ""}">${colsHtml}</div>
      </div>
    `;

    // Bind subject switcher inside modal
    els.unitModalBody.querySelectorAll("[data-modal-subj]").forEach(b => {
      b.addEventListener("click", () => {
        state.subjectId = b.dataset.modalSubj;
        const ns = getSubject();
        if (!ns.groups.includes(state.tier)) state.tier = "全體";
        state.unit = "all"; state.ability = "all"; state.selectedQ = null;
        renderAll();
        openUnitModal();
      });
    });

    // Bind jump to specific question
    els.unitModalBody.querySelectorAll("[data-jump-q]").forEach(el => {
      el.addEventListener("click", () => {
        state.tier = el.dataset.jumpTier;
        state.unit = el.dataset.jumpUnit;
        state.quickFilter = "all";
        state.ability = "all";
        state.search = "";
        els.searchInput.value = "";
        els.chipGroup.querySelectorAll(".chip").forEach(c => c.classList.toggle("active", c.dataset.filter === "all"));
        state.selectedQ = Number(el.dataset.jumpQ);
        state.viewingPageOffset = 0;
        els.unitModal.classList.remove("open");
        renderAll();
      });
    });

    // Bind filter unit button
    els.unitModalBody.querySelectorAll("[data-filter-unit]").forEach(el => {
      el.addEventListener("click", () => {
        state.tier = el.dataset.filterTier;
        state.unit = el.dataset.filterUnit;
        state.quickFilter = "all";
        state.ability = "all";
        state.search = "";
        els.searchInput.value = "";
        els.chipGroup.querySelectorAll(".chip").forEach(c => c.classList.toggle("active", c.dataset.filter === "all"));
        state.selectedQ = null;
        els.unitModal.classList.remove("open");
        renderAll();
      });
    });

    els.unitModal.classList.add("open");
  }

  function openTrendModal() {
    const subj = getSubject();
    let html = `<p style="font-size:13.5px;color:#475569;margin-bottom:12px">
      以下為 <strong>南崗國中（084502）113–115 三年各科分項能力通過率與全國差異</strong>。紅底標示為 115 年低於全國超過 5% 或落差擴大的優先關注項目：
    </p>`;
    html += `<table class="data-table"><thead><tr>
      <th>科目</th><th>分項能力</th><th>113 差異</th><th>114 差異</th>
      <th>115 本校</th><th>115 全國</th><th>115 差異</th><th>較 114 變化</th>
    </tr></thead><tbody>`;
    for (const s of DATA.subjects) {
      (DATA.abilityTrends[s.name] || []).forEach(r => {
        const isCurrent = s.id === subj.id;
        const diffCls = r.y115Diff <= -0.05 ? "neg-cell" : (r.y115Diff >= 0.02 ? "pos-cell" : "");
        const d14Cls = r.delta114 <= -0.03 ? "neg-cell" : (r.delta114 >= 0.03 ? "pos-cell" : "");
        html += `<tr style="${isCurrent ? "background:#eff6ff" : ""}">
          <td>${s.name}</td><td>${r.ability}</td>
          <td>${r.y113Diff > 0 ? "+" : ""}${r.y113Diff}</td>
          <td>${r.y114Diff > 0 ? "+" : ""}${r.y114Diff}</td>
          <td>${fmtPct(r.y115School)}</td><td>${fmtPct(r.y115Nat)}</td>
          <td class="${diffCls}">${r.y115Diff > 0 ? "+" : ""}${r.y115Diff}</td>
          <td class="${d14Cls}">${r.delta114 > 0 ? "+" : ""}${r.delta114}</td>
        </tr>`;
      });
    }
    html += `</tbody></table>`;
    els.trendBody.innerHTML = html;
    els.trendModal.classList.add("open");
  }

  function openPlcModal() {
    const subj = getSubject();
    const top5 = getFilteredQuestions().slice(0, 5);
    const rowsHtml = top5.map((q, idx) => {
      const g = q.groups[state.tier];
      return `
        <tr>
          <td style="font-weight:800;text-align:center">${idx + 1}</td>
          <td style="font-weight:800;text-align:center">第 ${q.q} 題<br><span style="font-size:11px;color:#059669">答 (${q.ans})</span></td>
          <td style="text-align:left"><strong>[${q.unit || q.ability}]</strong><br>${q.objective}</td>
          <td style="text-align:center;color:#dc2626;font-weight:800">${g.misPct}%<br><span style="font-size:11px;color:#64748b">(${g.misN}人)</span></td>
          <td style="text-align:center"><strong>(${g.topDistOpt}) ${g.topDistPct}%</strong><br><span style="font-size:11px">${g.pattern}</span></td>
          <td style="text-align:left;height:68px;vertical-align:top;color:#94a3b8;font-size:11.5px">學生為何選 (${g.topDistOpt})？<br><br>教學／段考對策：</td>
        </tr>
      `;
    }).join("");

    els.plcBody.innerHTML = `
      <div id="plcPrintArea">
        <div style="display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2px solid #162e4e;padding-bottom:8px;margin-bottom:12px">
          <div>
            <h2 style="font-size:18px;color:#162e4e">南投縣立南崗國中｜115 會考 KIDMAP 領域共備討論單</h2>
            <p style="font-size:12.5px;color:#475569;margin-top:3px">科目：<strong>${subj.name}</strong>　｜　焦點分群：<strong>${state.tier}</strong>　｜　建議共備時間：30 分鐘</p>
          </div>
          <div style="font-size:12px;color:#64748b">日期：____年____月____日　召集人：____________</div>
        </div>
        <p style="font-size:12.5px;background:#f8fafc;border:1px solid #cbd5e1;padding:8px 10px;border-radius:6px;margin-bottom:12px">
          <strong>共備任務（偵探模式）：</strong>請先對照 115 會考原題，討論學生為何一面倒誤選「最大誘答選項」，並擬定 1 項「課堂概念澄清點」或「下學期段考迷思反制題」。
        </p>
        <table class="data-table">
          <thead>
            <tr>
              <th style="width:42px">#</th><th style="width:74px">題號</th>
              <th style="width:240px">單元主題與評量目標</th><th style="width:82px">迷思比例</th>
              <th style="width:110px">最大誘答</th><th>領域共備診斷紀錄（迷思成因與教學／命題對策）</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
      <div class="no-print" style="margin-top:16px;text-align:right">
        <button class="btn btn-amber" onclick="window.print()">🖨️ 直接列印 / 存成 PDF</button>
      </div>
    `;
    els.plcModal.classList.add("open");
  }

  // Event Listeners
  els.chipGroup.querySelectorAll(".chip").forEach(chip => {
    chip.addEventListener("click", () => {
      state.quickFilter = chip.dataset.filter;
      els.chipGroup.querySelectorAll(".chip").forEach(c => c.classList.remove("active"));
      chip.classList.add("active");
      renderList(); renderDetail();
    });
  });

  els.unitSelect.addEventListener("change", () => { state.unit = els.unitSelect.value; renderList(); renderDetail(); });
  els.abilitySelect.addEventListener("change", () => { state.ability = els.abilitySelect.value; renderList(); renderDetail(); });
  els.sortSelect.addEventListener("change", () => { state.sortBy = els.sortSelect.value; renderList(); renderDetail(); });
  els.searchInput.addEventListener("input", () => { state.search = els.searchInput.value; renderList(); renderDetail(); });

  document.getElementById("btnUnits").addEventListener("click", openUnitModal);
  document.getElementById("btnTrends").addEventListener("click", openTrendModal);
  document.getElementById("btnPlc").addEventListener("click", openPlcModal);
  document.getElementById("btnGuide").addEventListener("click", () => els.guideModal.classList.add("open"));

  document.querySelectorAll(".modal-backdrop").forEach(m => {
    m.addEventListener("click", (e) => {
      if (e.target === m || e.target.classList.contains("close-btn")) m.classList.remove("open");
    });
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") document.querySelectorAll(".modal-backdrop.open").forEach(m => m.classList.remove("open"));
  });

  function renderAll() {
    renderSubjectTabs();
    renderTierAndFilters();
    renderKPIs();
    renderList();
    renderDetail();
  }

  renderAll();
})();
