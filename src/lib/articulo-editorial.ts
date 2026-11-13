type Heading = {
  depth: number;
  slug: string;
  text: string;
};

type ArticuloEditorial = {
  id: string;
  data: {
    titulo: string;
    categoria: string;
    tema: string;
    keyword_principal?: string;
    keywords_secundarias?: string[];
  };
};

type GradoEditorial = {
  id: string;
  data: {
    nombre: string;
    etiqueta: string;
  };
};

type RecursoEditorial = { titulo: string; href: string; meta: string };

export type ContextoHeroArticulo = {
  titulo: string;
  parrafos: [string, string];
  ocultarMetadatos: boolean;
};

type EntradaContextoHero = {
  id: string;
  titulo: string;
  categoria: string;
  keywordPrincipal?: string;
  aprendizajes: string[];
  acciones: { texto: string; href: string }[];
};

const TITULOS_CONTEXTO_HERO: Record<string, string> = {
  gunpla: 'Trabaja con método',
  comprar: 'Compra con mejores criterios',
  coleccionismo: 'Decide con contexto',
  series: 'La historia, sin rodeos',
  empezar: 'Empieza con una ruta clara',
  'donde-ver': 'Disponibilidad explicada',
  'mobile-suits': 'Contexto técnico y narrativo',
  juegos: 'Antes de jugar',
  mexico: 'El contexto para México',
};

const CONTEXTOS_HERO: Partial<Record<string, ContextoHeroArticulo>> = {
  'como-armar-tu-primer-gunpla': {
    titulo: 'Tu primer armado, con método',
    parrafos: [
      'Aprende <strong>cómo armar un Gunpla por primera vez</strong> con un proceso claro: preparar la mesa, identificar los runners, cortar cada pieza en dos tiempos y ensamblar sin forzar. Esta guía está pensada para principiantes que quieren terminar un modelo limpio sin comprar pintura, pegamento ni herramientas que todavía no necesitan.',
      'Empieza con lo indispensable, evita las marcas blancas y entiende cada paso antes de pasar al siguiente módulo. Después puedes profundizar en <a href="/articulos/herramientas-para-armar-gunpla/" class="link">las herramientas para armar Gunpla</a> y en <a href="/articulos/como-leer-manual-gunpla-y-organizar-runners/" class="link">cómo leer el manual y organizar runners</a> para convertir tu primer armado en un método que puedas repetir en el siguiente kit.',
    ],
    ocultarMetadatos: true,
  },
};

