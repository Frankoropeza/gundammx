import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import YAML from 'yaml';

const contentDir = path.resolve('src/content/articles');

function articulos() {
  return fs.readdirSync(contentDir)
    .filter((nombre) => /\.mdx?$/.test(nombre))
    .map((nombre) => {
      const fuente = fs.readFileSync(path.join(contentDir, nombre), 'utf8');
      const match = fuente.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
      assert.ok(match, `${nombre} debe tener frontmatter YAML`);
      return { nombre, data: YAML.parse(match[1]), cuerpo: match[2] };
    });
}

test('todos los artículos tienen metadatos SEO autorables y específicos', () => {
  const fallos = articulos().flatMap(({ nombre, data }) => {
    const problemas = [];
    if (!data.keyword_principal?.trim()) problemas.push('keyword principal');
    if (!data.keywords_secundarias?.length) problemas.push('keywords secundarias');
    if (!data.seo?.titulo?.trim()) problemas.push('título SEO');
    const longitud = data.seo?.descripcion?.trim().length ?? 0;
    if (longitud < 120 || longitud > 165) problemas.push(`descripción SEO (${longitud})`);
    if (!data.imagen || !data.imagen_alt?.trim()) problemas.push('imagen y alt');
    return problemas.map((problema) => `${nombre}: ${problema}`);
  });

  assert.deepEqual(fallos, []);
});

test('los títulos SEO, descripciones y keywords principales no compiten entre sí', () => {
  const campos = [
    ['título SEO', ({ data }) => data.seo?.titulo],
    ['descripción SEO', ({ data }) => data.seo?.descripcion],
    ['keyword principal', ({ data }) => data.keyword_principal],
  ];
  const fallos = campos.flatMap(([etiqueta, obtener]) => {
    const vistos = new Map();
    for (const entrada of articulos()) {
      const valor = obtener(entrada)?.trim().toLocaleLowerCase('es-MX');
      if (!valor) continue;
      vistos.set(valor, [...(vistos.get(valor) ?? []), entrada.nombre]);
    }
    return [...vistos.values()]
      .filter((nombres) => nombres.length > 1)
      .map((nombres) => `${etiqueta}: ${nombres.join(', ')}`);
  });

  assert.deepEqual(fallos, []);
});

test('cada artículo aporta al menos tres enlaces internos contextuales en el cuerpo', () => {
  const fallos = articulos().flatMap(({ nombre, cuerpo }) => {
    const enlaces = [...cuerpo.matchAll(/\[[^\]]+\]\((\/[^)]+)\)/g)];
    return enlaces.length >= 3 ? [] : [`${nombre}: ${enlaces.length}`];
  });

  assert.deepEqual(fallos, []);
});

test('los enlaces editoriales apuntan a artículos existentes y no a la propia página', () => {
  const entradas = articulos();
  const ids = new Set(entradas.map(({ nombre }) => nombre.replace(/\.mdx?$/, '')));
  const fallos = entradas.flatMap(({ nombre, cuerpo }) => {
    const actual = nombre.replace(/\.mdx?$/, '');
    return [...cuerpo.matchAll(/\]\(\/articulos\/([^/#?)]+)\/?(?:[#?][^)]*)?\)/g)].flatMap((match) => {
      const destino = match[1];
      if (destino === actual) return [`${nombre}: enlace a sí mismo`];
      return ids.has(destino) ? [] : [`${nombre}: destino inexistente ${destino}`];
    });
  });

  assert.deepEqual(fallos, []);
});

test('la plantilla de FAQ usa una lista semántica válida y no un dl anidado', () => {
  const plantilla = fs.readFileSync(path.resolve('src/pages/articulos/[id].astro'), 'utf8');

  assert.match(plantilla, /data-article-faq/);
  assert.doesNotMatch(plantilla, /<dl class="mt-7 divide-y/);
});
