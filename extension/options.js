// Zo Co-browse — Options / Settings Logic

const $ = (sel) => document.querySelector(sel);

// ---- Theme ----
const THEME_STORAGE_KEY = 'cobrowse_theme';
const OPTIONS_THEME_SELECTOR = 'options-theme';

// Theme names indexed by value (empty = system)
const THEME_NAMES = {
  '': 'System',
  'dark': 'Observatory Dark',
  'light': 'Observatory Light',
  'sepia': 'Sepia',
  'forest': 'Forest',
  'ocean': 'Ocean',
};

function loadOptionsTheme() {
  chrome.storage.sync.get(THEME_STORAGE_KEY, (result) => {
    const theme = result[THEME_STORAGE_KEY] || '';
    const effective = theme || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    document.documentElement.setAttribute('data-theme', effective);
    const sel = document.getElementById(OPTIONS_THEME_SELECTOR);
    if (sel) sel.value = theme;
  });
}

function applyOptionsTheme(theme) {
  const effective = theme || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  document.documentElement.setAttribute('data-theme', effective);
  chrome.storage.sync.set({ [THEME_STORAGE_KEY]: theme });
}

// ---- TTS voice picker (#64) ----
// The speak path in sidepanel.js already passes voiceName from `zoTtsVoice`;
// this populates the chooser from chrome.tts.getVoices(), filtered by the
// configured language prefix. Zero-voice systems get an honest disabled state.
function populateTtsVoices(selected) {
  const sel = document.getElementById('tts-voice');
  if (!sel) return;
  const hint = document.getElementById('tts-voice-hint');
  if (!chrome.tts || typeof chrome.tts.getVoices !== 'function') {
    sel.disabled = true;
    if (hint) hint.textContent = 'Voice enumeration unavailable in this browser.';
    return;
  }
  chrome.tts.getVoices((voices) => {
    const all = Array.isArray(voices) ? voices : [];
    if (!all.length) {
      sel.disabled = true;
      sel.replaceChildren();
      const def = document.createElement('option');
      def.value = '';
      def.textContent = 'System default';
      sel.appendChild(def);
      if (hint) hint.textContent = 'No TTS voices installed on this system.';
      return;
    }
    const lang = (document.getElementById('tts-lang')?.value || '').trim().toLowerCase();
    const langRoot = lang.split('-')[0];
    const filtered = langRoot ? all.filter((v) => String(v.lang || '').toLowerCase().startsWith(langRoot)) : all;
    const list = filtered.length ? filtered : all;
    sel.disabled = false;
    sel.replaceChildren();
    const def = document.createElement('option');
    def.value = '';
    def.textContent = 'System default';
    sel.appendChild(def);
    for (const v of list) {
      const opt = document.createElement('option');
      opt.value = String(v.voiceName || '');
      opt.textContent = `${v.voiceName || 'voice'}${v.lang ? ' — ' + v.lang : ''}`;
      sel.appendChild(opt);
    }
    sel.value = list.some((v) => String(v.voiceName || '') === selected) ? selected : '';
    if (hint) hint.textContent = filtered.length ? '' : `No voices match "${lang}" — showing all.`;
  });
}

// ---- Debug diagnostics (#67) ----
// The background records metadata-only timings while debugMode is on; this
// exports them via clipboard (nothing leaves the browser otherwise) or, only
// on an explicit click, as an anonymous 24h-expiry paste (lib/debug-share.js).
async function refreshDebugControls(on) {
  const btn = document.getElementById('copy-diagnostics');
  const shareBtn = document.getElementById('share-diagnostics');
  const status = document.getElementById('debug-status');
  if (!btn) return;
  btn.disabled = !on;
  if (shareBtn) shareBtn.disabled = !on;
  if (!on) {
    if (status) status.textContent = '';
    const shareStatus = document.getElementById('share-status');
    if (shareStatus) shareStatus.textContent = '';
    return;
  }
  try {
    const resp = await chrome.runtime.sendMessage({ type: 'GET_DEBUG_LOG' });
    if (status) {
      status.textContent = resp && Array.isArray(resp.entries)
        ? `${resp.entries.length} event(s) recorded${resp.dropped ? ` · ${resp.dropped} dropped (ring full)` : ''}`
        : '';
    }
  } catch { /* background unavailable */ }
}

async function shareDiagnostics() {
  const status = document.getElementById('share-status');
  const btn = document.getElementById('share-diagnostics');
  if (!btn) return;
  btn.disabled = true;
  if (status) status.textContent = 'Uploading…';
  try {
    const resp = await chrome.runtime.sendMessage({ type: 'SHARE_DIAGNOSTICS' });
    if (resp && resp.ok && resp.url) {
      await navigator.clipboard.writeText(resp.url).catch(() => {});
      if (status) status.textContent = `Uploaded to ${resp.host} — auto-expires in 24h. Link copied: ${resp.url}`;
    } else {
      if (status) status.textContent = `Share failed: ${(resp && resp.error) || 'no response from background'}`;
    }
  } catch (err) {
    if (status) status.textContent = `Share failed: ${err?.message || err}`;
  } finally {
    btn.disabled = !document.getElementById('debug-mode')?.checked;
  }
}

