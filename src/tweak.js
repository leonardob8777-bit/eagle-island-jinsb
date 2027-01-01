// SPDX-License-Identifier: MIT
// Eagle Island 0.2.4 — decorative Core Animation layers only.
// The native single-content container must never acquire a second UIView.
(() => {
  "use strict";
  const ID = "com.leonardobaptiste.eagleisland";
  const MAX_SURFACES = 8, MAX_PENDING = 16;
  const SCALE = Math.max(1, Math.min(4, Number(device.scale) || 3));
  // One bounded series per moving surface. Never poll an idle island.
  const TRACK_SAMPLES = 30, TAIL_DELAYS = [0.04, 0.055, 0.075, 0.10, 0.15, 0.24];
  const COMPACT_STOPS = [0, 0.048, 0.103, 0.167, 0.239, 0.316, 0.407, 0.501, 0.595, 0.69];
  const EXPANDED_STOPS = [0, 0.055, 0.115, 0.18, 0.25, 0.33, 0.43, 0.54, 0.64, 0.73];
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
  let ink, Gradient, stops, shades;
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
    const style = pref("style");
    const eagle = style === "Eagle";
    if (eagle && !ink) prepareEagle();
    settings = {
      eagle,
      color: colors[pref("color")] || colors.Cian,
      orbit: style === "Órbita",
      fill: eagle || pref("fill") !== false,
      innerActive: eagle || pref("innerActive") !== false,
      fillOpacity: eagle ? 1 : number("fillOpacity", 100, 25, 100) / 100,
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
  function ownLayers(record) {
    return [record.fillLayer, record.root, record.dots, record.gradient, record.shade, record.light].filter(Boolean);
  }
  function clearAnimations(record) {
    for (const layer of ownLayers(record)) layer.removeAllAnimations();
  }
  function detach(record) {
    record.ticket = null;
    record.observed = null;
    record.tracking = false;
    record.probes = 0;
    record.missing = 0;
    let failure;
    for (const layer of ownLayers(record)) {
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
    layer.setContentsScale_(SCALE);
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
    dots.setContentsScale_(SCALE);
    dots.setLineCap_("round");
    dots.setLineDashPattern_([2, 10]);
    root.addSublayer_(dots);
    const record = { root, fillLayer, dots, host: null,
      geometry: null, revision: -1, lastPulse: -Infinity, ticket: null,
      tracking: false, observed: null, probes: 0, missing: 0 };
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
    return shape(host.bounds(), Number(host.layer().cornerRadius()));
  }
  function shape(b, rawRadius) {
    if (!Array.isArray(b) || b.length !== 4 || !b.every(Number.isFinite)) return null;
    const [x, y, width, height] = b;
    const maxWidth = Math.max(Number(device.width) || 440, Number(device.height) || 956);
    // Include small circular recording/secondary activities; exclude full screens.
    if (width < 18 || height < 18 || width > maxWidth || height > 360 || width < height * 0.6) return null;
    const radius = rawRadius > 0 && Number.isFinite(rawRadius)
      ? Math.min(rawRadius, width / 2, height / 2)
      : Math.min(width / 2, height / 2, height > 64 ? 42 : height / 2);
    // This is a size heuristic, not an application or audio classifier.
    const activity = width < 80 || width > 140 || height > 48;
    const pill = Math.abs(radius - Math.min(width, height) / 2) <= 0.5 / SCALE;
    return { x, y, width, height, radius, rawRadius, activity, pill };
  }
  function changed(a, b) {
    return !a || a.activity !== b.activity || a.pill !== b.pill
      || (a.height !== b.height && Math.min(a.height, b.height) < 100 && Math.max(a.height, b.height) > 48)
      || ["x", "y", "width", "height", "radius"]
      .some(key => Math.abs(a[key] - b[key]) > 0.5 / SCALE);
  }
  // Presentation bounds are in the local coordinates of the host. Copy
  // geometry only. A presentation layer is a snapshot, never a paint target.
  function presentedShape(host) {
    const visible = host.layer().presentationLayer();
    if (!visible) return null;
    const radius = Number(visible.cornerRadius());
    return Number.isFinite(radius) ? shape(visible.bounds(), radius) : null;
  }
  function diverges(a, b) {
    return ["x", "y", "width", "height", "rawRadius"].some(k => Math.abs(a[k] - b[k]) > 0.5);
  }
  function scheduleCheck(record) {
    if (record.ticket || record.probes >= TRACK_SAMPLES + TAIL_DELAYS.length) return;
    const ticket = {};
    record.ticket = ticket;
    const n = record.probes++;
    after(n < TRACK_SAMPLES ? 1 / 45 : TAIL_DELAYS[n - TRACK_SAMPLES], () => {
      if (record.ticket !== ticket || !record.host || !enabled || !rendering || faulted) return;
      record.ticket = null;
      safely(() => {
        // This is an already-admitted surface. Native layout events handle
        // discovery and hierarchy changes, not each animation sample.
        const host = record.host;
        const target = geometry(host);
        if (target) paint(record, host, target, false, true);
        else detach(record);
      });
    });
  }
  function follow(record, host, target, fromCheck) {
    const visible = presentedShape(host);
    const jump = record.observed && diverges(record.observed, target);
    record.observed = target;
    if (!fromCheck && (jump || !record.ticket)) record.probes = 0;
    if (jump || visible) record.missing = 0;
    if (visible && diverges(visible, target)) {
      record.tracking = true;
      return visible;
    }
    if (!visible && record.geometry && (jump || record.tracking) &&
        record.missing < 2 && record.probes < TRACK_SAMPLES + TAIL_DELAYS.length) {
      // iOS can briefly omit the presentation tree. During two samples
      // retain an interior footprint that fits both sizes, never a blank.
      record.missing++;
      record.tracking = true;
      const last = record.geometry;
      if (last.width <= target.width && last.height <= target.height) {
        // Do not change the radius of an expanding island on a dropped sample.
        return shape([target.x, target.y, last.width, last.height], last.radius);
      }
      if (target.width <= last.width && target.height <= last.height) return target;
      const width = Math.min(last.width, target.width);
      const height = Math.min(last.height, target.height);
      return shape([target.x, target.y, width, height], Math.max(last.radius, target.radius)) || target;
    }
    record.tracking = false;
    record.ticket = null;
    record.probes = 0;
    record.missing = 0;
    return target;
  }
  function numeric(layer, key, from, to, duration, repeat, reverse) {
    const animation = Animation.animationWithKeyPath_(key);
    animation.setFromValue_(from); animation.setToValue_(to);
    animation.setDuration_(duration); animation.setRepeatCount_(repeat);
    animation.setAutoreverses_(!!reverse);
    animation.setTimingFunction_(Timing.functionWithName_(reverse || key === "opacity" || settings.eagle ? "easeInEaseOut" : "linear"));
    layer.addAnimation_forKey_(animation, ID + "." + key);
  }
  function spin(record, continuous) {
    numeric(record.dots, "lineDashPhase", 0, -12, settings.duration / 4,
      continuous ? 1000000 : 4, false);
  }
  // A gradient's colors must be native CGColor objects. The numeric pointer
  // returned by a raw CGColor getter is NOT an object inside a JS array.
  // Read back the typed layer property through KVC, using an unattached layer.
  function prepareEagle() {
    const Color = cls("UIColor");
    ink = Color.colorWithRed_green_blue_alpha_(0, 0, 0, 1);
    try {
      Gradient = cls("CAGradientLayer");
      const Value = cls("NSValue");
      if (Gradient && Value) {
        const swatch = Layer.layer();
        function nativeColor(v, alpha) {
          const color = Color.colorWithRed_green_blue_alpha_(v, v, v, alpha);
          swatch.setBackgroundColor_(color.CGColor());
          return swatch.valueForKey_("backgroundColor");
        }
        const palette = [1, 0.935, 0.75, 0.525, 0.325, 0.19, 0.105, 0.05, 0.015, 0]
          .map(v => nativeColor(v, 1));
        const shade = [0, 0.1, 0.48, 0.79, 0.89, 0.94].map(alpha => nativeColor(0, alpha));
        if (palette.concat(shade).every(stop => stop && typeof stop === "object" && !stop.isKindOfClass_(Value))) {
          stops = palette;
          shades = shade;
        }
      }
    } catch (_) { stops = null; }
    if (!stops) log("Eagle Island: degradado no disponible, se usará el fondo negro con luz difusa.");
  }
  function addEagle(record) {
    if (stops) {
      const gradient = Gradient.layer();
      gradient.setName_(ID + ".gradient");
      gradient.setContentsScale_(SCALE);
      gradient.setColors_(stops);
      gradient.setStartPoint_([-0.03, 0.33]);
      gradient.setEndPoint_([1, 0.54]);
      record.fillLayer.addSublayer_(gradient);
      record.gradient = gradient;
      // Keep the expanded player's elapsed time legible on the bright side.
      // This shading stays below all of the native artwork and labels.
      const shade = Gradient.layer();
      shade.setName_(ID + ".shade");
      shade.setContentsScale_(SCALE);
      shade.setColors_(shades);
      shade.setLocations_([0, 0.28, 0.43, 0.54, 0.68, 1]);
      shade.setStartPoint_([0.5, 0]);
      shade.setEndPoint_([0.5, 1]);
      record.fillLayer.addSublayer_(shade);
      record.shade = shade;
    }
    // Only the blurred white shadow enters the clipped background. The
    // emitting shape itself sits below the bottom edge, away from controls.
    const light = Layer.layer();
    light.setName_(ID + ".light");
    light.setContentsScale_(SCALE);
    light.setBackgroundColor_(colors.Blanco.CGColor());
    light.setShadowColor_(colors.Blanco.CGColor());
    light.setShadowOpacity_(0.54);
    record.fillLayer.addSublayer_(light);
    record.light = light;
  }
  function layoutEagle(record, width, height, enter) {
    // Finish in pure black before reaching the native audio waveform.
    if (record.gradient) {
      record.gradient.setFrame_([0, 0, width, height]);
      record.shade.setFrame_([0, 0, width, height]);
      // Blend the two finishes continuously, including a gesture that
      // reverses in the middle. No hard switch as height crosses 64pt.
      const t = Math.max(0, Math.min(1, (height - 48) / 52));
      const blend = t * t * (3 - 2 * t);
      if (record.blend !== blend) {
        record.shade.setHidden_(blend === 0);
        record.shade.setOpacity_(blend);
        record.gradient.setLocations_(blend === 0 ? COMPACT_STOPS : blend === 1 ? EXPANDED_STOPS :
          COMPACT_STOPS.map((v, i) => v + (EXPANDED_STOPS[i] - v) * blend));
        record.blend = blend;
      }
    }
    const r = Math.min(66, width * 0.18, height * 0.42);
    record.light.setFrame_([width * 0.11, height + 1, width * 0.34, 2 * r]);
    record.light.setCornerRadius_(Math.min(width * 0.17, r));
    record.light.setShadowOffset_([-0.025 * width, -0.15 * r]);
    record.light.setShadowRadius_(r);
    if (enter && !settings.reduceMotion) {
      if (record.gradient) numeric(record.gradient, "opacity", 0.85, 1, 0.32, 0, false);
      numeric(record.light, "shadowRadius", 0.45 * r, r, 0.32, 0, false);
    }
  }
  function applyStyle(record, inside) {
    clearAnimations(record);
    if (settings.eagle && !record.light) addEagle(record);
    if (record.gradient) record.gradient.setHidden_(!settings.eagle);
    if (record.shade && !settings.eagle) record.shade.setHidden_(true);
    if (record.light) record.light.setHidden_(!settings.eagle);
    record.eagle = settings.eagle;
    record.inside = inside;
    record.blend = null;
    const color = (settings.eagle ? ink : settings.color).CGColor();
    // Fill is kept below native subviews and never fades with the decorative pulse.
    record.fillLayer.setBackgroundColor_(color);
    record.fillLayer.setOpacity_(settings.fillOpacity);
    record.fillLayer.setHidden_(!settings.fill);
    // Saved low intensity values must not let the black backdrop show through
    // a full-color rim. With fill disabled retain independent outline opacity.
    record.root.setOpacity_(settings.fill ? 1 : settings.intensity);
    record.root.setMasksToBounds_(inside);
    record.root.setBorderColor_(color);
    record.root.setBorderWidth_(settings.eagle ? 0 : inside ? 2 : settings.width);
    record.root.setShadowColor_(color);
    record.root.setShadowOpacity_(settings.eagle || inside ? 0 : 0.75 * (settings.fill ? settings.intensity : 1));
    record.root.setShadowRadius_(6);
    record.dots.setLineWidth_(inside ? 2 : Math.max(2, settings.width * 0.4));
    // White dots remain legible on every filled palette, including cyan/green.
    record.dots.setStrokeColor_(colors.Blanco.CGColor());
    record.dots.setHidden_(!settings.orbit);
    record.dots.setLineDashPhase_(0);
    record.revision = revision;
    if (!settings.eagle && settings.ambient && !settings.reduceMotion) {
      if (!inside) numeric(record.root, "shadowRadius", 6, 12, settings.duration / 2, 1000000, true);
      if (settings.orbit) spin(record, true);
    }
  }
  function pulse(record, inside) {
    if (settings.eagle || settings.reduceMotion || settings.ambient) return;
    const now = Date.now();
    if (now - record.lastPulse < 180) return;
    record.lastPulse = now;
    // Neither the full background nor the persistent thick border blinks off.
    if (!inside) numeric(record.root, "shadowRadius", 6, 13, 0.16, 1, true);
    if (settings.orbit) spin(record, false);
  }
  function setGeometry(record, g, inside, enter) {
    // Underpaint the entire outline with the same curve. The existing native
    // activity content remains between these two decorative layers.
    const grow = inside ? 0 : settings.growth;
    const width = g.width + grow * 2, height = g.height + grow * 2;
    const frame = [g.x - grow, g.y - grow, width, height];
    // Use a true semicircle near the maximum radius, including on fractional
    // sizes. A fully rounded continuous corner can leave ticks at each pole.
    const curve = g.pill ? "circular" : "continuous";
    for (const layer of [record.fillLayer, record.root]) {
      if (record.curve !== curve && layer.respondsToSelector_("setCornerCurve:")) layer.setCornerCurve_(curve);
      layer.setFrame_(frame);
      layer.setCornerRadius_(g.radius + grow);
    }
    record.curve = curve;
    if (settings.eagle) layoutEagle(record, width, height, enter);
    if (settings.orbit) {
      // CALayer draws the 2pt border above its children. Clear it by
      // half the dash width plus 1.5 physical pixels for antialiasing.
      const inset = inside ? 3 + 1.5 / SCALE : Math.max(1, settings.width / 2);
      const path = Bezier.bezierPathWithRoundedRect_cornerRadius_(
        [inset, inset, width - inset * 2, height - inset * 2], Math.max(0, g.radius + grow - inset));
      record.dots.setFrame_([0, 0, width, height]);
      record.dots.setPath_(path.CGPath());
    }
    record.geometry = g;
  }
  function paint(record, host, target, mounting, fromCheck) {
    const wasTracking = record.tracking;
    const g = follow(record, host, target, fromCheck);
    const inside = settings.fill && settings.innerActive && (record.tracking || g.activity);
    const restyled = record.revision !== revision || record.inside !== inside;
    const moved = changed(record.geometry, g);
    const settled = wasTracking && !record.tracking;
    if (mounting || moved || restyled || settled) {
      transaction(() => {
        const enter = mounting || !record.eagle;
        if (restyled) applyStyle(record, inside);
        setGeometry(record, g, inside, enter);
        if (mounting) {
          const surface = host.layer();
          surface.insertSublayer_atIndex_(record.fillLayer, 0);
          surface.addSublayer_(record.root);
        } else if (!record.tracking && (moved || settled)) {
          pulse(record, inside);
        }
      });
    }
    if (record.tracking) scheduleCheck(record);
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
    paint(record, host, g, mounting, false);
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
      log("Eagle Island 0.2.4: sin superficie compatible. Se conserva la isla de iOS.");
      return;
    }
    readSettings();
    rendering = true;
    refresh();
    if (!records.some(r => r.host)) log("Eagle Island 0.2.4: en espera de una superficie compatible.");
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
