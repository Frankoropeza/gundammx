import assert from 'node:assert/strict';
import test from 'node:test';
import * as articuloEditorial from './articulo-editorial.ts';
import {
  construirRutaEditorial,
  detectarGradoActual,
  esContextoGunpla,
  recursosEditoriales,
  seleccionarRelacionadosSidebar,
  seleccionarAprendizajes,
} from './articulo-editorial.ts';

const articulo = (id, data = {}) => ({
  id,
  data: {
    titulo: id,
    categoria: 'series',
    tema: 'series',
    keyword_principal: '',
    keywords_secundarias: [],
    ...data,
  },
});

test('convierte los primeros cuatro H2 reales en aprendizajes del hero', () => {
  const headings = [
    { depth: 2, slug: 'uno', text: 'Primera clave' },
    { depth: 3, slug: 'detalle', text: 'Detalle interno' },
    { depth: 2, slug: 'dos', text: 'Segunda clave' },
    { depth: 2, slug: 'tres', text: 'Tercera clave' },
    { depth: 2, slug: 'cuatro', text: 'Cuarta clave' },
    { depth: 2, slug: 'cinco', text: 'Quinta clave' },
  ];

  assert.deepEqual(seleccionarAprendizajes(headings), [
    'Primera clave',
    'Segunda clave',
    'Tercera clave',
    'Cuarta clave',
  ]);
});

