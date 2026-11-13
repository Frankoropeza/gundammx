import assert from 'node:assert/strict';
import { access, readFile } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { parse } from 'yaml';

import { GUIAS_ARMADO } from './guias-armado.ts';

const RAIZ = process.cwd();
const DIRECTORIO = path.join(RAIZ, 'src/content/articles');

async function cargarGuia(id) {
  const candidatos = [`${id}.md`, `${id}.mdx`];
  for (const archivo of candidatos) {
    const ruta = path.join(DIRECTORIO, archivo);
    try {
      await access(ruta);
      const contenido = await readFile(ruta, 'utf8');
      const coincidencia = contenido.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
      assert.ok(coincidencia, `${archivo}: frontmatter inválido`);
      return { archivo, data: parse(coincidencia[1]), cuerpo: coincidencia[2] };
    } catch (error) {
      if (error?.code !== 'ENOENT') throw error;
    }
  }
  assert.fail(`${id}: falta el artículo .md o .mdx`);
}

function contarPalabras(cuerpo) {
  return cuerpo
    .replace(/\[[^\]]+\]\([^\)]+\)/g, ' ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}

test('las veinte guias cumplen el contrato editorial y SEO', async () => {
  const keywords = new Set();
  for (const guia of GUIAS_ARMADO) {
    const { archivo, data, cuerpo } = await cargarGuia(guia.id);
    assert.equal(data.nivel, guia.nivel, `${archivo}: nivel incorrecto`);
    assert.ok(data.keyword_principal, `${archivo}: falta keyword_principal`);
    assert.equal(keywords.has(data.keyword_principal), false, `${archivo}: keyword principal repetida`);
    keywords.add(data.keyword_principal);
    assert.ok(data.seo?.titulo?.length <= 65, `${archivo}: meta title mayor a 65 caracteres`);
    assert.ok(data.seo?.descripcion?.length >= 120, `${archivo}: meta description menor a 120 caracteres`);
    assert.ok(data.seo?.descripcion?.length <= 165, `${archivo}: meta description mayor a 165 caracteres`);
    assert.ok(data.imagen, `${archivo}: falta imagen principal`);
    assert.ok(data.imagen_alt, `${archivo}: falta texto alternativo principal`);
    assert.ok(data.imagen_credito, `${archivo}: falta crédito de imagen principal`);
    await access(path.resolve(DIRECTORIO, data.imagen));
    assert.ok(Array.isArray(data.faq) && data.faq.length >= 3, `${archivo}: necesita al menos tres FAQ`);
    assert.ok(Array.isArray(data.referencias) && data.referencias.length >= 2, `${archivo}: necesita al menos dos referencias`);
    assert.ok(contarPalabras(cuerpo) >= 1000, `${archivo}: necesita al menos 1,000 palabras de cuerpo`);
    assert.ok((cuerpo.match(/^## /gm) ?? []).length >= 5, `${archivo}: necesita al menos cinco H2`);
    assert.match(cuerpo, /^\|.+\|$/m, `${archivo}: falta una tabla`);
    assert.ok((cuerpo.match(/^!\[/gm) ?? []).length >= 2, `${archivo}: necesita dos imágenes de proceso`);
    const imagenesProceso = [...cuerpo.matchAll(/^!\[[^\]]*\]\(([^\)]+)\)$/gm)];
    for (const imagen of imagenesProceso) {
      await access(path.resolve(DIRECTORIO, imagen[1]));
    }
    assert.match(cuerpo, /^1\. /m, `${archivo}: falta un procedimiento numerado`);
    assert.match(cuerpo, /Imagen ilustrativa/m, `${archivo}: falta declarar el carácter ilustrativo`);
  }
});
