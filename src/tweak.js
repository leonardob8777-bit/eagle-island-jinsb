// SPDX-License-Identifier: MIT
// Eagle Island 0.2.2 — decorative Core Animation layers only.
// The native single-content container must never acquire a second UIView.
(() => {
  "use strict";
  const ID = "com.leonardobaptiste.eagleisland";
  const MAX_SURFACES = 8, MAX_PENDING = 16;
  const NAMES = [
    "SBSystemApertureBackgroundView", "_SBSystemApertureBackgroundView",
    "SBSystemApertureContainerView", "_SBSystemApertureContainerView"
  ];
  const EXCLUDED = [
    "SBSystemApertureContainerViewContentView", "_SBSystemApertureContainerViewContentView"
  ];
  const records = [], hookedNames = [];
  let enabled = true, busy = false, faulted = false, revision = 0, warnedLimit = false;
  let initialized = false, rendering = false, pending = null;
  let Layer, Shape, Bezier, Animation, Timing, Transaction, Window, excluded, colors, clear, settings;

  function initialize() {
    if (initialized) return hookedNames.length > 0;
    Layer = cls("CALayer");
    Shape = cls("CAShapeLayer");
    Bezier = cls("UIBezierPath");
    Animation = cls("CABasicAnimation");
    Timing = cls("CAMediaTimingFunction");
    Transaction = cls("CATransaction");
    Window = cls("SBSystemApertureWindow");
    const Color = cls("UIColor");
    if (!Layer || !Color || !Shape || !Bezier || !Animation || !Timing || !Transaction || !Window) return false;
    excluded = EXCLUDED.map(name => cls(name)).filter(Boolean);
    colors = {
      Cian: Color.colorWithRed_green_blue_alpha_(0.10, 0.78, 1, 1),
      Violeta: Color.colorWithRed_green_blue_alpha_(0.62, 0.25, 1, 1),
      Rosa: Color.colorWithRed_green_blue_alpha_(1, 0.16, 0.62, 1),
      Verde: Color.colorWithRed_green_blue_alpha_(0.42, 1, 0.24, 1),
      Blanco: Color.whiteColor()
    };
    clear = Color.clearColor();
    initialized = true;
    for (const name of NAMES) {
      if (!cls(name) || !hook(name, "layoutSubviews", observe)) continue;
      hookedNames.push(name);
      hook(name, "didMoveToWindow", observe);
    }
    return hookedNames.length > 0;
  }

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
    // Extend the solid color equally inward and outward without moving the
    // center of the orbit. Respect the existing size limits and outline-only mode.
    const margin = Math.min(settings.growth, settings.width);
    const extra = settings.fill ? Math.min(number("rimCoverage", 1, 0, 2),
      (14 - settings.width) / 2, 12 - margin) : 0;
    settings.growth = margin + extra;
    settings.width += 2 * extra;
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
    for (const layer of [record.fillLayer, record.root]) {
      try { layer.removeFromSuperlayer(); } catch (error) { failure = failure || error; }
    }
    record.host = null; record.geometry = null; record.revision = -1;
    if (failure) throw failure;
  }
  function stop() {
    rendering = false; pending = null;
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
    const layer = Layer.layer();
    layer.setName_(ID + suffix);
    layer.setContentsScale_(Number(device.scale) || 3);
    if (layer.respondsToSelector_("setCornerCurve:")) layer.setCornerCurve_("continuous");
    whenGone(layer, "removeFromSuperlayer", 0);
    return layer;
  }
  function makeRecord() {
    const fillLayer = decorative(".fill"), root = decorative(".border");
    fillLayer.setZPosition_(-1);
    root.setZPosition_(1);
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
    const record = { root, fillLayer, dots, host: null,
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
    record.fillLayer.setBackgroundColor_(color);
    record.fillLayer.setOpacity_(settings.fillOpacity);
    record.fillLayer.setHidden_(!settings.fill);
    // Saved low intensity values must not let the black backdrop show through
    // a full-color rim. With fill disabled retain independent outline opacity.
    record.root.setOpacity_(settings.fill ? 1 : settings.intensity);
    record.root.setBorderColor_(color);
    record.root.setBorderWidth_(settings.width);
    record.root.setShadowColor_(color);
    record.root.setShadowOpacity_(0.75 * (settings.fill ? settings.intensity : 1));
    record.root.setShadowRadius_(6);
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
    if (settings.reduceMotion || settings.ambient) return;
    const now = Date.now();
    if (now - record.lastPulse < 180) return;
    record.lastPulse = now;
    // Neither the full background nor the persistent thick border blinks off.
    numeric(record.root, "shadowRadius", 6, 13, 0.16, 1, true);
    if (settings.orbit) spin(record, false);
  }
  function setGeometry(record, g) {
    // Underpaint the entire outline with the same curve. The existing native
    // activity content remains between these two decorative layers.
    const grow = settings.growth;
    const width = g.width + grow * 2, height = g.height + grow * 2;
    const frame = [g.x - grow, g.y - grow, width, height];
    for (const layer of [record.fillLayer, record.root]) {
      layer.setFrame_(frame);
      layer.setCornerRadius_(g.radius + grow);
    }
    if (settings.orbit) {
      const inset = Math.max(1, settings.width / 2);
      const path = Bezier.bezierPathWithRoundedRect_cornerRadius_(
        [inset, inset, width - inset * 2, height - inset * 2], Math.max(0, g.radius + grow - inset));
      record.dots.setFrame_([0, 0, width, height]);
      record.dots.setPath_(path.CGPath());
    }
    record.geometry = g;
  }
  function update(host) {
    // A superclass can report an instance of the excluded class. Fail closed
    // before requesting geometry or adding even a standalone layer to it.
    if (excluded.some(type => host.isKindOfClass_(type))) return;
    let record = findRecord(host);
    const g = geometry(host);
    if (!g) { if (record) detach(record); return; }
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
    const mounting = !record;
    if (mounting) {
      record = records.find(item => !item.host);
      if (!record && records.length < MAX_SURFACES) record = makeRecord();
      if (!record) {
        if (!warnedLimit) log("Eagle Island: límite de ocho superficies alcanzado.");
        warnedLimit = true; return;
      }
      record.host = host;
      record.lastPulse = -Infinity;
    }
    const moved = changed(record.geometry, g), restyled = record.revision !== revision;
    if (!moved && !restyled) return;
    transaction(() => {
      if (restyled) applyStyle(record);
      setGeometry(record, g);
      if (mounting) {
        // Neither layer has a UIView delegate. Never change the number or
        // ordering of subviews used by iOS to identify native activity content.
        const surface = host.layer();
        surface.insertSublayer_atIndex_(record.fillLayer, 0);
        surface.addSublayer_(record.root);
      } else if (moved) {
        pulse(record);
      }
    });
  }
  function refresh() {
    prune();
    for (const name of hookedNames) for (const host of views(name)) update(host);
  }
  // The native callbacks only forward the original method and queue work.
  // Multiple layout events share a single task. Its identity invalidates
  // delayed work across disable, preference changes, failure and re-enable.
  function observe(self, orig) {
    const result = orig();
    if (!rendering || !enabled || faulted || busy) return result;
    if (pending) {
      if (pending.hosts.length < MAX_PENDING) pending.hosts.push(self);
      else pending.rescan = true;
      return result;
    }
    const batch = { hosts: [self], rescan: false };
    pending = batch;
    after(0.02, () => {
      if (pending !== batch || !rendering || !enabled || faulted) return;
      pending = null;
      safely(() => {
        if (batch.rescan) { refresh(); return; }
        prune();
        const seen = [];
        for (const host of batch.hosts) {
          if (seen.some(other => other.isEqual_(host))) continue;
          seen.push(host);
          update(host);
        }
      });
    });
    return result;
  }
  function configure() {
    pending = null;
    if (!enabled || pref("enableTheme") !== true) {
      if (rendering) stop();
      return;
    }
    if (!initialize()) {
      log("Eagle Island 0.2.2: sin superficie compatible. Se conserva la isla de iOS.");
      return;
    }
    readSettings();
    rendering = true;
    refresh();
    if (!records.some(r => r.host)) log("Eagle Island 0.2.2: en espera de una superficie compatible.");
  }
  onPrefs(() => safely(configure));
  onSwitch(on => {
    enabled = !!on;
    if (!enabled) { stop(); return; }
    faulted = false;
    safely(configure);
  });
  safely(configure);
})();
