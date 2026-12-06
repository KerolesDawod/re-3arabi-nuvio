#!/usr/bin/env node
'use strict';

/**
 * Checks the original CloudStream repository (Abodabodd/re-3arabi) for changes
 * and reports anything that needs a manual Nuvio port.
 *
 * What it does automatically:
 *  - discovers upstream plugin version / status / hash changes
 *  - discovers Kotlin source changes
 *  - reads the upstream `mainUrl` from each provider and, when it has changed
 *    upstream and the new domain responds successfully, updates the matching
 *    Nuvio provider and bumps the manifest version
 *
 * What it only reports (manual work):
 *  - new / removed providers
 *  - plugin logic changes (fileHash / version)
 *  - status changes
 *  - domain changes that fail the HTTP probe
 *
 * Usage:
 *   node .github/scripts/sync-upstream.js            # normal CI run
 *   node .github/scripts/sync-upstream.js --init     # create the initial state
 *   node .github/scripts/sync-upstream.js --dry-run  # report only, never write
 *   node .github/scripts/sync-upstream.js --verbose
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const STATE_PATH = path.join(ROOT, '.github', 'upstream-state.json');
const REPORT_PATH = path.join(ROOT, '.github', 'upstream-report.md');
const MANIFEST_PATH = path.join(ROOT, 'manifest.json');
const README_PATH = path.join(ROOT, 'README.md');
const PROVIDERS_DIR = path.join(ROOT, 'providers');

const OWNER = 'Abodabodd';
const REPO = 're-3arabi';
const BRANCH = 'main';
const BUILDS_BRANCH = 'builds';
const PLUGINS_URL = `https://raw.githubusercontent.com/${OWNER}/${REPO}/${BUILDS_BRANCH}/plugins.json`;
const API = `https://api.github.com/repos/${OWNER}/${REPO}`;
const RAW_BASE = `https://raw.githubusercontent.com/${OWNER}/${REPO}/${BRANCH}/`;
const UA = 're-3arabi-nuvio-upstream-sync/1.0 (+https://github.com/KerolesDawod/re-3arabi-nuvio)';
const TOKEN = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || '';

const FLAGS = new Set(process.argv.slice(2));
const INIT = FLAGS.has('--init');
const DRY = FLAGS.has('--dry-run');
const VERBOSE = FLAGS.has('--verbose');

// Original top-level source folder -> Nuvio provider id.
const FOLDER_TO_ID = {
  '3isk': '3isk',
  '5TV': '5tv',
  'Aflaam': 'aflaam',
  'Aia2tv 2': 'aia2tv',
  'Akwam': 'akwam',
  'Alooytv': 'alooytv',
  'Anim3rb': 'anim3rb',
  'Anime-Phoenix': 'anime-phoenix',
  'Anime4up': 'anime4up',
  'AnimeRift': 'animerift',
  'Animerco': 'animerco',
  'Animewitcher': 'animewitcher',
  'Bristege': 'bristege',
  'Carateen': 'carateen',
  'Cee': 'cee',
  'CimaClub': 'cimaclub',
  'Cimalight': 'cimalight',
  'Cimatn': 'cimatn',
  'cinemana': 'cinemana',
  'dima-toon': 'dima-toon',
  'Egy': 'egy',
  'Egydead': 'egydead',
  'Elif': 'elif',
  'eseek': 'eseek',
  'Faselhd': 'faselhd',
  'Krmzy': 'krmzy',
  'LarozaTv': 'larozatv',
  'Lodynet': 'lodynet',
  'MyCimaProvider': 'mycima',
  'OscarTv': 'oscartv',
  'Replaymatch': 'replaymatch',
  'Shahid4u': 'shahid4u',
  'Shahidwbas': 'shahidwbas',
  'Syria-live': 'syria-live',
  'TVgarden': 'tvgarden',
  'Topcinema': 'topcinema',
  'TukTukcima': 'tuktukcima',
  'TuniflexBlog': 'tuniflexblog',
  'Tuniflix': 'tuniflix',
  'Viu': 'viu',
  'Vodu': 'vodu',
  'Wecima': 'wecima',
  'Witanime': 'witanime',
  'Yacintv': 'yacintv',
  'Youtube': 'youtube'
};

// CloudStream internalName -> Nuvio provider id (Rate is UI-only and not ported).
const INTERNAL_TO_ID = {
  '3isk': '3isk',
  '5TV': '5tv',
  'Aflaam': 'aflaam',
  'Aia2tv 2': 'aia2tv',
  'Akwam': 'akwam',
  'Alooytv': 'alooytv',
  'Anim3rb': 'anim3rb',
  'Anime-Phoenix': 'anime-phoenix',
  'Anime4up': 'anime4up',
  'Animerco': 'animerco',
  'AnimeRift': 'animerift',
  'Animewitcher': 'animewitcher',
  'Bristege': 'bristege',
  'Carateen': 'carateen',
  'Cee': 'cee',
  'CimaClub': 'cimaclub',
  'Cimalight': 'cimalight',
  'Cimatn': 'cimatn',
  'cinemana': 'cinemana',
  'dima-toon': 'dima-toon',
  'Egy': 'egy',
  'Egydead': 'egydead',
  'Elif': 'elif',
  'eseek': 'eseek',
  'Faselhd': 'faselhd',
  'Krmzy': 'krmzy',
  'LarozaTv': 'larozatv',
  'Lodynet': 'lodynet',
  'MyCimaProvider': 'mycima',
  'OscarTv': 'oscartv',
  'Rate': null,
  'Replaymatch': 'replaymatch',
  'Shahid4u': 'shahid4u',
  'Shahidwbas': 'shahidwbas',
  'Syria-live': 'syria-live',
  'Topcinema': 'topcinema',
  'TukTukcima': 'tuktukcima',
  'TuniflexBlog': 'tuniflexblog',
  'Tuniflix': 'tuniflix',
  'TVgarden': 'tvgarden',
  'Viu': 'viu',
  'Vodu': 'vodu',
  'Wecima': 'wecima',
  'Witanime': 'witanime',
  'Yacintv': 'yacintv',
  'Youtube': 'youtube'
};

function log() {
  console.log.apply(console, arguments);
}

function verbose() {
  if (VERBOSE) console.log.apply(console, arguments);
}

function normUrl(url) {
  return String(url || '').trim().replace(/\/+$/, '').toLowerCase();
}

function bumpPatch(version) {
  const parts = String(version || '1.0.0').split('.').map(function (x) { return parseInt(x, 10) || 0; });
  while (parts.length < 3) parts.push(0);
  parts[2] += 1;
  return parts.join('.');
}

function setOutput(name, value) {
  const text = name + '=' + String(value) + '\n';
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, text);
  console.log('[output] ' + text.trim());
}

function headers() {
  const h = { 'User-Agent': UA, 'Accept': 'application/vnd.github+json' };
  if (TOKEN) h.Authorization = 'Bearer ' + TOKEN;
  return h;
}

async function fetchText(url) {
  const res = await fetch(url, { headers: headers(), redirect: 'follow', signal: AbortSignal.timeout(30000) });
  if (!res.ok) {
    verbose('FETCH', url, '->', res.status);
    return { status: res.status, text: null };
  }
  return { status: res.status, text: await res.text() };
}

async function fetchJson(url) {
  const r = await fetchText(url);
  if (!r.text) return { status: r.status, json: null };
  try {
    return { status: r.status, json: JSON.parse(r.text) };
  } catch (e) {
    return { status: r.status, json: null };
  }
}

function rawUrl(upstreamPath) {
  return RAW_BASE + upstreamPath.split('/').map(encodeURIComponent).join('/');
}

async function mapLimit(items, limit, fn) {
  const results = new Array(items.length);
  let next = 0;
  const workers = [];
  const count = Math.max(1, Math.min(limit, items.length));
  for (let w = 0; w < count; w++) {
    workers.push((async function () {
      while (true) {
        const index = next++;
        if (index >= items.length) return;
        results[index] = await fn(items[index], index);
      }
    })());
  }
  await Promise.all(workers);
  return results;
}

async function branchSha(branch) {
  const r = await fetchJson(API + '/commits/' + encodeURIComponent(branch));
  return r.json && r.json.sha ? r.json.sha : null;
}

function pluginSignature(p) {
  return {
    version: p.version == null ? null : p.version,
    status: p.status == null ? null : p.status,
    name: p.name || '',
    fileHash: p.fileHash || '',
    iconUrl: p.iconUrl || ''
  };
}

function signatureDiff(oldSig, newSig) {
  const fields = ['version', 'status', 'name', 'fileHash', 'iconUrl'];
  const out = [];
  for (const field of fields) {
    if (String(oldSig[field] == null ? '' : oldSig[field]) !== String(newSig[field] == null ? '' : newSig[field])) {
      out.push({ field: field, old: oldSig[field], new: newSig[field] });
    }
  }
  return out;
}

function readDefaultMainUrl(id) {
  const file = path.join(PROVIDERS_DIR, id + '.js');
  if (!fs.existsSync(file)) return null;
  const code = fs.readFileSync(file, 'utf8');
  const m = code.match(/var\s+DEFAULT_MAIN_URL\s*=\s*["']([^"']+)["']/);
  return m ? m[1] : null;
}

function replaceDefaultMainUrl(id, url) {
  const file = path.join(PROVIDERS_DIR, id + '.js');
  if (!fs.existsSync(file)) return false;
  const code = fs.readFileSync(file, 'utf8');
  const re = /(var\s+DEFAULT_MAIN_URL\s*=\s*")[^"]*(";)/;
  if (!re.test(code)) return false;
  if (DRY) return true;
  fs.writeFileSync(file, code.replace(re, function (match, prefix, suffix) {
    return prefix + url.replace(/"/g, '\\"') + suffix;
  }), 'utf8');
  return true;
}

function parseMainUrls(text) {
  // Only the actual provider class is relevant. Extractor classes inside the
  // same file also declare a `mainUrl`, usually as `override val`.
  if (!/\bMainAPI\b/.test(text)) return [];

  const collect = function (re) {
    const found = new Set();
    let m;
    while ((m = re.exec(text)) !== null) {
      const url = String(m[1] || '').trim().replace(/\/+$/, '');
      if (/^https?:\/\/[^/\s]+/i.test(url)) found.add(url);
    }
    return Array.from(found);
  };

  let urls = collect(/(?:override\s+)?var\s+mainUrl\s*(?::\s*String)?\s*=\s*["']([^"']+)["']/g);
  if (!urls.length) urls = collect(/(?:override\s+)?val\s+mainUrl\s*(?::\s*String)?\s*=\s*["']([^"']+)["']/g);
  return urls;
}

async function probeDomain(url) {
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': UA, 'Accept': 'text/html,application/xhtml+xml,*/*;q=0.8' },
      redirect: 'follow',
      signal: AbortSignal.timeout(20000)
    });
    try { if (res.body && res.body.cancel) await res.body.cancel(); } catch (e) {}
    return res.status;
  } catch (e) {
    return 'ERR:' + (e && e.message ? e.message : String(e));
  }
}

