(function () {
  "use strict";

  const DATA = window.APP_DATA;
  const PROVINCES = window.PROVINCES || [];
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const CHEVRON = '<svg class="ico sm" viewBox="0 0 14 14" fill="none" aria-hidden="true"><use href="#i-chevron"></use></svg>';

  const state = {
    hobbies: [{ name: "hobby1", value: "" }],
    purposes: [{ name: "purpose1", value: "" }],
    experiences: [],
    languages: [],
    avatar: ""
  };
  let expSeq = 0;
  let pendingSync = 0;
  let exporting = false;
  let avatarBusy = false;
  let avatarGeneration = 0;

  /* ---------------- toast ---------------- */
  const toastEl = $("#toast");
  let toastTimer = null;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2600);
  }

  /* ---------------- custom select ---------------- */
  function createSelect(host, options, opts) {
    opts = opts || {};
    // Dynamic selects must share the same host contract as static selects.
    host.classList.add("select-host");
    const placeholder = host.dataset.placeholder || "Chọn";
    const clearable = host.dataset.clearable === "true";
    host.classList.toggle("clearable", clearable);

    host.innerHTML = "";
    const trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "select-trigger";
    trigger.innerHTML = '<span class="select-value placeholder"></span>' +
      '<span class="select-dropdown-wrap">' +
      (clearable ? '<span class="select-clear" title="Xoá lựa chọn">&times;</span>' : "") +
      CHEVRON + "</span>";
    host.appendChild(trigger);

    const panel = document.createElement("div");
    panel.className = "select-panel";
    host.appendChild(panel);

    const searchable = options.length > 12;
    let searchInput = null;
    if (searchable) {
      const sw = document.createElement("div");
      sw.className = "select-search";
      searchInput = document.createElement("input");
      searchInput.type = "text";
      searchInput.placeholder = "Tìm kiếm...";
      sw.appendChild(searchInput);
      panel.appendChild(sw);
    }
    const listWrap = document.createElement("div");
    panel.appendChild(listWrap);

    let value = "";
    const api = {};

    function renderOptions(filter) {
      listWrap.innerHTML = "";
      const q = (filter || "").trim().toLowerCase();
      const items = q ? options.filter(o => o.toLowerCase().indexOf(q) !== -1) : options;
      if (!items.length) {
        const empty = document.createElement("div");
        empty.className = "select-empty";
        empty.textContent = "Không có kết quả";
        listWrap.appendChild(empty);
        return;
      }
      items.forEach(opt => {
        const el = document.createElement("div");
        el.className = "select-option" + (opt === value ? " selected" : "");
        el.textContent = opt;
        el.addEventListener("click", () => {
          api.setValue(opt);
          close();
        });
        listWrap.appendChild(el);
      });
    }

    function syncTrigger() {
      const lbl = trigger.querySelector(".select-value");
      if (value) {
        lbl.textContent = value;
        lbl.classList.remove("placeholder");
        host.classList.add("has-value");
      } else {
        lbl.textContent = placeholder;
        lbl.classList.add("placeholder");
        host.classList.remove("has-value");
      }
    }

    function open() {
      closeAllSelects(host);
      host.classList.add("open");
      if (searchInput) {
        searchInput.value = "";
        renderOptions("");
        setTimeout(() => searchInput.focus(), 20);
      }
      const sel = panel.querySelector(".select-option.selected");
      if (sel) sel.scrollIntoView({ block: "nearest" });
    }
    function close() { host.classList.remove("open"); }

    trigger.addEventListener("click", () => {
      if (host.classList.contains("disabled")) return;
      if (host.classList.contains("open")) close(); else open();
    });

    const clearBtn = trigger.querySelector(".select-clear");
    if (clearBtn) {
      clearBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        api.setValue("");
        close();
      });
    }

    if (searchInput) {
      searchInput.addEventListener("input", () => renderOptions(searchInput.value));
      searchInput.addEventListener("click", (e) => e.stopPropagation());
    }

    api.setValue = function (val, silent) {
      value = options.includes(val) ? val : "";
      syncTrigger();
      if (!silent) { if (typeof opts.onChange === "function") opts.onChange(value); scheduleSync(); }
      renderOptions(searchInput ? searchInput.value : "");
    };
    api.setOptions = function (newOptions) {
      options = newOptions || [];
      if (value && options.indexOf(value) === -1) {
        value = "";
        syncTrigger();
      }
      renderOptions(searchInput ? searchInput.value : "");
    };
    api.clear = function () { api.setValue("", true); };
    api.enable = function () { host.classList.remove("disabled"); };
    api.disable = function () {
      host.classList.add("disabled");
      api.clear();
      close();
    };
    Object.defineProperty(api, "value", { get: function () { return value; } });

    syncTrigger();
    renderOptions("");
    host._api = api;
    return api;
  }

  /* Editable position: the input itself is the source of truth. */
  function createPositionSelect(host, options) {
    const normal = v => v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase();
    const trigger = document.createElement("div");
    trigger.className = "select-trigger position-trigger";
    const input = document.createElement("input");
    input.type = "text"; input.id = "position"; input.autocomplete = "off";
    input.placeholder = "Nhập hoặc tìm vị trí ứng tuyển";
    input.setAttribute("role", "combobox"); input.setAttribute("aria-autocomplete", "list");
    input.setAttribute("aria-controls", "position-options"); input.setAttribute("aria-expanded", "false");
    const toggle = document.createElement("button");
    toggle.type = "button"; toggle.className = "position-toggle";
    toggle.setAttribute("aria-label", "Mở danh sách vị trí ứng tuyển"); toggle.innerHTML = CHEVRON;
    trigger.append(input, toggle);
    const panel = document.createElement("div"); panel.className = "select-panel";
    panel.id = "position-options"; panel.setAttribute("role", "listbox");
    host.replaceChildren(trigger, panel);
    let choices = [], active = -1;
    const api = {};
    function close() {
      host.classList.remove("open"); input.setAttribute("aria-expanded", "false");
      input.removeAttribute("aria-activedescendant"); active = -1;
    }
    function choose(value) { api.setValue(value); close(); input.focus(); close(); }
    function highlight(index) {
      active = index;
      choices.forEach((el,i) => { el.classList.toggle("selected", i === active); el.setAttribute("aria-selected", String(i === active)); });
      if (choices[active]) {
        input.setAttribute("aria-activedescendant", choices[active].id);
        choices[active].scrollIntoView({block:"nearest"});
      } else input.removeAttribute("aria-activedescendant");
    }
    function render(filter) {
      const q = filter.trim(); const term = normal(q);
      panel.replaceChildren(); choices = []; active = -1; input.removeAttribute("aria-activedescendant");
      function add(label, value, custom) {
        const el = document.createElement("div"); el.className = "select-option" + (custom ? " position-custom" : "");
        el.id = "position-option-" + choices.length; el.setAttribute("role", "option"); el.setAttribute("aria-selected", "false");
        el.textContent = label; el.dataset.value = value;
        el.addEventListener("mousedown", e => e.preventDefault());
        el.addEventListener("click", () => choose(value)); choices.push(el); panel.appendChild(el);
      }
      const matches = options.filter(v => !term || normal(v).includes(term));
      matches.forEach(v => add(v, v, false));
      if (q && !options.some(v => v === q)) add('Dùng vị trí tự nhập: ' + q, q, true);
    }
    function open(filter) {
      closeAllSelects(host); render(filter); host.classList.add("open"); input.setAttribute("aria-expanded", "true");
    }
    input.addEventListener("focus", () => open(input.value));
    input.addEventListener("click", () => { if (!host.classList.contains("open")) open(input.value); });
    input.addEventListener("input", () => { open(input.value); scheduleSync(); });
    input.addEventListener("blur", () => { close(); });
    toggle.addEventListener("mousedown", e => e.preventDefault());
    toggle.addEventListener("click", () => {
      if (host.classList.contains("open")) close();
      else { input.focus(); open(""); }
    });
    input.addEventListener("keydown", e => {
      if (e.key === "Escape") { close(); return; }
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault(); if (!host.classList.contains("open")) open(input.value);
        if (choices.length) highlight(active < 0 ? (e.key === "ArrowDown" ? 0 : choices.length-1) : (active + (e.key === "ArrowDown" ? 1 : -1) + choices.length) % choices.length);
      } else if (e.key === "Enter") {
        e.preventDefault(); if (host.classList.contains("open") && choices[active]) choose(choices[active].dataset.value);
        else { api.setValue(input.value); close(); }
      }
    });
    api.setValue = function (v, silent) { input.value = typeof v === "string" ? v.trim() : ""; if (!silent) scheduleSync(); if (host.classList.contains("open")) render(input.value); };
    api.clear = () => api.setValue("", true);
    Object.defineProperty(api, "value", {get: () => input.value.trim()});
    host._api = api; host._closeSelect = close;
    return api;
  }

  function closeAllSelects(except) {
    $$(".select-host.open, .multiselect-host.open").forEach(h => {
      if (h !== except) { if (h._closeSelect) h._closeSelect(); else h.classList.remove("open"); }
    });
  }

  document.addEventListener("click", (e) => {
    const path = e.composedPath();
    const inside = selector => path.some(node => node instanceof Element && node.matches(selector));
    if (!inside(".select-host,.multiselect-host")) closeAllSelects();
    if (!inside(".datepicker")) closeAllDatepickers();
  });

  /* ---------------- datepicker ---------------- */
  function closeAllDatepickers() {
    $$(".datepicker.open").forEach(el => el.classList.remove("open"));
  }
  function pad2(n) { return String(n).padStart(2, "0"); }

  function initDatepicker(input) {
    const wrap = input.closest(".datepicker");
    const panel = document.createElement("div");
    panel.className = "dp-panel";
    wrap.appendChild(panel);

    let viewYear, viewMonth;
    const today = new Date();

    function parse() {
      const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(input.value.trim());
      if (!m) return null;
      const d = +m[1], mo = +m[2], y = +m[3];
      if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
      const dt = new Date(y, mo - 1, d);
      if (dt.getDate() !== d || dt.getMonth() !== mo - 1) return null;
      return dt;
    }

    function render() {
      const sel = parse();
      if (viewYear === undefined) {
        const cur = sel || today;
        viewYear = cur.getFullYear();
        viewMonth = cur.getMonth();
      }
      const first = new Date(viewYear, viewMonth, 1);
      const startDow = (first.getDay() + 6) % 7;
      const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
      const prevDays = new Date(viewYear, viewMonth, 0).getDate();

      let html = '<div class="dp-head">' +
        '<button type="button" data-nav="-1" aria-label="Trước">&#8249;</button>' +
        '<span class="dp-title">Tháng ' + (viewMonth + 1) + ' ' + viewYear + '</span>' +
        '<button type="button" data-nav="1" aria-label="Sau">&#8250;</button></div>' +
        '<div class="dp-grid">';
      ["T2", "T3", "T4", "T5", "T6", "T7", "CN"].forEach(d => { html += '<div class="dp-dow">' + d + "</div>"; });

      for (let i = startDow - 1; i >= 0; i--) {
        html += '<div class="dp-day other">' + (prevDays - i) + "</div>";
      }
      for (let d = 1; d <= daysInMonth; d++) {
        const isToday = d === today.getDate() && viewMonth === today.getMonth() && viewYear === today.getFullYear();
        const isSel = sel && d === sel.getDate() && viewMonth === sel.getMonth() && viewYear === sel.getFullYear();
        let cls = "dp-day";
        if (isToday) cls += " today";
        if (isSel) cls += " selected";
        html += '<div class="' + cls + '" data-day="' + d + '">' + d + "</div>";
      }
      const total = startDow + daysInMonth;
      const trail = (7 - (total % 7)) % 7;
      for (let d = 1; d <= trail; d++) { html += '<div class="dp-day other">' + d + "</div>"; }
      html += "</div>";
      panel.innerHTML = html;

      panel.querySelectorAll("[data-nav]").forEach(btn => {
        btn.addEventListener("click", () => {
          viewMonth += +btn.dataset.nav;
          if (viewMonth < 0) { viewMonth = 11; viewYear--; }
          if (viewMonth > 11) { viewMonth = 0; viewYear++; }
          render();
        });
      });
      panel.querySelectorAll(".dp-day[data-day]").forEach(day => {
        day.addEventListener("click", () => {
          input.value = pad2(+day.dataset.day) + "/" + pad2(viewMonth + 1) + "/" + viewYear;
          input.dispatchEvent(new Event("input", { bubbles: true }));
          wrap.classList.remove("open");
        });
      });
    }

    function openPanel() {
      closeAllDatepickers();
      wrap.classList.add("open");
      render();
    }

    input.addEventListener("focus", () => { if (!wrap.classList.contains("open")) openPanel(); });
    input.addEventListener("click", (e) => { e.stopPropagation(); openPanel(); });
    wrap.querySelector(".datepicker-btn").addEventListener("click", (e) => {
      e.stopPropagation();
      if (wrap.classList.contains("open")) wrap.classList.remove("open");
      else openPanel();
    });
    input.addEventListener("input", () => {
      let v = input.value.replace(/[^\d]/g, "").slice(0, 8);
      if (v.length >= 5) v = v.slice(0, 2) + "/" + v.slice(2, 4) + "/" + v.slice(4);
      else if (v.length >= 3) v = v.slice(0, 2) + "/" + v.slice(2);
      input.value = v;
    });
    input.addEventListener("blur", () => {
      const d = parse();
      if (d) input.value = pad2(d.getDate()) + "/" + pad2(d.getMonth() + 1) + "/" + d.getFullYear();
      setTimeout(() => wrap.classList.remove("open"), 150);
    });
  }

  /* ---------------- multiselect ---------------- */
  function createMultiselect(host, options, onChange) {
    host.classList.add("multiselect-host");
    const placeholder = host.dataset.placeholder || "Chọn";
    let selected = [];
    host.replaceChildren();
    const trigger = document.createElement("div");
    trigger.className = "multiselect-trigger";
    const content = document.createElement("div");
    content.className = "chips";
    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "multi-toggle";
    toggle.id = "languages";
    toggle.setAttribute("aria-label", "Chọn ngoại ngữ");
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-controls", "languages-options");
    toggle.innerHTML = CHEVRON;
    trigger.append(content, toggle);
    host.appendChild(trigger);
    const panel = document.createElement("div");
    panel.className = "select-panel";
    panel.id = "languages-options";
    panel.setAttribute("role", "group");
    panel.setAttribute("aria-label", "Danh sách ngoại ngữ");
    host.appendChild(panel);

    function setOpen(open) {
      if (open) closeAllSelects(host);
      host.classList.toggle("open", open);
      toggle.setAttribute("aria-expanded", String(open));
    }
    host._closeSelect = () => setOpen(false);
    function changed() {
      renderTrigger();
      renderPanel();
      if (onChange) onChange(selected.slice());
    }
    function renderTrigger() {
      content.replaceChildren();
      if (!selected.length) {
        const label = document.createElement("span");
        label.className = "placeholder";
        label.textContent = placeholder;
        content.appendChild(label);
        return;
      }
      selected.forEach(v => {
        const chip = document.createElement("span");
        chip.className = "chip";
        const label = document.createElement("span");
        label.textContent = v;
        const remove = document.createElement("button");
        remove.type = "button";
        remove.setAttribute("aria-label", "Xoá " + v);
        remove.textContent = "×";
        remove.addEventListener("click", e => {
          e.stopPropagation();
          selected = selected.filter(x => x !== v);
          changed();
          toggle.focus();
        });
        chip.append(label, remove);
        content.appendChild(chip);
      });
    }
    function renderPanel() {
      panel.replaceChildren();
      options.forEach(opt => {
        const el = document.createElement("button");
        el.type = "button";
        const checked = selected.includes(opt);
        el.className = "multi-option" + (checked ? " checked" : "");
        el.setAttribute("aria-pressed", String(checked));
        const box = document.createElement("span");
        box.className = "multi-box";
        box.setAttribute("aria-hidden", "true");
        const label = document.createElement("span");
        label.textContent = opt;
        el.append(box, label);
        el.addEventListener("click", () => {
          const index = options.indexOf(opt);
          selected = checked ? selected.filter(x => x !== opt) : [...selected, opt];
          changed();
          panel.children[index].focus({preventScroll:true});
        });
        panel.appendChild(el);
      });
    }
    trigger.addEventListener("click", () => setOpen(!host.classList.contains("open")));
    host.addEventListener("keydown", e => {
      if (e.key === "Escape" && host.classList.contains("open")) {
        e.preventDefault(); setOpen(false); toggle.focus();
      }
      if (e.key === "ArrowDown" && e.target === toggle) {
        e.preventDefault(); setOpen(true); panel.firstElementChild?.focus();
      }
    });
    renderTrigger();
    renderPanel();
    return {
      get value() { return selected.slice(); },
      set value(v) {
        selected = [...new Set((Array.isArray(v) ? v : []).filter(x => options.includes(x)))];
        changed();
      }
    };
  }

  /* ---------------- selects init ---------------- */
  const YEAR_OPTIONS = DATA.years;
  const selects = {};

  selects.position = createPositionSelect($('[data-select="position"]'), DATA.positions);
  selects.martialStatus = createSelect($('[data-select="martialStatus"]'), DATA.martialStatus);
  selects.country = createSelect($('[data-select="country"]'), DATA.countries);
  selects.folk = createSelect($('[data-select="folk"]'), DATA.folks);
  selects.word = createSelect($('[data-select="word"]'), DATA.skills);
  selects.excel = createSelect($('[data-select="excel"]'), DATA.skills);
  selects.classification = createSelect($('[data-select="classification"]'), DATA.classifications);

  selects.fromYear = createSelect($('[data-select="fromYear"]'), YEAR_OPTIONS, {
    onChange: function (v) {
      const list = v ? YEAR_OPTIONS.filter(y => +y >= +v) : YEAR_OPTIONS;
      selects.toYear.setOptions(list);
      if (v) selects.toYear.enable(); else selects.toYear.disable();
    }
  });
  selects.toYear = createSelect($('[data-select="toYear"]'), YEAR_OPTIONS);
  selects.toYear.disable();

  selects.city = createSelect($('[data-select="city"]'), PROVINCES.map(p => p.name), {
    onChange: function (name) {
      const p = PROVINCES.find(x => x.name === name);
      const districts = p ? p.districts : [];
      selects.district.clear();
      selects.district.setOptions(districts.map(d => d.name));
      selects.ward.setOptions([]);
      if (districts.length) selects.district.enable(); else selects.district.disable();
      selects.ward.disable();
    }
  });
  selects.district = createSelect($('[data-select="district"]'), []);
  selects.ward = createSelect($('[data-select="ward"]'), []);
  selects.district.disable();
  selects.ward.disable();

  const baseDistrictSet = selects.district.setValue;
  selects.district.setValue = function (val, silent) {
    baseDistrictSet.call(selects.district, val, silent);
    const p = PROVINCES.find(x => x.name === selects.city.value);
    const d = p ? p.districts.find(x => x.name === val) : null;
    const wards = d ? d.wards : [];
    selects.ward.setOptions(wards.map(w => w.name));
    if (wards.length) selects.ward.enable(); else selects.ward.disable();
    if (!silent) scheduleSync();
  };

  const languageSelect = createMultiselect($('[data-multi="languages"]'), DATA.languages, function (vals) {
    state.languages = vals;
    renderLanguages();
    scheduleSync();
  });

  initDatepicker($("#birthdate"));

  /* ---------------- avatar ---------------- */
  const avatarInput = $("#avatarInput");
  const previewAvatar = $("#previewAvatar");
  const avatarEmpty = $("#avatarEmpty");
  const avatarPreviewWrap = $("#avatarPreviewWrap");
  const avatarPreview = $("#avatarPreview");
  previewAvatar.addEventListener("load", scheduleSync);

  function openFileDialog() { avatarInput.click(); }
  $("#addAvatarBtn").addEventListener("click", openFileDialog);
  $("#changeAvatarBtn").addEventListener("click", openFileDialog);

  function setAvatar(data) {
    state.avatar = data || "";
    if (state.avatar) previewAvatar.src = state.avatar; else previewAvatar.removeAttribute("src");
    scheduleSync();
    if (state.avatar) avatarPreview.src = state.avatar; else avatarPreview.removeAttribute("src");
    avatarEmpty.classList.toggle("hidden", !!state.avatar);
    avatarPreviewWrap.classList.toggle("hidden", !state.avatar);
  }

  // Both the file picker and clipboard use the same validation and crop pipeline.
  async function processAvatar(file) {
    if (!file) return;
    if (!/^(image\/(jpeg|png|webp|gif|bmp))$/.test(file.type)) { toast("Chọn ảnh JPG, PNG, WEBP, GIF hoặc BMP."); return; }
    if (file.size > 5 * 1024 * 1024) { toast("Ảnh tối đa 5MB."); return; }
    const generation = ++avatarGeneration;
    avatarBusy = true;
    const url = URL.createObjectURL(file);
    try {
      const img = new Image(); img.src = url; await img.decode();
      const w = img.naturalWidth, h = img.naturalHeight;
      if (!w || !h || w * h > 40e6) throw new Error("Ảnh quá lớn hoặc không hợp lệ.");
      const ratio = 38.6 / 51.6;
      const sw = Math.min(w, h * ratio), sh = Math.min(h, w / ratio);
      const scale = Math.min(1, 900 / Math.max(sw, sh));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(sw * scale)); canvas.height = Math.max(1, Math.round(sh * scale));
      const ctx = canvas.getContext("2d"); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, (w-sw)/2, (h-sh)/2, sw, sh, 0, 0, canvas.width, canvas.height);
      if (generation === avatarGeneration) { setAvatar(canvas.toDataURL("image/jpeg", 0.9)); return true; }
    } catch (err) { if (generation === avatarGeneration) toast("Không xử lý được ảnh: " + err.message); }
    finally { URL.revokeObjectURL(url); if (generation === avatarGeneration) avatarBusy = false; }
    return false;
  }
  avatarInput.addEventListener("change", () => {
    const file = avatarInput.files && avatarInput.files[0];
    avatarInput.value = "";
    if (file) void processAvatar(file);
  });

  const pasteAvatarBtn = $("#pasteAvatarBtn");
  const isImage = type => /^image\/(jpeg|png|webp|gif|bmp)$/.test(type || "");
  document.addEventListener("paste", event => {
    // Preserve ordinary text pasting, and only accept images in the visible personal tab.
    if ($("#step-0").hidden || !pasteAvatarBtn.getClientRects().length) return;
    const clipboard = event.clipboardData;
    if (!clipboard) return;
    const item = Array.from(clipboard.items || []).find(i => i.kind === "file" && isImage(i.type));
    const file = (item && item.getAsFile()) || Array.from(clipboard.files || []).find(f => isImage(f.type));
    if (!file) return;
    event.preventDefault();
    void processAvatar(file).then(ok => { if (ok) toast("Đã dán ảnh chân dung."); });
  });
  pasteAvatarBtn.addEventListener("click", async () => {
    pasteAvatarBtn.focus();
    // Clipboard.read requires a secure context and may request browser permission.
    // Ctrl+V uses the paste event instead, including when the read API is unavailable.
    if (!navigator.clipboard || typeof navigator.clipboard.read !== "function") {
      toast("Copy ảnh rồi nhấn Ctrl + V (Mac: ⌘ + V)."); return;
    }
    try {
      const entries = await navigator.clipboard.read();
      for (const entry of entries) {
        const type = entry.types.find(isImage);
        if (type) {
          const blob = await entry.getType(type);
          if (await processAvatar(blob)) toast("Đã dán ảnh chân dung.");
          return;
        }
      }
      toast("Clipboard chưa có ảnh. Hãy copy ảnh rồi thử lại.");
    } catch (err) { toast("Copy ảnh rồi nhấn Ctrl + V (Mac: ⌘ + V)."); }
  });
  $("#removeAvatarBtn").addEventListener("click", () => {
    avatarGeneration++; avatarBusy = false; avatarInput.value = ""; setAvatar("");
  });

  /* ---------------- dynamic rows ---------------- */
  function renumber(list, prefix) {
    list.forEach((item, i) => { item.name = prefix + (i + 1); });
  }

  function buildRow(item, prefix, container, placeholder, list, onChange) {
    const wrap = document.createElement("div");
    wrap.className = "w-full";
    const row = document.createElement("div");
    row.className = "row-input";

    const input = document.createElement("input");
    input.type = "text";
    input.className = "cv-input";
    input.name = item.name;
    input.placeholder = placeholder + " " + (list.indexOf(item) + 1);
    input.value = item.value || "";
    input.addEventListener("input", () => {
      item.value = input.value;
      if (onChange) onChange();
    });
    row.appendChild(input);

    if (list.length > 1) {
      const rm = document.createElement("button");
      rm.type = "button";
      rm.className = "btn-remove";
      rm.title = "Xoá";
      rm.innerHTML = '<svg class="ico"><use href="#i-trash"></use></svg>';
      rm.addEventListener("click", () => {
        list.splice(list.indexOf(item), 1);
        renumber(list, prefix);
        reflow(container, list, prefix, placeholder, onChange);
      });
      row.appendChild(rm);
    }
    wrap.appendChild(row);
    container.appendChild(wrap);
    return wrap;
  }

  function reflow(container, list, prefix, placeholder, onChange) {
    container.innerHTML = "";
    list.forEach(item => buildRow(item, prefix, container, placeholder, list, onChange));
    if (onChange) onChange();
  }

  const hobbyList = $("#hobbyList");
  const purposeList = $("#purposeList");

  function renderHobbies() { reflow(hobbyList, state.hobbies, "hobby", "Nhập sở thích", scheduleSync); }
  function renderPurposes() { reflow(purposeList, state.purposes, "purpose", "Mục tiêu", scheduleSync); }

  $("#addHobbyBtn").addEventListener("click", () => {
    state.hobbies.push({ name: "", value: "" });
    renumber(state.hobbies, "hobby");
    renderHobbies();
  });
  $("#addPurposeBtn").addEventListener("click", () => {
    state.purposes.push({ name: "", value: "" });
    renumber(state.purposes, "purpose");
    renderPurposes();
  });
  renderHobbies();
  renderPurposes();

  /* ---------------- experience ---------------- */
  const experienceList = $("#experienceList");

  function addExperience() {
    state.experiences.push({
      id: expSeq++,
      fromMonth: "", fromYear: "",
      toMonth: "", toYear: "",
      companyName: "", positionAgo: "", desPositionAgo: ""
    });
    renderExperiences();
    scheduleSync();
  }

  function renderExperiences() {
    experienceList.innerHTML = "";
    state.experiences.forEach(item => {
      const box = document.createElement("div");
      box.className = "stack exp-item";
      box.dataset.id = item.id;
      box.innerHTML =
        '<div class="exp-dates">' +
          '<label class="label full">Từ tháng / năm:</label>' +
          '<div class="select-host" data-slot="fromMonth" data-placeholder="Chọn tháng"></div>' +
          '<div class="select-host" data-slot="fromYear" data-placeholder="Chọn năm"></div>' +
          '<label class="label full">Đến tháng / năm:</label>' +
          '<div class="select-host" data-slot="toMonth" data-placeholder="Chọn tháng"></div>' +
          '<div class="select-host" data-slot="toYear" data-placeholder="Chọn năm"></div>' +
        "</div>" +
        '<div><label class="label">Tên công ty:</label>' +
          '<input type="text" class="cv-input" data-field="companyName" placeholder="Tên công ty"><p class="err"></p></div>' +
        '<div><label class="label">Vị trí công việc:</label>' +
          '<input type="text" class="cv-input" data-field="positionAgo" placeholder="Bạn từng làm chức vụ gì?"><p class="err"></p></div>' +
        '<div><label class="label">Mô tả công việc:</label>' +
          '<textarea class="cv-input" data-field="desPositionAgo" placeholder="Nhập mô tả công việc; Enter để thêm dòng -"></textarea><p class="err"></p></div>' +
        '<div><button type="button" class="btn-trash">' +
          '<svg class="ico"><use href="#i-trash"></use></svg> Xoá công ty</button></div>';

      box.querySelectorAll("[data-slot]").forEach(slot => {
        createSelect(slot, slot.dataset.slot.indexOf("Month") !== -1 ? DATA.months : YEAR_OPTIONS, {
          onChange: function (v) {
            item[slot.dataset.slot] = v;
            scheduleSync();
          }
        });
        slot._api.setValue(item[slot.dataset.slot], true);
      });

      box.querySelectorAll("[data-field]").forEach(inp => {
        const field = inp.dataset.field;
        inp.value = item[field] || "";
        if (field === "desPositionAgo") {
          const insertBulletLine = () => {
            const start = inp.selectionStart, end = inp.selectionEnd;
            const nextLine = inp.value.slice(end).split("\n", 1)[0];
            // Avoid doubling a marker when splitting immediately before one.
            inp.setRangeText(/^\s*[-•–—]\s/.test(nextLine) ? "\n" : "\n- ", start, end, "end");
            inp.dispatchEvent(new Event("input", {bubbles:true}));
          };
          inp.addEventListener("keydown", e => {
            if (e.key !== "Enter" || e.isComposing || e.keyCode === 229 || e.ctrlKey || e.metaKey || e.altKey) return;
            e.preventDefault();
            insertBulletLine();
          });
          // Virtual keyboards may dispatch beforeinput instead of keydown.
          inp.addEventListener("beforeinput", e => {
            if (e.isComposing || !e.cancelable || !["insertLineBreak", "insertParagraph"].includes(e.inputType)) return;
            e.preventDefault();
            insertBulletLine();
          });
        }
        inp.addEventListener("input", () => {
          item[field] = inp.value;
          scheduleSync();
        });
      });

      box.querySelector(".btn-trash").addEventListener("click", () => {
        state.experiences = state.experiences.filter(x => x.id !== item.id);
        renderExperiences();
        scheduleSync();
      });

      experienceList.appendChild(box);
    });
  }

  $("#addExpBtn").addEventListener("click", addExperience);
  addExperience();

  /* ---------------- preview sync ---------------- */
  function getFormValues() {
    const val = id => { const el = $("#" + id); return el ? el.value.trim() : ""; };
    const genderEl = $('input[name="gender"]:checked');
    const parts = [val("street"), selects.ward.value, selects.district.value, selects.city.value].filter(Boolean);
    return {
      fullname: val("fullname"),
      position: selects.position.value,
      birthdate: val("birthdate"),
      gender: genderEl ? genderEl.value : "",
      identify: val("identify"),
      martialStatus: selects.martialStatus.value,
      country: selects.country.value,
      folk: selects.folk.value,
      phone: val("phone"),
      email: val("email"),
      address: val("addressOverride") || parts.join(", "),word: selects.word.value,
      excel: selects.excel.value,
      degree: val("degree"),
      fromYear: selects.fromYear.value,
      toYear: selects.toYear.value,
      school: val("school"),
      major: val("major"),
      classification: selects.classification.value,
      introducer: val("introducer")
    };
  }

  function renderLanguages() { scheduleSync(); }
  function getImageModel() {
    return { values: getFormValues(), mask: $("#maskContact").checked,
      experiences: state.experiences.map(e=>({...e})),
      hobbies: state.hobbies.map(h=>h.value), purposes: state.purposes.map(p=>p.value),
      languages: [...state.languages] };
  }
  let lastPreviewError = "";
  function sync() {
    try {
      window.FinnieImageCV.render($("#capture-cv"), getImageModel(), previewAvatar);
      lastPreviewError = "";
      window.dispatchEvent(new Event("cv-preview-rendered"));
    } catch (err) {
      if (lastPreviewError !== err.message) { lastPreviewError = err.message; toast(err.message); }
      console.error(err);
    }
  }
  $("#maskContact").addEventListener("change",scheduleSync);
  window.FinnieImageCV.fontsReady.then(scheduleSync).catch(console.warn);

  function scheduleSync() {
    if (!pendingSync) pendingSync = requestAnimationFrame(() => { pendingSync = 0; sync(); });
  }
  function flushSync() { if (pendingSync) cancelAnimationFrame(pendingSync); pendingSync = 0; sync(); }
  $("#cvForm").addEventListener("input", (e) => {
    if (e.target.matches('input[type="text"], textarea') && !e.target.closest(".select-search")) scheduleSync();
  });
  $("#cvForm").addEventListener("change", (e) => {
    if (e.target.matches('input[type="radio"]')) scheduleSync();
  });
  $("#cvForm").addEventListener("submit", e => { e.preventDefault(); doExportImage(); });

  /* ---------------- validation ---------------- */
  function validate() {
    $$(".validation-error").forEach(el => el.remove());
    $$('[aria-invalid="true"]').forEach(el => { el.removeAttribute("aria-invalid"); if ((el.getAttribute("aria-describedby") || "").startsWith("validation-")) el.removeAttribute("aria-describedby"); });
    const errors = [];
    function fail(el, message) {
      if (!el) return;
      const target = el.closest(".field, .exp-dates") || el.parentElement;
      const hint = document.createElement("p"); hint.className = "validation-error";
      hint.id = "validation-" + errors.length; hint.textContent = message;
      hint.setAttribute("role", "alert"); target.appendChild(hint);
      const focus = el.matches("input,textarea,button") ? el : el.querySelector("button") || el;
      focus.setAttribute("aria-invalid", "true"); focus.setAttribute("aria-describedby", hint.id); errors.push({el:focus,message});
    }
    const v = getFormValues();
    const field = key => $('[data-select="' + key + '"]');
    if (!v.fullname) fail($("#fullname"), "Nhập họ và tên.");
    if (!v.position) fail($("#position"), "Nhập hoặc chọn vị trí ứng tuyển.");
    const phone = v.phone.replace(/[ .()-]/g, "");
    if (phone && !/^\+?\d{7,15}$/.test(phone)) fail($("#phone"), "Nhập số điện thoại hợp lệ (7–15 chữ số, có thể có mã quốc gia).");
    if (!selects.city.value && !$("#addressOverride").value.trim()) fail(field("city"), "Chọn tỉnh/thành phố hoặc nhập địa chỉ tự do.");
    if (v.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email) && !/^@[A-Za-z0-9_]{1,32}$/.test(v.email)) fail($("#email"), "Nhập email hợp lệ hoặc @username Telegram (chữ, số, dấu gạch dưới; tối đa 32 ký tự).");
    if (v.birthdate) {
      const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(v.birthdate);
      const date = m ? new Date(+m[3], +m[2]-1, +m[1]) : null;
      if (!date || +m[3] < 1900 || date.getFullYear() !== +m[3] || date.getMonth() !== +m[2]-1 || date.getDate() !== +m[1] || date > new Date()) fail($("#birthdate"), "Ngày sinh không hợp lệ hoặc nằm trong tương lai.");
    }
    if (v.identify && !(/^(\d{9}|\d{12})$/.test(v.identify) || /^(?=[A-Za-z0-9]{5,20}$)(?=.*[A-Za-z])(?=.*\d)[A-Za-z0-9]+$/.test(v.identify))) fail($("#identify"), "Nhập CCCD/CMND 9 hoặc 12 số, hoặc mã hộ chiếu gồm chữ và số (5–20 ký tự).");
    if (v.fromYear && v.toYear && +v.toYear < +v.fromYear) fail(field("toYear"), "Năm kết thúc không được trước năm bắt đầu.");
    state.experiences.forEach(e => {
      const box = $('.exp-item[data-id="' + e.id + '"]');
      if (!box) return;
      const start = +e.fromYear * 12 + (DATA.months.indexOf(e.fromMonth) + 1 || 1);
      const end = +e.toYear * 12 + (DATA.months.indexOf(e.toMonth) + 1 || 12);
      if (e.fromMonth && !e.fromYear) fail($('[data-slot="fromYear"]', box), "Chọn năm bắt đầu.");
      if (e.toMonth && !e.toYear) fail($('[data-slot="toYear"]', box), "Chọn năm kết thúc.");
      if (e.fromYear && e.toYear && start > end) fail($('[data-slot="toYear"]', box), "Thời gian kết thúc không được trước thời gian bắt đầu.");
    });
    if (errors.length) { toast(errors[0].message); if (typeof window.revealCVField === "function") window.revealCVField(errors[0].el); errors[0].el.focus(); errors[0].el.scrollIntoView({block:"center"}); return false; }
    return true;
  }

  /* Explicit local draft; no personal data is persisted without a click. */
  const DRAFT_KEY = "pu88.cv.draft.v1";
  const draftFields = ["fullname","birthdate","identify","phone","email","street","addressOverride","degree","school","major","introducer"];
  function snapshot() {
    return {version:1, fields:Object.fromEntries(draftFields.map(k => [k,$("#"+k).value])),
      selects:Object.fromEntries(Object.keys(selects).map(k => [k,selects[k].value])),
      gender:getFormValues().gender, hobbies:state.hobbies, purposes:state.purposes,
      experiences:state.experiences, languages:state.languages, avatar:state.avatar};
  }
  function updateDraftStatus() {
    try { const exists = !!localStorage.getItem(DRAFT_KEY); $("#restoreDraftBtn").disabled = !exists; $("#clearDraftBtn").disabled = !exists; }
    catch (_) { $("#restoreDraftBtn").disabled = true; $("#clearDraftBtn").disabled = true; }
  }
  $("#saveDraftBtn").addEventListener("click", () => {
    if (avatarBusy) { toast("Ảnh đang xử lý."); return; }
    if (!confirm("Lưu dữ liệu cá nhân và ảnh CV trên trình duyệt này? Không nên lưu trên thiết bị dùng chung.")) return;
    try { localStorage.setItem(DRAFT_KEY, JSON.stringify(snapshot())); updateDraftStatus(); toast("Đã lưu bản nháp trên thiết bị này."); }
    catch (_) { toast("Không lưu được bản nháp: bộ nhớ đầy hoặc bị chặn."); }
  });
  $("#restoreDraftBtn").addEventListener("click", () => {
    if (!confirm("Khôi phục bản nháp sẽ thay thế nội dung đang nhập. Tiếp tục?")) return;
    try {
      const raw = JSON.parse(localStorage.getItem(DRAFT_KEY));
      if (!raw || raw.version !== 1 || !raw.fields || !raw.selects) throw new Error("Bản nháp không hợp lệ.");
      const clean = v => typeof v === "string" ? v : "";
      const list = (v, prefix) => (Array.isArray(v) && v.length ? v : [{value:""}]).map((x,i) => ({name:prefix+(i+1), value:clean(x && x.value)}));
      draftFields.forEach(k => $("#"+k).value = clean(raw.fields[k]));
      ["position","martialStatus","country","folk","word","excel","classification","fromYear","toYear","city","district","ward"].forEach(k => selects[k].setValue(clean(raw.selects[k])));
      $$('input[name="gender"]').forEach(el => el.checked = el.value === raw.gender);
      state.hobbies = list(raw.hobbies,"hobby"); state.purposes = list(raw.purposes,"purpose");
      state.experiences = (Array.isArray(raw.experiences) ? raw.experiences : []).map(e => {
        const item = {id:expSeq++}; ["fromMonth","fromYear","toMonth","toYear","companyName","positionAgo","desPositionAgo"].forEach(k => item[k] = clean(e && e[k])); return item;
      });
      languageSelect.value = Array.isArray(raw.languages) ? raw.languages : [];
      avatarGeneration++; avatarBusy = false;
      setAvatar(/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(clean(raw.avatar)) ? raw.avatar : "");
      renderHobbies(); renderPurposes(); renderExperiences(); flushSync();
      toast("Đã khôi phục bản nháp.");
    } catch (err) { toast("Không khôi phục được bản nháp."); console.error(err); }
  });
  $("#clearDraftBtn").addEventListener("click", () => {
    if (!confirm("Xoá bản nháp đã lưu trên trình duyệt? Nội dung đang nhập không bị xoá.")) return;
    try { localStorage.removeItem(DRAFT_KEY); updateDraftStatus(); toast("Đã xoá bản nháp."); } catch (_) { toast("Không xoá được bản nháp."); }
  });
  updateDraftStatus();

  async function doExportImage() {
    if (exporting) return;
    if (avatarBusy) { toast("Ảnh đang xử lý, vui lòng thử lại."); return; }
    if (!validate()) return;
    exporting = true;
    const form = $("#cvForm"), button = $("#submitBtn");
    const controls = [button,$("#imageFormat"),$("#imageScale"),$("#maskContact")];
    form.inert = true; controls.forEach(b=>b.disabled=true); button.setAttribute("aria-busy","true");
    try {
      flushSync();
      const type=$("#imageFormat").value, scale=Number($("#imageScale").value);
      await window.FinnieImageCV.download($("#capture-cv"),getImageModel(),previewAvatar,type,scale);
      toast("Đã tạo ảnh " + type.toUpperCase() + ". Kiểm tra thư mục tải xuống.");
    } catch (err) { console.error(err); toast("Không thể xuất ảnh: " + err.message); }
    finally { exporting=false;form.inert=false;controls.forEach(b=>b.disabled=false);button.removeAttribute("aria-busy"); }
  }
  $("#submitBtn").addEventListener("click",doExportImage);

  /* Keep a fixed logical canvas width, without changing its actual resolution. */
  (function initPaperFit() {
    const wrap=$("#paperWrap"), paper=$("#capture-cv");
    function fit() {
      const avail=wrap.clientWidth;if(!avail)return;
      let w=Math.min(avail,1024);
      if(window.innerWidth>=1024 && $("#previewFitBtn").getAttribute("aria-pressed")==="true") {
        const h=wrap.parentElement.clientHeight-16;
        if(h>0)w=Math.min(w,h*paper.width/Math.max(1,paper.height));
      }
      paper.style.width=Math.max(1,Math.floor(w))+"px";
    }
    window.addEventListener("resize",fit);window.addEventListener("cv-preview-rendered",fit);
    if(typeof ResizeObserver!=="undefined"){const observer=new ResizeObserver(fit);observer.observe(wrap);}
    fit();
  })();

  /* ---------------- splitter drag ---------------- */
  (function initSplitter() {
    const splitter = $("#splitter");
    const left = $("#panelLeft");
    const right = $("#panelRight");
    const gutter = $("#gutter");
    if (!splitter || !gutter) return;

    let dragging = false;

    function onDown(e) {
      if (window.innerWidth < 1024) return;
      dragging = true;
      document.body.style.userSelect = "none";
      e.preventDefault();
    }
    function onMove(e) {
      if (!dragging) return;
      const rect = splitter.getBoundingClientRect();
      const clientX = e.touches ? e.touches[0].clientX : e.clientX;
      const available = rect.width - gutter.offsetWidth;
      const min = Math.min(440, available / 2);
      let x = clientX - rect.left;
      x = Math.max(min, Math.min(available - min, x));
      const fraction = x / available;
      left.style.width = `calc(${fraction * 100}% - ${fraction * gutter.offsetWidth}px)`;
      right.style.width = `calc(${(1-fraction) * 100}% - ${(1-fraction) * gutter.offsetWidth}px)`;
    }
    function onUp() {
      if (!dragging) return;
      dragging = false;
      document.body.style.userSelect = "";
    }

    gutter.addEventListener("mousedown", onDown);
    gutter.addEventListener("touchstart", onDown, { passive: false });
    document.addEventListener("mousemove", onMove);
    document.addEventListener("touchmove", onMove, { passive: false });
    document.addEventListener("mouseup", onUp);
    document.addEventListener("touchend", onUp);
  })();

  renderLanguages();
  flushSync();
})();
