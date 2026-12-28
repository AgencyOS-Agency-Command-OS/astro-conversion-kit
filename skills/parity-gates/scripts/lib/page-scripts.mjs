// The scripts of one page, listed the same way for the capture and for the scripts gate, so a file
// the capture records is a file the gate finds in an unchanged build.
import { attr, byTag, find, findAll } from './html.mjs';
import { relTokens } from './head.mjs';
import { detectVendor } from './vendors.mjs';

function resolver(base) {
  return (href) => {
    if (href === null || href === undefined) return null;
    const trimmed = String(href).trim();
    if (!trimmed) return null;
    try {
      return new URL(trimmed, base).href;
    } catch {
      return null;
    }
  };
}

// Resolves a page's URLs the way a browser does, <base href> included.
export function pageResolver(document, pageUrl) {
  const baseHref = attr(find(document, byTag('base')) ?? {}, 'href');
  return resolver(resolver(pageUrl)(baseHref) ?? pageUrl);
}

// A <script type> that loads code other than a classic script.
const SCRIPT_KINDS = { module: 'module', importmap: 'importmap' };

// The file URLs an import map names: its `imports` values and every `scopes` entry's values.
// A value ending in "/" maps a path prefix, not a file, and is skipped; broken JSON names none.
function importMapUrls(code) {
  let map;
  try {
    map = JSON.parse(code);
  } catch {
    return [];
  }
  const tables = [map?.imports, ...Object.values(map?.scopes ?? {})];
  return tables
    .flatMap((table) => (table && typeof table === 'object' ? Object.values(table) : []))
    .filter((value) => typeof value === 'string' && value.trim() && !value.trim().endsWith('/'));
}

// One entry per <script> element (kind "script", "module" or "importmap"), each URL an import
// map names right after its element (kind "importmap"), then each <link rel=modulepreload>
// (kind "modulepreload"). A file URL listed by an earlier map or link is not listed again.
export function pageScripts(document, resolve) {
  const scripts = [];
  const listed = new Set();
  const addFile = (src, kind) => {
    if (!src || listed.has(src)) return;
    listed.add(src);
    scripts.push({ src, inline: false, kind, ...detectVendor(src, '') });
  };
  for (const n of findAll(document, byTag('script'))) {
    const type = (attr(n, 'type') ?? '').trim().toLowerCase();
    if (type === 'application/ld+json') continue;
    const kind = SCRIPT_KINDS[type] ?? 'script';
    const src = resolve(attr(n, 'src'));
    const code = src ? '' : n.childNodes.map((c) => c.value ?? '').join('');
    if (src) listed.add(src);
    scripts.push({ src, inline: !src, kind, ...detectVendor(src, code) });
    if (kind === 'importmap' && !src) for (const url of importMapUrls(code)) addFile(resolve(url), 'importmap');
  }
  for (const n of findAll(document, byTag('link'))) {
    if (relTokens(n).includes('modulepreload')) addFile(resolve(attr(n, 'href')), 'modulepreload');
  }
  return scripts;
}
