#!/usr/bin/env node
// ============================================================================
// scripts/anclas-origen.mjs — de un ancla que incumple CON-02 a su ORIGEN.
// ----------------------------------------------------------------------------
// check-anclas dice QUÉ textos están mal, pero el trabajo lento es encontrar en
// qué componente, dato o Markdown se escribe cada uno: el texto visible pasa por
// interpolaciones, se parte en <span> y a veces vive en un JSON. Este informe
// hace ese cruce una vez: cada texto con sus candidatos `archivo:línea` y una
// propuesta de reemplazo cuando el patrón es evidente (quitar el verbo inicial).
// No modifica nada. Uso:
//   node scripts/anclas-origen.mjs            (este repo)
//   node scripts/anclas-origen.mjs ../SITIO   (otro repo de la flota)
// ============================================================================
import fs from 'node:fs';
import path from 'node:path';

const RAIZ = path.resolve(process.argv[2] ?? '.');
const DIST = ['dist', path.join('dist', 'client')].map((d) => path.join(RAIZ, d)).find((d) => fs.existsSync(d));
const SRC = path.join(RAIZ, 'src');
if (!DIST || !fs.existsSync(SRC)) {
  console.error(`✗ anclas-origen — faltan dist/ o src/ en ${RAIZ}`);
  process.exitCode = 1;
  process.exit();
}

const listaDe = (nombre, archivo) => {
  const fuente = fs.readFileSync(archivo, 'utf8');
  const bloque = fuente.match(new RegExp(`${nombre} = \\[([\\s\\S]*?)\\] as const`));
  return new Set([...(bloque?.[1] ?? '').matchAll(/'([^']+)'/g)].map((m) => m[1]));
};
const anclasTs = ['src/lib/anclas.ts', '../EJEMPLOS/src/lib/anclas.ts']
  .map((p) => path.resolve(RAIZ, p)).find((p) => fs.existsSync(p));
if (!anclasTs) { console.error('✗ anclas-origen — no encontré src/lib/anclas.ts'); process.exit(1); }
const INICIOS = listaDe('INICIOS_PROHIBIDOS', anclasTs);
const GENERICAS = listaDe('ANCLAS_GENERICAS', anclasTs);
const CANALES = listaDe('CANALES_CONTACTO', anclasTs);

const limpiar = (t) => t
  .replace(/<span class="sr-only"[^>]*>[\s\S]*?<\/span>/g, '')
  .replace(/<svg[\s\S]*?<\/svg>/g, '')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&nbsp;/g, ' ').replace(/&[a-z]+;|&#\d+;/g, '')
  .replace(/[→←›‹»«…]/g, '')
  .replace(/\s+/g, ' ').trim();

// ── 1. textos que incumplen, con su número de apariciones ───────────────────
const malos = new Map();                       // texto visible → veces
let redirecciones = 0;
const archivos = [];
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name.endsWith('.html')) archivos.push(p);
  }
})(DIST);
for (const p of archivos) {
  const html = fs.readFileSync(p, 'utf8');
  // PUB-05: un documento de redirección no es una página. Su único enlace es el
  // «Continuar» del fallback de meta refresh, lo lee una máquina y va noindex:
  // contarlo inflaba el informe (en CADECA, 1 249 de 3 393 avisos).
  if (/<meta[^>]+http-equiv=["']?refresh/i.test(html)) { redirecciones++; continue; }
  for (const m of html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)) {
    if (/\sdata-fuente(?=[\s=>]|$)/i.test(m[1])) continue;
    const candidatos = [limpiar(m[2])];
    for (const attr of ['aria-label', 'title']) {
      const v = m[1].match(new RegExp(`\\s${attr}="([^"]*)"`, 'i'));
      if (v) candidatos.push(limpiar(v[1]));
    }
    for (const texto of candidatos) {
      if (!texto) continue;
      const bajo = texto.toLocaleLowerCase('es-MX');
      const primera = bajo.split(' ')[0];
      if ([...CANALES].some((canal) => bajo.includes(canal))) continue;   // acción de contacto
      if (!GENERICAS.has(bajo) && !INICIOS.has(primera)) continue;
      malos.set(texto, (malos.get(texto) ?? 0) + 1);
    }
  }
}

// ── 2. dónde se escribe cada uno ────────────────────────────────────────────
const fuentes = [];
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { walk(p); continue; }
    if (/\.(astro|ts|tsx|js|mjs|json|md|mdx|yaml|yml)$/.test(e.name)) fuentes.push(p);
  }
})(SRC);
const lineas = fuentes.map((p) => ({ p, L: fs.readFileSync(p, 'utf8').split('\n') }));

