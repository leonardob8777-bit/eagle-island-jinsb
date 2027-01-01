// SPDX-License-Identifier: MIT
// Eagle Dock 0.1.0 · JinSB visual theme for the standard iPhone Dock.
// One clipped decorative layer, below the icon list. No UIView changes.
(() => {
  "use strict";
  const ID = "com.leonardobaptiste.eagledock";
  const SCALE = Math.max(1, Math.min(4, Number(device.scale) || 3));
  const palettes = {
    "Ónix":    [0xB9C5D3, 0x343944, 0x11131A, 0x0B0D11, 0x484E5B, 0xD9EBFF],
    "Glaciar": [0xCBFDFF, 0x29748E, 0x0B3047, 0x0C1930, 0x20728B, 0x51E4FF],
    "Aurora":  [0xF3CBFF, 0x7048A1, 0x301E52, 0x0F183C, 0x294472, 0xAB85FF]
  };
  let enabled = true, ready = false, paused = false, busy = false, pending = null;
  let Dock, List, Layer, Gradient, Color, Value, Transaction, Animation, Timing;
  let settings, art = null, current = null;
  const colors = new Map();

  function number(key, fallback, low, high) {
    const raw = pref(key);
    const n = raw == null ? fallback : Number(raw);
    return Number.isFinite(n) ? Math.max(low, Math.min(high, n)) : fallback;
  }
  function preferences() {
    const tone = pref("tone"), motion = pref("motion");
    return {
      tone: Object.prototype.hasOwnProperty.call(palettes, tone) ? tone : "Ónix",
      intensity: number("intensity", 85, 30, 100) / 100,
      motion: motion === "Continuo" || motion === "Fijo" ? motion : "Al aparecer",
      duration: number("duration", 2, 1, 4),
      rim: pref("rim") !== false,
      reduce: pref("reduceMotion") === true
    };
  }
  function same(a, b) { return !!a && !!b && a.isEqual_(b); }
  function rect(b) { return Array.isArray(b) && b.length === 4 && b.every(Number.isFinite); }
  function directList(parent) {
    const children = parent.subviews();
    if (!Array.isArray(children) || children.length > 24) return null;
    const matches = children.filter(v => v.isKindOfClass_(List));
    return matches.length === 1 ? matches[0] : null;
  }
  function geometry(dock) {
    if (!dock || !dock.isKindOfClass_(Dock) || !dock.window() ||
        !dock.respondsToSelector_("backgroundView")) return null;
    const bg = dock.backgroundView();
    if (!bg || !same(bg.superview(), dock) || bg.isHidden() || Number(bg.alpha()) <= 0.01) return null;
    const db = dock.bounds(), frame = bg.frame(), b = bg.bounds();
    if (![db, frame, b].every(rect)) return null;
    const [x, y, w, h] = frame;
    if (w < 160 || w > 620 || h < 44 || h > 170 || w < 1.7 * h ||
        db[2] < 160 || db[2] > 680 || db[3] < 44 || db[3] > 230 ||
        x < db[0] - 4 || x + w > db[0] + db[2] + 4 ||
        y < db[1] - 16 || y + h > db[1] + db[3] + 16 ||
        Math.abs(b[2] - w) > 0.5 || Math.abs(b[3] - h) > 0.5) return null;
    const material = bg.layer();
    const radius = Number(material.cornerRadius());
    if (!Number.isFinite(radius) || radius < 6 || radius > h / 2 + 0.5) return null;
    const curve = material.respondsToSelector_("cornerCurve") ? material.cornerCurve() : null;
    let list = dock.respondsToSelector_("dockListView") ? dock.dockListView() : null;
    if (!list) list = directList(bg) || directList(dock);
    if (!list || !list.isKindOfClass_(List)) return null;
    const parent = list.superview();
    const nested = same(parent, bg);
    if (!nested && !same(parent, dock)) return null;
    const host = parent.layer(), icons = list.layer();
    if (!same(icons.superlayer(), host)) return null;
    const z = Number(icons.zPosition());
    if (!Number.isFinite(z)) return null;
    let misplaced = false;
    if (!nested || art) {
      // UIKit can reorder existing siblings without replacing either object.
      // Check the actual compositing order, including our own glass.
      const layers = host.sublayers();
      if (!Array.isArray(layers) || layers.length > 48) return null;
      const front = layers.findIndex(l => same(l, icons));
      if (front < 0) return null;
      const owned = art ? layers.findIndex(l => same(l, art.glass)) : -1;
      misplaced = owned < 0 || owned >= front;
      if (!nested) {
        const back = layers.findIndex(l => same(l, material));
        const mz = Number(material.zPosition());
        if (back < 0 || !Number.isFinite(mz) || mz > z || (mz === z && back >= front)) return null;
        if (mz === z && owned <= back) misplaced = true;
      }
    }
    return { dock, host, icons, z, misplaced, box: nested ? b : frame,
      radius: Math.min(radius, h / 2), curve: curve === "circular" ? "circular" : "continuous" };
  }
  function transaction(fn) {
    Transaction.begin();
    try { Transaction.setDisableActions_(true); fn(); }
    finally { Transaction.commit(); }
  }
  function gradient(name, start, end, locations) {
    const g = Gradient.layer();
    g.setName_(ID + "." + name);
    g.setContentsScale_(SCALE);
    g.setStartPoint_(start); g.setEndPoint_(end);
    g.setLocations_(locations);
    return g;
  }
  // CAGradientLayer expects objects in the colors array. Convert on a
  // detached swatch, never by passing a numeric pointer inside the array.
  function stops(tone) {
    if (colors.has(tone)) return colors.get(tone);
    const palette = palettes[tone], swatch = Layer.layer();
    function rgba(rgb, a) {
      const c = Color.colorWithRed_green_blue_alpha_(
        ((rgb >> 16) & 255) / 255, ((rgb >> 8) & 255) / 255, (rgb & 255) / 255, a);
      swatch.setBackgroundColor_(c.CGColor());
      const v = swatch.valueForKey_("backgroundColor");
      if (!v || typeof v !== "object" || v.isKindOfClass_(Value)) throw Error("Color incompatible");
      return v;
    }
    const result = {
      tint: [0.68, 0.83, 0.91, 0.91, 0.82].map((a, i) => rgba(palette[i], a)),
      lamp: [0.65, 0.24, 0].map(a => rgba(palette[5], a)),
      glint: [0, 0.055, 0.31, 0.18, 0.04, 0].map(a => rgba(0xffffff, a))
    };
    colors.set(tone, result);
    return result;
  }
  function createArt() {
    const glass = Layer.layer();
    glass.setName_(ID + ".glass");
    glass.setContentsScale_(SCALE);
    glass.setMasksToBounds_(true);
    const tint = gradient("tint", [0, 0], [1, 1], [0, 0.22, 0.55, 0.84, 1]);
    const lamp = gradient("lamp", [0.72, 1.12], [1.17, 1.89], [0, 0.45, 1]);
    lamp.setType_("radial");
    // Both vertical edges always fall beyond the transparent stops, even
    // at the diagonal's extreme corners. Never show a moving rectangle.
    const glint = gradient("glint", [0.20, 0.41], [0.80, 0.59], [0, 0.32, 0.48, 0.56, 0.75, 1]);
    for (const child of [tint, lamp, glint]) glass.addSublayer_(child);
    const white = Color.colorWithRed_green_blue_alpha_(1, 1, 1, 0.48);
    glass.setBorderColor_(white.CGColor());
    whenGone(glass, "removeFromSuperlayer", 0);
    return { glass, tint, lamp, glint };
  }
  function sweep(w) {
    art.glint.removeAllAnimations();
    if (settings.reduce || settings.motion === "Fijo") return;
    const a = Animation.animationWithKeyPath_("position.x");
    a.setFromValue_(-0.34 * w);
    a.setToValue_(1.34 * w);
    a.setDuration_(settings.duration);
    a.setRepeatCount_(settings.motion === "Continuo" ? 1000000 : 0);
    a.setTimingFunction_(Timing.functionWithName_("easeInEaseOut"));
    art.glint.addAnimation_forKey_(a, ID + ".sweep");
  }
  function detach() {
    pending = null; current = null;
    if (!art) return;
    try { art.glint.removeAllAnimations(); }
    finally { art.glass.removeFromSuperlayer(); }
  }
  function paint(g, appeared) {
    const relocate = !current || g.misplaced || !same(current.host, g.host) || !same(current.icons, g.icons)
      || !same(art.glass.superlayer(), g.host);
    const changed = relocate || g.radius !== current.radius || g.curve !== current.curve ||
      g.z !== current.z || g.box.some((v, i) => Math.abs(v - current.box[i]) > 0.5 / SCALE);
    const restyle = !current || current.style !== settings;
    if (!changed && !restyle && !appeared) return;
    const palette = stops(settings.tone);
    transaction(() => {
      if (!art) art = createArt();
      const { glass, tint, lamp, glint } = art;
      const w = g.box[2], h = g.box[3];
      if (changed) {
        glass.setFrame_(g.box);
        glass.setZPosition_(g.z);
        glass.setCornerRadius_(g.radius);
        if (glass.respondsToSelector_("setCornerCurve:")) glass.setCornerCurve_(g.curve);
        tint.setFrame_([0, 0, w, h]);
        lamp.setFrame_([0, 0, w, h]);
        // The glint rests completely outside the clipping rectangle.
        glint.setFrame_([w, 0, 0.68 * w, h]);
      }
      if (restyle) {
        glass.setOpacity_(settings.intensity);
        glass.setBorderWidth_(settings.rim ? 1.15 : 0);
        tint.setColors_(palette.tint);
        lamp.setColors_(palette.lamp);
        glint.setColors_(palette.glint);
      }
      if (relocate) {
        if (glass.superlayer()) glass.removeFromSuperlayer();
        g.host.insertSublayer_below_(glass, g.icons);
      }
      sweep(w);
      current = { ...g, style: settings };
    });
  }
  function safely(fn) {
    if (busy || paused || !enabled) return;
    busy = true;
    try { fn(); }
    catch (e) {
      paused = true;
      try { detach(); } catch (_) {}
      log("Eagle Dock pausado. Se conserva el Dock de iOS.", String(e));
    } finally { busy = false; }
  }
  function refresh() {
    const docks = views("SBDockView");
    for (const dock of docks) {
      const g = geometry(dock);
      if (g) { paint(g, false); return; }
    }
    if (current) detach();
  }
  // Coalesce native layout events. The callback never edits a view, calls
  // the original exactly once, and defers all inspection until it returns.
  function observe(dock, original, appeared) {
    const answer = original();
    if (!enabled || busy || paused) return answer;
    if (pending) {
      pending.dock = dock;
      pending.appeared = pending.appeared || appeared;
      pending.rescan = true;
      return answer;
    }
    const job = { dock, appeared, rescan: false };
    pending = job;
    after(0.02, () => {
      if (!enabled || paused || pending !== job) return;
      pending = null;
      safely(() => {
        const g = geometry(job.dock);
        if (g) paint(g, job.appeared);
        else if (job.rescan) refresh();
        else if (current && same(current.dock, job.dock)) detach();
      });
    });
    return answer;
  }
  function start() {
    if (device.duo) return;
    if (!ready) {
      Dock = cls("SBDockView"); List = cls("SBDockIconListView");
      Layer = cls("CALayer"); Gradient = cls("CAGradientLayer");
      Color = cls("UIColor"); Value = cls("NSValue");
      Animation = cls("CABasicAnimation"); Timing = cls("CAMediaTimingFunction");
      Transaction = cls("CATransaction");
      if (![Dock, List, Layer, Gradient, Color, Value, Animation, Timing, Transaction].every(Boolean)) {
        log("Eagle Dock requiere un Dock estándar compatible.");
        return;
      }
      ready = true;
      hook("SBDockView", "layoutSubviews", (self, orig) => observe(self, orig, false));
      hook("SBDockView", "didMoveToWindow", (self, orig) => observe(self, orig, true));
    }
    settings = preferences();
    refresh();
    if (!current) log("Eagle Dock en espera de un fondo y una lista de iconos compatibles.");
  }
  onSwitch(on => {
    enabled = !!on;
    if (!enabled) {
      try { detach(); } catch (e) { log("Eagle Dock: retirada incompleta.", String(e)); }
    } else { paused = false; safely(start); }
  });
  onPrefs(() => safely(() => { pending = null; start(); }));
  safely(start);
})();