test('conserva el contexto editorial del hero piloto', () => {
  assert.equal(typeof articuloEditorial.contextoHeroArticulo, 'function');
  const { contextoHeroArticulo } = articuloEditorial;
  const contexto = contextoHeroArticulo({
    id: 'como-armar-tu-primer-gunpla',
    titulo: 'Cómo armar tu primer Gunpla',
    categoria: 'gunpla',
    keywordPrincipal: 'como armar un gunpla',
    aprendizajes: ['Herramientas', 'Preparación', 'Corte', 'Orden de armado'],
    acciones: [
      { texto: 'Comparar todos los grados', href: '/articulos/grados-de-gunpla/' },
      { texto: 'Explorar Gunpla', href: '/gunpla/' },
    ],
  });

  assert.ok(contexto);
  assert.equal(contexto.ocultarMetadatos, true);
  assert.equal(contexto.parrafos.length, 2);
  assert.match(contexto.parrafos.join(' '), /cómo armar un Gunpla/i);
  assert.match(contexto.parrafos.join(' '), /\/articulos\/herramientas-para-armar-gunpla\//);
  assert.match(contexto.parrafos.join(' '), /\/articulos\/como-leer-manual-gunpla-y-organizar-runners\//);
});

test('genera dos parrafos SEO y de continuidad para todas las categorias de articulos', () => {
  const categorias = [
    'gunpla',
    'comprar',
    'coleccionismo',
    'series',
    'empezar',
    'donde-ver',
    'mobile-suits',
    'juegos',
    'mexico',
  ];

  const contextos = categorias.map((categoria) => articuloEditorial.contextoHeroArticulo({
    id: `articulo-${categoria}`,
    titulo: `Artículo ${categoria}`,
    categoria,
    keywordPrincipal: `keyword ${categoria}`,
    aprendizajes: ['Contexto inicial', 'Dato principal', 'Siguiente criterio', 'Conclusión útil'],
    acciones: [
      { texto: 'Explorar el archivo', href: `/${categoria}/` },
      { texto: 'Seguir leyendo', href: `/articulos/${categoria}/` },
    ],
  }));

  for (const [index, contexto] of contextos.entries()) {
    assert.ok(contexto, categorias[index]);
    assert.equal(contexto.ocultarMetadatos, true, categorias[index]);
    assert.equal(contexto.parrafos.length, 2, categorias[index]);
    assert.match(contexto.parrafos.join(' '), new RegExp(`keyword ${categorias[index]}`, 'i'));
    assert.match(contexto.parrafos.join(' '), new RegExp(`href="/${categorias[index]}/"`));
    assert.match(contexto.parrafos.join(' '), new RegExp(`href="/articulos/${categorias[index]}/"`));
  }

  assert.equal(new Set(contextos.map((contexto) => contexto?.titulo)).size, categorias.length);
});

test('mantiene la ruta curada cuando el artículo pertenece a la guía inicial', () => {
  const actual = articulo('entry-grade-que-es');
  const rutaCurada = [
    articulo('que-es-un-gunpla'),
    actual,
    articulo('como-armar-tu-primer-gunpla'),
  ];

  assert.deepEqual(
    construirRutaEditorial(actual, [articulo('otro')], rutaCurada).map((item) => item.id),
    ['que-es-un-gunpla', 'entry-grade-que-es', 'como-armar-tu-primer-gunpla'],
  );
});

test('crea una ruta contextual sin duplicar el artículo actual', () => {
  const actual = articulo('gundam-wing-guia');
  const relacionados = [
    actual,
    articulo('en-que-orden-ver-gundam-wing'),
    articulo('pilotos-de-gundam-wing'),
    articulo('wing-gundam-zero-explicado'),
    articulo('extra'),
  ];

  assert.deepEqual(
    construirRutaEditorial(actual, relacionados, []).map((item) => item.id),
    [
      'gundam-wing-guia',
      'en-que-orden-ver-gundam-wing',
      'pilotos-de-gundam-wing',
      'wing-gundam-zero-explicado',
    ],
  );
});

test('limita los widgets de grados a artículos relacionados con Gunpla', () => {
  assert.equal(esContextoGunpla({ categoria: 'gunpla', tema: 'guia' }), true);
  assert.equal(esContextoGunpla({ categoria: 'comprar', tema: 'mexico' }), true);
  assert.equal(esContextoGunpla({ categoria: 'series', tema: 'series' }), false);
});

test('detecta el grado citado por nombre, etiqueta o id', () => {
  const grados = [
    { id: 'entry-grade', data: { nombre: 'Entry Grade', etiqueta: 'EG' } },
    { id: 'high-grade', data: { nombre: 'High Grade', etiqueta: 'HG' } },
  ];

  assert.equal(
    detectarGradoActual(articulo('entry-grade-que-es', { titulo: 'Entry Grade: qué es' }), grados),
    'entry-grade',
  );
  assert.equal(
    detectarGradoActual(articulo('guia-hg', { keyword_principal: 'high grade gunpla' }), grados),
    'high-grade',
  );
  assert.equal(detectarGradoActual(articulo('que-es-un-gunpla'), grados), undefined);
});

test('evita repetir en el sidebar artículos ya usados por la ruta editorial', () => {
  const actual = articulo('actual');
  const relacionados = [
    articulo('uno'),
    articulo('dos'),
    articulo('tres'),
    articulo('cuatro'),
    articulo('cinco'),
  ];
  const ruta = [actual, relacionados[0], relacionados[1]];

  assert.deepEqual(
    seleccionarRelacionadosSidebar(actual, relacionados, ruta, 3).map((item) => item.id),
    ['tres', 'cuatro', 'cinco'],
  );
});

test('ofrece recursos de archivo según la categoría sin repetir enlaces ya visibles', () => {
  assert.deepEqual(
    recursosEditoriales('gunpla', ['/gunpla/']),
    [
      { titulo: 'Kits y precios', href: '/kits/', meta: 'Catálogo' },
      { titulo: 'Tiendas verificadas', href: '/tiendas/', meta: 'Directorio México' },
      { titulo: 'Glosario Gunpla', href: '/articulos/glosario-gunpla-terminos/', meta: 'Conceptos y términos' },
      { titulo: 'Metodología editorial', href: '/metodologia/', meta: 'Criterios y verificación' },
    ],
  );
  assert.equal(recursosEditoriales('series').some((recurso) => recurso.href === '/cronologia/'), true);
});
