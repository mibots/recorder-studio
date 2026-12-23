/**
 * Noteflight Client API v2 Bridge & User Account Score Library
 *
 * - Loads official Noteflight Client API v2 (https://www.noteflight.com/clientapi/2.0.0/nfclient.js)
 * - Embeds scores from the user's own Noteflight account (www.noteflight.com or school *.sites.noteflight.com)
 * - Uses the browser's active Noteflight login session (zero passwords handled by this site)
 * - Persists user's Noteflight score bindings in localStorage
 * - Listens to Noteflight playback / selection events and extracts target note when scoreData is accessible
 */

const STORAGE_KEY = 'recorder_studio_noteflight_v1';
const NF_CLIENT_SCRIPT = 'https://www.noteflight.com/clientapi/2.0.0/nfclient.js';

let nfScriptPromise = null;

export function loadNoteflightAPI() {
  if (window.NFClient) {
    return new Promise((resolve) => {
      try {
        window.NFClient.init(() => resolve(window.NFClient));
      } catch {
        resolve(window.NFClient);
      }
    });
  }
  if (nfScriptPromise) return nfScriptPromise;

  nfScriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = NF_CLIENT_SCRIPT;
    script.async = true;
    script.onload = () => {
      if (window.NFClient) {
        try {
          window.NFClient.init(() => resolve(window.NFClient));
        } catch {
          resolve(window.NFClient);
        }
      } else {
        reject(new Error('Noteflight Client API loaded but NFClient missing'));
      }
    };
    script.onerror = () => reject(new Error('無法載入 Noteflight API（請檢查網絡連線）'));
    document.head.appendChild(script);
  });
  return nfScriptPromise;
}

/**
 * Parse a Noteflight URL or raw score ID.
 * Supports:
 *   https://www.noteflight.com/scores/view/fcfd6d0bc0770f67cdbe1b8129456521fec090a0
 *   https://www.noteflight.com/music/titles/fcfd6d0bc0770f67cdbe1b8129456521fec090a0/...
 *   https://myschool.sites.noteflight.com/scores/view/abc123...
 *   fcfd6d0bc0770f67cdbe1b8129456521fec090a0
 */
export function parseNoteflightInput(rawInput, defaultHost = 'www.noteflight.com') {
  const input = (rawInput || '').trim();
  if (!input) return null;

  try {
    if (input.startsWith('http://') || input.startsWith('https://')) {
      const u = new URL(input);
      const host = u.hostname;
      // Match /scores/view/<id>, /embed/<id>, /music/titles/<id>, or last hex/alnum segment
      const m = u.pathname.match(/\/(?:scores\/view|embed|music\/titles)\/([a-zA-Z0-9_-]+)/);
      if (m && m[1]) return { scoreId: m[1], host };
      const parts = u.pathname.split('/').filter(Boolean);
      if (parts.length) return { scoreId: parts[parts.length - 1], host };
    }
  } catch {
    // Fall through to raw ID check
  }

  if (/^[a-zA-Z0-9_-]{8,80}$/.test(input)) {
    return { scoreId: input, host: defaultHost };
  }
  return null;
}

/**
 * Build Noteflight Launch API URL to import a public MusicXML URL into the signed-in user's account.
 */
export function buildNoteflightImportUrl(musicXmlPublicUrl, host = 'www.noteflight.com') {
  const cleanHost = (host || 'www.noteflight.com').replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  return `https://${cleanHost}/scores/create?scoreTemplateURL=${encodeURIComponent(musicXmlPublicUrl)}`;
}

export function loadSavedNoteflightLibrary() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { host: 'www.noteflight.com', scores: [] };
    const parsed = JSON.parse(raw);
    return {
      host: parsed.host || 'www.noteflight.com',
      scores: Array.isArray(parsed.scores) ? parsed.scores : [],
    };
  } catch {
    return { host: 'www.noteflight.com', scores: [] };
  }
}

export function saveNoteflightLibrary(lib) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(lib));
  } catch {
    // Ignore storage quota errors
  }
}

export class NoteflightEmbedController {
  constructor(containerEl, { onStatus, onNoteSelected } = {}) {
    this.containerEl = containerEl;
    this.onStatus = onStatus || (() => {});
    this.onNoteSelected = onNoteSelected || (() => {});
    this.scoreView = null;
    this.currentScoreId = null;
  }

  async mount(scoreId, host = 'www.noteflight.com') {
    this.unmount();
    this.currentScoreId = scoreId;
    const cleanHost = (host || 'www.noteflight.com').replace(/^https?:\/\//, '').replace(/\/.*$/, '');

    // Create fresh target element for NFClient.ScoreView (it replaces the element with an iframe)
    const targetId = `nf-embed-${Date.now()}`;
    this.containerEl.innerHTML = `<div id="${targetId}" class="nf-embed-placeholder">載入 Noteflight 樂譜中…</div>`;

    try {
      const NFClient = await loadNoteflightAPI();
      const width = Math.max(320, Math.floor(this.containerEl.clientWidth || 760));
      const height = 230;

      this.scoreView = new NFClient.ScoreView(targetId, scoreId, {
        width,
        height,
        host: cleanHost,
        viewParams: {
          scale: 1.15,
          role: 'reader',
          displayMode: 'strip',
          app: 'html5',
        },
      });

      this.onStatus('loading', `正在載入 Noteflight 樂譜（${cleanHost}）…`);

      this.scoreView.addEventListener('scoreDataLoaded', () => {
        this.onStatus('ready', 'Noteflight 樂譜已就緒！可直接按譜播放，並配合上方即時吹音偵測。');
        // Attempt to read score structure if permitted
        if (typeof this.scoreView.getScore === 'function') {
          try {
            this.scoreView.getScore().done?.((data) => {
              this._scoreData = data;
            });
          } catch {
            // Optional API permission
          }
        }
      });

      this.scoreView.addEventListener('selectionChange', (ev) => {
        if (ev && typeof ev.measureIndex === 'number') {
          this.onNoteSelected(ev);
        }
      });
    } catch (err) {
      // Fallback: direct HTTPS iframe embed (works with browser Noteflight session even if API script blocked)
      const embedUrl = `https://${cleanHost}/embed/${encodeURIComponent(scoreId)}?scale=1.15&role=reader&displayMode=strip&app=html5`;
      this.containerEl.innerHTML = `<iframe src="${embedUrl}" class="nf-fallback-iframe" allow="autoplay; microphone" title="Noteflight 樂譜"></iframe>`;
      this.onStatus('ready', '已以 Noteflight 內嵌視窗載入（若顯示權限提示，請先按上方「登入 Noteflight 戶口」）。');
    }
  }

  play() {
    if (this.scoreView && typeof this.scoreView.playFromMeasure === 'function') {
      try {
        this.scoreView.playFromMeasure(0);
      } catch {
        // Ignore if embed not ready
      }
    }
  }

  stop() {
    if (this.scoreView && typeof this.scoreView.stopPlayback === 'function') {
      try {
        this.scoreView.stopPlayback();
      } catch {
        // Ignore
      }
    }
  }

  unmount() {
    this.stop();
    this.scoreView = null;
    this.currentScoreId = null;
    this._scoreData = null;
    this.containerEl.innerHTML = '';
  }
}
