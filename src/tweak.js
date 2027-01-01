// SPDX-License-Identifier: MIT
// Eagle Island 0.1.0 — original UI code for jinsb's documented script API.
// Geometry changes are the activity signal; there is no audio or app classifier.
(() => {
  "use strict";

  const ID = "com.leonardobaptiste.eagleisland";
  const MAX_OVERLAYS = 4;
  const NAMES = [
    "SBSystemApertureContainerView", "_SBSystemApertureContainerView",
    "SBSystemApertureBackgroundView", "_SBSystemApertureBackgroundView"
  ];
  const UIKitView = cls("UIView");
  const Color = cls("UIColor");
  const Shape = cls("CAShapeLayer");
  const Bezier = cls("UIBezierPath");
  const Animation = cls("CABasicAnimation");
  const Timing = cls("CAMediaTimingFunction");
  const Transaction = cls("CATransaction");
  const ApertureWindow = cls("SBSystemApertureWindow");
  const classNames = NAMES.filter(name => !!cls(name));
  if (!UIKitView || !Color || !Shape || !Bezier || !Animation || !Timing ||
      !Transaction || !ApertureWindow || !classNames.length) {
    log("Eagle Island: no se encontró un contenedor compatible; no se aplicó el efecto.");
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
  const easing = Timing.functionWithName_("easeInEaseOut");
  const records = [];
  const hookedNames = [];
  let enabled = true;
  let busy = false;
  let faulted = false;
  let revision = 0;
  let warnedLimit = false;
  let settings;

  function number(key, fallback, low, high) {
    const raw = pref(key);
    const n = raw === null || raw === undefined ? fallback : Number(raw);
    return Math.max(low, Math.min(high, Number.isFinite(n) ? n : fallback));
  }

  function readSettings() {
    settings = {
      color: colors[pref("color")] || colors.Cian,
      orbit: pref("style") === "Órbita",
      intensity: number("intensity", 75, 10, 100) / 100,
      width: number("width", 2, 1, 4),
      duration: number("duration", 2.4, 0.8, 5),
      ambient: !!pref("ambient"),
      reduceMotion: !!pref("reduceMotion")
    };
    revision++;
  }

  function transaction(fn) {
    Transaction.begin();
    try {
      Transaction.setDisableActions_(true);
      fn();
    } finally {
      Transaction.commit();
    }
  }

  function clearAnimations(record) {
    // These are owned layers: removing their animations cannot remove iOS animations.
    record.root.removeAllAnimations();
    record.outline.removeAllAnimations();
    record.dots.removeAllAnimations();
  }

  function detach(record) {
    try {
      clearAnimations(record);
    } finally {
      try {
        record.overlay.removeFromSuperview();
      } finally {
        record.host = null;
        record.geometry = null;
        record.revision = -1;
      }
    }
  }

  function stop() {
    for (const record of records) {
      try { detach(record); } catch (error) { log("Eagle Island: limpieza:", String(error)); }
    }
  }

  function safely(fn) {
    if (busy || faulted) return;
    busy = true;
    try {
      fn();
    } catch (error) {
      faulted = true;
      stop();
      log("Eagle Island pausado:", String(error));
    } finally {
      busy = false;
    }
  }

  function makeRecord() {
    // Reused across disable/enable and host replacement. whenGone retains its target,
    // so the pool is bounded rather than registering a fresh view on every layout.
    const overlay = UIKitView.alloc().initWithFrame_([0, 0, 0, 0]);
    overlay.setUserInteractionEnabled_(false);
    overlay.setAccessibilityElementsHidden_(true);
    overlay.setAccessibilityIdentifier_(ID);
    overlay.setBackgroundColor_(clear);
    overlay.setAutoresizingMask_(18); // UIView flexible width (2) + height (16).
    const root = overlay.layer();
    root.setName_(ID + ".root");
    const outline = Shape.layer();
    const dots = Shape.layer();
    for (const layer of [outline, dots]) {
      layer.setName_(ID + (layer === outline ? ".outline" : ".dots"));
      layer.setFillColor_(clear.CGColor());
      layer.setContentsScale_(Number(device.scale) || 3);
      layer.setLineCap_("round");
      root.addSublayer_(layer);
    }
    outline.setShadowOffset_([0, 0]);
    dots.setLineDashPattern_([1.5, 6]);
    whenGone(overlay, "removeFromSuperview", 0);
    const record = { overlay, root, outline, dots, host: null, geometry: null,
      revision: -1, lastPulse: -Infinity };
    records.push(record);
    return record;
  }

  function prune() {
    for (const record of records) {
      if (record.host && !record.host.window()) detach(record);
    }
  }

  function findRecord(host) {
    // Native objects get a fresh JS proxy on every return. JS identity is unsuitable.
    return records.find(record => record.host && record.host.isEqual_(host));
  }

  function geometry(host) {
    const window = host.window();
    if (!window || !window.isKindOfClass_(ApertureWindow)) return null;
    const b = host.bounds();
    if (!Array.isArray(b) || b.length !== 4 || !b.every(Number.isFinite)) return null;
    const [x, y, width, height] = b;
    // Admit an island-sized surface, never a full-screen controller or window.
    const maxWidth = Math.max(Number(device.width) || 440, Number(device.height) || 956);
    if (width < 56 || width > maxWidth || height < 18 || height > 360 ||
        width < height * 0.8) return null;
    const nativeRadius = Number(host.layer().cornerRadius());
    const radius = nativeRadius > 0 && Number.isFinite(nativeRadius)
      ? Math.min(nativeRadius, width / 2, height / 2)
      : Math.min(width / 2, height / 2, height > 64 ? 42 : height / 2);
    return { x, y, width, height, radius };
  }

  function changed(a, b) {
    return !a || ["x", "y", "width", "height", "radius"].some(key => Math.abs(a[key] - b[key]) > 0.25);
  }

  function numeric(layer, key, from, to, duration, repeat, reverse) {
    const animation = Animation.animationWithKeyPath_(key);
    animation.setFromValue_(from);
    animation.setToValue_(to);
    animation.setDuration_(duration);
    animation.setRepeatCount_(repeat);
    animation.setAutoreverses_(!!reverse);
    animation.setTimingFunction_(easing);
    layer.addAnimation_forKey_(animation, ID + "." + key);
  }

  function applyStyle(record) {
    clearAnimations(record);
    const color = settings.color.CGColor();
    record.root.setOpacity_(settings.intensity);
    record.outline.setStrokeColor_(color);
    record.outline.setLineWidth_(settings.width);
    record.outline.setOpacity_(settings.orbit ? 0.32 : 0.85);
    record.outline.setShadowColor_(color);
    record.outline.setShadowRadius_(8);
    record.outline.setShadowOpacity_(0.8);
    record.dots.setStrokeColor_(color);
    record.dots.setLineWidth_(Math.max(1, settings.width * 0.85));
    record.dots.setHidden_(!settings.orbit);
    record.dots.setLineDashPhase_(0);
    record.revision = revision;
    if (settings.ambient && !settings.reduceMotion) {
      numeric(record.root, "opacity", settings.intensity * 0.58, settings.intensity,
        settings.duration / 2, 1000000, true);
      if (settings.orbit) spin(record, true);
    }
  }

  function spin(record, continuous) {
    const animation = Animation.animationWithKeyPath_("lineDashPhase");
    animation.setFromValue_(0);
    animation.setToValue_(-7.5);
    animation.setDuration_(settings.duration / 4);
    animation.setRepeatCount_(continuous ? 1000000 : 4);
    animation.setTimingFunction_(Timing.functionWithName_("linear"));
    record.dots.addAnimation_forKey_(animation, ID + ".orbit");
  }

  function pulse(record) {
    if (settings.reduceMotion) return;
    const now = Date.now();
    if (now - record.lastPulse < 250) return;
    record.lastPulse = now;
    numeric(record.outline, "opacity", settings.orbit ? 0.32 : 0.58, 1,
      Math.max(0.12, settings.duration / 10), 1, true);
    numeric(record.outline, "shadowRadius", 8, 14,
      Math.max(0.12, settings.duration / 10), 1, true);
    if (settings.orbit && !settings.ambient) spin(record, false);
  }

  function nativeTiming(host) {
    const layer = host.layer();
    const keys = (layer.animationKeys() || []).slice(0, 8);
    for (const key of keys) {
      const animation = layer.animationForKey_(key);
      if (!animation || !animation.respondsToSelector_("keyPath")) continue;
      const path = String(animation.keyPath());
      if (path !== "bounds" && path !== "bounds.size" && path !== "cornerRadius") continue;
      const duration = Number(animation.duration());
      if (Number.isFinite(duration) && duration >= 0.08 && duration <= 1.5) {
        return { duration, easing: animation.timingFunction() || easing };
      }
    }
    return { duration: 0.28, easing };
  }

  function setGeometry(record, g, animate) {
    const previous = record.geometry;
    const oldPaths = animate ? [record.outline, record.dots].map(layer => {
      const presentation = layer.presentationLayer();
      return (presentation || layer).valueForKey_("path");
    }) : [];
    const padding = 3 + settings.width / 2;
    const path = Bezier.bezierPathWithRoundedRect_cornerRadius_(
      [padding, padding, g.width - padding * 2, g.height - padding * 2],
      Math.max(0, g.radius - padding));
    record.overlay.setFrame_([g.x, g.y, g.width, g.height]);
    for (const layer of [record.outline, record.dots]) {
      layer.setFrame_([0, 0, g.width, g.height]);
      layer.setPath_(path.CGPath());
    }
    if (previous && animate) {
      const timing = nativeTiming(record.host);
      [record.outline, record.dots].forEach((layer, index) => {
        if (!oldPaths[index]) return;
        const morph = Animation.animationWithKeyPath_("path");
        // KVC returns the CGPath as a native object. Do NOT pass the numeric
        // CGPath() pointer as fromValue/toValue: that would become NSNumber.
        morph.setFromValue_(oldPaths[index]);
        morph.setToValue_(layer.valueForKey_("path"));
        morph.setDuration_(timing.duration);
        morph.setTimingFunction_(timing.easing);
        layer.addAnimation_forKey_(morph, ID + ".shape");
      });
    }
    record.geometry = g;
  }

  function update(host) {
    if (!enabled) return;
    let record = findRecord(host);
    const g = geometry(host);
    if (!g) {
      if (record) detach(record);
      return;
    }
    // Container and background classes can coexist in the same branch. A valid
    // ancestor owns the contour; an invalid/full-screen ancestor is never admitted.
    // This allows background fallback without drawing nested duplicate halos.
    for (const other of records) {
      if (other === record || !other.host) continue;
      if (host.isDescendantOfView_(other.host)) {
        if (record) detach(record);
        return;
      }
      if (other.host.isDescendantOfView_(host)) detach(other);
    }
    if (!record) {
      prune();
      record = records.find(item => !item.host);
      if (!record && records.length < MAX_OVERLAYS) record = makeRecord();
      if (!record) {
        if (!warnedLimit) log("Eagle Island: límite de cuatro superficies alcanzado.");
        warnedLimit = true;
        return;
      }
      record.host = host;
      host.addSubview_(record.overlay);
    }
    const geometryChanged = changed(record.geometry, g);
    const styleChanged = record.revision !== revision;
    if (!geometryChanged && !styleChanged) return;
    const hadGeometry = !!record.geometry;
    transaction(() => {
      if (styleChanged) applyStyle(record);
      setGeometry(record, g, hadGeometry && geometryChanged && !settings.reduceMotion);
      if (geometryChanged) pulse(record);
    });
  }

  function refresh() {
    prune();
    // Only known island classes are searched, at startup/settings/reenable.
    // Later instances are handled by didMoveToWindow/layoutSubviews; no frame polling.
    for (const name of hookedNames) {
      for (const host of views(name)) update(host);
    }
  }

  readSettings();
  for (const name of classNames) {
    const layoutOK = hook(name, "layoutSubviews", (self, orig) => {
      const result = orig();
      safely(() => update(self));
      return result;
    });
    if (!layoutOK) continue;
    hookedNames.push(name);
    hook(name, "didMoveToWindow", (self, orig) => {
      const result = orig();
      safely(() => update(self));
      return result;
    });
  }
  if (!hookedNames.length) {
    log("Eagle Island: el layout de la isla no está disponible; no se aplicó el efecto.");
    return;
  }
  onPrefs(() => safely(() => { readSettings(); refresh(); }));
  onSwitch(on => {
    enabled = !!on;
    if (!enabled) { stop(); return; }
    faulted = false;
    safely(() => { readSettings(); refresh(); });
  });
  safely(refresh);
  if (!faulted) log("Eagle Island experimental:",
    records.some(record => !!record.host) ? "superficie preparada" : "en espera de una superficie compatible",
    hookedNames, "· validación física pendiente.");
})();