async function copyDiagnostics() {
  const status = document.getElementById('debug-status');
  const btn = document.getElementById('copy-diagnostics');
  try {
    const resp = await chrome.runtime.sendMessage({ type: 'GET_DEBUG_LOG' });
    const text = JSON.stringify({
      exportedAt: new Date().toISOString(),
      userAgent: navigator.userAgent,
      version: chrome.runtime.getManifest().version,
      ...resp,
    }, null, 2);
    await navigator.clipboard.writeText(text);
    if (btn) btn.textContent = '✅ Copied';
    if (status) status.textContent = `Copied ${resp?.entries?.length ?? 0} event(s) — paste into your bug report.`;
  } catch (err) {
    if (status) status.textContent = `Export failed: ${err?.message || err}`;
  } finally {
    setTimeout(() => { if (btn) btn.textContent = '📋 Copy diagnostics'; }, 2000);
  }
}

// ---- Init ----
document.addEventListener('DOMContentLoaded', async () => {
  loadOptionsTheme();
  // #68: resolve data-i18n attributes (UI strings only — prompts stay English).
  // options.js stays a classic script — lib/ loads via dynamic import().
  import('./lib/i18n.js').then(({ applyI18nDom }) => applyI18nDom()).catch(() => {});
  // Listen for system theme changes when no override is set
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', loadOptionsTheme);
  // #65: follow theme changes made in the sidepanel (or another Settings tab) live.
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'sync' && changes[THEME_STORAGE_KEY]) loadOptionsTheme();
  });

  const form = document.getElementById('settings-form');
  const testBtn = document.getElementById('test-btn');
  const statusMsg = document.getElementById('status-message');
  const tokenInput = document.getElementById('access-token');
  const apiEndpointInput = document.getElementById('api-endpoint');
  const spaceEndpointInput = document.getElementById('space-endpoint');
  const zoWebOriginInput = document.getElementById('zo-web-origin');
  const zoUsernameInput = document.getElementById('zo-username');
  // Jev card (#341)
  const jevEnabledCheck = document.getElementById('jev-enabled');
  const jevKeyInput = document.getElementById('jev-api-key');
  const jevModelInput = document.getElementById('jev-model');
  const jevPickInput = document.getElementById('jev-pick-confidence');
  const jevDoneInput = document.getElementById('jev-done-confidence');
  const jevTestBtn = document.getElementById('jev-test-btn');
  const jevStatus = document.getElementById('jev-status');

  // #339: the username slug derives the two hosts — live, but a hand-edited
  // Advanced field wins (override-not-rewrite, same rule as Mode overrides).
  // lastDerived snapshots the CURRENT username's derivation so a stored value
  // that was itself derived keeps following the username after edits.
  let deriveZoHosts = null;
  try { ({ deriveZoHosts } = await import('./lib/config.js')); } catch { /* lib unavailable */ }
  const lastDerived = { spaceEndpoint: '', webOrigin: '' };
  const fieldFollowsDerivation = (input, key) => {
    const v = (input?.value || '').trim();
    return !v || v === lastDerived[key];
  };
  const applyDerivation = () => {
    if (!deriveZoHosts || !zoUsernameInput) return;
    const hosts = deriveZoHosts(zoUsernameInput.value);
    if (hosts) {
      if (fieldFollowsDerivation(spaceEndpointInput, 'spaceEndpoint')) spaceEndpointInput.value = hosts.spaceEndpoint;
      if (fieldFollowsDerivation(zoWebOriginInput, 'webOrigin')) zoWebOriginInput.value = hosts.webOrigin;
      lastDerived.spaceEndpoint = hosts.spaceEndpoint;
      lastDerived.webOrigin = hosts.webOrigin;
    }
  };
  zoUsernameInput?.addEventListener('input', applyDerivation);
  const modelStatus = document.getElementById('model-status');
  const themeSelect = document.getElementById(OPTIONS_THEME_SELECTOR);

  // Runtime version from the manifest — never a hardcoded (stale) string.
  const versionEl = document.getElementById('ext-version');
  try {
    if (versionEl) versionEl.textContent = `v${chrome.runtime.getManifest().version}`;
  } catch { /* manifest unavailable in tests */ }

  // #412: product-skill install state — one read-only About line. The
  // background writes the state (chrome.storage.session); this only mirrors it.
  try {
    const skillLine = document.getElementById('skill-sync-line');
    if (skillLine && chrome?.storage?.session?.get) {
      const bag = await chrome.storage.session.get('cobrowse_protocol_skill');
      const st = bag?.cobrowse_protocol_skill;
      if (st) {
        skillLine.hidden = false;
        skillLine.textContent = st.installed
          ? `📜 Zo skill: v${st.version || '?'} installed${st.via ? ` (${st.via})` : ''}${Array.isArray(st.files) && st.files.some((f) => !f.ok) ? ' — some reference files failed' : ''}`
          : `📜 Zo skill: not installed${st.reason ? ` — ${st.reason}` : ''} (retries on your next action)`;
      }
    }
  } catch { /* session storage unavailable — line stays hidden */ }

  // Token show/hide — the password field hides the secret from shoulder-surfers
  // but users need to verify a pasted token.
  const tokenToggle = document.getElementById('token-toggle');
  if (tokenToggle) {
    tokenToggle.addEventListener('click', () => {
      const show = tokenInput.type === 'password';
      tokenInput.type = show ? 'text' : 'password';
      tokenToggle.textContent = show ? 'Hide' : 'Show';
      tokenToggle.title = show ? 'Hide token' : 'Show token';
      tokenToggle.setAttribute('aria-label', show ? 'Hide Zo access token' : 'Show Zo access token');
      tokenToggle.setAttribute('aria-pressed', String(show));
    });
  }

  // Jev key show/hide (#341) — same pattern as the Zo token.
  const jevKeyToggle = document.getElementById('jev-key-toggle');
  if (jevKeyToggle && jevKeyInput) {
    jevKeyToggle.addEventListener('click', () => {
      const show = jevKeyInput.type === 'password';
      jevKeyInput.type = show ? 'text' : 'password';
      jevKeyToggle.textContent = show ? 'Hide' : 'Show';
      jevKeyToggle.title = show ? 'Hide key' : 'Show key';
      jevKeyToggle.setAttribute('aria-label', show ? 'Hide Jev API key' : 'Show Jev API key');
      jevKeyToggle.setAttribute('aria-pressed', String(show));
    });
  }

  // Test Jev (#341): one noul probe through the background transport.
  if (jevTestBtn) {
    jevTestBtn.addEventListener('click', async () => {
      jevTestBtn.disabled = true;
      jevStatus.textContent = 'Probing…';
      jevStatus.className = 'inline-status pending';
      try {
        const res = await chrome.runtime.sendMessage({ type: 'JEV_TEST' });
        if (res && res.ok) {
          jevStatus.textContent = `✅ Jev responded in ${res.latencyMs}ms${res.model ? ' (' + res.model + ')' : ''}`;
          jevStatus.className = 'inline-status ok';
        } else {
          jevStatus.textContent = `❌ ${(res && res.error) || 'Jev probe failed.'}`;
          jevStatus.className = 'inline-status err';
        }
      } catch (err) {
        jevStatus.textContent = `❌ ${err.message}`;
        jevStatus.className = 'inline-status err';
      } finally {
        jevTestBtn.disabled = false;
        setTimeout(() => { jevStatus.textContent = ''; jevStatus.className = 'inline-status'; }, 6000);
      }
    });
  }

  // Unsaved-changes dirty tracking. The form saves ONLY on submit, but two
  // controls autosave (model select, quick-action rows) — mark them so they
  // don't falsely flag the form as dirty.
  let dirtyEls = [];
  const markDirty = () => {
    if (dirtyEls.length) return;
    dirtyEls = [...form.querySelectorAll('button[type="submit"]')];
    dirtyEls.forEach((b) => b.classList.add('save-dirty'));
    if (statusMsg && !statusMsg.textContent) {
      statusMsg.textContent = 'Unsaved changes — remember to Save Settings.';
      statusMsg.className = 'inline-status pending';
    }
  };
  const clearDirty = () => {
    dirtyEls.forEach((b) => b.classList.remove('save-dirty'));
    dirtyEls = [];
  };
  form.addEventListener('input', (e) => {
    if (e.target.closest('#quick-actions-list') || e.target.id === 'model') return; // autosave controls
    markDirty();
  });
  form.addEventListener('change', (e) => {
    if (e.target.closest('#quick-actions-list') || e.target.id === 'model') return;
    markDirty();
  });

  // Persona field (the Mode is chosen in the side panel; here we only pin the
  // default persona that executes requests).
  const personaSelect = document.getElementById('persona-select');

  // Theme selector
  if (themeSelect) {
    themeSelect.addEventListener('change', () => applyOptionsTheme(themeSelect.value));
  }

  // ── Section tabs: one pane visible at a time (no page-long scroll) ──
  // Each .settings-tab shows its .tab-pane and hides the others; the last
  // visited tab persists in localStorage so reopening Settings lands where
  // you left off. Deep links (#card-*) still work: a matching card's pane
  // is activated.
  const nav = document.getElementById('settings-nav');
  if (nav) {
    const tabs = [...nav.querySelectorAll('.settings-tab')];
    const activate = (paneId, save = true) => {
      const pane = document.getElementById(paneId);
      if (!pane) return false;
      for (const t of tabs) {
        const on = t.dataset.pane === paneId;
        t.classList.toggle('active', on);
        t.setAttribute('aria-selected', String(on));
      }
      for (const p of document.querySelectorAll('.tab-pane')) p.hidden = p.id !== paneId;
      if (save) { try { localStorage.setItem('cobrowse_settings_tab', paneId); } catch { /* storage unavailable */ } }
      return true;
    };
    for (const t of tabs) t.addEventListener('click', () => activate(t.dataset.pane));
    // #392: Left/Right arrows move focus AND activate (the panes swap with the
    // focus, so the visible content always follows the keyboard).
    nav.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      const cur = tabs.findIndex((t) => t.classList.contains('active'));
      const delta = e.key === 'ArrowRight' ? 1 : -1;
      const next = tabs[(cur + delta + tabs.length) % tabs.length];
      if (!next) return;
      next.focus();
      activate(next.dataset.pane);
      e.preventDefault();
    });
    // Same-document #card-* navigations (hash clicks/updates after load).
    window.addEventListener('hashchange', () => {
      if (!location.hash.startsWith('#card-')) return;
      const card = document.querySelector(location.hash);
      const pane = card && card.closest('.tab-pane');
      if (pane) activate(pane.id, false);
    });
    // A #card-* deep link (e.g. from an old bookmark) opens that card's pane.
    if (location.hash.startsWith('#card-')) {
      const card = document.querySelector(location.hash);
      const pane = card && card.closest('.tab-pane');
      if (pane) activate(pane.id, false);
    } else {
      let initial = 'pane-connection';
      try { initial = localStorage.getItem('cobrowse_settings_tab') || initial; } catch { /* storage unavailable */ }
      if (!activate(initial, false)) activate('pane-connection', false);
    }
  }

  // Quick Actions management
  let quickActions = [];

  function getModelValue() {
    const el = document.getElementById('model');
    return el ? el.value : '';
  }

  function getModelEl() {
    return document.getElementById('model');
  }

  function renderQuickActionsEditor() {
    const area = document.getElementById('quick-actions-list');
    if (!area) return;
    area.innerHTML = '';
    const actions = quickActions.length ? quickActions : [{ label: '', prompt: '' }];
    actions.forEach((action, i) => {
      const row = document.createElement('div');
      row.className = 'qa-row';
      row.innerHTML = `
        <input type="text" class="qa-label" placeholder="Label" aria-label="Quick action ${i + 1} label" value="${escapeHtml(action.label)}" data-index="${i}" />
        <input type="text" class="qa-prompt" placeholder="Prompt" aria-label="Quick action ${i + 1} prompt" value="${escapeHtml(action.prompt)}" data-index="${i}" />
        <button class="qa-remove" data-index="${i}" aria-label="Remove quick action ${i + 1}" ${actions.length === 1 ? 'disabled' : ''}>✕</button>
      `;
      area.appendChild(row);
    });
  }

  function escapeHtml(str) {
    // #243: escape single quotes too — this helper is one edit away from a
    // single-quoted attribute context, and the omission costs nothing here.
    return str.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/'/g, '&#39;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  // Load config — sensitive fields from storage.local, rest from storage.sync
  chrome.storage.local.get(['zoAccessToken', 'zoSpaceEndpoint', 'jevApiKey'], (localResult) => {
    chrome.storage.sync.get([
      'zoApiUrl', 'zoModel', 'zoPersonaId',
      'zoQuickActions', 'zoWebOrigin', 'zoUsername',
      'zoTtsLang', 'zoTtsRate', 'zoTtsAutoRead', 'enabledMenus', 'enableScreenshots', 'enableWriteAssist',
      'zoMemoryMode',
      'jevEnabled', 'jevModel', 'jevPickConfidence', 'jevDoneConfidence'
    ], (syncResult) => {
      const token = localResult.zoAccessToken;
      const spaceEndpoint = localResult.zoSpaceEndpoint;
      if (token) tokenInput.value = token;
      if (spaceEndpoint) spaceEndpointInput.value = spaceEndpoint;
      if (localResult.jevApiKey) jevKeyInput.value = localResult.jevApiKey;
      if (jevEnabledCheck) jevEnabledCheck.checked = !!syncResult.jevEnabled;
      if (jevModelInput) jevModelInput.value = syncResult.jevModel || 'jev-latest';
      if (jevPickInput) jevPickInput.value = String(syncResult.jevPickConfidence ?? 0.8);
      if (jevDoneInput) jevDoneInput.value = String(syncResult.jevDoneConfidence ?? 0.9);
      // Restore BEFORE the model/persona loaders run — they derive their URLs
      // from this field (QA finding B).
      if (apiEndpointInput && syncResult.zoApiUrl) apiEndpointInput.value = syncResult.zoApiUrl;
      if (zoWebOriginInput && syncResult.zoWebOrigin) zoWebOriginInput.value = syncResult.zoWebOrigin;
      if (zoUsernameInput) zoUsernameInput.value = syncResult.zoUsername || '';
      // Seed the derivation snapshot from the stored username so values that
      // were themselves derived keep following the username on later edits.
      if (deriveZoHosts) {
        const storedHosts = deriveZoHosts(syncResult.zoUsername || '');
        if (storedHosts) {
          lastDerived.spaceEndpoint = storedHosts.spaceEndpoint;
          lastDerived.webOrigin = storedHosts.webOrigin;
        }
      }

      // Persona — single default; the side panel's Mode selector does the routing.
      const personaId = syncResult.zoPersonaId || '';
      personaSelect.value = personaId;

      quickActions = syncResult.zoQuickActions || [];
      renderQuickActionsEditor();
      populateModels(token, syncResult.zoModel); // catalog fallback when no token (0.3.8)
      if (token) populatePersonas(token, personaSelect, personaId);

      // Restore TTS fields
      const langInput = document.getElementById('tts-lang');
      const rateInput = document.getElementById('tts-rate');
      const autoReadCheck = document.getElementById('tts-auto-read');
      if (langInput) langInput.value = syncResult.zoTtsLang || 'en-US';
      if (rateInput) rateInput.value = syncResult.zoTtsRate || '1.0';
      if (autoReadCheck) autoReadCheck.checked = syncResult.zoTtsAutoRead || false;
      populateTtsVoices(syncResult.zoTtsVoice || '');

      // Restore screenshot toggle
      const screenshotsCheck = document.getElementById('enable-screenshots');
      if (screenshotsCheck) screenshotsCheck.checked = syncResult.enableScreenshots !== false;

      // Restore write-assist toggle
      const writeAssistCheck = document.getElementById('enable-write-assist');
      if (writeAssistCheck) writeAssistCheck.checked = syncResult.enableWriteAssist !== false;

      // Restore workspace-memory setting (0.3.8) — same key the side panel toggles.
      const memorySelect = document.getElementById('memory-mode');
      if (memorySelect) memorySelect.value = syncResult.zoMemoryMode === 'off' ? 'off' : 'enabled';

      // Debug diagnostics (#67)
      const debugCheck = document.getElementById('debug-mode');
      if (debugCheck) debugCheck.checked = !!syncResult.debugMode;
      refreshDebugControls(!!syncResult.debugMode);
    });
  });

  // Token change → fetch models
  tokenInput.addEventListener('change', () => {
    const token = tokenInput.value.trim();
    if (token) populateModels(token, getModelValue());
  });

  // Language change → re-filter the voice list (#64; keeps a still-valid selection)
  document.getElementById('tts-lang')?.addEventListener('change', () => {
    populateTtsVoices(document.getElementById('tts-voice')?.value || '');
  });
  // Debug diagnostics (#67): apply immediately (the ring is cheap + local),
  // and also persist via the normal Save mapping.
  document.getElementById('debug-mode')?.addEventListener('change', (e) => {
    const on = !!e.target.checked;
    chrome.storage.sync.set({ debugMode: on });
    refreshDebugControls(on);
  });
  document.getElementById('copy-diagnostics')?.addEventListener('click', copyDiagnostics);
  document.getElementById('share-diagnostics')?.addEventListener('click', shareDiagnostics);

  // Quick Actions live editing
  document.getElementById('quick-actions-list')?.addEventListener('input', (e) => {
    const index = parseInt(e.target.dataset.index);
    if (isNaN(index)) return;
    const labels = document.querySelectorAll('.qa-label');
    const prompts = document.querySelectorAll('.qa-prompt');
    const actions = [];
    labels.forEach((l, i) => {
      const label = l.value.trim();
      const prompt = prompts[i]?.value?.trim() || '';
      if (label && prompt) actions.push({ label, prompt });
    });
    quickActions = actions;
    chrome.storage.sync.set({ zoQuickActions: quickActions });
  });

  document.getElementById('quick-actions-list')?.addEventListener('click', (e) => {
    if (e.target.classList.contains('qa-remove')) {
      const index = parseInt(e.target.dataset.index);
      if (!isNaN(index)) {
        quickActions.splice(index, 1);
        chrome.storage.sync.set({ zoQuickActions: quickActions });
        renderQuickActionsEditor();
      }
    }
  });

  // "Add row" button
  const addRowBtn = document.getElementById('add-qa-row');
  if (addRowBtn) {
    addRowBtn.addEventListener('click', () => {
      quickActions.push({ label: '', prompt: '' });
      renderQuickActionsEditor();
    });
  }

  // #340: the Prompts editor registers its persistence here once it loads —
  // the ONE global Save persists the editor's current draft too (and a draft
  // that fails validation blocks the whole save, never silently drops).
  let persistPromptEditor = null;

  // Save
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    // Validate everything BEFORE persisting anything — the editor draft, the
    // token and the host fields save as one unit, so a failed validation must
    // not leave half the form saved under an error message.
    const token = tokenInput.value.trim();
    if (!token) {
      statusMsg.textContent = 'Access token is required.';
      statusMsg.className = 'inline-status err';
      return;
    }
    // #339: username slug — optional, but a non-empty value must be a valid
    // slug; it is the derivation source for the two Advanced hosts (which are
    // saved as shown — a hand-edited value wins over the derivation).
    const zoUsername = (zoUsernameInput?.value || '').trim().toLowerCase();
    if (zoUsername && deriveZoHosts && !deriveZoHosts(zoUsername)) {
      statusMsg.textContent = 'Zo Username must be a lowercase slug: letters, numbers, hyphens; no leading/trailing hyphen.';
      statusMsg.className = 'inline-status err';
      return;
    }
    // Zo web origin (0.2.8.0): optional, but a non-empty value must be a real
    // http(s) URL — it becomes the base of "Open in Zo" deep links.
    const zoWebOrigin = (zoWebOriginInput?.value || '').trim();
    if (zoWebOrigin) {
      let originOk = false;
      try {
        const u = new URL(zoWebOrigin);
        originOk = u.protocol === 'http:' || u.protocol === 'https:';
      } catch { /* not a URL */ }
      if (!originOk) {
        statusMsg.textContent = 'Zo Web Origin must be a valid http(s) URL (e.g. https://your-slug.zo.computer), or empty to disable.';
        statusMsg.className = 'inline-status err';
        return;
      }
    }
    // #340: editor draft — an invalid draft (empty system/instructions)
    // aborts the whole save with the editor's honest error.
    if (persistPromptEditor) {
      const res = await persistPromptEditor();
      if (!res.ok) {
        statusMsg.textContent = res.error;
        statusMsg.className = 'inline-status err';
        return;
      }
    }
    // Store sensitive data separately in storage.local (not synced across devices).
    // #339: no host fallback here — empty space endpoint = space features off.
    chrome.storage.local.set({
      zoAccessToken: token,
      zoSpaceEndpoint: spaceEndpointInput.value.trim(),
      jevApiKey: (jevKeyInput?.value || '').trim(),
    }, () => {
      // Non-sensitive config stays in storage.sync
      chrome.storage.sync.set({
        zoApiUrl: (apiEndpointInput?.value || '').trim() || 'https://api.zo.computer/zo/ask',
        zoWebOrigin,
        zoUsername,
        jevEnabled: !!(jevEnabledCheck?.checked),
        jevModel: (jevModelInput?.value || '').trim() || 'jev-latest',
        jevPickConfidence: Math.min(1, Math.max(0, parseFloat(jevPickInput?.value) || 0.8)),
        jevDoneConfidence: Math.min(1, Math.max(0, parseFloat(jevDoneInput?.value) || 0.9)),
        zoModel: getModelValue(),
        zoPersonaId: personaSelect.value,
        zoQuickActions: quickActions,
        zoTtsLang: (document.getElementById('tts-lang')?.value || 'en-US').trim(),
        zoTtsVoice: (document.getElementById('tts-voice')?.value || '').trim(),
        zoTtsRate: (document.getElementById('tts-rate')?.value || '1.0').trim(),
        zoTtsAutoRead: !!(document.getElementById('tts-auto-read')?.checked),
        enableScreenshots: !!(document.getElementById('enable-screenshots')?.checked),
        enableWriteAssist: !!(document.getElementById('enable-write-assist')?.checked),
        zoMemoryMode: document.getElementById('memory-mode')?.value === 'off' ? 'off' : 'enabled',
        debugMode: !!(document.getElementById('debug-mode')?.checked),
      enabledMenus: {
        page: document.getElementById('menu-ask-page')?.checked ?? true,
        selection: document.getElementById('menu-ask-selection')?.checked ?? true,
        link: document.getElementById('menu-ask-link')?.checked ?? true,
        editable: document.getElementById('menu-fill-editable')?.checked ?? false,
      },
      }, () => {
        statusMsg.textContent = '✅ Saved!';
        statusMsg.className = 'inline-status ok';
        clearDirty();
        setTimeout(() => { statusMsg.textContent = ''; statusMsg.className = 'inline-status'; }, 3000);
      });
    });
  });

  // Test connection
  testBtn.addEventListener('click', async () => {
    const token = tokenInput.value.trim();
    if (!token) {
      statusMsg.textContent = 'Enter an access token first.';
      statusMsg.className = 'inline-status err';
      return;
    }
    testBtn.disabled = true;
    testBtn.textContent = 'Testing…';
    statusMsg.textContent = 'Testing…';
    statusMsg.className = 'inline-status pending';
    // Test the endpoint the form actually configures (QA finding B) — not a
    // hardcoded api.zo.computer that a self-hosted gateway can never pass.
    const askUrl = (apiEndpointInput?.value || '').trim() || 'https://api.zo.computer/zo/ask';
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 15000);
      const r = await fetch(askUrl, {
        signal: controller.signal,
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ input: 'Reply with just: ZO_OK' }),
      });
      clearTimeout(timeout);
      const text = await r.text();
      if (r.ok && text.includes('ZO_OK')) {
        statusMsg.textContent = '✅ Connection successful!';
        statusMsg.className = 'inline-status ok';
      } else {
        statusMsg.textContent = `⚠️ API returned ${r.status} from ${askUrl}`;
        statusMsg.className = 'inline-status err';
      }
    } catch (err) {
      if (err.name === 'AbortError') {
        statusMsg.textContent = `❌ Request timed out after 15s (${askUrl}). Check your token and internet.`;
      } else {
        statusMsg.textContent = `❌ ${err.message}`;
      }
      statusMsg.className = 'inline-status err';
    }
    testBtn.disabled = false;
    testBtn.textContent = 'Test Connection';
  });

  // Reset to defaults — clears all stored config (sync + local sensitive),
  // then reloads the page so inputs rehydrate from DEFAULTS.
  const resetBtn = document.getElementById('reset-defaults');
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      if (!confirm('Reset all Zo Co-browse settings to defaults? This clears your token, endpoint, model, and preferences on this device.')) return;
      // Sensitive (local) + non-sensitive (sync) keys are cleared together.
      const syncKeys = ['zoApiUrl', 'zoModel', 'zoPersonaId', 'zoActiveMode', 'zoQuickActions', 'zoTtsLang', 'zoTtsRate', 'zoTtsAutoRead', 'enabledMenus', 'enableScreenshots', 'enableWriteAssist', 'zoMemoryMode', 'cobrowse_theme'];
      const localKeys = ['zoAccessToken', 'zoSpaceEndpoint', 'cobrowse_mode_overrides'];
      Promise.all([
        new Promise((r) => chrome.storage.sync.remove(syncKeys, r)),
        new Promise((r) => chrome.storage.local.remove(localKeys, r)),
      ]).then(() => {
        statusMsg.textContent = '✅ Reset to defaults. Reloading…';
        statusMsg.className = 'inline-status ok';
        setTimeout(() => location.reload(), 800);
      }).catch(() => {
        statusMsg.textContent = '❌ Reset failed.';
        statusMsg.className = 'inline-status err';
      });
    });
  }

  // Quick nav to Zo settings
  const goToZoBtn = document.getElementById('go-to-zo-settings');
  if (goToZoBtn) {
    goToZoBtn.addEventListener('click', () => {
      // #339: the USER's Zo web origin (derived from their username) — never a
      // hardcoded host.
      chrome.storage.sync.get('zoWebOrigin', (r) => {
        const origin = (r.zoWebOrigin || '').replace(/\/+$/, '');
        chrome.tabs.create({ url: origin ? `${origin}/?t=settings&s=advanced` : 'https://www.zo.computer' });
      });
    });
  }

  // ---- Prompts editor (mode tuning) ----
  // Dynamic import keeps options.js a classic script (the test suite parses it
  // via new Function(code)); the libs are pure ES modules shared with the
  // side panel + background.
  try {
    const [{ BUILTIN_MODES, mergeOverride, EDITABLE_MODE_FIELDS }, { describePrompt }] = await Promise.all([
      import('./lib/modes.js'),
      import('./lib/prompt.js'),
    ]);
    persistPromptEditor = initPromptsEditor(BUILTIN_MODES, mergeOverride, EDITABLE_MODE_FIELDS, describePrompt) || null;
  } catch (err) {
    console.warn('Prompts editor failed to load:', err);
  }
});

