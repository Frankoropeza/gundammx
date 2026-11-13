import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  auditarDocumentoSeo,
  auditarProfundidadEnlaces,
  auditarSitioSeo,
  extraerDocumentoSeo,
} from './seo-auditoria.ts';

const paginaValida = ({
  url = '/',
  titulo = 'Gundam México: guías y comunidad | GUNDAMMX',
  descripcion = 'Descubre guías, series, personajes y recursos de Gundam en México con información editorial clara, enlaces útiles y fuentes verificables.',
} = {}) => `<!doctype html>
<html lang="es-MX">
  <head>
    <title>${titulo}</title>
    <meta name="description" content="${descripcion}">
    <link rel="canonical" href="https://gundam.mx${url}">
    <meta name="robots" content="max-image-preview:large">
    <meta property="og:title" content="${titulo}">
    <meta property="og:description" content="${descripcion}">
    <meta property="og:url" content="https://gundam.mx${url}">
    <meta property="og:image" content="https://gundam.mx/og/default.png">
    <meta property="og:image:alt" content="Archivo editorial de Gundam México">
    <meta name="twitter:card" content="summary_large_image">
    <script type="application/ld+json">{"@context":"https://schema.org","@type":"WebSite"}</script>
  </head>
  <body>
    <h1>Gundam México</h1>
    <h2>Guías principales</h2>
    <a href="/articulos/">Explorar artículos de Gundam</a>
    <img src="/imagen.avif" alt="Modelo Gundam armado sobre una mesa">
    <section id="archivo"><h3>Archivo editorial</h3></section>
  </body>
</html>`;

test('acepta una página indexable con SEO técnico y semántica completos', () => {
  const documento = extraerDocumentoSeo(paginaValida(), '/');

  assert.deepEqual(auditarDocumentoSeo(documento, 'https://gundam.mx'), []);
});

test('detecta problemas de canonical, social, headings, imágenes, anchors y contenido mixto', () => {
  const html = `<!doctype html><html><head>
    <title>Página incompleta</title>
    <meta name="description" content="Descripción incompleta">
    <link rel="canonical" href="https://gundam.mx/otra/">
    <meta name="robots" content="max-image-preview:large">
  </head><body>
    <h1>Página</h1><h3>Salto</h3>
    <a href="#ausente">Leer más</a>
    <a href="http://ejemplo.com/">Referencia</a>
    <img src="/imagen.jpg" srcset="">
  </body></html>`;
  const documento = extraerDocumentoSeo(html, '/pagina/');
  const codigos = auditarDocumentoSeo(documento, 'https://gundam.mx').map(({ codigo }) => codigo);

  assert.ok(codigos.includes('canonical-no-autorreferente'));
  assert.ok(codigos.includes('social-incompleto'));
  assert.ok(codigos.includes('jerarquia-encabezados'));
  assert.ok(codigos.includes('imagen-sin-alt'));
  assert.ok(codigos.includes('srcset-vacio'));
  assert.ok(codigos.includes('anchor-generico'));
  assert.ok(codigos.includes('fragmento-inexistente'));
  assert.ok(codigos.includes('contenido-mixto'));
});

test('detecta títulos y descripciones duplicados solo entre páginas indexables', () => {
  const primera = extraerDocumentoSeo(paginaValida({ url: '/uno/' }), '/uno/');
  const segunda = extraerDocumentoSeo(paginaValida({ url: '/dos/' }), '/dos/');
  const noindex = extraerDocumentoSeo(
    paginaValida({ url: '/privada/' }).replace('max-image-preview:large', 'noindex,follow'),
    '/privada/',
  );
  const problemas = auditarSitioSeo([primera, segunda, noindex]);

  assert.equal(problemas.filter(({ codigo }) => codigo === 'titulo-duplicado').length, 1);
  assert.equal(problemas.filter(({ codigo }) => codigo === 'descripcion-duplicada').length, 1);
});

test('el checker del build ejecuta la auditoría SEO integral', () => {
  const checker = fs.readFileSync(path.resolve('scripts/check-directorio-dist.mjs'), 'utf8');

  assert.match(checker, /from '\.\.\/src\/lib\/seo-auditoria\.ts'/);
  assert.match(checker, /auditarDocumentoSeo/);
  assert.match(checker, /auditarSitioSeo/);
});

test('bloquea páginas indexables a más de tres clics desde el inicio', () => {
  const documentos = [
    extraerDocumentoSeo(paginaValida({ url: '/' }).replace('/articulos/', '/nivel-1/'), '/'),
    extraerDocumentoSeo(paginaValida({ url: '/nivel-1/' }).replace('/articulos/', '/nivel-2/'), '/nivel-1/'),
    extraerDocumentoSeo(paginaValida({ url: '/nivel-2/' }).replace('/articulos/', '/nivel-3/'), '/nivel-2/'),
    extraerDocumentoSeo(paginaValida({ url: '/nivel-3/' }).replace('/articulos/', '/nivel-4/'), '/nivel-3/'),
    extraerDocumentoSeo(paginaValida({ url: '/nivel-4/' }), '/nivel-4/'),
  ];

  const problemas = auditarProfundidadEnlaces(documentos, 3);

  assert.deepEqual(problemas.map(({ url, codigo }) => [url, codigo]), [
    ['/nivel-4/', 'profundidad-enlaces'],
  ]);
});