const RECURSOS_POR_CATEGORIA: Record<string, RecursoEditorial[]> = {
  gunpla: [
    { titulo: 'Grados de Gunpla', href: '/gunpla/', meta: 'Archivo de modelismo' },
    { titulo: 'Kits y precios', href: '/kits/', meta: 'Catálogo' },
    { titulo: 'Tiendas verificadas', href: '/tiendas/', meta: 'Directorio México' },
    { titulo: 'Glosario Gunpla', href: '/articulos/glosario-gunpla-terminos/', meta: 'Conceptos y términos' },
  ],
  comprar: [
    { titulo: 'Tiendas verificadas', href: '/tiendas/', meta: 'Directorio México' },
    { titulo: 'Kits y precios', href: '/kits/', meta: 'Catálogo' },
    { titulo: 'Grados de Gunpla', href: '/gunpla/', meta: 'Comparador' },
    { titulo: 'Cómo reconocer un original', href: '/articulos/como-saber-si-un-gunpla-es-original/', meta: 'Guía de compra' },
  ],
  mexico: [
    { titulo: 'Tiendas verificadas', href: '/tiendas/', meta: 'Directorio México' },
    { titulo: 'Eventos', href: '/eventos/', meta: 'Agenda' },
    { titulo: 'Comunidad', href: '/comunidad/', meta: 'Participa' },
    { titulo: 'Dónde ver Gundam', href: '/articulos/donde-ver-gundam-en-mexico/', meta: 'Disponibilidad' },
  ],
  series: [
    { titulo: 'Archivo de series', href: '/series/', meta: 'Fichas editoriales' },
    { titulo: 'Universos', href: '/universos/', meta: 'Líneas temporales' },
    { titulo: 'Cronología', href: '/cronologia/', meta: 'Orden y continuidad' },
    { titulo: 'Dónde ver Gundam', href: '/articulos/donde-ver-gundam-en-mexico/', meta: 'Disponibilidad' },
  ],
  empezar: [
    { titulo: 'Archivo de series', href: '/series/', meta: 'Elige qué ver' },
    { titulo: 'Universos', href: '/universos/', meta: 'Líneas temporales' },
    { titulo: 'Cronología', href: '/cronologia/', meta: 'Orden y continuidad' },
    { titulo: 'Qué Gundam ver primero', href: '/articulos/cual-gundam-ver-primero/', meta: 'Ruta inicial' },
  ],
  'donde-ver': [
    { titulo: 'Archivo de series', href: '/series/', meta: 'Fichas editoriales' },
    { titulo: 'Cronología', href: '/cronologia/', meta: 'Orden y continuidad' },
    { titulo: 'Universos', href: '/universos/', meta: 'Líneas temporales' },
    { titulo: 'Qué Gundam ver primero', href: '/articulos/cual-gundam-ver-primero/', meta: 'Ruta inicial' },
  ],
  'mobile-suits': [
    { titulo: 'Mobile suits', href: '/mobile-suits/', meta: 'Archivo técnico' },
    { titulo: 'Personajes', href: '/personajes/', meta: 'Pilotos y protagonistas' },
    { titulo: 'Universos', href: '/universos/', meta: 'Líneas temporales' },
    { titulo: 'Cronología', href: '/cronologia/', meta: 'Orden y continuidad' },
  ],
  juegos: [
    { titulo: 'Archivo de series', href: '/series/', meta: 'Contexto de franquicia' },
    { titulo: 'Comunidad', href: '/comunidad/', meta: 'Participa' },
    { titulo: 'Tiendas verificadas', href: '/tiendas/', meta: 'Directorio México' },
    { titulo: 'Artículos', href: '/articulos/', meta: 'Archivo editorial' },
  ],
  coleccionismo: [
    { titulo: 'Grados de Gunpla', href: '/gunpla/', meta: 'Modelismo' },
    { titulo: 'Kits y precios', href: '/kits/', meta: 'Catálogo' },
    { titulo: 'Tiendas verificadas', href: '/tiendas/', meta: 'Directorio México' },
    { titulo: 'Cómo reconocer un original', href: '/articulos/como-saber-si-un-gunpla-es-original/', meta: 'Guía de compra' },
  ],
};

