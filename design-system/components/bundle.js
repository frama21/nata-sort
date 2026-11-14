/* @ds-bundle: {"format":4,"namespace":"CS","components":[{"name":"Button"},{"name":"IconButton"},{"name":"Input"},{"name":"NumberField"},{"name":"Checkbox"},{"name":"Switch"},{"name":"SegmentedControl"},{"name":"Tabs"},{"name":"Slider"},{"name":"Select"},{"name":"Menu"},{"name":"Tooltip"},{"name":"Dialog"},{"name":"Toast"},{"name":"Badge"},{"name":"Kbd"},{"name":"Progress"},{"name":"Spinner"},{"name":"Skeleton"},{"name":"SelectionMark"},{"name":"SuiteMark"},{"name":"SuiteSwitcher"},{"name":"TopBar"},{"name":"StatusBar"},{"name":"AppShell"},{"name":"Launcher"},{"name":"MediaThumbnail"},{"name":"CatalogMarks"},{"name":"FilterBar"},{"name":"MetadataPanel"},{"name":"EmptyState"},{"name":"Banner"},{"name":"ConfirmDialog"},{"name":"ShortcutHelp"},{"name":"SettingsAppearance"}]} */
(function () {
  var LOGOS = {"rona":{"mark":"<svg viewBox=\"0 0 256 256\" aria-hidden=\"true\" focusable=\"false\"><path class=\"frame\" d=\"M57.22 88.45H92.61A74.94 74.94 0 0 0 167.55 163.39V198.78A31.22 31.22 0 0 1 136.33 230H57.22A31.22 31.22 0 0 1 26 198.78V119.67A31.22 31.22 0 0 1 57.22 88.45Z\"/><circle class=\"piece-rona\" cx=\"167.55\" cy=\"88.45\" r=\"62.45\"/></svg>","logo":"<svg viewBox=\"0 0 796 256\" aria-hidden=\"true\" focusable=\"false\"><path class=\"frame\" d=\"M57.22 88.45H92.61A74.94 74.94 0 0 0 167.55 163.39V198.78A31.22 31.22 0 0 1 136.33 230H57.22A31.22 31.22 0 0 1 26 198.78V119.67A31.22 31.22 0 0 1 57.22 88.45Z\"/><circle class=\"piece-rona\" cx=\"167.55\" cy=\"88.45\" r=\"62.45\"/><g transform=\"translate(292 65.5) scale(1.25)\"><g transform=\"translate(0 0)\"><path class=\"frame\" d=\"M0 8.5A9.5 9.5 0 0 1 19 8.5V91.5A9.5 9.5 0 0 1 0 91.5Z\"/><path class=\"frame\" d=\"M0 40.5A41.5 41.5 0 0 1 41.5 -1H52V18H41.5A22.5 22.5 0 0 0 19 40.5Z\"/><path class=\"frame\" d=\"M42.5 8.5A9.5 9.5 0 1 1 61.5 8.5A9.5 9.5 0 1 1 42.5 8.5Z\"/></g><g transform=\"translate(68.5 0)\"><path class=\"frame\" fill-rule=\"evenodd\" d=\"M0 50A51.5 51.5 0 1 1 103 50A51.5 51.5 0 1 1 0 50Z M19 50A32.5 32.5 0 1 1 84 50A32.5 32.5 0 1 1 19 50Z\"/></g><g transform=\"translate(184.5 0)\"><path class=\"frame\" d=\"M0 8.5A9.5 9.5 0 0 1 19 8.5V91.5A9.5 9.5 0 0 1 0 91.5Z\"/><path class=\"frame\" d=\"M0 39.5A40.5 40.5 0 0 1 81 39.5H62A21.5 21.5 0 0 0 19 39.5Z\"/><path class=\"frame\" d=\"M62 39.5H81V91.5A9.5 9.5 0 0 1 62 91.5Z\"/></g><g transform=\"translate(278.5 0)\"><path class=\"frame\" fill-rule=\"evenodd\" d=\"M0 50A51.5 51.5 0 1 1 103 50A51.5 51.5 0 1 1 0 50Z M19 50A32.5 32.5 0 1 1 84 50A32.5 32.5 0 1 1 19 50Z\"/><path class=\"frame\" d=\"M84 8.5A9.5 9.5 0 0 1 103 8.5V91.5A9.5 9.5 0 0 1 84 91.5Z\"/></g></g></svg>"},"nata":{"mark":"<svg viewBox=\"0 0 256 256\" aria-hidden=\"true\" focusable=\"false\"><g transform=\"translate(-6 2)\"><path d=\"M72 32 H124 A12 12 0 0 1 136 44 V108 A12 12 0 0 0 148 120 H212 A12 12 0 0 1 224 132 V184 A40 40 0 0 1 184 224 H72 A40 40 0 0 1 32 184 V72 A40 40 0 0 1 72 32 Z\" class=\"frame\"/><path d=\"M176 20 H224 A12 12 0 0 1 236 32 V80 A12 12 0 0 1 224 92 H176 A12 12 0 0 1 164 80 V32 A12 12 0 0 1 176 20 Z\" class=\"piece-nata\"/></g></svg>","logo":"<svg viewBox=\"0 0 752 256\" aria-hidden=\"true\" focusable=\"false\"><g transform=\"translate(-6 2)\"><path d=\"M72 32 H124 A12 12 0 0 1 136 44 V108 A12 12 0 0 0 148 120 H212 A12 12 0 0 1 224 132 V184 A40 40 0 0 1 184 224 H72 A40 40 0 0 1 32 184 V72 A40 40 0 0 1 72 32 Z\" class=\"frame\"/><path d=\"M176 20 H224 A12 12 0 0 1 236 32 V80 A12 12 0 0 1 224 92 H176 A12 12 0 0 1 164 80 V32 A12 12 0 0 1 176 20 Z\" class=\"piece-nata\"/></g><g transform=\"translate(296 0)\"><path d=\"M0 80 L24 80 L24 184 L0 184 Z\" class=\"frame\" fill-rule=\"evenodd\"/><path d=\"M0 184 V132 A52 52 0 0 1 104 132 V184 H80 V132 A28 28 0 0 0 24 132 V184 Z\" class=\"frame\" fill-rule=\"evenodd\"/><path d=\"M118 132 A54 54 0 1 0 226 132 A54 54 0 1 0 118 132 Z M142 132 A30 30 0 1 1 202 132 A30 30 0 1 1 142 132 Z\" class=\"frame\" fill-rule=\"evenodd\"/><path d=\"M202 80 L226 80 L226 184 L202 184 Z\" class=\"frame\" fill-rule=\"evenodd\"/><path d=\"M258 52 H282 V156 A4 4 0 0 0 286 160 H310 V184 H286 A28 28 0 0 1 258 156 Z\" class=\"frame\" fill-rule=\"evenodd\"/><path d=\"M238 80 L310 80 L310 102 L238 102 Z\" class=\"frame\" fill-rule=\"evenodd\"/><path d=\"M322 132 A54 54 0 1 0 430 132 A54 54 0 1 0 322 132 Z M346 132 A30 30 0 1 1 406 132 A30 30 0 1 1 346 132 Z\" class=\"frame\" fill-rule=\"evenodd\"/><path d=\"M406 80 L430 80 L430 184 L406 184 Z\" class=\"frame\" fill-rule=\"evenodd\"/></g></svg>"},"kala":{"mark":"<svg viewBox=\"0 0 256 256\" aria-hidden=\"true\" focusable=\"false\"><path class=\"frame\" d=\"M81 44H121A7 7 0 0 1 128 51V205A7 7 0 0 1 121 212H81A37 37 0 0 1 44 175V81A37 37 0 0 1 81 44ZM189 44H189A23 23 0 0 1 212 67V189A23 23 0 0 1 189 212H189A7 7 0 0 1 182 205V51A7 7 0 0 1 189 44Z\"/><path class=\"piece-kala\" d=\"M155 14H155A15 15 0 0 1 170 29V227A15 15 0 0 1 155 242H155A15 15 0 0 1 140 227V29A15 15 0 0 1 155 14Z\"/></svg>","logo":"<svg viewBox=\"0 0 752 256\" aria-hidden=\"true\" focusable=\"false\"><path class=\"frame\" d=\"M81 44H121A7 7 0 0 1 128 51V205A7 7 0 0 1 121 212H81A37 37 0 0 1 44 175V81A37 37 0 0 1 81 44ZM189 44H189A23 23 0 0 1 212 67V189A23 23 0 0 1 189 212H189A7 7 0 0 1 182 205V51A7 7 0 0 1 189 44Z\"/><path class=\"piece-kala\" d=\"M155 14H155A15 15 0 0 1 170 29V227A15 15 0 0 1 155 242H155A15 15 0 0 1 140 227V29A15 15 0 0 1 155 14Z\"/><g class=\"frame\" transform=\"translate(292 -30) scale(1)\"><rect x=\"-11.5\" y=\"-11.5\" width=\"180.00\" height=\"23\" rx=\"11.5\" transform=\"translate(11.50 47.50) rotate(90.00)\"/><rect x=\"-11.5\" y=\"-11.5\" width=\"108.56\" height=\"23\" rx=\"11.5\" transform=\"translate(15.50 168.00) rotate(-45.00)\"/><rect x=\"-11.5\" y=\"-11.5\" width=\"96.58\" height=\"23\" rx=\"11.5\" transform=\"translate(42.73 140.78) rotate(60.00)\"/><path fill-rule=\"evenodd\" d=\"M113.00 156a60 60 0 1 0 120 0a60 60 0 1 0 -120 0ZM136.00 156a37 37 0 1 0 74 0a37 37 0 1 0 -74 0Z\"/><rect x=\"-11.5\" y=\"-11.5\" width=\"120.00\" height=\"23\" rx=\"11.5\" transform=\"translate(221.50 107.50) rotate(90.00)\"/><rect x=\"-11.5\" y=\"-11.5\" width=\"180.00\" height=\"23\" rx=\"11.5\" transform=\"translate(264.50 47.50) rotate(90.00)\"/><path fill-rule=\"evenodd\" d=\"M296.00 156a60 60 0 1 0 120 0a60 60 0 1 0 -120 0ZM319.00 156a37 37 0 1 0 74 0a37 37 0 1 0 -74 0Z\"/><rect x=\"-11.5\" y=\"-11.5\" width=\"120.00\" height=\"23\" rx=\"11.5\" transform=\"translate(404.50 107.50) rotate(90.00)\"/></g></svg>"}};
  var R = window.React, h = R.createElement, useState = R.useState;
  function cx() { return Array.prototype.filter.call(arguments, Boolean).join(" "); }
  var uid = 0; function useId(p) { var s = useState(function () { uid += 1; return (p || "cs") + "-" + uid; }); return s[0]; }

  var ICONS = {
    folder: ["m6 14 1.5-2.9A2 2 0 0 1 9.24 10H20a2 2 0 0 1 1.94 2.5l-1.54 6a2 2 0 0 1-1.95 1.5H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H18a2 2 0 0 1 2 2v2"],
    check: ["M20 6 9 17l-5-5"],
    x: ["M18 6 6 18", "m6 6 12 12"],
    undo: ["M9 14 4 9l5-5", "M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11"],
    flag: ["M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z", "M4 22v-7"],
    search: [{ c: [11, 11, 8] }, "m21 21-4.3-4.3"],
    settings: ["M20 7h-9", "M14 17H5", { c: [17, 17, 3] }, { c: [7, 7, 3] }],
    help: [{ c: [12, 12, 10] }, "M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3", "M12 17h.01"],
    chevron: ["m6 9 6 6 6-6"],
    image: [{ r: [3, 3, 18, 18, 2] }, { c: [9, 9, 2] }, "m21 15-3.09-3.09a2 2 0 0 0-2.82 0L6 21"],
    film: [{ r: [3, 3, 18, 18, 2] }, "M7 3v18", "M3 7.5h4", "M3 12h18", "M3 16.5h4", "M17 3v18", "M17 7.5h4", "M17 16.5h4"],
    info: [{ c: [12, 12, 10] }, "M12 16v-4", "M12 8h.01"],
    alert: ["m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3", "M12 9v4", "M12 17h.01"],
    trash: ["M3 6h18", "M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6", "M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"],
    plus: ["M5 12h14", "M12 5v14"],
    download: ["M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4", "m7 10 5 5 5-5", "M12 15V3"],
    done: [{ c: [12, 12, 10] }, "m9 12 2 2 4-4"]
  };
  var STAR = "M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z";

  function Icon(p) {
    var parts = ICONS[p.name] || [];
    return h("svg", { className: cx("cs-icon", p.size === "lg" && "cs-icon-lg", p.size === "xl" && "cs-icon-xl", p.className), viewBox: "0 0 24 24", "aria-hidden": "true", focusable: "false" },
      parts.map(function (d, i) {
        if (typeof d === "string") return h("path", { key: i, d: d });
        if (d.c) return h("circle", { key: i, cx: d.c[0], cy: d.c[1], r: d.c[2] });
        return h("rect", { key: i, x: d.r[0], y: d.r[1], width: d.r[2], height: d.r[3], rx: d.r[4] });
      }));
  }

  var APPS = {
    rona: { name: "RONA", job: "Edit foto", url: "https://rona.frama.my.id", intro: "Edit foto dari folder project. File aslimu tidak diubah." },
    nata: { name: "NATA", job: "Sortir", url: "https://nata.frama.my.id", intro: "Sortir foto dan video ke folder dengan satu tombol. File aslimu tidak diubah." },
    kala: { name: "KALA", job: "Edit video", url: "https://kala.frama.my.id", intro: "Susun video dari folder project. Semua file tetap di perangkatmu." }
  };

  /* ---------- Primitif ---------- */
  function Button(p) {
    var rest = Object.assign({}, p); ["variant", "size", "icon", "iconOnly", "children", "className"].forEach(function (k) { delete rest[k]; });
    var v = p.variant || "secondary";
    return h("button", Object.assign({ type: "button" }, rest, {
      className: cx("cs-btn", "cs-btn-" + v, p.size === "dense" && "cs-btn-dense", p.size === "large" && "cs-btn-large", p.iconOnly && "cs-btn-icon", p.className)
    }), p.icon && h(Icon, { name: p.icon }), p.children);
  }
  function IconButton(p) {
    return h(Button, { variant: p.variant || "ghost", size: p.size, icon: p.icon, iconOnly: true, "aria-label": p.label, title: p.label, onClick: p.onClick });
  }
  function Kbd(p) { return h("kbd", { className: "cs-kbd" }, p.children); }

  function Field(p) {
    return h("div", { className: "cs-field" },
      p.label && h("label", { className: "cs-label", htmlFor: p.id }, p.label),
      p.children,
      p.error ? h("span", { className: "cs-hint cs-hint-error", id: p.id + "-msg" }, h(Icon, { name: "alert" }), p.error)
        : p.hint && h("span", { className: "cs-hint", id: p.id + "-msg" }, p.hint));
  }
  function Input(p) {
    var id = useId("in");
    var rest = Object.assign({}, p); ["label", "hint", "error"].forEach(function (k) { delete rest[k]; });
    return h(Field, { id: id, label: p.label, hint: p.hint, error: p.error },
      h("input", Object.assign({ id: id, className: "cs-input", "aria-invalid": p.error ? "true" : undefined, "aria-describedby": (p.hint || p.error) ? id + "-msg" : undefined }, rest)));
  }
  function NumberField(p) {
    var id = useId("num");
    return h(Field, { id: id, label: p.label, hint: p.hint },
      h("div", { className: "cs-number" },
        h("input", { id: id, className: "cs-input", inputMode: "decimal", defaultValue: p.defaultValue }),
        p.unit && h("span", { className: "cs-unit" }, p.unit)));
  }
  function Checkbox(p) {
    return h("label", { className: "cs-choice" }, h("input", { type: "checkbox", className: cx("cs-check", p.tone && p.tone !== "neutral" && "cs-check-" + p.tone), defaultChecked: p.defaultChecked, disabled: p.disabled }),
      h("span", { className: "cs-choice-text" }, h("span", null, p.label), p.description && h("span", { className: "cs-choice-desc" }, p.description)));
  }
  function Switch(p) {
    return h("label", { className: "cs-choice" }, h("input", { type: "checkbox", role: "switch", className: "cs-switch", defaultChecked: p.defaultChecked }), p.label);
  }
  /* Indikator yang bergeser: satu elemen, transform saja (translateX + scaleX dari lebar dasar 100px). */
  function useIndicator(active) {
    var box = R.useRef(null), ink = R.useRef(null);
    R.useLayoutEffect(function () {
      var b = box.current, i = ink.current; if (!b || !i) return;
      var el = b.querySelector('[data-key="' + active + '"]'); if (!el) return;
      i.style.transform = "translateX(" + el.offsetLeft + "px) scaleX(" + (el.offsetWidth / 100) + ")";
    }, [active]);
    return [box, ink];
  }
  function SegmentedControl(p) {
    var s = useState(p.defaultValue || (p.options[0] && p.options[0].value)), val = s[0], set = s[1];
    var r = useIndicator(val);
    return h("div", { ref: r[0], className: "cs-seg", role: "group", "aria-label": p.label },
      h("span", { ref: r[1], className: "cs-seg-thumb", "aria-hidden": "true" }),
      p.options.map(function (o) {
        return h("button", { key: o.value, "data-key": o.value, type: "button", className: "cs-seg-item", "aria-pressed": String(o.value === val), onClick: function () { set(o.value); if (p.onChange) p.onChange(o.value); } },
          o.icon && h(Icon, { name: o.icon }), o.label);
      }));
  }
  function Tabs(p) {
    var s = useState(p.defaultValue || p.items[0]), val = s[0], set = s[1];
    var r = useIndicator(val);
    function onKey(e) {
      var i = p.items.indexOf(val), n = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : null;
      if (n == null) return; n = (n + p.items.length) % p.items.length; set(p.items[n]);
      var next = e.currentTarget.querySelector('[data-key="' + p.items[n] + '"]'); if (next) next.focus();
    }
    return h("div", { ref: r[0], className: "cs-tabs", role: "tablist", "aria-label": p.label, onKeyDown: onKey },
      p.items.map(function (it) {
        return h("button", { key: it, "data-key": it, type: "button", role: "tab", className: "cs-tab", "aria-selected": String(it === val), tabIndex: it === val ? 0 : -1, onClick: function () { set(it); } }, it);
      }),
      h("span", { ref: r[1], className: "cs-tab-ink", "aria-hidden": "true" }));
  }
  function Slider(p) {
    var id = useId("sl"), min = p.min == null ? -100 : p.min, max = p.max == null ? 100 : p.max;
    var s = useState(p.defaultValue == null ? 0 : p.defaultValue), val = s[0], set = s[1];
    var fill = ((val - min) / (max - min)) * 100;
    var shown = (val > 0 && min < 0 ? "+" : "") + val + (p.unit || "");
    return h("div", { className: "cs-slider" },
      h("label", { htmlFor: id, className: "cs-label" }, p.label),
      h("output", { htmlFor: id, className: "cs-slider-value" }, shown),
      h("input", { id: id, type: "range", className: "cs-range", min: min, max: max, value: val, style: { "--fill": fill + "%" }, onChange: function (e) { set(Number(e.target.value)); }, onDoubleClick: function () { set(p.defaultValue == null ? 0 : p.defaultValue); } }));
  }
  function Select(p) {
    var id = useId("sel");
    return h(Field, { id: id, label: p.label },
      h("button", { id: id, type: "button", className: "cs-select", "aria-haspopup": "listbox" }, h("span", null, p.value), h(Icon, { name: "chevron" })));
  }
  function MenuList(p) {
    return h("div", { className: "cs-layer cs-menu", role: "menu", "aria-label": p.label },
      p.items.map(function (it, i) {
        if (it.separator) return h("div", { key: i, className: "cs-menu-sep", role: "separator" });
        return h("button", { key: i, type: "button", role: it.checked != null ? "menuitemcheckbox" : "menuitem", "aria-checked": it.checked != null ? String(it.checked) : undefined, "data-active": it.active ? "true" : undefined, className: cx("cs-menu-item", it.danger && "cs-menu-danger"), onClick: p.onPick },
          h("span", { className: "cs-menu-check" }, it.checked ? h(Icon, { name: "check" }) : it.icon ? h(Icon, { name: it.icon }) : null),
          it.label, it.kbd && h(Kbd, null, it.kbd));
      }));
  }
  /* Menu terbuka dari pemicunya: scale 0.95 ke 1 dari sudut kiri atas, 180ms ease-out; keluar dengan jalur yang sama. */
  function Menu(p) {
    var s = useState(!!p.defaultOpen), open = s[0], set = s[1], ref = R.useRef(null);
    R.useEffect(function () {
      if (!open) return;
      function away(e) { if (ref.current && !ref.current.contains(e.target)) set(false); }
      function esc(e) { if (e.key === "Escape") set(false); }
      document.addEventListener("pointerdown", away); document.addEventListener("keydown", esc);
      return function () { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", esc); };
    }, [open]);
    if (!p.trigger) return h(MenuList, p);
    return h("span", { ref: ref, className: "cs-anchor" },
      h(Button, { variant: "secondary", icon: p.icon, "aria-haspopup": "menu", "aria-expanded": String(open), onClick: function () { set(!open); } }, p.trigger),
      h("div", { className: "cs-pop", "data-open": String(open) }, h(MenuList, { label: p.label, items: p.items, onPick: function () { set(false); } })));
  }
  /* Tooltip (pola Base UI): jeda 300ms saat hover dengan pointer halus, langsung saat fokus keyboard.
     Tooltip berikutnya dalam 300ms setelah satu tertutup muncul instan. Posisi: sisi pilihan, pindah sisi
     bila tidak muat, geser agar tetap 8px dari tepi layar; ekor selalu menunjuk tengah pemicu. */
  var tipClosedAt = 0, OFFSET = 6, EDGE = 8;
  var finePointer = function () { return !window.matchMedia || window.matchMedia("(hover: hover) and (pointer: fine)").matches; };
  function placeTip(anchor, tip, want) {
    var a = anchor.getBoundingClientRect(), tw = tip.offsetWidth, th = tip.offsetHeight;
    var vw = document.documentElement.clientWidth, vh = document.documentElement.clientHeight;
    var room = { top: a.top, bottom: vh - a.bottom, left: a.left, right: vw - a.right };
    var need = { top: th + OFFSET + EDGE, bottom: th + OFFSET + EDGE, left: tw + OFFSET + EDGE, right: tw + OFFSET + EDGE };
    var opposite = { top: "bottom", bottom: "top", left: "right", right: "left" };
    var side = room[want] >= need[want] ? want : room[opposite[want]] >= need[opposite[want]] ? opposite[want] : want;
    var x, y, ax, ay;
    if (side === "top" || side === "bottom") {
      var left = a.left + a.width / 2 - tw / 2;
      left = Math.max(EDGE, Math.min(left, vw - EDGE - tw));
      x = left - a.left; y = side === "top" ? -th - OFFSET : a.height + OFFSET;
      ax = Math.max(10, Math.min(a.left + a.width / 2 - left, tw - 10)); ay = null;
    } else {
      var top = a.top + a.height / 2 - th / 2;
      top = Math.max(EDGE, Math.min(top, vh - EDGE - th));
      y = top - a.top; x = side === "left" ? -tw - OFFSET : a.width + OFFSET;
      ay = Math.max(8, Math.min(a.top + a.height / 2 - top, th - 8)); ax = null;
    }
    tip.style.left = x + "px"; tip.style.top = y + "px";
    tip.style.transformOrigin = side === "top" ? ax + "px 100%" : side === "bottom" ? ax + "px 0" : side === "left" ? "100% " + ay + "px" : "0 " + ay + "px";
    tip.setAttribute("data-side", side);
    var arrow = tip.querySelector(".cs-tip-arrow");
    arrow.style.left = ax == null ? "" : ax + "px"; arrow.style.top = ay == null ? "" : ay + "px";
  }
  function Tooltip(p) {
    var bubble = function (arrow) { return h("span", { role: "tooltip", className: "cs-tooltip" }, p.text, p.kbd && h(Kbd, null, p.kbd), arrow); };
    var s = useState(!!p.open), open = s[0], set = s[1];
    var si = useState(false), instant = si[0], setInstant = si[1];
    var anchor = R.useRef(null), tip = R.useRef(null), timer = R.useRef(0);
    R.useLayoutEffect(function () { if (anchor.current && tip.current) placeTip(anchor.current, tip.current, p.side || "top"); });
    R.useEffect(function () {
      if (!open) return;
      function onWin() { if (anchor.current && tip.current) placeTip(anchor.current, tip.current, p.side || "top"); }
      window.addEventListener("resize", onWin); window.addEventListener("scroll", onWin, true);
      return function () { window.removeEventListener("resize", onWin); window.removeEventListener("scroll", onWin, true); };
    }, [open]);
    if (!p.children) return bubble(null);
    function show(delay) {
      clearTimeout(timer.current);
      var quick = Date.now() - tipClosedAt < 300;
      if (quick || delay === 0) { setInstant(quick); set(true); return; }
      timer.current = setTimeout(function () { setInstant(false); set(true); }, 300);
    }
    function hide() { clearTimeout(timer.current); if (open) tipClosedAt = Date.now(); set(!!p.open && false); }
    return h("span", { ref: anchor, className: "cs-tip-anchor",
        onPointerEnter: function () { if (finePointer()) show(); }, onPointerLeave: hide,
        onFocus: function (e) { if (e.target.matches && e.target.matches(":focus-visible")) show(0); }, onBlur: hide,
        onKeyDown: function (e) { if (e.key === "Escape") hide(); } },
      p.children,
      h("span", { ref: tip, className: "cs-tip", "data-open": String(open), "data-instant": String(instant), "aria-hidden": open ? undefined : "true" },
        bubble(h("span", { className: "cs-tip-arrow", "aria-hidden": "true" }))));
  }
  /* Dialog: scrim fade + panel scale 0.96 ke 1, 280ms. Sheet: geser dari bawah dengan ease-sheet. */
  function Dialog(p) {
    var s = useState(p.trigger ? !!p.defaultOpen : true), open = s[0], set = s[1];
    R.useEffect(function () {
      if (!open || !p.trigger) return;
      function esc(e) { if (e.key === "Escape") set(false); }
      document.addEventListener("keydown", esc); return function () { document.removeEventListener("keydown", esc); };
    }, [open]);
    var close = function () { set(false); };
    var panel = h("section", { role: "dialog", "aria-modal": "true", "aria-label": p.title, className: cx("cs-dialog", p.sheet && "cs-sheet"), onClick: function (e) { e.stopPropagation(); } },
      p.sheet && h("span", { className: "cs-sheet-handle", "aria-hidden": "true" }),
      h("h2", { className: "cs-dialog-title" }, p.title),
      p.children,
      p.actions && h("div", { className: "cs-dialog-actions", onClick: p.trigger ? close : undefined }, p.actions));
    if (!p.trigger) return h("div", { className: "cs-scrim cs-scrim-static", "data-open": "true" }, panel);
    return h("div", { className: "cs-stagebox" },
      h("div", { style: { padding: 16 } }, h(Button, { variant: "secondary", onClick: function () { set(true); } }, p.trigger)),
      h("div", { className: cx("cs-scrim", p.sheet && "cs-scrim-sheet"), "data-open": String(open), onClick: close }, panel));
  }
  var TONE_ICON = { success: "done", warning: "alert", danger: "alert", info: "info" };
  function Toast(p) {
    var tone = p.tone || "info";
    return h("div", { role: "status", className: "cs-layer cs-toast", "data-open": p.open === false ? "false" : "true" },
      h("span", { className: "cs-tone-" + tone }, tone === "progress" ? h("span", { className: "cs-spinner" }) : h(Icon, { name: TONE_ICON[tone] })),
      h("span", { className: "cs-toast-text" }, p.children),
      p.action && h(Button, { variant: "ghost", size: "dense", onClick: p.onAction }, p.action));
  }
  /* Demo: toast masuk dari bawah dan keluar ke bawah (jalur sama), transition bukan keyframes, hilang setelah 4 detik. */
  function ToastDemo(p) {
    var s = useState([]), list = s[0], set = s[1], n = R.useRef(0);
    function hide(id) { set(function (l) { return l.map(function (t) { return t.id === id ? Object.assign({}, t, { open: false }) : t; }); });
      setTimeout(function () { set(function (l) { return l.filter(function (t) { return t.id !== id; }); }); }, 320); }
    function add() { n.current += 1; var id = n.current, count = 4 + (id % 9);
      set(function (l) { return l.concat({ id: id, open: true, text: count + " foto dipindahkan ke Ceremony" }).slice(-3); });
      setTimeout(function () { hide(id); }, 4000); }
    return h("div", { className: "cs-stagebox" },
      h("div", { style: { padding: 16 } }, h(Button, { variant: "primary", onClick: add }, "Pindahkan foto")),
      h("div", { className: "cs-toasts" }, list.map(function (t) {
        return h(Toast, { key: t.id, tone: "success", open: t.open, action: "Urungkan", onAction: function () { hide(t.id); } }, t.text);
      })));
  }
  function Badge(p) {
    return h("span", { className: cx("cs-badge", p.tone === "accent" && "cs-badge-accent", p.dot && "cs-badge-dot"), style: p.dot ? { "--dot": "var(--" + p.dot + ")" } : undefined }, p.children);
  }
  function Progress(p) {
    return h("div", { className: "cs-progress" },
      h("div", { className: "cs-progress-head" }, h("span", null, p.label), h("span", { className: "cs-num cs-hint" }, p.value + "%")),
      h("div", { className: "cs-progress-track", role: "progressbar", "aria-label": p.label, "aria-valuenow": p.value, "aria-valuemin": 0, "aria-valuemax": 100 },
        h("div", { className: "cs-progress-fill", style: { transform: "scaleX(" + (p.value / 100) + ")" } })));
  }
  function Spinner(p) { return h("span", { className: "cs-row", role: "status" }, h("span", { className: "cs-spinner", "aria-hidden": "true" }), p.label && h("span", { className: "cs-hint" }, p.label)); }
  function Skeleton(p) { return h("span", { className: "cs-skeleton", "aria-hidden": "true", style: { display: "block", width: p.width || "100%", height: p.height || 12, borderRadius: p.radius } }); }
  function SelectionMark(p) { return h("span", { className: cx("cs-piece", "cs-piece-" + (p.app || "rona"), p.inline && "cs-piece-inline"), "aria-hidden": "true" }); }

  /* ---------- Non-primitif ---------- */
  function SuiteMark(p) {
    var l = LOGOS[p.app || "rona"], size = p.size || 24;
    var w = p.variant === "logo" ? size * (p.app === "rona" ? 796 : 752) / 256 : size;
    return h("span", { className: "cs-mark", role: "img", "aria-label": APPS[p.app || "rona"].name, style: { width: w, height: size }, dangerouslySetInnerHTML: { __html: p.variant === "logo" ? l.logo : l.mark } });
  }
  function SuiteSwitcher(p) {
    var cur = p.current || "rona";
    return h("nav", { className: "cs-suite", "aria-label": "Aplikasi creative suite" },
      ["nata", "rona", "kala"].map(function (a) {
        var here = a === cur;
        return h("a", { key: a, className: "cs-suite-item", href: here ? undefined : APPS[a].url, target: here ? undefined : "_blank", rel: here ? undefined : "noopener", "aria-current": here ? "page" : undefined,
            title: here ? APPS[a].name + " (aplikasi ini)" : "Buka " + APPS[a].name + " di tab baru. Pilih folder project yang sama di sana." },
          h(SuiteMark, { app: a, size: 16 }), h("span", { className: "cs-suite-name" }, APPS[a].job));
      }));
  }
  /* Pengaturan > Tampilan. Disimpan per app (origin berbeda). Atribut dipasang di <html> sebelum paint oleh skrip boot app. */
  var ACCENTS = [["nata", "Teal", "--nata-accent"], ["rona", "Ember", "--rona-accent"], ["kala", "Biru", "--kala-accent"]];
  function SettingsAppearance(p) {
    var app = p.app || "rona";
    var target = function () { return p.target ? p.target() : document.documentElement; };
    var root = target();
    var st = useState(p.theme || (root && root.getAttribute("data-theme")) || "dark"), theme = st[0], setTheme = st[1];
    var sa = useState(p.accent || (root && root.getAttribute("data-accent")) || app), accent = sa[0], setAccent = sa[1];
    var sr = useState(p.reduceMotion != null ? !!p.reduceMotion : !!(root && root.getAttribute("data-reduce-motion") === "true")), reduce = sr[0], setReduce = sr[1];
    var mounted = R.useRef(false);
    R.useEffect(function () {
      if (!mounted.current) { mounted.current = true; return; } /* atribut awal dipasang skrip boot app, bukan komponen ini */
      var t = target(); if (!t) return;
      t.setAttribute("data-theme", theme); t.setAttribute("data-accent", accent);
      if (reduce) t.setAttribute("data-reduce-motion", "true"); else t.removeAttribute("data-reduce-motion");
    }, [theme, accent, reduce]);
    function onSwatchKey(e) {
      var i = ACCENTS.findIndex(function (a) { return a[0] === accent; });
      var n = e.key === "ArrowRight" || e.key === "ArrowDown" ? i + 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? i - 1 : null;
      if (n == null) return; e.preventDefault(); n = (n + 3) % 3; setAccent(ACCENTS[n][0]);
      var b = e.currentTarget.querySelectorAll("button")[n]; if (b) b.focus();
    }
    return h("section", { className: "cs-settings", "aria-label": "Tampilan" },
      h("div", { className: "cs-setting" },
        h("div", { className: "cs-setting-text" }, h("span", { className: "cs-label" }, "Tema")),
        h(SegmentedControl, { label: "Tema", defaultValue: theme, onChange: setTheme, options: [{ value: "dark", label: "Gelap" }, { value: "light", label: "Terang" }] })),
      h("div", { className: "cs-setting" },
        h("div", { className: "cs-setting-text" }, h("span", { className: "cs-label" }, "Warna aksen"), h("span", { className: "cs-hint" }, "Bawaan " + APPS[app].name + ": " + ACCENTS.filter(function (a) { return a[0] === app; })[0][1].toLowerCase() + ".")),
        h("div", { className: "cs-swatches", role: "radiogroup", "aria-label": "Warna aksen", onKeyDown: onSwatchKey },
          ACCENTS.map(function (a) {
            var on = a[0] === accent;
            return h("button", { key: a[0], type: "button", role: "radio", "aria-checked": String(on), tabIndex: on ? 0 : -1, className: "cs-swatch", onClick: function () { setAccent(a[0]); } },
              h("span", { className: "cs-swatch-dot", style: { "--sw": "var(" + a[2] + ")" } }), a[1]);
          }))),
      h("div", { className: "cs-setting" },
        h("div", { className: "cs-setting-text" }, h("span", { className: "cs-label" }, "Bahasa")),
        h("button", { type: "button", className: "cs-select", "aria-haspopup": "listbox", "aria-label": "Bahasa" }, h("span", null, "Bahasa Indonesia"), h(Icon, { name: "chevron" }))),
      h("label", { className: "cs-setting", style: { cursor: "pointer" } },
        h("span", { className: "cs-setting-text" }, h("span", { className: "cs-label" }, "Kurangi animasi"), h("span", { className: "cs-hint" }, "Matikan gerak geser dan skala di " + APPS[app].name + ". Fade tetap. Pengaturan perangkat tidak dipakai.")),
        h("input", { type: "checkbox", role: "switch", className: "cs-switch", checked: reduce, onChange: function (e) { setReduce(e.target.checked); } })));
  }
  function TopBar(p) {
    var app = p.app || "rona";
    return h("header", { className: "cs-topbar", "data-app": app },
      h(SuiteMark, { app: app, size: 24 }),
      h("div", { className: "cs-topbar-project" }, h("span", { className: "cs-topbar-name" }, p.project || "Wedding Dita & Raka"), h("span", { className: "cs-topbar-path" }, p.path || "D:/Proyek/2026-11-wedding")),
      h("div", { className: "cs-topbar-end" },
        p.switcher !== false && h(SuiteSwitcher, { current: app }),
        h(IconButton, { icon: "help", label: "Pintasan dan bantuan" }),
        h(IconButton, { icon: "settings", label: "Pengaturan" })));
  }
  function StatusBar(p) {
    return h("footer", { className: "cs-statusbar" },
      h("span", { className: "cs-row", style: { gap: 6 } }, h(Icon, { name: "done", className: "cs-tone-success" }), p.saved || "Tersimpan"),
      h("div", { className: "cs-statusbar-end" }, (p.items || ["128 file", "12 terpilih"]).map(function (t) { return h("span", { key: t }, t); })));
  }
  function CatalogMarks(p) {
    var s = useState(p.rating || 0), r = s[0], set = s[1];
    return h("span", { className: "cs-marks" },
      h("span", { className: "cs-stars", role: p.editable ? "radiogroup" : "img", "aria-label": "Rating " + r + " dari 5" },
        [1, 2, 3, 4, 5].map(function (n) {
          var on = n <= r;
          return p.editable
            ? h("button", { key: n, type: "button", role: "radio", "aria-checked": String(n === r), "aria-label": n + " bintang", className: "cs-star", "data-on": String(on), onClick: function () { set(n === r ? 0 : n); } }, h("svg", { viewBox: "0 0 24 24", "aria-hidden": "true" }, h("path", { d: STAR })))
            : h("span", { key: n, className: "cs-star", "data-on": String(on) }, h("svg", { viewBox: "0 0 24 24", "aria-hidden": "true" }, h("path", { d: STAR })));
        })),
      p.label && h("span", { className: "cs-label-dot", style: { "--dot": "var(--label-" + p.label + ")" }, role: "img", "aria-label": "Label " + p.label }),
      p.flag === "pick" && h("span", { className: "cs-flag cs-flag-pick" }, h(Icon, { name: "flag" }), "Dipilih"),
      p.flag === "reject" && h("span", { className: "cs-flag cs-flag-reject" }, h(Icon, { name: "x" }), "Ditolak"));
  }
  var SCENES = [["#8fa3ad", "#4f5d4a", "#2f3a2c"], ["#c9b49a", "#8a6f55", "#4a3b2e"], ["#9aa7b8", "#5d6b80", "#2c3442"], ["#b8b1a3", "#6f7a62", "#39402f"], ["#a99da8", "#6b5e70", "#3a3140"], ["#c2c8c0", "#7e8a80", "#434c45"]];
  function SampleArt(p) {
    var c = SCENES[(p.tone || 0) % SCENES.length];
    return h("svg", { className: "cs-thumb-art", viewBox: "0 0 150 100", preserveAspectRatio: "xMidYMid slice", "aria-hidden": "true" },
      h("rect", { width: 150, height: 100, fill: c[0] }),
      h("path", { d: "M0 62 C30 50 55 58 80 52 S130 44 150 50 V100 H0Z", fill: c[1] }),
      h("path", { d: "M0 80 C40 70 70 84 110 74 S140 72 150 76 V100 H0Z", fill: c[2] }));
  }
  function MediaThumbnail(p) {
    var s = useState(!!p.selected), sel = s[0], set = s[1], app = p.app || "rona";
    return h("button", { type: "button", className: "cs-thumb", "aria-selected": String(sel), "aria-label": p.name + (sel ? ", terpilih" : ""), onClick: function () { set(!sel); } },
      h("span", { className: "cs-thumb-img" },
        h(SampleArt, { tone: p.tone }),
        sel && h(SelectionMark, { app: app }),
        (p.rating || p.label || p.flag || p.duration) && h("span", { className: "cs-thumb-marks" },
          p.rating ? h("span", { className: "cs-thumb-chip" }, h("span", { className: "cs-star", "data-on": "true" }, h("svg", { viewBox: "0 0 24 24", "aria-hidden": "true" }, h("path", { d: STAR }))), p.rating) : null,
          p.label && h("span", { className: "cs-thumb-chip" }, h("span", { className: "cs-label-dot", style: { "--dot": "var(--label-" + p.label + ")" } })),
          p.flag === "pick" && h("span", { className: "cs-thumb-chip" }, h(Icon, { name: "flag" })),
          p.flag === "reject" && h("span", { className: "cs-thumb-chip" }, h(Icon, { name: "x" })),
          p.duration && h("span", { className: "cs-thumb-chip cs-thumb-dur" }, h(Icon, { name: "film" }), p.duration))),
      h("span", { className: "cs-thumb-name" }, p.name));
  }
  function EmptyState(p) {
    return h("div", { className: "cs-empty" }, h(Icon, { name: p.icon || "folder", size: "xl" }), h("h3", { className: "cs-empty-title" }, p.title), p.children && h("p", { className: "cs-empty-body" }, p.children), p.action);
  }
  function Banner(p) {
    var tone = p.tone || "info";
    return h("div", { className: cx("cs-banner", "cs-banner-" + tone), role: tone === "danger" ? "alert" : "status" },
      h("span", { className: "cs-tone-" + tone }, h(Icon, { name: TONE_ICON[tone] })),
      h("div", { className: "cs-banner-body" }, h("span", { className: "cs-banner-title" }, p.title), p.children && h("span", { className: "cs-hint" }, p.children)),
      p.action);
  }
  function ConfirmDialog(p) {
    return h(Dialog, { title: p.title, actions: [h(Button, { key: "c", variant: "ghost" }, p.cancelLabel || "Batal"), h(Button, { key: "o", variant: p.danger ? "danger" : "primary", icon: p.danger ? "trash" : undefined }, p.confirmLabel)] },
      h("p", { className: "cs-dialog-body" }, p.children));
  }
  function ShortcutHelp(p) {
    return h("div", { className: "cs-keys", role: "note", "aria-label": "Pintasan" },
      p.items.map(function (it, i) {
        return h("span", { key: i, className: "cs-key" }, it.keys.map(function (k, j) { return h(Kbd, { key: j }, k); }), h("span", null, it.label));
      }));
  }
  function FilterBar(p) {
    var init = p.active || ["Dipilih"];
    var s = useState(init), on = s[0], set = s[1];
    function toggle(k) { set(on.indexOf(k) >= 0 ? on.filter(function (x) { return x !== k; }) : on.concat(k)); }
    var chips = [{ k: "3 bintang ke atas", icon: null }, { k: "Dipilih", icon: "flag" }, { k: "Label hijau", dot: "label-green" }, { k: "Video", icon: "film" }];
    return h("div", { className: "cs-filter", role: "toolbar", "aria-label": "Filter" },
      chips.map(function (c) {
        return h("button", { key: c.k, type: "button", className: "cs-chip", "aria-pressed": String(on.indexOf(c.k) >= 0), onClick: function () { toggle(c.k); } },
          c.icon && h(Icon, { name: c.icon }), c.dot && h("span", { className: "cs-label-dot", style: { "--dot": "var(--" + c.dot + ")" } }), c.k);
      }),
      h("span", { className: "cs-filter-count" }, (p.count || 42) + " dari 128"));
  }
  function MetadataPanel(p) {
    var groups = p.groups || [
      { title: "File", rows: [["Nama", "IMG_0412.CR3"], ["Ukuran", "24,1 MB"], ["Folder", "Ceremony"]] },
      { title: "Kamera", rows: [["Kamera", "Canon EOS R6"], ["Lensa", "RF 50mm F1.8"], ["Eksposur", "1/250 s, f/2.0, ISO 400"], ["Diambil", "14 Nov 2026, 10.42"]] }
    ];
    return h("section", { className: "cs-meta", "aria-label": "Info file" },
      h("div", { className: "cs-meta-group" }, h("span", { className: "cs-meta-title" }, "Katalog"), h(CatalogMarks, { rating: 4, label: "green", flag: "pick", editable: true })),
      groups.map(function (g) {
        return h("div", { key: g.title, className: "cs-meta-group" }, h("span", { className: "cs-meta-title" }, g.title),
          g.rows.map(function (r) { return h("div", { key: r[0], className: "cs-meta-row" }, h("span", { className: "cs-meta-key" }, r[0]), h("span", { className: "cs-meta-val" }, r[1])); }));
      }));
  }
  /* Launcher: satu-satunya animasi masuk di suite (sekali per buka app). Elemen naik 8px + fade 360ms,
     jeda 60ms antar elemen; potongan logo di target "Buka folder" masuk ke sudutnya. Menutup saat project dibuka:
     fade + scale 0.98, 200ms (keluar lebih cepat dari masuk). Kurangi animasi: fade saja. */
  function Launcher(p) {
    var app = p.app || "rona", a = APPS[app];
    var recent = p.recent || [["Wedding Dita & Raka", "Dibuka 2 jam lalu, 1.284 file"], ["Prewed Bromo", "Dibuka kemarin, 642 file"], ["Produk kopi Senja", "Dibuka 3 hari lalu, 96 file"]];
    var sk = useState(0), run = sk[0], setRun = sk[1];
    var sc = useState(false), closing = sc[0], setClosing = sc[1];
    function open() { if (closing) return; setClosing(true); if (p.onOpen) setTimeout(p.onOpen, 200); else setTimeout(function () { setClosing(false); setRun(run + 1); }, 900); }
    var e = function (i) { return { className: "cs-enter", style: { "--i": i } }; };
    return h("div", { className: "cs-col" },
      p.demo && h("div", { className: "cs-row" }, h(Button, { size: "dense", variant: "ghost", icon: "undo", onClick: function () { setClosing(false); setRun(run + 1); } }, "Putar ulang animasi masuk")),
      h("div", { key: run, className: "cs-launcher", "data-app": app, "data-closing": String(closing) },
        h("div", { className: "cs-launcher-intro" },
          h("div", e(0), h(SuiteMark, { app: app, variant: "logo", size: 40 })),
          h("h1", Object.assign(e(1), { className: "display cs-enter", style: { margin: 0, "--i": 1 } }), "Buka folder untuk mulai"),
          h("p", Object.assign(e(2), { className: "cs-hint cs-enter", style: { margin: 0, fontSize: 14, lineHeight: "20px", maxWidth: "40ch", "--i": 2 } }), a.intro),
          h("div", Object.assign(e(4), { className: "cs-recent cs-enter" }),
            h("span", { className: "cs-label", style: { marginBottom: 4 } }, "Terakhir dibuka"),
            recent.map(function (r) {
              return h("div", { key: r[0], className: "cs-recent-item" }, h(Icon, { name: "folder", className: "cs-tone-info" }),
                h("span", { className: "cs-recent-text" }, h("span", { className: "cs-recent-name" }, r[0]), h("span", { className: "cs-recent-meta" }, r[1])),
                h(Button, { size: "dense", variant: "ghost", onClick: open }, "Buka"));
            }))),
        h(DropTarget, { app: app, i: 3, onPick: open })));
  }
  function DropTarget(p) {
    var s = useState(false), over = s[0], set = s[1];
    return h("button", { type: "button", className: "cs-drop cs-enter", style: { "--i": p.i || 0 }, "data-app": p.app, "data-over": String(over), onClick: p.onPick,
        onDragEnter: function (e) { e.preventDefault(); set(true); }, onDragOver: function (e) { e.preventDefault(); },
        onDragLeave: function () { set(false); }, onDrop: function (e) { e.preventDefault(); set(false); } },
        h(Icon, { name: "folder", size: "lg" }),
        h("span", { className: "title" }, "Buka folder"),
        h("span", { className: "cs-hint" }, "Atau seret folder project ke sini. Subfolder hasil sortir ikut terbaca."));
  }
  function AppShell(p) {
    var app = p.app || "rona";
    var left = { rona: ["Semua foto", "Ceremony", "Reception", "Portrait"], nata: ["Ceremony", "Reception", "Detail", "Buang"], kala: ["Media", "Ceremony", "Reception", "Audio"] }[app];
    return h("div", { className: "cs-shell", "data-app": app },
      h(TopBar, { app: app }),
      h("div", { className: "cs-shell-body" },
        h("aside", { className: "cs-panel cs-panel-left", "aria-label": "Folder" },
          h("span", { className: "cs-panel-title" }, app === "kala" ? "Media bin" : "Folder"),
          left.map(function (f, i) {
            return h("button", { key: f, type: "button", className: "cs-menu-item", "data-active": i === 1 ? "true" : undefined },
              h(Icon, { name: app === "kala" && i === 3 ? "film" : "folder" }), f, app === "nata" && h(Kbd, null, String(i + 1)));
          })),
        h("main", { className: "cs-stage" },
          h("div", { className: "cs-row", style: { justifyContent: "center" } },
            h(MediaThumbnail, { app: app, name: "IMG_0412.CR3", tone: 0, selected: true, rating: 4, label: "green" }),
            h(MediaThumbnail, { app: app, name: "IMG_0413.CR3", tone: 1, flag: "pick" }))),
        h("aside", { className: "cs-panel cs-panel-right", "aria-label": "Info" }, h(MetadataPanel, null))),
      h(StatusBar, null));
  }

  window.CS = {
    Icon: Icon, Button: Button, IconButton: IconButton, Kbd: Kbd, Field: Field, Input: Input, NumberField: NumberField,
    Checkbox: Checkbox, Switch: Switch, SegmentedControl: SegmentedControl, Tabs: Tabs, Slider: Slider, Select: Select,
    Menu: Menu, Tooltip: Tooltip, Dialog: Dialog, Toast: Toast, Badge: Badge, Progress: Progress, Spinner: Spinner,
    Skeleton: Skeleton, SelectionMark: SelectionMark,
    SuiteMark: SuiteMark, SuiteSwitcher: SuiteSwitcher, TopBar: TopBar, StatusBar: StatusBar, AppShell: AppShell,
    Launcher: Launcher, MediaThumbnail: MediaThumbnail, CatalogMarks: CatalogMarks, EmptyState: EmptyState,
    Banner: Banner, ConfirmDialog: ConfirmDialog, ShortcutHelp: ShortcutHelp, FilterBar: FilterBar, MetadataPanel: MetadataPanel,
    SettingsAppearance: SettingsAppearance, ToastDemo: ToastDemo,
    APPS: APPS
  };
})();
