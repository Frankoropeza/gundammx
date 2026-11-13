import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

import {
  GUIAS_ARMADO,
  construirRutaGuiasArmado,
  esGuiaArmado,
} from './guias-armado.ts';

const articulo = (id) => ({ id, data: { titulo: id } });

test('declara veinte guias de armado sin slugs repetidos', () => {
  assert.equal(GUIAS_ARMADO.length, 20);
  assert.equal(new Set(GUIAS_ARMADO.map((guia) => guia.id)).size, 20);
});

test('ordena las guias desde fundamentos hasta tecnicas avanzadas', () => {
  assert.equal(GUIAS_ARMADO[0].id, 'como-armar-tu-primer-gunpla');
  assert.equal(GUIAS_ARMADO.at(-1).id, 'weathering-y-dano-de-batalla-gunpla');
  assert.deepEqual([...new Set(GUIAS_ARMADO.map((guia) => guia.nivel))], [
    'principiante',
    'intermedio',
    'avanzado',
  ]);
});

test('reconoce solo los articulos que pertenecen al taller', () => {
  assert.equal(esGuiaArmado('panel-lining-gunpla'), true);
  assert.equal(esGuiaArmado('donde-comprar-gunpla-en-mexico'), false);
});

test('construye una ruta local con el paso anterior, actual y dos siguientes', () => {
  const articulos = GUIAS_ARMADO.map((guia) => articulo(guia.id));
  assert.deepEqual(
    construirRutaGuiasArmado('como-lijar-y-pulir-gunpla', articulos).map((item) => item.id),
    [
      'como-cortar-piezas-y-eliminar-nub-marks',
      'como-lijar-y-pulir-gunpla',
      'test-fit-y-desmontaje-de-gunpla',
      'panel-lining-topcoat-acabados',
    ],
  );
});

test('la pagina de articulo usa la ruta curricular para las guias de armado', async () => {
  const pagina = await readFile(new URL('../pages/articulos/[id].astro', import.meta.url), 'utf8');
  assert.match(pagina, /construirRutaGuiasArmado/);
  assert.match(pagina, /esGuiaArmado/);
});
