import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const seo = fs.readFileSync(path.resolve('src/components/SEO.astro'), 'utf8');
const heroArticulo = fs.readFileSync(path.resolve('src/components/ArticleEditorialHero.astro'), 'utf8');
const astroConfig = fs.readFileSync(path.resolve('astro.config.mjs'), 'utf8');

test('la plantilla SEO habilita vistas previas grandes y metadatos sociales de artículo', () => {
  assert.match(seo, /max-image-preview:large/);
  assert.match(seo, /article:published_time/);
  assert.match(seo, /article:modified_time/);
  assert.match(seo, /twitter:image:alt/);
});

test('el JSON-LD pasa por el serializador seguro compartido', () => {
  assert.match(seo, /set:html=\{serializarJsonLd\(grafo\)\}/);
  assert.doesNotMatch(seo, /set:html=\{JSON\.stringify\(grafo\)\}/);
});

test('el hero editorial entrega las imágenes de artículo en AVIF', () => {
  assert.match(heroArticulo, /formato="avif"/);
});

test('Astro genera imágenes Markdown responsivas sin srcset vacío', () => {
  assert.match(astroConfig, /layout:\s*'constrained'/);
  assert.match(astroConfig, /responsiveStyles:\s*true/);
});
