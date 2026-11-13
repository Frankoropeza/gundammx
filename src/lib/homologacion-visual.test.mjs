import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const paginasConCabeceraEditorial = [
  '../pages/universos/index.astro',
  '../pages/series/index.astro',
  '../pages/mobile-suits/index.astro',
  '../pages/personajes/index.astro',
  '../pages/gunpla/index.astro',
  '../pages/kits/index.astro',
  '../pages/articulos/index.astro',
  '../pages/noticias/index.astro',
  '../pages/tiendas/index.astro',
  '../pages/eventos/index.astro',
  '../pages/comunidad/index.astro',
  '../pages/servicios/index.astro',
  '../pages/cronologia.astro',
  '../pages/lanzamientos.astro',
  '../pages/buscar.astro',
  '../pages/alta-de-tienda.astro',
  '../pages/reportar.astro',
  '../pages/metodologia.astro',
  '../pages/creditos.astro',
  '../pages/aviso-legal.astro',
  '../pages/tiendas/verificadas.astro',
  '../pages/tiendas/en-linea.astro',
  '../pages/articulos/categoria/[categoria].astro',
  '../pages/noticias/pagina/[pagina].astro',
  '../pages/tiendas/[estado].astro',
  '../pages/tiendas/ciudad/[ciudad].astro',
  '../pages/tiendas/categoria/[categoria].astro',
  '../pages/kits/[grado].astro',
];

test('las paginas internas usan la cabecera editorial compartida del inicio', async () => {
  for (const ruta of paginasConCabeceraEditorial) {
    const contenido = await readFile(new URL(ruta, import.meta.url), 'utf8');
    assert.match(contenido, /import PageHeader from '@components\/PageHeader\.astro';/, ruta);
    assert.match(contenido, /<PageHeader\b/, ruta);
  }
});

const plantillasDeDetalle = [
  '../layouts/ArticleLayout.astro',
  '../pages/universos/[id].astro',
  '../pages/series/[id].astro',
  '../pages/mobile-suits/[id].astro',
  '../pages/personajes/[id].astro',
  '../pages/facciones/[id].astro',
  '../pages/gunpla/[id].astro',
  '../pages/kit/[id].astro',
  '../pages/tienda/[id].astro',
  '../pages/articulos/[id].astro',
];

test('las fichas y el cuerpo de los articulos comparten el ritmo vertical editorial', async () => {
  for (const ruta of plantillasDeDetalle) {
    const contenido = await readFile(new URL(ruta, import.meta.url), 'utf8');
    assert.match(contenido, /py-12/, ruta);
  }
});

const hubsConImagen = [
  '../pages/universos/index.astro',
  '../pages/series/index.astro',
  '../pages/mobile-suits/index.astro',
  '../pages/personajes/index.astro',
  '../pages/gunpla/index.astro',
  '../pages/kits/index.astro',
  '../pages/articulos/index.astro',
  '../pages/noticias/index.astro',
  '../pages/tiendas/index.astro',
  '../pages/eventos/index.astro',
  '../pages/comunidad/index.astro',
];

test('la jerarquia editorial aparece antes de la imagen en los hubs', async () => {
  for (const ruta of hubsConImagen) {
    const contenido = await readFile(new URL(ruta, import.meta.url), 'utf8');
    assert.ok(contenido.indexOf('<PageHeader') < contenido.indexOf('<HubImagen'), ruta);
  }
});

test('el hero de articulos comparte la reticula y escala editorial del inicio', async () => {
  const contenido = await readFile(
    new URL('../components/ArticleEditorialHero.astro', import.meta.url),
    'utf8',
  );

  assert.match(
    contenido,
    /grid-page grid gap-12 py-14 lg:grid-cols-12 lg:items-stretch lg:gap-16 lg:py-20/,
  );
  assert.match(contenido, /lg:col-span-7/);
  assert.match(contenido, /lg:col-span-5 lg:border-l lg:border-line lg:pl-12/);
  assert.match(
    contenido,
    /text-\[2\.6rem\] leading-\[1\.04\] md:text-\[3\.4rem\] xl:text-\[4\.1rem\]/,
  );
  assert.match(contenido, /data-article-hero-media/);
  assert.match(contenido, /lg:col-span-12/);
});

test('todos los articulos reemplazan metadatos y aprendizajes por contexto editorial', async () => {
  const [componente, pagina] = await Promise.all([
    readFile(new URL('../components/ArticleEditorialHero.astro', import.meta.url), 'utf8'),
    readFile(new URL('../pages/articulos/[id].astro', import.meta.url), 'utf8'),
  ]);

  assert.match(componente, /mostrarMetadatos\s*&&\s*\(/);
  assert.match(componente, /contexto\s*\?/);
  assert.match(componente, /contexto\.parrafos\.map/);
  assert.match(pagina, /contextoHeroArticulo\(\{[\s\S]*?id: articulo\.id,[\s\S]*?acciones: accionesHero,[\s\S]*?\}\)/);
  assert.match(pagina, /mostrarMetadatos=\{!contextoHero\.ocultarMetadatos\}/);
  assert.match(pagina, /contexto=\{contextoHero\}/);
});