function sortObject(obj) {
  const out = {};
  Object.keys(obj).sort().forEach(function (key) { out[key] = obj[key]; });
  return out;
}

function buildReport(data) {
  const lines = [];
  lines.push('# Upstream 3rabi update detected');
  lines.push('');
  lines.push('The original CloudStream repository has changes that may need a Nuvio port.');
  lines.push('');
  lines.push('- Checked: `' + data.checkedAt + '`');
  lines.push('- Upstream main: `' + (data.mainSha || 'unknown') + '`');
  lines.push('- Upstream builds: `' + (data.buildsSha || 'unknown') + '`');
  if (data.appliedDomains.length) {
    lines.push('- Auto-updated manifest version: `' + data.manifestVersion + '`');
  } else {
    lines.push('- Manifest version: `' + data.manifestVersion + '` (no automatic file update)');
  }
  lines.push('');
  lines.push('<!-- upstream-sync:' + (data.buildsSha || data.mainSha || data.checkedAt) + ' -->');

  if (data.appliedDomains.length) {
    lines.push('## Auto-applied');
    lines.push('');
    for (const d of data.appliedDomains) {
      lines.push('- `' + d.id + '`: domain `' + d.oldUpstream + '` -> `' + d.newDomain + '` (HTTP ' + d.probe + '). `DEFAULT_MAIN_URL` updated, manifest version bumped.');
    }
    lines.push('');
  }

  if (data.added.length || data.removed.length || data.updated.length || data.statusChanges.length) {
    lines.push('## Plugin list changes (manual review)');
    lines.push('');
    if (data.added.length) {
      lines.push('### New upstream plugins');
      lines.push('');
      for (const p of data.added) lines.push('- `' + p.key + '` (' + (p.name || 'no name') + ') - no Nuvio provider exists yet.');
      lines.push('');
    }
    if (data.removed.length) {
      lines.push('### Removed upstream plugins');
      lines.push('');
      for (const key of data.removed) lines.push('- `' + key + '` - consider disabling or removing the Nuvio provider.');
      lines.push('');
    }
    if (data.updated.length) {
      lines.push('### Updated upstream plugins');
      lines.push('');
      lines.push('| Plugin | Version | Hash | Other |');
      lines.push('| --- | --- | --- | --- |');
      for (const item of data.updated) {
        const diff = item.diff.filter(function (x) { return x.field === 'version' || x.field === 'fileHash'; });
        const other = item.diff.filter(function (x) { return x.field !== 'version' && x.field !== 'fileHash'; });
        const version = diff.find(function (x) { return x.field === 'version'; });
        const hash = diff.find(function (x) { return x.field === 'fileHash'; });
        lines.push('| `' + item.key + '` | ' + (version ? version.old + ' -> ' + version.new : '-') + ' | ' + (hash ? 'changed' : '-') + ' | ' + other.map(function (x) { return x.field; }).join(', ') + ' |');
      }
      lines.push('');
    }
    if (data.statusChanges.length) {
      lines.push('### Status changes (not auto-applied)');
      lines.push('');
      for (const item of data.statusChanges) {
        lines.push('- `' + item.key + '`: status `' + item.old + '` -> `' + item.new + '`. Update `enabled` manually if the original change should be followed.');
      }
      lines.push('');
    }
  }

  const visibleDomainChanges = data.domainChanges.filter(function (d) {
    return !(d.applied && d.probe !== 'already current');
  });
  if (visibleDomainChanges.length) {
    lines.push('## Domain changes');
    lines.push('');
    for (const d of visibleDomainChanges) {
      lines.push('- `' + d.id + '`: upstream `' + d.oldUpstream + '` -> `' + d.newDomain + '`');
      if (d.probe === 'already current') {
        lines.push('  - Already up to date in this repo; no file change needed.');
        continue;
      }
      lines.push('  - Our provider currently uses `' + (d.current || 'unknown') + '`.');
      lines.push('  - Not auto-applied: ' + d.reason + '.');
    }
    lines.push('');
  }

  if (data.sourceChanges.length) {
    lines.push('## Kotlin source changes');
    lines.push('');
    lines.push('These providers changed upstream but may not have a new build yet. Review the Kotlin diff before porting logic changes.');
    lines.push('');
    for (const item of data.sourceChanges) {
      lines.push('- `' + item.id + '` (`' + item.folder + '`): ' + item.files.length + ' file(s) changed.');
    }
    lines.push('');
  }

  if (data.manualOverrides.length) {
    lines.push('## Manual domain overrides');
    lines.push('');
    lines.push('These are intentionally different from the domain currently in the upstream source (for example, a working mirror). They are not changed automatically.');
    lines.push('');
    for (const item of data.manualOverrides) {
      lines.push('- `' + item.id + '`: upstream `' + item.upstream + '`, this repo `' + item.current + '`.');
    }
    lines.push('');
  }

  lines.push('## Next steps');
  lines.push('');
  lines.push('- [ ] Review new / removed plugins and update `manifest.json` / `providers/`.');
  lines.push('- [ ] Port any logic changes from the updated Kotlin providers to JavaScript.');
  lines.push('- [ ] Re-test the affected providers in Nuvio.');
  lines.push('- [ ] Close this issue once the port is up to date.');
  lines.push('');
  lines.push('_Generated automatically by `.github/workflows/upstream-sync.yml`._');
  lines.push('');
  return lines.join('\n');
}

