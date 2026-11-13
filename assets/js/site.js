/* seventeeth.com — script commun. Rien ne tourne au repos : chaque effet ne calcule qu'en réponse à un geste (pointeur, défilement). */
(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const fine = matchMedia("(hover: hover) and (pointer: fine)");

  // ---------- Grands titres : les lettres proches de la souris passent en pixels ----------
  // Chaque lettre est découpée et garde la largeur de sa version nette : rien ne bouge autour quand elle change.
  const letters = [];
  function split(node, title){
    for (const n of [...node.childNodes]){
      if (n.nodeType === 1){ if (n.tagName !== "BR") split(n, title); continue; }
      const frag = document.createDocumentFragment();
      for (const part of n.textContent.split(/(\s+)/)){
        if (!part) continue;
        if (/^\s+$/.test(part)){ frag.append(" "); continue; }
        const w = document.createElement("span"); w.className = "w"; w.setAttribute("aria-hidden", "true");
        for (const ch of part){ const l = document.createElement("span"); l.className = "l"; l.textContent = ch; letters.push({ el:l, t:title, g:0, cx:0, cy:0, fs:0 }); w.append(l); }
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
    split(t, t);
    const v = document.createElement("span"); v.className = "vh"; v.textContent = said; t.append(v);
  }
  const setG = (L, g) => { if (L.g !== g){ L.g = g; L.el.className = g ? "l g" + g : "l"; } };
  function rest(){ for (const L of letters) setG(L, 0); }
  function place(){ for (const L of letters){ const b = L.el.getBoundingClientRect(); L.cx = b.left + b.width / 2 + scrollX; L.cy = b.top + b.height / 2 + scrollY; } }
  function measure(){
    for (const L of letters){ L.el.style.width = ""; setG(L, 0); }
    const sizes = new Map(), ws = letters.map(L => L.el.getBoundingClientRect().width);
    letters.forEach((L, i) => {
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
  for (const m of [reduce, fine]) m.addEventListener("change", rest);
  // Les Moon Pixel (11 Ko) se chargent une fois la page affichée, seulement avec une souris : au premier survol, les lettres ne disparaissent pas le temps du téléchargement
  if (pixels()) addEventListener("load", () => setTimeout(() => { for (let i = 1; i <= 4; i++) document.fonts.load('1em "Moon Pixel ' + i + '"', "a"); }, 300));
  addEventListener("pointermove", e => { if (e.pointerType !== "mouse" || !pixels()) return; mx = e.clientX; my = e.clientY; if (!pend) pend = requestAnimationFrame(near); }, { passive:true });
  addEventListener("scroll", () => { if ((mx || my) && pixels() && !pend) pend = requestAnimationFrame(near); }, { passive:true });
  document.documentElement.addEventListener("pointerleave", rest);
  let rz = 0; addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(measure, 120); });
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(measure);
  measure();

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
