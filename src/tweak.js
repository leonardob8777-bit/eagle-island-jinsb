// SPDX-License-Identifier: MIT
// Eagle Island 0.2.5 — decorative Core Animation layers only.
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
  let ink, Gradient, stops, shades, lights;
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
    record.sync = null;
    record.provisional = false;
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
    // Origin-anchored children inherit the host's movement. Matching its
    // bounds animation never requires a separate position animation.
    layer.setAnchorPoint_([0, 0]);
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
    const tolerance = settings.eagle ? 0.5 / SCALE : 0.5;
    return ["x", "y", "width", "height", "rawRadius"].some(k => Math.abs(a[k] - b[k]) > tolerance);
  }
  function scheduleCheck(record) {
    if (record.ticket || record.probes >= TRACK_SAMPLES + TAIL_DELAYS.length) return;
    const ticket = {};
    record.ticket = ticket;
    const n = record.probes++;
    const step = record.sync && !record.provisional ? 1 / 30 : settings.eagle ? 1 / 90 : 1 / 45;
    after(n < TRACK_SAMPLES ? step : TAIL_DELAYS[n - TRACK_SAMPLES], () => {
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
    // A spring may cross its endpoint before it finishes. Keep the copies
    // until the clock is gone, bounded by the same sampling budget.
    const finishing = record.sync && record.probes < TRACK_SAMPLES + TAIL_DELAYS.length;
    if (visible && (finishing || diverges(visible, target))) {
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
        const glow = [0.19, 0.12, 0.048, 0.014, 0].map(alpha => nativeColor(1, alpha));
        if (palette.concat(shade, glow).every(stop => stop && typeof stop === "object" && !stop.isKindOfClass_(Value))) {
          stops = palette;
          shades = shade;
          lights = glow;
        }
      }
    } catch (_) { stops = null; }
    if (!stops) log("Eagle Island: degradado no disponible, se usará el fondo negro con luz difusa.");
  }
  function addEagle(record) {
    if (stops) {
      const gradient = Gradient.layer();
      gradient.setName_(ID + ".gradient");
      gradient.setAnchorPoint_([0, 0]);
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
      shade.setAnchorPoint_([0, 0]);
      shade.setContentsScale_(SCALE);
      shade.setColors_(shades);
      shade.setLocations_([0, 0.28, 0.43, 0.54, 0.68, 1]);
      shade.setStartPoint_([0.5, 0]);
      shade.setEndPoint_([0.5, 1]);
      record.fillLayer.addSublayer_(shade);
      record.shade = shade;
      // Relative coordinates keep the highlight within the same clip as
      // the two gradients, including while a close reverses direction.
      const glow = Gradient.layer();
      glow.setName_(ID + ".light");
      glow.setAnchorPoint_([0, 0]);
      glow.setContentsScale_(SCALE);
      glow.setType_("radial");
      glow.setStartPoint_([0.25, 1.05]);
      glow.setEndPoint_([0.59, 1.36]);
      glow.setColors_(lights);
      glow.setLocations_([0, 0.2, 0.5, 0.76, 1]);
      record.fillLayer.addSublayer_(glow);
      record.light = glow;
      return;
    }
    // Fallback when native gradient stops aren't available.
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
  function shadeForHeight(height) {
    const t = Math.max(0, Math.min(1, (height - 48) / 52));
    return t * t * (3 - 2 * t);
  }
  function setTone(record, blend) {
    if (record.blend === blend) return;
    record.shade.setHidden_(blend === 0);
    record.shade.setOpacity_(blend);
    record.gradient.setLocations_(blend === 0 ? COMPACT_STOPS : blend === 1 ? EXPANDED_STOPS :
      COMPACT_STOPS.map((v, i) => v + (EXPANDED_STOPS[i] - v) * blend));
    record.blend = blend;
  }
  function layoutEagle(record, width, height, enter, visibleHeight) {
    if (record.gradient) {
      const frame = [0, 0, width, height];
      record.gradient.setFrame_(frame);
      record.shade.setFrame_(frame);
      record.light.setFrame_(frame);
      setTone(record, shadeForHeight(visibleHeight ?? height));
      if (enter && !settings.reduceMotion) {
        numeric(record.gradient, "opacity", 0.85, 1, 0.32, 0, false);
        numeric(record.light, "opacity", 0.45, 1, 0.32, 0, false);
      }
      return;
    }
    const r = Math.min(66, width * 0.18, height * 0.42);
    record.light.setFrame_([width * 0.11, height + 1, width * 0.34, 2 * r]);
    record.light.setCornerRadius_(Math.min(width * 0.17, r));
    record.light.setShadowOffset_([-0.025 * width, -0.15 * r]);
    record.light.setShadowRadius_(r);
    if (enter && !settings.reduceMotion) numeric(record.light, "shadowRadius", 0.45 * r, r, 0.32, 0, false);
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
  function setGeometry(record, g, inside, enter, sync) {
    // Underpaint the entire outline with the same curve. The existing native
    // activity content remains between these two decorative layers.
    const grow = inside ? 0 : settings.growth;
    const width = g.width + grow * 2 + (sync?.extraWidth || 0);
    const height = g.height + grow * 2 + (sync?.extraHeight || 0);
    const frame = [g.x - grow, g.y - grow, width, height];
    // Use a true semicircle near the maximum radius, including on fractional
    // sizes. A fully rounded continuous corner can leave ticks at each pole.
    const curve = sync?.curve || (g.pill ? "circular" : "continuous");
    for (const layer of [record.fillLayer, record.root]) {
      if (record.curve !== curve && layer.respondsToSelector_("setCornerCurve:")) layer.setCornerCurve_(curve);
      layer.setFrame_(frame);
      // The synchronized base value must match even for additive animations.
      const radius = sync ? (g.rawRadius > 0 ? g.rawRadius : 42) : g.radius;
      layer.setCornerRadius_(radius + grow);
    }
    record.curve = curve;
    if (settings.eagle) layoutEagle(record, width, height, enter, sync?.visibleHeight);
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
  // UIKit can overlap opposite additive resizes during a reversal. Applying
  // the negative size delta first can flip the rectangle. Shift each positive
  // contribution into the base size: (base+B) + (delta(t)-B) == base+delta(t).
  // All intermediate contributions are then nonpositive on either axis.
  function rebaseSize(plan, copy, from, to) {
    if (!from?.respondsToSelector_("CGSizeValue") || !to?.respondsToSelector_("CGSizeValue")) return false;
    const delta = from.CGSizeValue(), end = to.CGSizeValue();
    if (![delta, end].every(v => Array.isArray(v) && v.length === 2 && v.every(Number.isFinite)) ||
        end.some(v => v !== 0) || Math.abs(delta[0]) > 1024 || Math.abs(delta[1]) > 360) return false;
    const dx = Math.max(0, delta[0]), dy = Math.max(0, delta[1]);
    if (!dx && !dy) return true;
    const Value = cls("NSValue");
    const first = Value.valueWithCGSize_([delta[0] - dx, delta[1] - dy]);
    const last = Value.valueWithCGSize_([dx ? -dx : 0, dy ? -dy : 0]);
    if (!first || !last) return false;
    copy.setFromValue_(first);
    copy.setToValue_(last);
    // Preserve the compensating offset until the next layout clears the
    // copies and restores the natural model size in the same transaction.
    copy.setFillMode_("both");
    copy.setRemovedOnCompletion_(false);
    if (copy.isRemovedOnCompletion()) return false;
    plan.extraWidth += dx;
    plan.extraHeight += dy;
    return true;
  }
  // A child inherits its parent's time space and transforms. A copy of the
  // original size animation therefore follows the compositor between JS
  // callbacks, even if its original start time is already in the past.
  function motionPlan(record, host, target, g, restyled) {
    if (!settings.eagle || !stops || !record.tracking ||
        g.x || g.y || target.x || target.y || !Number.isFinite(target.rawRadius)) return null;
    try {
      const surface = host.layer();
      const keys = surface.animationKeys();
      if (!Array.isArray(keys) || !keys.length || keys.length > 12) return null;
      const sources = [];
      const stamp = [target.width, target.height, target.rawRadius];
      let sizes = 0, corners = 0, provisional = false;
      const times = [];
      for (const key of keys) {
        const source = surface.animationForKey_(key);
        if (!source || !source.respondsToSelector_("keyPath")) return null;
        const path = source.keyPath();
        const radius = path === "cornerRadius";
        if (!radius && path !== "bounds" && path !== "bounds.size") {
          if (typeof path !== "string" || path.startsWith("bounds.")) return null;
          continue;
        }
        if (!source.isKindOfClass_(Animation)) return null;
        const begin = Number(source.beginTime());
        if (!Number.isFinite(begin) || begin < 0) return null;
        // A new animation may not have a timestamp until the first commit.
        // Join that commit provisionally, then recheck the actual start.
        if (begin === 0) {
          if (record.probes >= 2) return null;
          provisional = true;
        }
        const timeKey = path + "@" + begin;
        if (times.includes(timeKey)) return null;
        times.push(timeKey);
        const duration = Number(source.duration()), speed = Number(source.speed());
        const offset = Number(source.timeOffset());
        if (!(duration > 0 && duration <= 5 && speed > 0 && speed <= 10) ||
            !Number.isFinite(offset)) return null;
        stamp.push(key, path, begin, duration, speed, offset);
        if (radius) corners++; else sizes++;
        sources.push({ source, path, radius });
      }
      if (!sizes || sizes > 4 || corners > 4 || (sizes === 1 && corners > 1) ||
          (!corners && Math.abs(g.rawRadius - target.rawRadius) > 0.5 / SCALE)) return null;
      const signature = JSON.stringify(stamp);
      if (!restyled && record.sync === signature) return { signature };
      const plan = { signature, copies: [], visibleHeight: g.height, provisional, extraWidth: 0, extraHeight: 0 };
      for (const { source, radius, path } of sources) {
        const from = source.fromValue(), to = source.toValue();
        if (source.autoreverses() || source.repeatCount() || source.repeatDuration() ||
            !source.isRemovedOnCompletion() || from == null || to == null) return null;
        if (sizes > 1 && (!source.isAdditive() || (radius ?
            !Number.isFinite(from) || to !== 0 : path !== "bounds.size"))) return null;
        // animationForKey returns a read-only object. Clear delegates on
        // independent copies only. Nothing is written to the system layer.
        const copy = source.copy();
        if (!copy || copy.isEqual_(source)) return null;
        copy.setDelegate_(null);
        if (sizes > 1 && !radius && !rebaseSize(plan, copy, from, to)) return null;
        plan.copies.push({ copy, radius });
      }
      if (plan.extraWidth + target.width > 2048 || plan.extraHeight + target.height > 800) return null;
      const curve = surface.respondsToSelector_("cornerCurve") ? surface.cornerCurve() : null;
      plan.curve = curve === "continuous" || curve === "circular" ? curve : null;
      return plan;
    } catch (_) { return null; }
  }
  function attachMotion(record, plan) {
    const masks = [record.fillLayer, record.root];
    const all = masks.concat([record.gradient, record.shade, record.light]);
    for (let i = 0; i < plan.copies.length; i++) {
      const { copy, radius } = plan.copies[i];
      for (const layer of radius ? masks : all) layer.addAnimation_forKey_(copy, ID + ".sync." + i);
    }
    record.sync = plan.signature;
    record.provisional = plan.provisional;
  }
  function paint(record, host, target, mounting, fromCheck) {
    const wasTracking = record.tracking;
    const g = follow(record, host, target, fromCheck);
    const inside = settings.fill && settings.innerActive && (record.tracking || g.activity);
    const restyled = record.revision !== revision || record.inside !== inside;
    const moved = changed(record.geometry, g);
    const settled = wasTracking && !record.tracking;
    const plan = motionPlan(record, host, target, g, restyled);
    if (plan && !plan.copies) {
      // The compositor owns all moving edges. Refresh only the level of
      // shading, never overwrite its model rectangle with a sampled size.
      const blend = shadeForHeight(g.height);
      if (blend !== record.blend) transaction(() => setTone(record, blend));
      record.geometry = g;
    } else if (plan || record.sync || mounting || moved || restyled || settled) {
      transaction(() => {
        const enter = mounting || !record.eagle;
        if (restyled) applyStyle(record, inside);
        else if (record.sync || plan) clearAnimations(record);
        record.sync = null;
        record.provisional = false;
        if (plan) {
          try {
            setGeometry(record, target, true, false, plan);
            attachMotion(record, plan);
            record.geometry = g;
          } catch (_) {
            // Roll back a partial application before this transaction commits.
            clearAnimations(record);
            setGeometry(record, g, true, false);
          }
        } else {
          setGeometry(record, g, inside, enter);
        }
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
    after(settings.eagle ? 0.001 : 0.02, () => {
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
      log("Eagle Island 0.2.5: sin superficie compatible. Se conserva la isla de iOS.");
      return;
    }
    readSettings();
    rendering = true;
    refresh();
    if (!records.some(r => r.host)) log("Eagle Island 0.2.5: en espera de una superficie compatible.");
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