// ---- Prompts editor implementation ----
function initPromptsEditor(BUILTIN_MODES, mergeOverride, EDITABLE_MODE_FIELDS, describePrompt) {
  const OVERRIDES_KEY = 'cobrowse_mode_overrides';
  const CUSTOM_MODES_KEY = 'cobrowse_modes';
  const TIER_NAMES = ['URL only', 'Text', 'Elements', 'Screenshot'];

  const modeSelect = document.getElementById('prompt-mode-select');
  const sysEl = document.getElementById('prompt-system');
  const instrEl = document.getElementById('prompt-instructions');
  const tierEl = document.getElementById('prompt-tier');
  const budgetEl = document.getElementById('prompt-budget');
  const jsonEl = document.getElementById('prompt-json');
  const resetBtn = document.getElementById('prompt-reset');
  const statusEl = document.getElementById('prompt-status');
  const previewPre = document.getElementById('prompt-preview-pre');
  const previewMeta = document.getElementById('prompt-preview-meta');
  if (!modeSelect) return null;

  let overrides = {};
  let customModes = {};
  let currentId = null;
  let snapshot = null; // #340: the last-filled (saved) draft — edits are diffs against this
  const isBuiltin = (id) => !!BUILTIN_MODES[id];

  const flash = (msg, ok = true) => {
    statusEl.textContent = msg;
    statusEl.className = 'inline-status ' + (ok ? 'ok' : 'err');
    setTimeout(() => { statusEl.textContent = ''; statusEl.className = 'inline-status'; }, 2500);
  };

  function draftMode() {
    const base = isBuiltin(currentId)
      ? mergeOverride(BUILTIN_MODES[currentId], overrides[currentId] || {})
      : (customModes[currentId] || BUILTIN_MODES.cobrowse);
    return {
      ...base,
      systemPrompt: sysEl.value,
      instructions: instrEl.value,
      contextTier: Math.max(0, Math.min(3, parseInt(tierEl.value, 10) || 0)),
      textBudget: Math.max(0, parseInt(budgetEl.value, 10) || 0),
      expectJson: !!jsonEl.checked,
    };
  }

  function renderPreview() {
    if (!previewPre) return;
    const mode = draftMode();
    const ctx = {
      url: 'https://example.com/docs', title: 'Sample page',
      visibleText: 'Sample page body text used for the prompt preview.',
      clickable: [{ text: 'Get started', tag: 'a', selector: '#cta' }],
      formFields: [{ tag: 'input', type: 'email', selector: '#email', placeholder: 'Email' }],
      viewport: { w: 1280, h: 800 },
    };
    const d = describePrompt(mode, ctx, 'Example question for this Mode');
    previewPre.textContent = d.prompt;
    if (previewMeta) {
      previewMeta.replaceChildren();
      const chip = (label, val) => {
        const s = document.createElement('span');
        const b = document.createElement('b'); b.textContent = label + ' ';
        s.appendChild(b); s.appendChild(document.createTextNode(String(val)));
        return s;
      };
      previewMeta.appendChild(chip('Context:', TIER_NAMES[d.tier] || `Tier ${d.tier}`));
      previewMeta.appendChild(chip('Format:', d.expectJson ? 'JSON actions' : 'Markdown'));
      previewMeta.appendChild(chip('≈ Tokens:', d.approxTokens));
    }
  }

  function fill(id) {
    currentId = id;
    const base = isBuiltin(id)
      ? mergeOverride(BUILTIN_MODES[id], overrides[id] || {})
      : (customModes[id] || BUILTIN_MODES.cobrowse);
    sysEl.value = base.systemPrompt || '';
    instrEl.value = base.instructions || '';
    tierEl.value = String(base.contextTier ?? 2);
    budgetEl.value = String(base.textBudget ?? 2000);
    jsonEl.checked = !!base.expectJson;
    // #340: snapshot what the user sees as the SAVED state — a draft that
    // differs from this is "edited" and must not be lost on a mode switch.
    snapshot = readDraft();
    resetBtn.disabled = !(isBuiltin(id) && overrides[id]);
    renderPreview();
  }

  function readDraft() {
    return {
      systemPrompt: sysEl.value,
      instructions: instrEl.value,
      contextTier: Math.max(0, Math.min(3, parseInt(tierEl.value, 10) || 0)),
      textBudget: Math.max(0, parseInt(budgetEl.value, 10) || 0),
      expectJson: !!jsonEl.checked,
    };
  }

  const draftEqualsSnapshot = () => {
    const d = readDraft();
    return d.systemPrompt === snapshot.systemPrompt
      && d.instructions === snapshot.instructions
      && d.contextTier === snapshot.contextTier
      && d.textBudget === snapshot.textBudget
      && d.expectJson === snapshot.expectJson;
  };

  /** Persist the given mode's draft (#340). Returns {ok, changed} — ok:false
   *  carries the validation error that must block save/switch. */
  async function persist(id, { quiet = false } = {}) {
    const draft = draftMode();
    if (!draft.systemPrompt || !draft.instructions) {
      return { ok: false, error: 'System prompt and instructions are required (Prompts editor).' };
    }
    if (!quiet && draftEqualsSnapshot()) return { ok: true, changed: false };
    if (isBuiltin(id)) {
      // Store only the editable knobs that differ from the base built-in.
      const base = BUILTIN_MODES[id];
      const ov = {};
      for (const k of EDITABLE_MODE_FIELDS) {
        if (draft[k] !== base[k]) ov[k] = draft[k];
      }
      if (Object.keys(ov).length) overrides[id] = ov;
      else delete overrides[id];
      await chrome.storage.local.set({ [OVERRIDES_KEY]: overrides });
    } else {
      customModes[id] = { ...customModes[id], ...draft, id, builtin: false };
      await chrome.storage.local.set({ [CUSTOM_MODES_KEY]: customModes });
    }
    if (!quiet) flash('✅ Saved');
    snapshot = readDraft();
    // The override state changed — Reset's enabled-ness follows it (this
    // replaced the old save handler's fill() refresh).
    resetBtn.disabled = !(isBuiltin(id) && overrides[id]);
    return { ok: true, changed: true };
  }

  async function load() {
    const both = await chrome.storage.local.get([OVERRIDES_KEY, CUSTOM_MODES_KEY]);
    overrides = (both && both[OVERRIDES_KEY]) || {};
    customModes = (both && both[CUSTOM_MODES_KEY]) || {};
    modeSelect.innerHTML = '';
    for (const id of Object.keys(BUILTIN_MODES)) {
      const opt = document.createElement('option');
      opt.value = id;
      opt.textContent = `${BUILTIN_MODES[id].icon} ${BUILTIN_MODES[id].name} (built-in)`;
      modeSelect.appendChild(opt);
    }
    const customIds = Object.keys(customModes);
    if (customIds.length) {
      const sep = document.createElement('option');
      sep.disabled = true; sep.textContent = '—— Custom ——';
      modeSelect.appendChild(sep);
      for (const id of customIds) {
        const opt = document.createElement('option');
        opt.value = id;
        opt.textContent = `${customModes[id].icon || '✨'} ${customModes[id].name || id} (custom)`;
        modeSelect.appendChild(opt);
      }
    }
    fill(modeSelect.value || Object.keys(BUILTIN_MODES)[0]);
  }

  modeSelect.addEventListener('change', async () => {
    // #340: switching modes auto-persists the outgoing edited draft — no
    // silent loss. A draft that fails validation blocks the switch instead.
    const res = await persist(currentId, { quiet: true });
    if (!res.ok) {
      flash(res.error, false);
      modeSelect.value = currentId; // stay on the draft that needs fixing
      return;
    }
    fill(modeSelect.value);
  });
  [sysEl, instrEl, tierEl, budgetEl, jsonEl].forEach((el) => {
    if (el) el.addEventListener('input', renderPreview);
  });

  resetBtn.addEventListener('click', async () => {
    const id = modeSelect.value;
    if (!isBuiltin(id)) return;
    delete overrides[id];
    await chrome.storage.local.set({ [OVERRIDES_KEY]: overrides });
    fill(id);
    flash('Reset to original');
  });

  load();
  // #340: the ONE global Save persists the editor's current draft through this
  // hook (see the form submit handler).
  return (opts) => persist(modeSelect.value, opts);
}

