#!/usr/bin/env node
// ============================================================================
// scripts/check-links.mjs — gate de enlaces internos del HTML ya compilado.
// ----------------------------------------------------------------------------
// Revisa `dist/`, no el código fuente: así detecta rutas, assets y metas que
// llegan rotos a producción aunque Astro haya terminado de compilar. Mantener
// este control sin dependencias permite correrlo también en cada sitio cliente.
// Audita tres destinos internos, todos resueltos sobre el mismo HTML:
//   · la ruta del enlace (y su fragmento #seccion) existe en dist/;
//   · ningún id se repite dentro de una página (A11Y-05);
//   · toda referencia por id (aria-labelledby, aria-controls, label[for]…)
//     llega a un elemento de esa misma página.
// ============================================================================
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const DIST = path.join(ROOT, 'dist');
const CONFIG = path.join(ROOT, 'astro.config.mjs');
const fail = (message) => { console.error(`✗ check-links — ${message}`); process.exit(1); };

if (!fs.existsSync(DIST)) fail('no existe dist/; corre primero astro build.');
if (!fs.existsSync(CONFIG)) fail('no existe astro.config.mjs; no se puede identificar el dominio propio.');

const config = fs.readFileSync(CONFIG, 'utf8');
// El dominio puede venir del entorno con un literal de respaldo:
//   site: process.env.PUBLIC_SITE_URL ?? 'https://gundam.mx'
// Se toma el primer literal http(s) de esa misma línea.
const siteMatch = config.match(/\bsite\s*:\s*(['"`])(https?:\/\/[^'"`]+)\1/)
  ?? config.match(/\bsite\s*:[^\n]*?(['"`])(https?:\/\/[^'"`]+)\1/);
if (!siteMatch) fail('no se encontró site: en astro.config.mjs.');
let site;
try { site = new URL(siteMatch[2]); } catch { fail('site: en astro.config.mjs no es una URL válida.'); }

const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
  const file = path.join(dir, entry.name);
  return entry.isDirectory() ? walk(file) : entry.isFile() && entry.name.endsWith('.html') ? [file] : [];
});

const redirects = new Set();
const redirectsFile = path.join(ROOT, 'public', '_redirects');
if (fs.existsSync(redirectsFile)) {
  for (const line of fs.readFileSync(redirectsFile, 'utf8').split(/\r?\n/)) {
    const origin = line.trim().split(/\s+/)[0];
    if (origin?.startsWith('/') && !origin.startsWith('//')) redirects.add(origin.split(/[?#]/)[0]);
  }
}

// Astro escapa los atributos al serializar. Decodificarlos antes de comparar una
// URL con un id evita confundir, por ejemplo, «ventas&amp;servicio» con dos textos.
const entities = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: '\u00a0' };
const decodeAttr = (s) => s.replace(/&(amp|quot|apos|lt|gt|nbsp|#\d+|#x[\da-f]+);/gi, (all, key) => {
  if (key[0] !== '#') return entities[key.toLowerCase()] ?? all;
  const n = /^#x/i.test(key) ? parseInt(key.slice(2), 16) : Number(key.slice(1));
  return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '\ufffd';
});
const attrs = (tag) => Object.fromEntries(
  [...tag.matchAll(/\s+([^\s"'<>/=]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g)]
    .map(([, key, double, single, bare]) => [key.toLowerCase(), decodeAttr(double ?? single ?? bare)])
);

// Atributo → true si su valor es una LISTA de ids separados por espacios.
// «for» de una etiqueta y «list» de un campo apuntan a un solo id, así que un
// valor con espacios en ellos ya es un destino que el navegador no encuentra.
const IDREF = [
  ['aria-labelledby', true], ['aria-describedby', true], ['aria-controls', true],
  ['aria-owns', true], ['aria-flowto', true], ['aria-details', true],
  ['aria-errormessage', true], ['aria-activedescendant', false],
  ['for', false], ['list', false], ['popovertarget', false],
];

const inspect = (file) => {
  const relative = path.relative(DIST, file).split(path.sep).join('/');
  const documentUrl = new URL('/' + relative.replace(/(^|\/)index\.html$/, '$1'), site);
  const ids = new Map();                  // id → cuántas veces lo declara la página
  const links = [];
  const refs = [];
  let base;
  // Conserva la etiqueta que carga un script externo. Su texto y los
  // comentarios pueden contener ejemplos de etiquetas que no existen en el DOM.
  const html = fs.readFileSync(file, 'utf8').replace(/<!--[\s\S]*?-->/g, '')
    .replace(/(<(script|style|textarea|title)\b(?:[^>"']|"[^"]*"|'[^']*')*>)[\s\S]*?<\/\2\s*>/gi, '$1');
  let templateDepth = 0;
  for (const [tag, closing, tagName] of html.matchAll(/<(\/?)([a-z][\w:-]*)\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi)) {
    const name = tagName.toLowerCase();
    if (name === 'template') { templateDepth += closing ? -1 : 1; continue; }
    if (closing) continue;
    const attr = attrs(tag);
    if (!templateDepth) {
      if (attr.id) ids.set(attr.id, (ids.get(attr.id) ?? 0) + 1);
      // El ancla con name sigue siendo destino de un fragmento, pero no es un id:
      // no cuenta para la unicidad.
      if (name === 'a' && attr.name && !ids.has(attr.name)) ids.set(attr.name, 0);
      if (name === 'base' && attr.href !== undefined && base === undefined) base = attr.href;
      for (const [clave, lista] of IDREF) {
        const valor = attr[clave];
        if (valor === undefined || (clave === 'for' && name !== 'label') ||
            (clave === 'list' && name !== 'input')) continue;
        const destinos = lista ? valor.trim().split(/\s+/).filter(Boolean) : [valor.trim()].filter(Boolean);
        if (destinos.length) refs.push({ clave, valor, destinos });
      }
    }
    for (const key of ['href', 'src']) {
      const value = attr[key];
      if (!value || name === 'base') continue;
      const navigation = !templateDepth && key === 'href' && (name === 'a' || name === 'area');
      if (value.startsWith('/') || /^https?:\/\//i.test(value) || (navigation && value.includes('#')))
        links.push({ value, navigation });
    }
    if (name === 'meta' && /^(og:image|twitter:image)$/i.test(attr.property ?? attr.name ?? '') && attr.content)
      links.push({ value: attr.content, navigation: false });
  }
  return { ids, links, refs, baseUrl: URL.parse(base ?? '', documentUrl) ?? documentUrl };
};

const files = walk(DIST);
const pages = new Map(files.map((file) => [file, inspect(file)]));
const targets = new Map();
const targetOf = (route) => {
  if (!targets.has(route)) {
    const normalized = path.posix.normalize(route).replace(/^\/+/, '');
    const target = path.resolve(DIST, normalized);
    const options = [path.join(target, 'index.html')];
    if (target !== DIST) options.unshift(target, target + '.html');
    targets.set(route, options.find((f) => fs.statSync(f, { throwIfNoEntry: false })?.isFile()));
  }
  return targets.get(route);
};

const broken = new Map();
for (const [file, page] of pages) {
  const bad = new Set();
  for (const { value, navigation } of page.links) {
    const url = URL.parse(value, page.baseUrl);
    if (!url || !/^https?:$/.test(url.protocol) || url.host !== site.host) continue;
    let route;
    try { route = decodeURIComponent(url.pathname); } catch { bad.add(value); continue; }
    if (redirects.has(route)) continue;
    const target = targetOf(route);
    if (!target) { bad.add(route); continue; }
    // Un PDF o SVG interpreta sus propios fragmentos. #top y las directivas
    // de texto del navegador funcionan aunque el HTML no declare ese id.
    if (!navigation || !url.hash || !pages.has(target)) continue;
    const raw = url.hash.slice(1).split(':~:')[0];
    // El fragmento también se usa como ESTADO de cliente, no como destino: un
    // filtro («#q=Centro», «#zona=cdmx»), una ruta de hash («#/buscar») o un
    // disparador («#!accion»). Ahí no hay id que buscar y lo lee el script.
    if (/[=&]/.test(raw) || raw.startsWith('/') || raw.startsWith('!')) continue;
    let fragment;
    try { fragment = decodeURIComponent(raw); } catch { fragment = raw; }
    if (fragment && fragment.toLowerCase() !== 'top' && !pages.get(target).ids.has(fragment))
      bad.add(value);
  }
  // A11Y-05. Un id repetido invalida el documento y deja a la segunda región sin
  // nombre: aria-labelledby y el fragmento de la URL resuelven siempre al primero.
  for (const [id, veces] of page.ids) if (veces > 1) bad.add(`id duplicado #${id} (${veces} veces)`);
  for (const { clave, valor, destinos } of page.refs)
    for (const destino of destinos)
      if (!page.ids.has(destino)) bad.add(`${clave}="${valor}" sin id de destino en la página`);
  if (bad.size) broken.set(path.relative(DIST, file), [...bad].sort());
}

if (!broken.size) {
  const refs = [...pages.values()].reduce((n, p) => n + p.refs.length, 0);
  console.log(`✓ check-links — ${files.length} páginas HTML: enlaces internos, fragmentos, ids únicos y ${refs} referencia(s) por id en orden.`);
} else {
  const total = [...broken.values()].reduce((sum, routes) => sum + routes.length, 0);
  console.error(`✗ check-links — ${total} destino(s) interno(s) roto(s):`);
  let lines = 1;
  let hidden = 0;
  for (const [page, routes] of broken) {
    if (lines + 1 > 49) { hidden += routes.length; continue; }
    console.error(`  ${page}:`);
    lines++;
    for (const route of routes) {
      if (lines + 1 > 49) { hidden++; continue; }
      console.error(`    ${route}`);
      lines++;
    }
  }
  if (hidden) console.error(`  … y ${hidden} enlace(s) más.`);
  process.exitCode = 1;
}
