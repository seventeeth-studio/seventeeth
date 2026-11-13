/* seventeeth.com — script commun. Rien ne tourne au repos : chaque effet ne calcule qu'en réponse à un geste (pointeur, défilement). */
(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const fine = matchMedia("(hover: hover) and (pointer: fine)");

  // ---------- Grands titres : les lettres proches de la souris passent en pixels ----------
  // Chaque lettre est découpée et garde la largeur de sa version nette : rien ne bouge autour quand elle change.
  // Le 404 (attribut data-glitch) est découpé de la même façon, mais ses lettres vont dans leur propre liste : ce sont ses rafales qui les mènent (plus bas).
  const letters = [], glitches = [];
  function split(node, title, list){
    for (const n of [...node.childNodes]){
      if (n.nodeType === 1){ if (n.tagName !== "BR") split(n, title, list); continue; }
      const frag = document.createDocumentFragment();
      for (const part of n.textContent.split(/(\s+)/)){
        if (!part) continue;
        if (/^\s+$/.test(part)){ frag.append(" "); continue; }
        const w = document.createElement("span"); w.className = "w"; w.setAttribute("aria-hidden", "true");
        for (const ch of part){ const l = document.createElement("span"); l.className = "l"; l.textContent = ch; list.push({ el:l, t:title, g:0, cx:0, cy:0, fs:0 }); w.append(l); }
        frag.append(w);
      }
      n.replaceWith(frag);
    }
  }
  for (const t of $$(".pxt")){
    // Les lettres découpées sont cachées aux lecteurs d'écran : ils lisent à la place une copie du texte, cachée à l'écran
    // (un aria-label sur un <span> n'est pas lu de façon fiable).
    const said = t.getAttribute("aria-label") || t.textContent.trim().replace(/\s+/g, " ");
    t.removeAttribute("aria-label");
    const own = t.hasAttribute("data-glitch") ? [] : letters;
    split(t, t, own);
    const v = document.createElement("span"); v.className = "vh"; v.textContent = said; t.append(v);
    if (own !== letters) glitches.push({ el:t, ls:own, raf:0, end:0, dur:1, next:0, seen:true, ready:false, intro:true, d:0, px:null });
  }
  const setG = (L, g) => { if (L.g !== g){ L.g = g; L.el.className = g ? "l g" + g : "l"; } };
  function rest(){ for (const L of letters) setG(L, 0); }
  function place(){ for (const L of letters){ const b = L.el.getBoundingClientRect(); L.cx = b.left + b.width / 2 + scrollX; L.cy = b.top + b.height / 2 + scrollY; } }
  function measure(){
    const all = letters.concat(...glitches.map(G => G.ls));   // (un décalage en cours ne change pas la largeur mesurée : c'est un transform)
    for (const L of all){ L.el.style.width = ""; setG(L, 0); }
    const sizes = new Map(), ws = all.map(L => L.el.getBoundingClientRect().width);
    all.forEach((L, i) => {
      if (!sizes.has(L.t)) sizes.set(L.t, parseFloat(getComputedStyle(L.t).fontSize));
      L.fs = sizes.get(L.t); L.el.style.width = (ws[i] / L.fs).toFixed(4) + "em";
    });
    place();
  }
  let pend = 0, mx = 0, my = 0;
  function near(){
    pend = 0; const x = mx + scrollX, y = my + scrollY;
    for (const L of letters){
      const R = Math.max(120, L.fs * 1.7), d = Math.hypot(L.cx - x, L.cy - y);
      setG(L, Math.min(6, Math.round(Math.max(0, 1 - d / R) * 6)));
    }
  }
  const pixels = () => fine.matches && !reduce.matches;
  // Si « Réduire les animations » (ou la souris) change en cours de route, les lettres redeviennent nettes
  for (const m of [reduce, fine]) m.addEventListener("change", () => { rest(); for (const G of glitches) settle(G); });
  // Les Moon Pixel (11 Ko) se chargent une fois la page affichée, seulement avec une souris : au premier survol, les lettres ne disparaissent pas le temps du téléchargement
  if (pixels() && letters.length) addEventListener("load", () => setTimeout(() => { for (let i = 1; i <= 4; i++) document.fonts.load('1em "Moon Pixel ' + i + '"', "a"); }, 300));
  addEventListener("pointermove", e => { if (e.pointerType !== "mouse" || !pixels()) return; mx = e.clientX; my = e.clientY; if (!pend) pend = requestAnimationFrame(near); }, { passive:true });
  addEventListener("scroll", () => { if ((mx || my) && pixels() && !pend) pend = requestAnimationFrame(near); }, { passive:true });
  document.documentElement.addEventListener("pointerleave", rest);
  let rz = 0; addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(measure, 120); });
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(measure);
  measure();

  // ---------- Le 404 : des rafales de pixels, à l'ouverture puis au passage du pointeur ou du doigt ----------
  // Les mêmes lettres et les mêmes polices que les titres, mais le niveau de pixel de chaque chiffre est tiré au hasard,
  // par à-coups irréguliers, et la rafale s'éteint peu à peu. Les chiffres se décalent un peu (transform seulement).
  // La boucle ne tourne que pendant une rafale : elle s'arrête quand tout est posé, hors de l'écran ou onglet caché,
  // et ne démarre pas avec « Réduire les animations ».
  function settle(G){
    cancelAnimationFrame(G.raf); G.raf = 0; G.end = 0;
    for (const L of G.ls){ setG(L, 0); L.el.style.transform = ""; }
  }
  const calm = G => !G.ready || !G.seen || document.hidden || reduce.matches;
  function burst(G, ms){
    if (calm(G)) return;
    const t = performance.now();
    if (t + ms > G.end){ G.end = t + ms; G.dur = ms; }
    if (!G.raf){ G.next = 0; G.raf = requestAnimationFrame(t => tick(G, t)); }
  }
  function tick(G, t){
    G.raf = 0;
    const left = G.end - t;
    if (left <= 0 || calm(G)) return settle(G);
    if (t >= G.next){
      const k = Math.min(1, left / G.dur);   // la force de la rafale : 1 au début, 0 quand elle se pose
      for (const L of G.ls){
        const on = Math.random() < .2 + .7 * k;
        setG(L, on ? 1 + Math.floor(Math.random() * (1 + 5 * k)) : 0);   // les plus gros pixels au début, les plus fins à la fin
        L.el.style.transform = on ? "translate(" + ((Math.random() - .5) * .07 * k).toFixed(3) + "em," + ((Math.random() - .5) * .025 * k).toFixed(3) + "em)" : "";
      }
      G.next = t + 40 + Math.random() * (Math.random() < .2 ? 170 : 70);   // parfois un temps d'arrêt, comme un signal qui accroche
    }
    G.raf = requestAnimationFrame(t2 => tick(G, t2));
  }
  // La rafale d'ouverture, une seule fois : dès que les polices sont là et que le 404 se voit (onglet ouvert en arrière-plan : à son premier affichage)
  const intro = G => { if (G.intro && !calm(G)){ G.intro = false; burst(G, 1000); } };
  if (glitches.length){
    const fl = document.fonts, load = f => fl ? fl.load('1em "' + f + '"', "404") : Promise.resolve();
    Promise.all(["Basteleur Moonlight", "Moon Pixel 1", "Moon Pixel 2", "Moon Pixel 3", "Moon Pixel 4"].map(load)).catch(() => {}).then(() => {
      measure();
      for (const G of glitches){ G.ready = true; if (reduce.matches) G.intro = false; intro(G); }
    });
    for (const G of glitches){
      // À la souris : quand elle arrive sur le 404, puis de nouveau si elle y bouge encore une fois la rafale posée
      G.el.addEventListener("pointerenter", e => { if (e.pointerType === "mouse"){ G.px = null; G.d = 0; burst(G, 450); } });
      G.el.addEventListener("pointermove", e => {
        if (e.pointerType !== "mouse") return;
        if (G.px) G.d += Math.hypot(e.clientX - G.px[0], e.clientY - G.px[1]);
        G.px = [e.clientX, e.clientY];
        if (!G.raf && G.d > 180){ G.d = 0; burst(G, 400); }
      }, { passive:true });
      // Au doigt (ou au clic) : un toucher relance la rafale
      G.el.addEventListener("pointerdown", () => burst(G, 700), { passive:true });
    }
    if ("IntersectionObserver" in window){
      const io = new IntersectionObserver(es => { for (const e of es){ const G = glitches.find(g => g.el === e.target); G.seen = e.isIntersecting; G.seen ? intro(G) : settle(G); } });
      for (const G of glitches) io.observe(G.el);
    }
    document.addEventListener("visibilitychange", () => { for (const G of glitches) document.hidden ? settle(G) : intro(G); });
  }

  // ---------- La vague glisse au défilement ----------
  // Une mise à jour par image, seulement pendant le défilement et quand la vague est à l'écran.
  const wave = $(".wave i");
  if (wave){
    let wpend = 0, seen = true;
    if ("IntersectionObserver" in window) new IntersectionObserver(es => { seen = es[0].isIntersecting; }).observe(wave.parentNode);
    const step = () => { wpend = 0; const w = wave.offsetWidth / 2 || 1; wave.style.transform = "translate3d(" + (-((scrollY * .35) % w)).toFixed(1) + "px,0,0)"; };
    addEventListener("scroll", () => { if (seen && !reduce.matches && !wpend) wpend = requestAnimationFrame(step); }, { passive:true });
  }

  // ---------- Les yeux de Pâté suivent le pointeur (ou le doigt), puis s'arrêtent ----------
  const cats = $$(".eyes").map(svg => ({ svg, p:$(".pupils", svg), x:0, y:0, tx:0, ty:0 }));
  let raf = 0, last = null;
  function aim(cx, cy){
    last = [cx, cy];
    for (const c of cats){
      const m = c.svg.getScreenCTM(); if (!m) continue;
      const pt = new DOMPoint(cx, cy).matrixTransform(m.inverse()), dx = pt.x - 294, dy = pt.y - 282, d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 260);
      c.tx = dx / d * 27 * k; c.ty = dy / d * 24 * k;
    }
    if (!raf) raf = requestAnimationFrame(follow);
  }
  function follow(){
    raf = 0; let moving = false; const e = reduce.matches ? 1 : .2;
    for (const c of cats){
      c.x += (c.tx - c.x) * e; c.y += (c.ty - c.y) * e;
      c.p.setAttribute("transform", "translate(" + c.x.toFixed(2) + " " + c.y.toFixed(2) + ")");
      if (Math.abs(c.tx - c.x) + Math.abs(c.ty - c.y) > .05) moving = true;
    }
    if (moving) raf = requestAnimationFrame(follow);
  }
  if (cats.length){
    const moved = e => aim(e.clientX, e.clientY);
    addEventListener("pointermove", moved, { passive:true });
    addEventListener("pointerdown", moved, { passive:true });
    addEventListener("scroll", () => { if (last) aim(last[0], last[1]); }, { passive:true });
    // Il cligne de temps en temps, seulement si un chat est à l'écran, l'onglet visible et les animations permises : sinon la minuterie s'arrête
    const seen = new Set(); let bt = 0;
    const blink = () => {
      clearTimeout(bt); bt = 0;
      if (document.hidden || reduce.matches || !seen.size) return;
      bt = setTimeout(() => {
        for (const c of cats) c.svg.classList.add("blink");
        setTimeout(() => { for (const c of cats) c.svg.classList.remove("blink"); }, 110);
        blink();
      }, 2600 + Math.random() * 3800);
    };
    if ("IntersectionObserver" in window){
      const io = new IntersectionObserver(es => { for (const e of es) e.isIntersecting ? seen.add(e.target) : seen.delete(e.target); blink(); });
      for (const c of cats) io.observe(c.svg);
    } else seen.add(cats[0].svg);
    document.addEventListener("visibilitychange", blink);
    reduce.addEventListener("change", blink);
  }
})();