// The configured Zo API endpoint (QA finding B): Test Connection and the
// model/persona loaders derive from it instead of hardcoding api.zo.computer,
// so self-hosted / overridden gateways behave like the prod default.
const DEFAULT_API_URL = 'https://api.zo.computer/zo/ask';
function configuredApiUrl() {
  return (document.getElementById('api-endpoint')?.value || '').trim() || DEFAULT_API_URL;
}
function configuredApiOrigin() {
  try {
    return new URL(configuredApiUrl()).origin;
  } catch {
    return 'https://api.zo.computer';
  }
}

async function populateModels(token, currentValue) {
  const modelStatus = document.getElementById('model-status');
  const container = document.getElementById('model');
  if (!container || !modelStatus) return;
  modelStatus.textContent = 'Loading models…';
  try {
    const { modelOptionLabel, migrateModelId, chatModelsFromCatalog } = await import('./lib/models.js');
    let models = [];
    // Auth-scoped list first (chat models + BYOK). A missing/rejected token is
    // not fatal any more: the public catalog names the same models (0.3.8).
    if (token) {
      try {
        const r = await fetch(`${configuredApiOrigin()}/models/available`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (r.ok) {
          const data = await r.json();
          models = Array.isArray(data.models) ? data.models : [];
        }
      } catch { /* fall through to the catalog */ }
    }
    // The catalog is public: it supplies `deprecation_map` even when the auth
    // list worked, and the whole model list when it did not.
    const catalog = await fetch(`${configuredApiOrigin()}/models/catalog`)
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null);
    const deprecationMap = (catalog && catalog.deprecation_map) || {};
    if (!models.length) models = chatModelsFromCatalog(catalog);
    if (!models.length) {
      modelStatus.textContent = token ? 'Could not fetch models' : 'Save an access token to list models';
      return;
    }
    // Follow a retired saved selection forward instead of showing nothing
    // selected (retired ids fail the turn with "Unknown model").
    const migrated = migrateModelId(currentValue || '', models, deprecationMap);
    container.innerHTML = '<option value="">Default model</option>';
    for (const m of models) {
      const opt = document.createElement('option');
      opt.value = m.model_name || '';
      opt.textContent = m.vendor ? `${modelOptionLabel(m)} · ${m.vendor}` : modelOptionLabel(m);
      if (opt.value === migrated.model) opt.selected = true;
      container.appendChild(opt);
    }
    if (migrated.migrated) {
      chrome.storage.sync.set({ zoModel: migrated.model });
      modelStatus.textContent = `Model retired — switched to ${migrated.model}`;
    } else {
      modelStatus.textContent = `${models.length} models loaded`;
    }
    container.addEventListener('change', () => {
      chrome.storage.sync.set({ zoModel: container.value });
    });
  } catch {
    modelStatus.textContent = 'Error loading models';
  }
}

async function populatePersonas(token, select, personaId) {
  try {
    const r = await fetch(`${configuredApiOrigin()}/personas/available`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!r.ok) return;
    const data = await r.json();
    if (!data.personas?.length) return;
    select.innerHTML = '<option value="">— Zo (default) —</option>';
    for (const p of data.personas) {
      const opt = document.createElement('option');
      opt.value = p.id || '';
      opt.textContent = p.name || p.id || '';
      select.appendChild(opt);
    }
    select.value = personaId;
  } catch { /* ignore */ }
}
