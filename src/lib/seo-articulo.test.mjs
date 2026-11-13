import assert from 'node:assert/strict';
import test from 'node:test';
import { contarPalabrasEditoriales, crearSchemaArticulo, serializarJsonLd } from './seo-articulo.ts';

const base = {
  site: new URL('https://gundam.mx'),
  url: '/articulos/entry-grade-que-es/',
};

test('crea Article con imagen, contexto editorial y entidad de autor identificable', () => {
  const schema = crearSchemaArticulo(base, {
    titulo: 'Entry Grade: qué es',
    descripcion: 'Guía editorial de Entry Grade para elegir el primer Gunpla.',
    fecha: new Date('2026-09-05T12:00:00-06:00'),
    actualizada: new Date('2026-11-12T12:00:00-06:00'),
    imagen: '/_astro/entry-grade.avif',
    seccion: 'Gunpla',
    keywordPrincipal: 'entry grade gunpla',
    keywordsSecundarias: ['qué es entry grade', 'entry grade gunpla'],
    temas: ['Gunpla', 'Entry Grade'],
    palabras: 846,
    citas: ['https://bandai-hobby.net/site/gunpla_grade.html'],
  });

  assert.equal(schema['@type'], 'Article');
  assert.equal(schema.image, 'https://gundam.mx/_astro/entry-grade.avif');
  assert.deepEqual(schema.author, { '@id': 'https://gundam.mx/#organization' });
  assert.equal(schema.publisher['@id'], 'https://gundam.mx/#organization');
  assert.equal(schema.articleSection, 'Gunpla');
  assert.deepEqual(schema.keywords, ['entry grade gunpla', 'qué es entry grade']);
  assert.deepEqual(schema.about, [
    { '@type': 'Thing', name: 'Gunpla' },
    { '@type': 'Thing', name: 'Entry Grade' },
  ]);
  assert.equal(schema.wordCount, 846);
  assert.deepEqual(schema.citation, ['https://bandai-hobby.net/site/gunpla_grade.html']);
  assert.deepEqual(schema.isPartOf, {
    '@type': 'CollectionPage',
    '@id': 'https://gundam.mx/articulos/',
    name: 'Artículos de GUNDAMMX',
  });
});

test('usa la publicación como modificación cuando no existe una actualización real', () => {
  const fecha = new Date('2026-09-05T12:00:00-06:00');
  const schema = crearSchemaArticulo(base, {
    titulo: 'Qué es un Gunpla',
    descripcion: 'Introducción al modelismo de Gundam.',
    fecha,
    imagen: '/_astro/que-es-un-gunpla.avif',
    seccion: 'Gunpla',
    keywordPrincipal: 'qué es un gunpla',
    keywordsSecundarias: [],
    temas: ['Gunpla'],
    palabras: 520,
    citas: [],
  });

  assert.equal(schema.dateModified, fecha.toISOString());
});

test('serializa JSON-LD sin permitir que el contenido cierre la etiqueta script', () => {
  const json = serializarJsonLd({ descripcion: '</script><script>alert(1)</script>' });

  assert.equal(json.includes('</script>'), false);
  assert.match(json, /\\u003c\/script>/);
});

test('cuenta las palabras editoriales sin inflar la cifra con sintaxis Markdown', () => {
  const cuerpo = `# Título\n\nUna [guía útil](/articulos/guia/) con **cinco palabras**.\n\n- Punto final`;

  assert.equal(contarPalabrasEditoriales(cuerpo), 9);
});
