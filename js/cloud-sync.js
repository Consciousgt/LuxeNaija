/**
 * The Authentic Edit (TAE) — Cloud Inventory Sync Engine
 * Merges live GitHub-hosted inventory state (added products, deleted IDs, restocks/overrides)
 * across all customer browsers and empowers the store owner to publish updates from any device.
 */
(function () {
  const DEFAULT_REPO = 'Consciousgt/LuxeNaija';
  const DEFAULT_BRANCH = 'main';
  const DATA_PATH = 'data/cloud-inventory.json';
  const LS_STATE_KEY = 'tae_cloud_inventory';
  const LS_REPO_KEY = 'tae_gh_repo';
  const LS_BRANCH_KEY = 'tae_gh_branch';
  const LS_TOKEN_KEY = 'tae_gh_token';

  const baseSnapshot = Array.isArray(window.PRODUCTS)
    ? window.PRODUCTS.map((p) => normalizeProduct({ ...p }))
    : [];
  window.BASE_PRODUCTS = baseSnapshot;

  function normalizeProduct(p) {
    const out = { ...p };
    if (typeof out.stock !== 'number' || Number.isNaN(out.stock)) {
      out.stock = 12;
    }
    if (typeof out.inStock !== 'boolean') {
      out.inStock = out.stock > 0;
    }
    if (out.stock <= 0) {
      out.inStock = false;
    }
    return out;
  }

  function defaultState() {
    return {
      version: 1,
      updatedAt: new Date(0).toISOString(),
      addedProducts: [],
      deletedIds: [],
      stockOverrides: {}
    };
  }

  function sanitizeState(raw) {
    if (!raw || typeof raw !== 'object') return defaultState();
    return {
      version: Number(raw.version) || 1,
      updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
      addedProducts: Array.isArray(raw.addedProducts) ? raw.addedProducts : [],
      deletedIds: Array.isArray(raw.deletedIds) ? raw.deletedIds.map((x) => String(x)) : [],
      stockOverrides: raw.stockOverrides && typeof raw.stockOverrides === 'object' ? raw.stockOverrides : {}
    };
  }

  function getConfig() {
    return {
      repo: (localStorage.getItem(LS_REPO_KEY) || DEFAULT_REPO).trim(),
      branch: (localStorage.getItem(LS_BRANCH_KEY) || DEFAULT_BRANCH).trim(),
      token: (localStorage.getItem(LS_TOKEN_KEY) || '').trim()
    };
  }

  function saveConfig(cfg) {
    if (cfg.repo !== undefined) localStorage.setItem(LS_REPO_KEY, String(cfg.repo || DEFAULT_REPO).trim());
    if (cfg.branch !== undefined) localStorage.setItem(LS_BRANCH_KEY, String(cfg.branch || DEFAULT_BRANCH).trim());
    if (cfg.token !== undefined) {
      const t = String(cfg.token || '').trim();
      if (t) localStorage.setItem(LS_TOKEN_KEY, t);
      else localStorage.removeItem(LS_TOKEN_KEY);
    }
  }

  function hasCloudToken() {
    return Boolean(getConfig().token);
  }

  function getLocalState() {
    try {
      const raw = localStorage.getItem(LS_STATE_KEY);
      if (raw) return sanitizeState(JSON.parse(raw));
    } catch (_) {}
    return defaultState();
  }

  function saveLocalState(state) {
    const clean = sanitizeState(state);
    clean.updatedAt = new Date().toISOString();
    try {
      localStorage.setItem(LS_STATE_KEY, JSON.stringify(clean));
    } catch (_) {}
    return clean;
  }

  function mergeCatalog(state, sourceLabel) {
    const s = sanitizeState(state);
    const deletedSet = new Set(s.deletedIds.map(String));
    const overrides = s.stockOverrides || {};

    const merged = [];
    const seenIds = new Set();

    // Base catalog first, applying overrides and excluding deletedIds
    for (const base of baseSnapshot) {
      const idStr = String(base.id);
      if (deletedSet.has(idStr)) continue;
      seenIds.add(idStr);
      const ov = overrides[idStr];
      merged.push(normalizeProduct(ov ? { ...base, ...ov } : { ...base }));
    }

    // Cloud-added products (excluding any later deleted)
    for (const added of s.addedProducts) {
      if (!added || added.id == null) continue;
      const idStr = String(added.id);
      if (deletedSet.has(idStr)) continue;
      const ov = overrides[idStr];
      const item = normalizeProduct(ov ? { ...added, ...ov } : { ...added });
      if (seenIds.has(idStr)) {
        const idx = merged.findIndex((x) => String(x.id) === idStr);
        if (idx !== -1) merged[idx] = item;
      } else {
        seenIds.add(idStr);
        // Place newest added stocks at the front of custom additions
        merged.push(item);
      }
    }

    window.PRODUCTS = merged;
    window.dispatchEvent(new CustomEvent('tae:catalog-ready', {
      detail: { count: merged.length, source: sourceLabel || 'local', state: s }
    }));
    return merged;
  }

  function utf8ToBase64(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(bin);
  }

  async function fetchJsonWithTimeout(url, ms) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), ms);
    try {
      const res = await fetch(url, { signal: ctrl.signal, cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } finally {
      clearTimeout(timer);
    }
  }

  async function fetchLive() {
    const { repo, branch } = getConfig();
    const rawUrl = `https://raw.githubusercontent.com/${repo}/${branch}/${DATA_PATH}?t=${Date.now()}`;
    const localUrl = `./${DATA_PATH}?t=${Date.now()}`;
    const localState = getLocalState();

    let remoteState = null;
    let source = 'cache';
    try {
      remoteState = sanitizeState(await fetchJsonWithTimeout(rawUrl, 5500));
      source = 'github-cloud';
    } catch (_) {
      try {
        remoteState = sanitizeState(await fetchJsonWithTimeout(localUrl, 3000));
        source = 'local-data';
      } catch (__) {
        return { state: localState, source: 'local-cache' };
      }
    }

    // Compare timestamps: keep newer state (so unsynced local drafts aren't clobbered, while newer cloud pushes always win)
    const remoteTs = Date.parse(remoteState.updatedAt || 0) || 0;
    const localTs = Date.parse(localState.updatedAt || 0) || 0;
    const useRemote = remoteTs >= localTs || (!localState.addedProducts.length && !localState.deletedIds.length && !Object.keys(localState.stockOverrides).length);
    const chosen = useRemote ? remoteState : localState;

    if (useRemote) {
      try {
        localStorage.setItem(LS_STATE_KEY, JSON.stringify(chosen));
      } catch (_) {}
    }

    mergeCatalog(chosen, useRemote ? source : 'local-draft');
    return { state: chosen, source: useRemote ? source : 'local-draft' };
  }

  async function githubGetSha(repo, path, branch, token) {
    const url = `https://api.github.com/repos/${repo}/contents/${path}?ref=${encodeURIComponent(branch)}`;
    const res = await fetch(url, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json'
      }
    });
    if (res.status === 404) return null;
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || `GitHub API HTTP ${res.status}`);
    }
    const json = await res.json();
    return json.sha || null;
  }

  async function githubPutFile(repo, path, branch, token, base64Content, message) {
    const sha = await githubGetSha(repo, path, branch, token);
    const url = `https://api.github.com/repos/${repo}/contents/${path}`;
    const body = {
      message: message || `Update ${path}`,
      content: base64Content,
      branch
    };
    if (sha) body.sha = sha;

    const res = await fetch(url, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(body)
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || `Cloud commit failed (${res.status})`);
    }
    return res.json();
  }

  async function testConnection() {
    const { repo, branch, token } = getConfig();
    if (!token) throw new Error('Enter a GitHub Personal Access Token (contents: write) first.');
    const sha = await githubGetSha(repo, DATA_PATH, branch, token);
    return { ok: true, repo, branch, sha };
  }

  async function pushToCloud(nextState, commitMessage) {
    const clean = saveLocalState(nextState);
    mergeCatalog(clean, 'local-saved');

    const { repo, branch, token } = getConfig();
    if (!token) {
      return { synced: false, localOnly: true, state: clean };
    }

    const payload = JSON.stringify(clean, null, 2) + '\n';
    await githubPutFile(
      repo,
      DATA_PATH,
      branch,
      token,
      utf8ToBase64(payload),
      commitMessage || `Update TAE cloud inventory (${clean.updatedAt})`
    );
    return { synced: true, localOnly: false, state: clean };
  }

  function compressImageToDataUrl(file, maxDim = 900, quality = 0.84) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Failed to read image file'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error('Invalid image file'));
        img.onload = () => {
          let w = img.width;
          let h = img.height;
          if (Math.max(w, h) > maxDim) {
            if (w >= h) {
              h = Math.round((h * maxDim) / w);
              w = maxDim;
            } else {
              w = Math.round((w * maxDim) / h);
              h = maxDim;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#F7F8FA';
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvas.toDataURL('image/jpeg', quality));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  async function uploadImageToCloud(file, slug) {
    const dataUrl = await compressImageToDataUrl(file, 900, 0.84);
    const { repo, branch, token } = getConfig();
    if (!token) {
      return { url: dataUrl, cloudUploaded: false };
    }
    const safeSlug = String(slug || 'item').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 32) || 'item';
    const filename = `${Date.now()}-${safeSlug}.jpg`;
    const repoPath = `images/uploads/${filename}`;
    const b64 = dataUrl.split(',')[1];
    await githubPutFile(repo, repoPath, branch, token, b64, `Upload product image ${filename}`);
    return {
      url: `https://raw.githubusercontent.com/${repo}/${branch}/${repoPath}`,
      cloudUploaded: true
    };
  }

  // Apply immediate local cache merge synchronously before UI renders
  mergeCatalog(getLocalState(), 'boot-cache');

  // Kick off background live cloud fetch when DOM loads
  if (typeof window !== 'undefined') {
    window.addEventListener('DOMContentLoaded', () => {
      fetchLive().catch(() => {});
    });
  }

  window.TaeCloud = {
    DEFAULT_REPO,
    DEFAULT_BRANCH,
    DATA_PATH,
    getConfig,
    saveConfig,
    hasCloudToken,
    getLocalState,
    saveLocalState,
    mergeCatalog,
    fetchLive,
    testConnection,
    pushToCloud,
    compressImageToDataUrl,
    uploadImageToCloud
  };
})();
