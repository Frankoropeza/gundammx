import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { completarDescripcionSeo, tituloConMarca } from './seo-meta.ts';

test('agrega la marca solo cuando el título final cabe en 60 caracteres', () => {
  assert.equal(tituloConMarca('Guías de Gundam en México', 'GUNDAMMX'), 'Guías de Gundam en México | GUNDAMMX');
  assert.equal(
    tituloConMarca('Cronología de Gundam explicada: orden, universos y guía', 'GUNDAMMX'),
    'Cronología de Gundam explicada: orden, universos y guía',
  );
  assert.equal(tituloConMarca('Archivo | GUNDAMMX', 'GUNDAMMX'), 'Archivo | GUNDAMMX');
});

test('completa descripciones cortas sin rebasar la banda SEO', () => {
  for (const longitud of [115, 118, 120, 129, 135, 139]) {
    const resultado = completarDescripcionSeo('x'.repeat(longitud), 'GUNDAMMX');
    assert.ok(resultado.length >= 140, `${longitud} terminó en ${resultado.length}`);
    assert.ok(resultado.length <= 165, `${longitud} terminó en ${resultado.length}`);
  }
});

test('conserva intactas las descripciones que ya cumplen o exceden el máximo', () => {
  assert.equal(completarDescripcionSeo('x'.repeat(150), 'GUNDAMMX'), 'x'.repeat(150));
  assert.equal(completarDescripcionSeo('x'.repeat(166), 'GUNDAMMX'), 'x'.repeat(166));
});

test('la plantilla SEO consume los normalizadores compartidos', () => {
  const plantilla = fs.readFileSync(path.resolve('src/components/SEO.astro'), 'utf8');

  assert.match(plantilla, /tituloConMarca/);
  assert.match(plantilla, /completarDescripcionSeo/);
});