// Un texto visible puede venir partido por interpolaciones: se busca por el
// trozo literal más largo (lo que no es ${…} ni {…}).
const trozos = (texto) => texto.split(/\s+/).filter((w) => w.length > 3);
const buscar = (texto) => {
  const salidas = [];
  const exacto = texto.trim();
  for (const { p, L } of lineas) {
    for (let i = 0; i < L.length; i++) {
      if (L[i].includes(exacto)) salidas.push(`${path.relative(RAIZ, p)}:${i + 1}`);
      if (salidas.length >= 4) return salidas;
    }
  }
  if (salidas.length) return salidas;
  // sin coincidencia literal: se prueba con las dos primeras palabras largas
  const clave = trozos(exacto).slice(0, 2).join(' ');
  if (clave.length < 6) return salidas;
  for (const { p, L } of lineas) {
    for (let i = 0; i < L.length; i++) {
      if (L[i].includes(clave)) salidas.push(`${path.relative(RAIZ, p)}:${i + 1} (aprox)`);
      if (salidas.length >= 4) return salidas;
    }
  }
  return salidas;
};

const propuesta = (texto) => {
  const palabras = texto.split(/\s+/);
  const primera = palabras[0].toLocaleLowerCase('es-MX');
  if (!INICIOS.has(primera)) return '';           // genérica: hay que redactarla
  let resto = palabras.slice(1);
  // «ver todo el catálogo» → «catálogo»: se quitan artículos y «todo/todos».
  while (resto.length > 1 && /^(el|la|los|las|un|una|todo|todos|toda|todas|más|mas|de|en)$/i.test(resto[0]))
    resto = resto.slice(1);
  if (!resto.length) return '';
  const frase = resto.join(' ');
  const propuesto = frase.charAt(0).toLocaleUpperCase('es-MX') + frase.slice(1);
  // La propuesta mecánica no vale si vuelve a caer en la lista: «Leer más» →
  // «Más» sigue siendo relleno. Ahí hace falta redactar con el nombre real del
  // destino, y el informe lo dice en vez de sugerir algo que el gate rechaza.
  const bajo = propuesto.toLocaleLowerCase('es-MX');
  if (GENERICAS.has(bajo) || INICIOS.has(bajo.split(' ')[0])) return '';
  return propuesto;
};

const orden = [...malos].sort((a, b) => b[1] - a[1]);
if (!orden.length) {
  console.log(`✓ anclas-origen — ${archivos.length} páginas: ningún ancla incumple CON-02.`);
} else {
  const total = orden.reduce((n, [, v]) => n + v, 0);
  const nota = redirecciones ? ` (sin contar ${redirecciones} documento(s) de redirección, PUB-05)` : '';
  console.log(`anclas-origen — ${total} enlace(s) en ${orden.length} texto(s) distinto(s)${nota}. De más repetido a menos:\n`);
  for (const [texto, veces] of orden) {
    const donde = buscar(texto);
    const sugerido = propuesta(texto);
    console.log(`«${texto}» ×${veces}`);
    if (sugerido) console.log(`   propuesta: «${sugerido}»`);
    console.log(donde.length ? `   origen: ${donde.join(' · ')}` : '   origen: no aparece literal (se arma en código o viene de un dato)');
  }
}
