(function () {
  "use strict";

  const root = document.documentElement;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const THEME_KEY = "vela-rails-theme-v1";

  /* ---------- Theme ---------- */
  const applyTheme = (mode) => {
    const dark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    root.classList.toggle("dark", mode === "dark" || (mode === "system" && dark));
  };
  applyTheme(localStorage.getItem(THEME_KEY) || "system");
  document.getElementById("theme-toggle").addEventListener("click", () => {
    const next = root.classList.contains("dark") ? "light" : "dark";
    localStorage.setItem(THEME_KEY, next);
    applyTheme(next);
  });

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  /* ---------- Word-split headline ---------- */
  document.querySelectorAll("[data-split]").forEach((el) => {
    const words = el.textContent.trim().split(/\s+/);
    el.innerHTML = words.map((w, i) => `<span class="w" style="transition-delay:${i * 70}ms">${esc(w)}</span>`).join(" ");
    requestAnimationFrame(() => setTimeout(() => el.classList.add("in"), 60));
  });

  /* ---------- Reveal observer ---------- */
  const revealEls = document.querySelectorAll(".rv, .rv-scale");
  if (reduced) {
    revealEls.forEach((el) => el.classList.add("in"));
  } else {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add("in");
          io.unobserve(e.target);
        }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -30px 0px" });
    revealEls.forEach((el, i) => {
      if (!el.style.transitionDelay && el.closest(".hero")) el.style.transitionDelay = `${120 + i * 60}ms`;
      io.observe(el);
    });
  }

  /* ---------- Scroll progress, nav tighten, demo tilt-in ---------- */
  const progress = document.getElementById("progress");
  const navWrap = document.getElementById("nav-wrap");
  const demoWin = document.getElementById("demo-win");
  let ticking = false;
  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      const y = window.scrollY;
      const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
      progress.style.transform = `scaleX(${Math.min(1, y / max)})`;
      navWrap.classList.toggle("tight", y > 40);
      if (!reduced && demoWin && !demoWin.matches(":hover")) {
        const f = Math.max(0, 1 - y / 420);
        demoWin.style.transform = `rotateX(${(f * 9).toFixed(2)}deg) scale(${(0.96 + (1 - f) * 0.04).toFixed(4)})`;
      }
      ticking = false;
    });
  };
  addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* ---------- Cursor spotlight ---------- */
  if (!reduced) {
    addEventListener("pointermove", (e) => {
      root.style.setProperty("--mx", `${e.clientX}px`);
      root.style.setProperty("--my", `${e.clientY}px`);
    }, { passive: true });
  }

  /* ---------- 3D tilt on feature cards & demo ---------- */
  if (!reduced) {
    const tilt = (el, strength) => {
      el.addEventListener("pointermove", (e) => {
        const r = el.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5;
        const y = (e.clientY - r.top) / r.height - 0.5;
        el.style.transform = `perspective(900px) rotateY(${(x * strength).toFixed(2)}deg) rotateX(${(-y * strength).toFixed(2)}deg) translateY(-4px)`;
      });
      el.addEventListener("pointerleave", () => { el.style.transform = ""; });
    };
    document.querySelectorAll(".tilt").forEach((el) => tilt(el, 6));
    if (demoWin) {
      demoWin.addEventListener("pointermove", (e) => {
        const r = demoWin.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5;
        const y = (e.clientY - r.top) / r.height - 0.5;
        demoWin.style.transform = `rotateY(${(x * 3).toFixed(2)}deg) rotateX(${(-y * 3).toFixed(2)}deg)`;
      });
      demoWin.addEventListener("pointerleave", () => { demoWin.style.transform = ""; onScroll(); });
    }
  }

  /* =========================================================
     LIVE DEMO (hero window)
     ========================================================= */
  const notes = [
    { id: 1, folder: "work", pin: true, title: "Haftalık Odak Planı", tags: ["plan", "odak"],
      body: "Bu hafta yalnızca üç işe odaklan. Gerisini bekletebilirsin.",
      tasks: [["Sabah ilk 90 dakika bildirimleri kapat", true], ["Tasarım taslaklarını tek klasörde topla", true], ["Akşam kısa bir gün özeti yaz", false]] },
    { id: 2, folder: "life", pin: false, title: "Kitap Notları", tags: ["okuma"],
      body: "Derin çalışma: dikkat bir kas gibidir, düzenli çalıştırıldıkça güçlenir.",
      tasks: [["İkinci bölümü bitir", false], ["En sevdiğin alıntıyı kaydet", true]] },
    { id: 3, folder: "life", pin: true, title: "Seyahat Listesi", tags: ["gezi", "liste"],
      body: "Hafta sonu kısa bir kaçamak: kahve durakları ve fotoğraf rotası.",
      tasks: [["Pasaport kontrolü", true], ["Kamera bataryasını şarj et", false], ["Rota haritasını indir", false]] },
    { id: 4, folder: "work", pin: false, title: "Ürün Fikirleri", tags: ["fikir"],
      body: "Kullanıcıların en çok sevdiği şey sadelik. Her yeni özellik bir şeyi çıkarmalı.",
      tasks: [["Karşılaştırma tablosu hazırla", false]] }
  ];
  const ds = { filter: "all", query: "", selected: 1, attached: {} };
  const cardsEl = document.getElementById("d-cards");
  const docEl = document.getElementById("d-doc");
  const sideEl = document.getElementById("d-side");

  const visibleNotes = () => notes.filter((n) => {
    if (ds.filter === "pin" && !n.pin) return false;
    if ((ds.filter === "work" || ds.filter === "life") && n.folder !== ds.filter) return false;
    if (ds.query) {
      const q = ds.query.toLowerCase();
      return (n.title + " " + n.body + " " + n.tags.join(" ")).toLowerCase().includes(q);
    }
    return true;
  });

  const renderCards = () => {
    const list = visibleNotes();
    if (!list.find((n) => n.id === ds.selected) && list[0]) ds.selected = list[0].id;
    cardsEl.innerHTML = list.length
      ? list.map((n) => `<button type="button" class="d-card ${n.id === ds.selected ? "on" : ""}" data-dnote="${n.id}"><h4>${esc(n.title)}</h4><p>${esc(n.body)}</p></button>`).join("")
      : `<p style="font-size:12px;color:var(--subtle);padding:10px">Sonuç bulunamadı</p>`;
  };

  const renderDoc = () => {
    if (ds.filter === "ai") {
      docEl.innerHTML = `
        <h3>AI Asistanını Bağla</h3>
        <div class="d-tags"><span>#antigravity</span><span>#claude</span><span>#codex</span></div>
        <div class="d-content">
          <p>Tek tıkla bir bağlantı anahtarı oluştur, yapılandırmayı kopyala ve asistanın notlarını okuyup yazmaya başlasın.</p>
          <div class="bubble me" style="max-width:80%">Bu haftaki planımı özetler misin?</div>
          <div class="bubble ai" style="max-width:88%;margin-top:6px">Üç odak var: bildirimleri kapatmak, taslakları toplamak ve akşam özeti. İkisi tamam ✓</div>
        </div>`;
      return;
    }
    const n = notes.find((x) => x.id === ds.selected);
    if (!n) { docEl.innerHTML = ""; return; }
    docEl.innerHTML = `
      <h3>${esc(n.title)}</h3>
      <div class="d-tags">${n.tags.map((t) => `<span>#${esc(t)}</span>`).join("")}</div>
      <div id="d-content" class="d-content" contenteditable="true" spellcheck="false"><p>${esc(n.body)}</p></div>
      ${n.tasks.map(([t, done], i) => `<div class="d-check ${done ? "done" : ""}" data-dtask="${i}" role="checkbox" aria-checked="${done}" tabindex="0"><span class="box"></span><span class="txt">${esc(t)}</span></div>`).join("")}
      ${(ds.attached[n.id] || []).map((a) => `<div class="d-attach-chip"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48"/></svg>${esc(a)}</div>`).join("")}`;
  };

  const renderDemo = () => { renderCards(); renderDoc(); };
  renderDemo();

  document.getElementById("d-logo").addEventListener("click", () => sideEl.classList.toggle("mini"));

  document.querySelectorAll("[data-dfilter]").forEach((b) => b.addEventListener("click", () => {
    document.querySelectorAll("[data-dfilter]").forEach((x) => x.classList.toggle("on", x === b));
    ds.filter = b.dataset.dfilter;
    renderDemo();
  }));

  cardsEl.addEventListener("click", (e) => {
    const c = e.target.closest("[data-dnote]");
    if (!c) return;
    ds.selected = Number(c.dataset.dnote);
    if (ds.filter === "ai") {
      ds.filter = "all";
      document.querySelectorAll("[data-dfilter]").forEach((x) => x.classList.toggle("on", x.dataset.dfilter === "all"));
    }
    renderDemo();
  });

  docEl.addEventListener("click", (e) => {
    const t = e.target.closest("[data-dtask]");
    if (!t) return;
    const n = notes.find((x) => x.id === ds.selected);
    const i = Number(t.dataset.dtask);
    n.tasks[i][1] = !n.tasks[i][1];
    t.classList.toggle("done", n.tasks[i][1]);
    t.setAttribute("aria-checked", String(n.tasks[i][1]));
  });

  docEl.addEventListener("input", (e) => {
    if (e.target.id !== "d-content") return;
    const n = notes.find((x) => x.id === ds.selected);
    n.body = e.target.innerText.trim();
    const card = cardsEl.querySelector(`[data-dnote="${n.id}"] p`);
    if (card) card.textContent = n.body;
  });

  document.querySelectorAll("[data-dcmd]").forEach((b) => {
    b.addEventListener("mousedown", (e) => e.preventDefault());
    b.addEventListener("click", () => {
      const ed = document.getElementById("d-content");
      if (!ed) return;
      ed.focus();
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || !ed.contains(sel.anchorNode)) {
        const range = document.createRange();
        range.selectNodeContents(ed);
        sel.removeAllRanges();
        sel.addRange(range);
      }
      const cmd = b.dataset.dcmd;
      if (cmd === "h") document.execCommand("formatBlock", false, "h3");
      else document.execCommand(cmd, false);
    });
  });

  document.getElementById("d-attach").addEventListener("click", () => {
    const files = ["sunum-taslagi.pdf", "kapak-gorseli.png", "toplanti-notu.m4a"];
    const list = (ds.attached[ds.selected] = ds.attached[ds.selected] || []);
    list.push(files[list.length % files.length]);
    renderDoc();
  });

  document.getElementById("d-search").addEventListener("input", (e) => {
    ds.query = e.target.value.trim();
    renderCards();
    renderDoc();
  });

  /* ---------- Feature card: privacy toggle ---------- */
  const plainText = "Pazartesi sunumu için üç ana fikir: sadelik, hız, güven.";
  const lockView = document.getElementById("lock-view");
  const scramble = (len) => {
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=";
    let s = "";
    for (let i = 0; i < len; i++) s += chars[Math.floor(Math.random() * chars.length)];
    return s;
  };
  let lockTimer = null;
  document.querySelectorAll("[data-lock]").forEach((b) => b.addEventListener("click", () => {
    document.querySelectorAll("[data-lock]").forEach((x) => x.classList.toggle("on", x === b));
    clearInterval(lockTimer);
    if (b.dataset.lock === "cipher") {
      lockView.classList.add("cipher");
      let n = 0;
      lockTimer = setInterval(() => {
        lockView.textContent = scramble(72);
        if (++n > 10) clearInterval(lockTimer);
      }, 45);
    } else {
      lockView.classList.remove("cipher");
      let i = 0;
      lockTimer = setInterval(() => {
        lockView.textContent = plainText.slice(0, i) + scramble(Math.max(0, Math.min(12, plainText.length - i)));
        if ((i += 3) > plainText.length) { clearInterval(lockTimer); lockView.textContent = plainText; }
      }, 28);
    }
  }));

  /* ---------- Feature card: mini app collapse ---------- */
  const miniApp = document.getElementById("mini-app");
  const toggleMini = () => miniApp.classList.toggle("mini");
  miniApp.addEventListener("click", toggleMini);
  miniApp.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggleMini(); } });

  /* ---------- Feature card: AI chat ---------- */
  const aiScripts = {
    Antigravity: [["me", "Dünkü toplantı notlarını bul."], ["ai", "“Ürün Fikirleri” notunu buldum. Özet: her yeni özellik bir şeyi sadeleştirmeli."]],
    Claude: [["me", "Okuma listeme yeni bir kitap ekle."], ["ai", "“Kitap Notları”na ekledim ve #okuma etiketini verdim."]],
    Codex: [["me", "Bu haftanın görevlerini listele."], ["ai", "3 görev var, 2’si tamamlandı. Kalan: akşam gün özeti."]]
  };
  const chat = document.getElementById("ai-chat");
  const playChat = (name) => {
    chat.innerHTML = "";
    aiScripts[name].forEach(([who, text], i) => {
      setTimeout(() => {
        const d = document.createElement("div");
        d.className = `bubble ${who}`;
        d.textContent = text;
        chat.appendChild(d);
      }, i * 520);
    });
  };
  document.querySelectorAll("[data-ai]").forEach((b) => b.addEventListener("click", () => {
    document.querySelectorAll("[data-ai]").forEach((x) => x.classList.toggle("on", x === b));
    playChat(b.dataset.ai);
  }));
  playChat("Antigravity");

  /* ---------- Search palette demo ---------- */
  const palData = [
    ["Haftalık Odak Planı", "İş"], ["Kitap Notları", "Kişisel"], ["Seyahat Listesi", "Kişisel"],
    ["Ürün Fikirleri", "İş"], ["Toplantı Özeti", "İş"], ["Fikir Defteri", "Kişisel"]
  ];
  const palInput = document.getElementById("pal-input");
  const palList = document.getElementById("pal-list");
  const renderPal = () => {
    const q = palInput.value.trim().toLowerCase();
    const rows = palData.filter(([t]) => !q || t.toLowerCase().includes(q)).slice(0, 5);
    palList.innerHTML = rows.length
      ? rows.map(([t, f], i) => {
          const title = q ? esc(t).replace(new RegExp(`(${q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`, "ig"), "<mark>$1</mark>") : esc(t);
          return `<div class="p-row ${i === 0 ? "first" : ""}" style="animation-delay:${i * 40}ms"><span>${title}</span><small>${f}</small></div>`;
        }).join("")
      : `<div class="p-row"><span style="color:var(--subtle)">Eşleşme yok</span></div>`;
  };
  palInput.addEventListener("input", renderPal);
  renderPal();

  /* ---------- Count-up stats ---------- */
  const counters = document.querySelectorAll("[data-count]");
  const countIO = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      const el = e.target;
      const target = parseFloat(el.dataset.count);
      const suffix = el.dataset.suffix || "";
      const decimals = String(el.dataset.count).includes(".") ? 1 : 0;
      const start = performance.now();
      const dur = reduced ? 0 : 1100;
      const step = (now) => {
        const p = dur ? Math.min(1, (now - start) / dur) : 1;
        const eased = 1 - Math.pow(1 - p, 3);
        el.textContent = (target * eased).toFixed(decimals) + suffix;
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
      countIO.unobserve(el);
    });
  }, { threshold: 0.5 });
  counters.forEach((c) => countIO.observe(c));
})();