async function main() {
  const checkedAt = new Date().toISOString();
  let state = null;
  if (!INIT && fs.existsSync(STATE_PATH)) {
    state = JSON.parse(fs.readFileSync(STATE_PATH, 'utf8'));
  }
  const firstRun = !state;
  if (!state) {
    state = { schema: 1, upstream: {}, plugins: {}, domains: {}, ktFiles: {}, checkedAt: null };
  }

  const pluginsRes = await fetchText(PLUGINS_URL);
  if (!pluginsRes.text) throw new Error('Could not fetch upstream plugins.json (HTTP ' + pluginsRes.status + ')');
  let plugins;
  try {
    plugins = JSON.parse(pluginsRes.text);
  } catch (e) {
    throw new Error('Upstream plugins.json is not valid JSON');
  }
  if (!Array.isArray(plugins) || plugins.length < 30) {
    throw new Error('Upstream plugins.json does not look valid (entries: ' + (Array.isArray(plugins) ? plugins.length : 'not an array') + ')');
  }

  const [mainSha, buildsSha] = await Promise.all([branchSha(BRANCH), branchSha(BUILDS_BRANCH)]);
  verbose('upstream main', mainSha, 'builds', buildsSha);

  const treeRes = await fetchJson(API + '/git/trees/' + encodeURIComponent(BRANCH) + '?recursive=1');
  const tree = treeRes.json && Array.isArray(treeRes.json.tree) ? treeRes.json.tree : [];
  if (!tree.length) throw new Error('Could not read upstream source tree');
  if (treeRes.json.truncated) log('WARNING: upstream tree response was truncated');

  const ktFiles = tree.filter(function (x) { return x.type === 'blob' && /\.kt$/i.test(x.path || ''); });
  const folderFiles = {};
  for (const file of ktFiles) {
    const folder = file.path.split('/')[0];
    if (!FOLDER_TO_ID[folder]) continue;
    if (!folderFiles[folder]) folderFiles[folder] = [];
    folderFiles[folder].push({ path: file.path, sha: file.sha });
  }
  Object.keys(folderFiles).forEach(function (folder) {
    folderFiles[folder].sort(function (a, b) { return a.path.localeCompare(b.path); });
  });

  // Compare plugin signatures.
  const current = {};
  for (const p of plugins) {
    const key = p.internalName || p.name;
    if (!key || key === 'Rate') continue;
    current[key] = { sig: pluginSignature(p), name: p.name || key, id: INTERNAL_TO_ID[key] || null };
  }

  const added = [];
  const removed = [];
  const updated = [];
  const statusChanges = [];
  for (const key of Object.keys(current)) {
    const oldSig = state.plugins[key];
    if (!oldSig) {
      added.push({ key: key, name: current[key].name });
      continue;
    }
    const diff = signatureDiff(oldSig, current[key].sig);
    if (diff.length) updated.push({ key: key, name: current[key].name, diff: diff });
    const oldStatus = oldSig.status;
    const newStatus = current[key].sig.status;
    if (String(oldStatus) !== String(newStatus)) statusChanges.push({ key: key, old: oldStatus, new: newStatus });
  }
  for (const key of Object.keys(state.plugins)) {
    if (!current[key]) removed.push(key);
  }

  // Which Kotlin folders changed since the stored state?
  const changedFolders = new Set();
  for (const folder of Object.keys(folderFiles)) {
    if (firstRun) { changedFolders.add(folder); continue; }
    const oldFiles = Object.keys(state.ktFiles || {})
      .filter(function (p) { return p.split('/')[0] === folder; })
      .map(function (p) { return { path: p, sha: state.ktFiles[p] }; })
      .sort(function (a, b) { return a.path.localeCompare(b.path); });
    const newFiles = folderFiles[folder];
    if (oldFiles.length !== newFiles.length) { changedFolders.add(folder); continue; }
    for (let i = 0; i < oldFiles.length; i++) {
      if (oldFiles[i].path !== newFiles[i].path || oldFiles[i].sha !== newFiles[i].sha) {
        changedFolders.add(folder);
        break;
      }
    }
  }

  // Parse mainUrl only from changed folders, reuse the stored value elsewhere.
  const domains = Object.assign({}, state.domains || {});
  const parsedDomainInfo = {};
  const parseJobs = [];
  for (const folder of changedFolders) {
    const id = FOLDER_TO_ID[folder];
    if (!id) continue;
    const files = folderFiles[folder] || [];
    if (!files.length) continue;
    parseJobs.push({ folder: folder, id: id, files: files });
  }

  await mapLimit(parseJobs, 6, async function (job) {
    const texts = await mapLimit(job.files, 4, async function (file) {
      const r = await fetchText(rawUrl(file.path));
      return r.text || '';
    });
    const urls = new Set();
    for (const text of texts) {
      for (const url of parseMainUrls(text)) urls.add(url);
    }
    if (urls.size === 1) {
      domains[job.id] = Array.from(urls)[0];
      parsedDomainInfo[job.id] = { domain: Array.from(urls)[0], ambiguous: null };
      verbose('domain', job.id, '->', Array.from(urls)[0]);
    } else if (urls.size > 1) {
      parsedDomainInfo[job.id] = { domain: domains[job.id] || null, ambiguous: Array.from(urls) };
      log('WARN: multiple mainUrl values for ' + job.id + ': ' + Array.from(urls).join(', '));
    } else {
      verbose('domain', job.id, 'not found');
    }
  });

  // Compare upstream domains with the current providers and optionally apply.
  const domainChanges = [];
  const appliedDomains = [];
  const manualOverrides = [];
  const appliedIds = new Set();
  for (const id of Object.keys(parsedDomainInfo)) {
    const info = parsedDomainInfo[id];
    if (info.ambiguous) {
      domainChanges.push({ id: id, oldUpstream: state.domains[id] || 'unknown', newDomain: info.ambiguous.join(' / '), current: readDefaultMainUrl(id), applied: false, reason: 'ambiguous mainUrl values upstream' });
      continue;
    }
    const newDomain = info.domain;
    const oldUpstream = state.domains[id] || null;
    const currentDomain = readDefaultMainUrl(id);
    if (!newDomain) continue;

    if (oldUpstream && normUrl(oldUpstream) === normUrl(newDomain)) {
      if (currentDomain && normUrl(currentDomain) !== normUrl(newDomain)) {
        manualOverrides.push({ id: id, upstream: newDomain, current: currentDomain });
      }
      continue;
    }

    if (!oldUpstream) {
      if (currentDomain && normUrl(currentDomain) !== normUrl(newDomain)) {
        manualOverrides.push({ id: id, upstream: newDomain, current: currentDomain });
      }
      continue;
    }

    // The upstream domain really changed since the last check.
    if (currentDomain && normUrl(currentDomain) === normUrl(newDomain)) {
      domainChanges.push({ id: id, oldUpstream: oldUpstream, newDomain: newDomain, current: currentDomain, applied: true, probe: 'already current', reason: '' });
      continue;
    }

    const entry = { id: id, oldUpstream: oldUpstream, newDomain: newDomain, current: currentDomain, applied: false, probe: null, reason: '' };
    if (!currentDomain) {
      entry.reason = 'provider has no DEFAULT_MAIN_URL';
      domainChanges.push(entry);
      continue;
    }
    if (DRY) {
      entry.reason = 'dry-run';
      domainChanges.push(entry);
      continue;
    }

    const probe = await probeDomain(newDomain);
    entry.probe = probe;
    if (typeof probe === 'number' && probe >= 200 && probe < 400) {
      if (replaceDefaultMainUrl(id, newDomain)) {
        entry.applied = true;
        appliedIds.add(id);
        appliedDomains.push({ id: id, oldUpstream: oldUpstream, newDomain: newDomain, probe: probe });
        log('auto-applied domain for ' + id + ': ' + oldUpstream + ' -> ' + newDomain);
      } else {
        entry.reason = 'could not patch DEFAULT_MAIN_URL';
      }
    } else {
      entry.reason = 'HTTP probe returned ' + probe;
    }
    domainChanges.push(entry);
  }

  // Complete the informational list with long-standing manual overrides.
  const domainChangeIds = new Set(domainChanges.map(function (d) { return d.id; }));
  const overrideIds = new Set(manualOverrides.map(function (d) { return d.id; }));
  for (const id of Object.keys(domains).sort()) {
    if (domainChangeIds.has(id) || overrideIds.has(id)) continue;
    const current = readDefaultMainUrl(id);
    if (current && domains[id] && normUrl(current) !== normUrl(domains[id])) {
      manualOverrides.push({ id: id, upstream: domains[id], current: current });
    }
  }

  // Source changes: list only the Kotlin files that differ from the stored state.
  const sourceChanges = [];
  for (const folder of changedFolders) {
    const id = FOLDER_TO_ID[folder];
    if (!id) continue;
    const files = folderFiles[folder] || [];
    const currentPaths = new Set(files.map(function (f) { return f.path; }));
    const changedFiles = files
      .filter(function (f) { return !state.ktFiles || state.ktFiles[f.path] !== f.sha; })
      .map(function (f) { return f.path; });
    for (const oldPath of Object.keys(state.ktFiles || {})) {
      if (oldPath.split('/')[0] === folder && !currentPaths.has(oldPath)) {
        changedFiles.push(oldPath + ' (deleted)');
      }
    }
    if (!changedFiles.length && !firstRun) continue;
    sourceChanges.push({ folder: folder, id: id, files: changedFiles.length ? changedFiles : files.map(function (f) { return f.path; }) });
  }

  const hasChanges = !firstRun && (added.length > 0 || removed.length > 0 || updated.length > 0 || domainChanges.length > 0 || sourceChanges.length > 0);

  // Bump versions only when a provider file was actually updated.
  let manifestVersion = null;
  if (appliedIds.size && fs.existsSync(MANIFEST_PATH)) {
    const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
    const oldVersion = manifest.version || '1.0.0';
    manifestVersion = bumpPatch(oldVersion);
    manifest.version = manifestVersion;
    if (Array.isArray(manifest.scrapers)) {
      for (const scraper of manifest.scrapers) {
        if (appliedIds.has(scraper.id)) scraper.version = bumpPatch(scraper.version || '1.0.0');
      }
    }
    if (!DRY) {
      fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
      if (fs.existsSync(README_PATH)) {
        const readme = fs.readFileSync(README_PATH, 'utf8');
        const updatedReadme = readme.replace(/- Manifest version: `[^`]+`/, '- Manifest version: `' + manifestVersion + '`');
        if (updatedReadme !== readme) fs.writeFileSync(README_PATH, updatedReadme, 'utf8');
      }
    }
    log('manifest version bumped to ' + manifestVersion + ' for: ' + Array.from(appliedIds).join(', '));
  }
  if (!manifestVersion && fs.existsSync(MANIFEST_PATH)) {
    try { manifestVersion = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8')).version || null; } catch (e) {}
  }

  // Persist state when anything changed, or on first run. Do not update it on quiet runs.
  const shouldWriteState = firstRun || hasChanges || appliedIds.size > 0;
  if (shouldWriteState) {
    const nextPlugins = {};
    for (const key of Object.keys(current).sort()) nextPlugins[key] = current[key].sig;
    const nextKtFiles = {};
    for (const folder of Object.keys(folderFiles).sort()) {
      for (const file of folderFiles[folder]) nextKtFiles[file.path] = file.sha;
    }
    const nextState = {
      schema: 1,
      upstream: { mainSha: mainSha, buildsSha: buildsSha, pluginsUrl: PLUGINS_URL },
      plugins: nextPlugins,
      domains: sortObject(domains),
      ktFiles: sortObject(nextKtFiles),
      checkedAt: checkedAt
    };
    if (!DRY) fs.writeFileSync(STATE_PATH, JSON.stringify(nextState, null, 2) + '\n', 'utf8');
  }

  if (hasChanges) {
    const report = buildReport({
      checkedAt: checkedAt,
      mainSha: mainSha,
      buildsSha: buildsSha,
      manifestVersion: manifestVersion || 'unchanged',
      appliedDomains: appliedDomains,
      added: added,
      removed: removed,
      updated: updated,
      statusChanges: statusChanges,
      domainChanges: domainChanges,
      sourceChanges: sourceChanges,
      manualOverrides: manualOverrides
    });
    fs.writeFileSync(REPORT_PATH, report, 'utf8');
    log('changes detected: ' + [added.length + ' new', removed.length + ' removed', updated.length + ' updated', domainChanges.length + ' domain', sourceChanges.length + ' source'].join(', '));
  } else {
    log(firstRun ? 'initial state written' : 'no upstream changes');
  }

  setOutput('changed', hasChanges ? 'true' : 'false');
  setOutput('commit', (shouldWriteState || appliedIds.size > 0) && !DRY ? 'true' : 'false');
  setOutput('report', REPORT_PATH);
}

main().catch(function (err) {
  console.error('upstream sync failed: ' + (err && err.stack ? err.stack : err));
  process.exit(1);
});
