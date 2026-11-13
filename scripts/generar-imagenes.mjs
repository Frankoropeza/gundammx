#!/usr/bin/env node

/**
 * Genera imágenes editoriales sin permitir que el proceso se convierta en una
 * publicación accidental de arte protegido. La matriz es la fuente de verdad:
 * el script sólo ejecuta entradas explícitas, en tandas pequeñas y con
 * procedencia verificable.
 */

import { access, mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, extname, isAbsolute, relative, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const RAIZ = resolve(dirname(new URL(import.meta.url).pathname), "..");
const ARCHIVO_MATRIZ = resolve(RAIZ, "scripts/imagenes.matriz.json");
const ARCHIVO_LOG = resolve(RAIZ, "scripts/imagenes.log.json");
const ARCHIVO_PROCEDENCIA = resolve(RAIZ, "scripts/imagenes.procedencia.json");
const MODELO_POR_DEFECTO = "black-forest-labs/flux-schnell";
const COSTO_POR_DEFECTO = 0.003;
const LICENCIA_POR_DEFECTO = "Replicate: uso comercial del modelo; imagen generada, sin licencia CC atribuida";
const ESTADOS_EJECUTABLES = new Set(["pendiente", "ready", "lista", "generar"]);
const COLECCIONES_BLOQUEADAS = new Set(["tiendas", "pilots", "mobile-suits"]);
const TERMINOS_PROTEGIDOS = /\b(gundam|mobile\s+suit|mecha|mech|robot|pilot|piloto|gunpla|box\s+art|boxart|model\s+kit|kit\s+identifiable)\b/i;

function uso() {
  console.log(`Uso: node scripts/generar-imagenes.mjs [opciones]

Opciones:
  --tanda N       Número de tanda; empieza en 1 (por defecto: 1)
  --limite N      Máximo de imágenes por ejecución (por defecto: 5)
  --forzar        Regenera aunque el destino ya exista
  --dry-run       Sólo muestra selección y costo (por defecto)
  --ejecutar      Llama a Replicate y guarda resultados
  --calidad N     Calidad WebP de 1 a 100 (por defecto: 82)
  --anchos LISTA  Variantes WebP, por ejemplo: 480,960,1440
  --modelo ID     Modelo Replicate (por defecto: ${MODELO_POR_DEFECTO})
  --costo N       Costo unitario USD (por defecto: ${COSTO_POR_DEFECTO})
  --ayuda         Muestra esta ayuda

La matriz requerida es scripts/imagenes.matriz.json. El modo seguro por defecto
no necesita REPLICATE_API_TOKEN; --ejecutar sí lo exige.`);
}

function opciones(argv) {
  const resultado = {
    tanda: 1,
    limite: 5,
    forzar: false,
    dryRun: true,
    calidad: 82,
    anchos: [],
    modelo: MODELO_POR_DEFECTO,
    costo: COSTO_POR_DEFECTO,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const argumento = argv[i];
    if (argumento === "--ayuda" || argumento === "-h") {
      uso();
      process.exit(0);
    }
    if (argumento === "--forzar") {
      resultado.forzar = true;
      continue;
    }
    if (argumento === "--dry-run") {
      resultado.dryRun = true;
      continue;
    }
    if (argumento === "--ejecutar") {
      resultado.dryRun = false;
      continue;
    }
    const [llave, valorInline] = argumento.split("=", 2);
    const llavesNumericas = new Map([
      ["--tanda", "tanda"],
      ["--limite", "limite"],
      ["--calidad", "calidad"],
      ["--costo", "costo"],
    ]);
    if (llavesNumericas.has(llave)) {
      const valor = valorInline ?? argv[++i];
      const numero = Number(valor);
      if (!Number.isFinite(numero)) throw new Error(`${llave} requiere un número válido.`);
      resultado[llavesNumericas.get(llave)] = numero;
      continue;
    }
    if (llave === "--anchos") {
      const valor = valorInline ?? argv[++i];
      resultado.anchos = String(valor).split(",").filter(Boolean).map(Number);
      if (!resultado.anchos.length || resultado.anchos.some((ancho) => !Number.isInteger(ancho) || ancho < 1)) {
        throw new Error("--anchos requiere una lista de enteros positivos, por ejemplo 480,960.");
      }
      continue;
    }
    if (llave === "--modelo") {
      resultado.modelo = valorInline ?? argv[++i];
      if (!resultado.modelo || !/^[\w-]+\/[\w.-]+$/.test(resultado.modelo)) {
        throw new Error("--modelo debe tener el formato propietario/modelo.");
      }
      continue;
    }
    throw new Error(`Opción desconocida: ${argumento}`);
  }

  if (!Number.isInteger(resultado.tanda) || resultado.tanda < 1) throw new Error("--tanda debe ser un entero positivo.");
  if (!Number.isInteger(resultado.limite) || resultado.limite < 1 || resultado.limite > 5) throw new Error("--limite debe ser un entero entre 1 y 5: nunca se procesan todas de golpe.");
  if (!Number.isInteger(resultado.calidad) || resultado.calidad < 1 || resultado.calidad > 100) throw new Error("--calidad debe estar entre 1 y 100.");
  if (resultado.costo < 0) throw new Error("--costo no puede ser negativo.");
  return resultado;
}

function valorFecha() {
  return new Date().toISOString();
}

async function leerJson(ruta, valorSiFalta) {
  try {
    return JSON.parse(await readFile(ruta, "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") return valorSiFalta;
    throw new Error(`No se pudo leer ${ruta}: ${error.message}`);
  }
}

async function escribirJsonAtomico(ruta, datos) {
  await mkdir(dirname(ruta), { recursive: true });
  const temporal = `${ruta}.${process.pid}.tmp`;
  await writeFile(temporal, `${JSON.stringify(datos, null, 2)}\n`, { encoding: "utf8", mode: 0o600 });
  await rename(temporal, ruta);
}

function validarRutaDestino(destino) {
  if (typeof destino !== "string" || !destino.trim()) throw new Error("Cada destino debe ser una ruta no vacía.");
  if (isAbsolute(destino)) throw new Error(`Destino absoluto rechazado por seguridad: ${destino}`);
  const ruta = resolve(RAIZ, destino);
  const fuera = relative(RAIZ, ruta).startsWith("..");
  if (fuera) throw new Error(`Destino fuera del repositorio rechazado: ${destino}`);
  return ruta;
}

function destinoWebp(destino) {
  const ruta = validarRutaDestino(destino);
  return extname(ruta).toLowerCase() === ".webp" ? ruta : ruta.slice(0, -extname(ruta).length) + ".webp";
}

function validarMatriz(matriz) {
  if (!Array.isArray(matriz)) throw new Error("scripts/imagenes.matriz.json debe contener un arreglo.");
  const ids = new Set();
  return matriz.map((entrada, indice) => {
    for (const campo of ["id", "destino", "coleccion", "uso", "prompt", "prioridad", "aspecto", "estado"]) {
      if (entrada?.[campo] === undefined || entrada[campo] === null || entrada[campo] === "") throw new Error(`La entrada ${indice + 1} no tiene el campo obligatorio ${campo}.`);
    }
    if (typeof entrada.id !== "string" || ids.has(entrada.id)) throw new Error(`id inválido o repetido en la entrada ${indice + 1}.`);
    if (typeof entrada.prompt !== "string" || entrada.prompt.trim().length < 10) throw new Error(`El prompt de ${entrada.id} es demasiado corto.`);
    // Los términos de exclusión suelen aparecer después de “SIN”; revisar sólo
    // la descripción positiva evita confundir una salvaguarda con una solicitud.
    const descripcionPositiva = String(entrada.prompt).split(/\bsin\b/i, 1)[0];
    if (COLECCIONES_BLOQUEADAS.has(String(entrada.coleccion).toLowerCase()) || TERMINOS_PROTEGIDOS.test(descripcionPositiva)) {
      throw new Error(`Entrada bloqueada por política de arte protegido o fichas reales: ${entrada.id}`);
    }
    validarRutaDestino(entrada.destino);
    ids.add(entrada.id);
    return entrada;
  });
}

async function sharpDisponible() {
  try {
    return await import("sharp");
  } catch {
    return null;
  }
}

async function descargar(url) {
  const respuesta = await fetch(url);
  if (!respuesta.ok) throw new Error(`No se pudo descargar el resultado (${respuesta.status} ${respuesta.statusText}).`);
  return Buffer.from(await respuesta.arrayBuffer());
}

function salidaUrl(salida) {
  const elemento = Array.isArray(salida) ? salida[0] : salida;
  if (typeof elemento === "string") return elemento;
  if (elemento && typeof elemento.url === "function") return elemento.url();
  throw new Error("Replicate devolvió una salida de imagen no reconocida.");
}

async function generarConReplicate({ modelo, prompt, aspecto, semilla }) {
  const [propietario, nombre] = modelo.split("/");
  const respuesta = await fetch(`https://api.replicate.com/v1/models/${propietario}/${nombre}/predictions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.REPLICATE_API_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify({ input: { prompt, aspect_ratio: aspecto, output_format: "png", seed: semilla } }),
  });
  const prediccion = await respuesta.json();
  if (!respuesta.ok) throw new Error(`Replicate rechazó la predicción: ${prediccion.detail || prediccion.error || respuesta.statusText}`);

  let actual = prediccion;
  const limite = Date.now() + 10 * 60 * 1000;
  while (!["succeeded", "failed", "canceled"].includes(actual.status)) {
    if (Date.now() > limite) throw new Error("Replicate tardó más de 10 minutos; la predicción quedó sin confirmar.");
    await new Promise((resolveEspera) => setTimeout(resolveEspera, 2000));
    const consulta = await fetch(actual.urls.get, { headers: { Authorization: `Bearer ${process.env.REPLICATE_API_TOKEN}` } });
    actual = await consulta.json();
    if (!consulta.ok) throw new Error(`No se pudo consultar Replicate: ${actual.detail || consulta.statusText}`);
  }
  if (actual.status !== "succeeded") throw new Error(`Replicate terminó con estado ${actual.status}: ${actual.error || "sin detalle"}`);
  return descargar(salidaUrl(actual.output));
}

async function convertirYGuardar(buffer, ruta, calidad, anchos, sharp) {
  if (!sharp) throw new Error("Sharp no está instalado; no se instala automáticamente. Ejecuta npm install sharp y vuelve a intentarlo.");
  await mkdir(dirname(ruta), { recursive: true });
  const imagen = sharp.default ? sharp.default(buffer) : sharp(buffer);
  await imagen.clone().webp({ quality: calidad }).toFile(ruta);
  for (const ancho of anchos) {
    const variante = ruta.replace(/\.webp$/i, `-${ancho}w.webp`);
    await imagen.clone().resize({ width: ancho, withoutEnlargement: true }).webp({ quality: calidad }).toFile(variante);
  }
}

async function existe(ruta) {
  try {
    await access(ruta);
    return true;
  } catch {
    return false;
  }
}

async function principal() {
  const config = opciones(process.argv.slice(2));
  const matriz = validarMatriz(await leerJson(ARCHIVO_MATRIZ, null));
  const seleccion = matriz.filter((entrada) => ESTADOS_EJECUTABLES.has(String(entrada.estado).toLowerCase()));
  const pendientes = [];
  for (const entrada of seleccion) {
    const destino = destinoWebp(entrada.destino);
    const destinoDeclarado = validarRutaDestino(entrada.destino);
    if (!config.forzar && (await existe(destino) || await existe(destinoDeclarado))) continue;
    pendientes.push({ entrada, destino });
  }
  const inicio = (config.tanda - 1) * config.limite;
  const tanda = pendientes.slice(inicio, inicio + config.limite);
  const costoEstimado = tanda.length * config.costo;
  console.log(`${config.dryRun ? "DRY-RUN" : "EJECUCIÓN"}: tanda ${config.tanda}, ${tanda.length} imagen(es), costo estimado USD ${costoEstimado.toFixed(3)}`);
  for (const { entrada, destino } of tanda) console.log(`- ${entrada.id} -> ${relative(RAIZ, destino)} [${entrada.aspecto}]`);
  if (config.dryRun || !tanda.length) return;
  if (!process.env.REPLICATE_API_TOKEN) throw new Error("Falta REPLICATE_API_TOKEN. Define el token en el entorno antes de usar --ejecutar.");

  const sharp = await sharpDisponible();
  if (!sharp) throw new Error("Sharp no está disponible. El modo --ejecutar requiere sharp para convertir a WebP; no se instalará automáticamente.");
  const log = await leerJson(ARCHIVO_LOG, []);
  const procedencia = await leerJson(ARCHIVO_PROCEDENCIA, []);
  let generadas = 0;
  for (const { entrada, destino } of tanda) {
    const semilla = Number.isInteger(entrada.semilla) ? entrada.semilla : Math.floor(Math.random() * 2 ** 31);
    const fecha = valorFecha();
    try {
      const original = await generarConReplicate({ modelo: config.modelo, prompt: entrada.prompt, aspecto: entrada.aspecto, semilla });
      await convertirYGuardar(original, destino, config.calidad, config.anchos, sharp);
      procedencia.push({ id: entrada.id, destino: relative(RAIZ, destino), modelo: config.modelo, prompt: entrada.prompt, semilla, fecha, licencia: entrada.licencia ?? LICENCIA_POR_DEFECTO });
      log.push({ id: entrada.id, modelo: config.modelo, semilla, fecha, costo: config.costo });
      await escribirJsonAtomico(ARCHIVO_PROCEDENCIA, procedencia);
      await escribirJsonAtomico(ARCHIVO_LOG, log);
      generadas += 1;
      console.log(`OK ${entrada.id} -> ${relative(RAIZ, destino)}`);
    } catch (error) {
      console.error(`ERROR ${entrada.id}: ${error.message}`);
    }
  }
  const acumulado = log.reduce((suma, registro) => suma + Number(registro.costo || 0), 0);
  console.log(`Generadas: ${generadas}. Costo unitario: USD ${config.costo.toFixed(3)}. Acumulado registrado: USD ${acumulado.toFixed(3)}.`);
  if (generadas !== tanda.length) process.exitCode = 1;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  principal().catch((error) => {
    console.error(`Error: ${error.message}`);
    process.exitCode = 1;
  });
}