function normalizar(texto: string) {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function escaparHTML(texto: string) {
  return texto
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function apartadosContexto(aprendizajes: string[], titulo: string) {
  const disponibles = aprendizajes.filter(Boolean);
  const principales = disponibles.slice(0, 2);
  const siguientes = disponibles.slice(2, 4);
  const respaldo = `Puntos esenciales de ${titulo}`;
  return {
    principales: (principales.length ? principales : [respaldo]).map(escaparHTML).join('» y «'),
    siguientes: (siguientes.length ? siguientes : [respaldo]).map(escaparHTML).join('» y «'),
  };
}

function enfoqueCategoria(categoria: string) {
  if (categoria === 'gunpla') {
    return 'El recorrido ordena materiales, decisiones y técnica para que identifiques lo esencial antes de avanzar al siguiente paso del proyecto.';
  }
  if (categoria === 'comprar' || categoria === 'coleccionismo') {
    return 'El contenido prioriza criterios comparables, fuentes y contexto para que evalúes opciones con más información y menos ruido comercial.';
  }
  if (categoria === 'mobile-suits') {
    return 'La lectura combina contexto narrativo y datos técnicos para ubicar cada máquina sin separar su función de la historia en la que aparece.';
  }
  if (categoria === 'juegos') {
    return 'La información está ordenada para mostrar primero qué propone el juego, dónde encaja y qué conviene revisar antes de empezar.';
  }
  if (categoria === 'mexico') {
    return 'La información se organiza con enfoque en México para distinguir el contexto local de los datos generales de la franquicia.';
  }
  return 'La información ofrece primero el contexto principal y después los detalles que ayudan a ubicar la obra, su continuidad o su disponibilidad.';
}

export function contextoHeroArticulo(entrada: EntradaContextoHero) {
  const personalizado = CONTEXTOS_HERO[entrada.id];
  if (personalizado) return personalizado;

  const keyword = escaparHTML(entrada.keywordPrincipal || entrada.titulo);
  const { principales, siguientes } = apartadosContexto(entrada.aprendizajes, entrada.titulo);
  const acciones = [...entrada.acciones];
  if (acciones.length < 2) acciones.push({ texto: 'Explorar todos los artículos', href: '/articulos/' });
  const [principal, secundaria] = acciones;
  const enlacePrincipal = `<a href="${escaparHTML(principal.href)}" class="link">${escaparHTML(principal.texto)}</a>`;
  const enlaceSecundario = `<a href="${escaparHTML(secundaria.href)}" class="link">${escaparHTML(secundaria.texto)}</a>`;

  return {
    titulo: TITULOS_CONTEXTO_HERO[entrada.categoria] ?? 'Una ruta clara',
    parrafos: [
      `Esta guía sobre <strong>${keyword}</strong> conecta los apartados «${principales}». ${enfoqueCategoria(entrada.categoria)}`,
      `Después profundiza en «${siguientes}». Para ampliar el recorrido, consulta ${enlacePrincipal} o ${enlaceSecundario} y elige el siguiente paso con más contexto.`,
    ] as [string, string],
    ocultarMetadatos: true,
  };
}

export function seleccionarAprendizajes(headings: Heading[], limite = 4) {
  return headings
    .filter((heading) => heading.depth === 2)
    .slice(0, limite)
    .map((heading) => heading.text);
}

export function construirRutaEditorial<T extends ArticuloEditorial>(
  actual: T,
  relacionados: T[],
  rutaCurada: T[],
  limite = 4,
) {
  if (rutaCurada.some((articulo) => articulo.id === actual.id)) return rutaCurada;

  const unicos = new Map<string, T>();
  for (const articulo of [actual, ...relacionados]) unicos.set(articulo.id, articulo);
  return [...unicos.values()].slice(0, limite);
}

export function seleccionarRelacionadosSidebar<T extends ArticuloEditorial>(
  actual: T,
  relacionados: T[],
  ruta: T[],
  limite = 5,
) {
  const excluidos = new Set([actual.id, ...ruta.map((articulo) => articulo.id)]);
  const unicos = new Map<string, T>();

  for (const articulo of relacionados) {
    if (!excluidos.has(articulo.id)) unicos.set(articulo.id, articulo);
  }

  return [...unicos.values()].slice(0, limite);
}

export function recursosEditoriales(categoria: string, hrefsExcluidos: string[] = []) {
  const excluidos = new Set(hrefsExcluidos);
  return [
    ...(RECURSOS_POR_CATEGORIA[categoria] ?? RECURSOS_POR_CATEGORIA.series),
    { titulo: 'Metodología editorial', href: '/metodologia/', meta: 'Criterios y verificación' },
  ]
    .filter((recurso) => !excluidos.has(recurso.href));
}

export function esContextoGunpla(data: { categoria: string; tema: string }) {
  return data.categoria === 'gunpla' || data.categoria === 'comprar' || data.tema === 'gunpla';
}

export function detectarGradoActual<T extends ArticuloEditorial>(actual: T, grados: GradoEditorial[]) {
  const texto = normalizar([
    actual.id,
    actual.data.titulo,
    actual.data.keyword_principal ?? '',
    ...(actual.data.keywords_secundarias ?? []),
  ].join(' '));

  return grados.find((grado) => {
    const candidatos = [grado.id.replaceAll('-', ' '), grado.data.nombre, grado.data.etiqueta];
    return candidatos.some((candidato) => {
      const termino = normalizar(candidato);
      return new RegExp(`(^|[^a-z0-9])${termino.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z0-9]|$)`).test(texto);
    });
  })?.id;
}
