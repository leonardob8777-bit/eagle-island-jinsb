// SPDX-License-Identifier: MIT
// Eagle Island 0.2.0 — original UI code for jinsb's documented script API.
// Filled backing below native content; native-sized views, no delayed path morph.
(() => {
  "use strict";
  const ID = "com.leonardobaptiste.eagleisland";
  const MAX_SURFACES = 8;
  const NAMES = [
    "SBSystemApertureBackgroundView", "_SBSystemApertureBackgroundView",
    "SBSystemApertureContainerViewContentView", "_SBSystemApertureContainerViewContentView",
    "SBSystemApertureContainerView", "_SBSystemApertureContainerView"
  ];
  const View = cls("UIView"), Color = cls("UIColor"), Shape = cls("CAShapeLayer");
  const Bezier = cls("UIBezierPath"), Animation = cls("CABasicAnimation");
  const Timing = cls("CAMediaTimingFunction"), Transaction = cls("CATransaction");
  const Window = cls("SBSystemApertureWindow");
  const names = NAMES.filter(name => !!cls(name));
  if (!View || !Color || !Shape || !Bezier || !Animation || !Timing ||
      !Transaction || !Window || !names.length) {
    log("Eagle Island 0.2: no hay una superficie compatible; no se aplicó el tema.");
    return;
  }
  const colors = {
    Cian: Color.colorWithRed_green_blue_alpha_(0.10, 0.78, 1, 1),
    Violeta: Color.colorWithRed_green_blue_alpha_(0.62, 0.25, 1, 1),
    Rosa: Color.colorWithRed_green_blue_alpha_(1, 0.16, 0.62, 1),
    Verde: Color.colorWithRed_green_blue_alpha_(0.42, 1, 0.24, 1),
    Blanco: Color.whiteColor()
  };
  const clear = Color.clearColor();
  const records = [], hookedNames = [];
  let enabled = true, busy = false, faulted = false, revision = 0, warnedLimit = false;
  let settings;

  function number(key, fallback, min, max) {
    const raw = pref(key);
    const value = raw == null ? fallback : Number(raw);
    return Math.max(min, Math.min(max, Number.isFinite(value) ? value : fallback));
  }
  function readSettings() {
    settings = {
      color: colors[pref("color")] || colors.Cian,
      orbit: pref("style") === "Órbita",
      fill: pref("fill") !== false,
      fillOpacity: number("fillOpacity", 100, 25, 100) / 100,
      intensity: number("intensity", 100, 35, 100) / 100,
      // New keys deliberately avoid carrying forward the old 2pt line/inset.
      width: number("borderWidth", 8, 4, 14),
      growth: number("growth", 6, 0, 12),
      duration: number("duration", 2.4, 0.8, 5),
      ambient: !!pref("ambient"), reduceMotion: !!pref("reduceMotion")
    };
    revision++;
  }
  function transaction(fn) {
    Transaction.begin();
    try { Transaction.setDisableActions_(true); fn(); }
    finally { Transaction.commit(); }
  }
  function clearAnimations(record) {
    for (const layer of [record.fillLayer, record.root, record.dots]) layer.removeAllAnimations();
  }
  function detach(record) {
    let failure;
    for (const layer of [record.fillLayer, record.root, record.dots]) {
      try { layer.removeAllAnimations(); } catch (error) { failure = failure || error; }
    }
    for (const view of [record.background, record.overlay]) {
      try { view.removeFromSuperview(); } catch (error) { failure = failure || error; }
    }
    record.host = null; record.geometry = null; record.revision = -1;
    if (failure) throw failure;
  }
  function stop() {
    for (const record of records) {
      try { detach(record); } catch (error) { log("Eagle Island: retirada:", String(error)); }
    }
  }
  function safely(fn) {
    if (busy || faulted) return;
    busy = true;
    try { fn(); }
    catch (error) { faulted = true; stop(); log("Eagle Island pausado:", String(error)); }
    finally { busy = false; }
  }
  function decorative(suffix) {
    const view = View.alloc().initWithFrame_([0, 0, 0, 0]);
    view.setUserInteractionEnabled_(false);
    view.setAccessibilityElementsHidden_(true);
    view.setAccessibilityIdentifier_(ID + suffix);
    view.setBackgroundColor_(clear);
    view.setAutoresizingMask_(18);
    whenGone(view, "removeFromSuperview", 0);
    return view;
  }
  function makeRecord() {
    const background = decorative(".fill");
    const overlay = decorative("");
    const root = overlay.layer(), fillLayer = background.layer();
    root.setName_(ID + ".border");
    root.setMasksToBounds_(false);
    root.setShadowOffset_([0, 0]);
    fillLayer.setMasksToBounds_(true);
    const dots = Shape.layer();
    dots.setName_(ID + ".dots");
    dots.setFillColor_(clear.CGColor());
    dots.setContentsScale_(Number(device.scale) || 3);
    dots.setLineCap_("round");
    dots.setLineDashPattern_([2, 10]);
    root.addSublayer_(dots);
    const record = { background, overlay, root, fillLayer, dots, host: null,
      geometry: null, revision: -1, lastPulse: -Infinity };
    records.push(record);
    return record;
  }
  function prune() {
    for (const record of records) {
      if (record.host && (!record.host.window() || record.host.isHidden() || Number(record.host.alpha()) <= 0.01)) detach(record);
    }
  }
  function findRecord(host) {
    return records.find(record => record.host && record.host.isEqual_(host));
  }
  function geometry(host) {
    if (host.isHidden() || Number(host.alpha()) <= 0.01) return null;
    const window = host.window();
    if (!window || !window.isKindOfClass_(Window)) return null;
    const b = host.bounds();
    if (!Array.isArray(b) || b.length !== 4 || !b.every(Number.isFinite)) return null;
    const [x, y, width, height] = b;
    const maxWidth = Math.max(Number(device.width) || 440, Number(device.height) || 956);
    // Include small circular recording/secondary activities; exclude full screens.
    if (width < 18 || height < 18 || width > maxWidth || height > 360 || width < height * 0.6) return null;
    const rawRadius = Number(host.layer().cornerRadius());
    const radius = rawRadius > 0 && Number.isFinite(rawRadius)
      ? Math.min(rawRadius, width / 2, height / 2)
      : Math.min(width / 2, height / 2, height > 64 ? 42 : height / 2);
    return { x, y, width, height, radius };
  }
  function changed(a, b) {
    return !a || ["x", "y", "width", "height", "radius"].some(key => Math.abs(a[key] - b[key]) > 0.25);
  }
  function numeric(layer, key, from, to, duration, repeat, reverse) {
    const animation = Animation.animationWithKeyPath_(key);
    animation.setFromValue_(from); animation.setToValue_(to);
    animation.setDuration_(duration); animation.setRepeatCount_(repeat);
    animation.setAutoreverses_(!!reverse);
    animation.setTimingFunction_(Timing.functionWithName_(reverse ? "easeInEaseOut" : "linear"));
    layer.addAnimation_forKey_(animation, ID + "." + key);
  }
  function spin(record, continuous) {
    numeric(record.dots, "lineDashPhase", 0, -12, settings.duration / 4,
      continuous ? 1000000 : 4, false);
  }
  function applyStyle(record) {
    clearAnimations(record);
    const color = settings.color.CGColor();
    // Fill is kept below native subviews and never fades with the decorative pulse.
    record.background.setBackgroundColor_(settings.color);
    record.fillLayer.setOpacity_(settings.fillOpacity);
    record.background.setHidden_(!settings.fill);
    record.root.setOpacity_(settings.intensity);
    record.root.setBorderColor_(color);
    record.root.setBorderWidth_(settings.width);
    record.root.setShadowColor_(color);
    record.root.setShadowOpacity_(0.75);
    record.root.setShadowRadius_(6);
    record.dots.setStrokeColor_(clear.CGColor());
    record.dots.setLineWidth_(Math.max(2, settings.width * 0.4));
    // White dots remain legible on every filled palette, including cyan/green.
    record.dots.setStrokeColor_(colors.Blanco.CGColor());
    record.dots.setHidden_(!settings.orbit);
    record.dots.setLineDashPhase_(0);
    record.revision = revision;
    if (settings.ambient && !settings.reduceMotion) {
      numeric(record.root, "shadowRadius", 6, 12, settings.duration / 2, 1000000, true);
      if (settings.orbit) spin(record, true);
    }
  }
  function pulse(record) {
    if (settings.reduceMotion) return;
    const now = Date.now();
    if (now - record.lastPulse < 180) return;
    record.lastPulse = now;
    // Neither the full background nor the persistent thick border blinks off.
    numeric(record.root, "shadowRadius", 6, 13, 0.16, 1, true);
    if (settings.orbit && !settings.ambient) spin(record, false);
  }
  function setGeometry(record, g) {
    // Keep the border touching the filled capsule at every preference combination.
    const grow = Math.min(settings.growth, settings.width);
    const width = g.width + grow * 2, height = g.height + grow * 2;
    record.background.setFrame_([g.x, g.y, g.width, g.height]);
    record.fillLayer.setCornerRadius_(g.radius);
    record.overlay.setFrame_([g.x - grow, g.y - grow, width, height]);
    record.root.setCornerRadius_(g.radius + grow);
    if (record.root.respondsToSelector_("setCornerCurve:")) record.root.setCornerCurve_("continuous");
    if (settings.orbit) {
      const inset = Math.max(1, settings.width / 2);
      const path = Bezier.bezierPathWithRoundedRect_cornerRadius_(
        [inset, inset, width - inset * 2, height - inset * 2], Math.max(0, g.radius + grow - inset));
      record.dots.setFrame_([0, 0, width, height]);
      record.dots.setPath_(path.CGPath());
    }
    // Frames/radii are applied immediately. Native host transforms/autoresizing
    // carry these views: there is no separate geometry interpolation or timer.
    record.geometry = g;
  }
  function update(host) {
    if (!enabled) return;
    let record = findRecord(host);
    const g = geometry(host);
    if (!g) { if (record) detach(record); return; }
    prune();
    // Prefer the individual, most-specific compatible surfaces. Sibling circles
    // and capsules remain separate instead of a shared ancestor swallowing them.
    for (const other of records) {
      if (other === record || !other.host) continue;
      if (other.host.isDescendantOfView_(host)) {
        if (record) detach(record);
        return;
      }
    }
    for (const other of records) {
      if (other !== record && other.host && host.isDescendantOfView_(other.host)) detach(other);
    }
    if (!record) {
      record = records.find(item => !item.host);
      if (!record && records.length < MAX_SURFACES) record = makeRecord();
      if (!record) {
        if (!warnedLimit) log("Eagle Island: límite de ocho superficies alcanzado.");
        warnedLimit = true; return;
      }
      record.host = host;
      // Background replaces the host's own painted backdrop, below native text,
      // icons and controls. The top overlay contains a border only, never a fill.
      host.insertSubview_atIndex_(record.background, 0);
      host.addSubview_(record.overlay);
    }
    host.bringSubviewToFront_(record.overlay);
    const moved = changed(record.geometry, g), restyled = record.revision !== revision;
    if (!moved && !restyled) return;
    transaction(() => {
      if (restyled) applyStyle(record);
      setGeometry(record, g);
      if (moved) pulse(record);
    });
  }
  function refresh() {
    prune();
    for (const name of hookedNames) for (const host of views(name)) update(host);
  }
  readSettings();
  for (const name of names) {
    if (!hook(name, "layoutSubviews", (self, orig) => {
      const result = orig(); safely(() => update(self)); return result;
    })) continue;
    hookedNames.push(name);
    hook(name, "didMoveToWindow", (self, orig) => {
      const result = orig(); safely(() => update(self)); return result;
    });
  }
  if (!hookedNames.length) { log("Eagle Island: layout no disponible; tema sin aplicar."); return; }
  onPrefs(() => safely(() => { readSettings(); refresh(); }));
  onSwitch(on => {
    enabled = !!on;
    if (!enabled) { stop(); return; }
    faulted = false;
    safely(() => { readSettings(); refresh(); });
  });
  safely(refresh);
  if (!faulted) log("Eagle Island 0.2:", records.some(record => !!record.host)
    ? "tema preparado" : "en espera de una superficie compatible", hookedNames,
    "· color de la superficie software; sensores físicos negros.");
})();
