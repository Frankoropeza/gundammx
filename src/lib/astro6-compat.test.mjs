import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const contentConfig = fs.readFileSync(path.resolve('src/content.config.ts'), 'utf8');
const fichaMobileSuit = fs.readFileSync(path.resolve('src/pages/mobile-suits/[id].astro'), 'utf8');

test('las colecciones usan la API canónica de Zod en Astro 6', () => {
  assert.match(contentConfig, /import \{ defineCollection \} from 'astro:content'/);
  assert.match(contentConfig, /import \{ z \} from 'astro\/zod'/);
  assert.doesNotMatch(contentConfig, /z\.string\(\)\.url\(\)/);
  assert.doesNotMatch(contentConfig, /ZodIssueCode/);
});

test('la ficha de mobile suit resuelve relaciones opcionales sin consultar ids inexistentes', () => {
  assert.doesNotMatch(fichaMobileSuit, /getEntry\(/);
  assert.match(fichaMobileSuit, /faccionesPorId\.get/);
  assert.match(fichaMobileSuit, /seriesPorId\.get/);
});
