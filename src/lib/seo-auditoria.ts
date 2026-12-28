export type ProblemaSeo = {
  codigo: string;
  url: string;
  mensaje: string;
};

type EnlaceSeo = { href: string; texto: string };
type ImagenSeo = { src: string; tieneAlt: boolean; srcsetVacio: boolean };

export type DocumentoSeo = {
  url: string;
  redireccion: boolean;
  noindex: boolean;
  titulo: string;
  descripcion: string;
  canonical: string;
  metas: Map<string, string>;
  headings: number[];
  imagenes: ImagenSeo[];
  enlaces: EnlaceSeo[];
  ids: Set<string>;
  jsonLd: string[];
};

const ANCHORS_GENERICOS = new Set([
  'aquí',
  'aqui',
  'clic aquí',
  'click here',
  'leer más',
  'leer mas',
  'ver más',
  'ver mas',
]);

function decodificarHtml(valor: string) {
  const entidades: Record<string, string> = {
    amp: '&', quot: '"', apos: "'", nbsp: ' ', lt: '<', gt: '>',
  };
  return valor
    .replace(/&#x([0-9a-f]+);/gi, (_, hexadecimal) => String.fromCodePoint(Number.parseInt(hexadecimal, 16)))
    .replace(/&#(\d+);/g, (_, decimal) => String.fromCodePoint(Number(decimal)))
    .replace(/&([a-z]+);/gi, (entidad, nombre) => entidades[nombre.toLowerCase()] ?? entidad);
}

function textoPlano(valor: string) {
  return decodificarHtml(
    valor
      .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' '),
  ).replace(/\s+/g, ' ').trim();
}

function atributos(etiqueta: string) {
  const resultado = new Map<string, string>();
  for (const match of etiqueta.matchAll(/([:\w-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) {
    resultado.set(match[1].toLowerCase(), decodificarHtml(match[2] ?? match[3] ?? match[4] ?? ''));
  }
  return resultado;
}

function problema(codigo: string, url: string, mensaje: string): ProblemaSeo {
  return { codigo, url, mensaje };
}

export function extraerDocumentoSeo(html: string, url: string): DocumentoSeo {
  const metas = new Map<string, string>();
  for (const match of html.matchAll(/<meta\b[^>]*>/gi)) {
    const attrs = atributos(match[0]);
    const clave = attrs.get('name') ?? attrs.get('property');
    if (clave) metas.set(clave.toLowerCase(), attrs.get('content') ?? '');
  }

  const canonical = [...html.matchAll(/<link\b[^>]*>/gi)]
    .map((match) => atributos(match[0]))
    .find((attrs) => attrs.get('rel')?.toLowerCase().split(/\s+/).includes('canonical'))
    ?.get('href') ?? '';

  const imagenes = [...html.matchAll(/<img\b[^>]*>/gi)].map((match) => {
    const attrs = atributos(match[0]);
    return {
      src: attrs.get('src') ?? '',
      tieneAlt: attrs.has('alt'),
      srcsetVacio: attrs.has('srcset') && !attrs.get('srcset')?.trim(),
    };
  });
  const enlaces = [...html.matchAll(/<a\b[^>]*>[\s\S]*?<\/a>/gi)].map((match) => {
    const apertura = match[0].match(/^<a\b[^>]*>/i)?.[0] ?? '';
    const attrs = atributos(apertura);
    return { href: attrs.get('href') ?? '', texto: textoPlano(match[0]) };
  });

  return {
    url,
    redireccion: /<meta\b[^>]*http-equiv=["']?refresh/i.test(html),
    noindex: (metas.get('robots') ?? '').toLowerCase().split(/[\s,]+/).includes('noindex'),
    titulo: textoPlano(html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? ''),
    descripcion: metas.get('description') ?? '',
    canonical,
    metas,
    headings: [...html.matchAll(/<h([1-6])\b[^>]*>/gi)].map((match) => Number(match[1])),
    imagenes,
    enlaces,
    ids: new Set([...html.matchAll(/\bid=["']([^"']+)["']/gi)].map((match) => decodificarHtml(match[1]))),
    jsonLd: [...html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)]
      .map((match) => match[1]),
  };
}

export function auditarDocumentoSeo(documento: DocumentoSeo, origen: string): ProblemaSeo[] {
  if (documento.redireccion) return [];
  const problemas: ProblemaSeo[] = [];
  const canonicalEsperado = new URL(documento.url, origen).toString();

  if (documento.canonical !== canonicalEsperado) {
    problemas.push(problema(
      'canonical-no-autorreferente',
      documento.url,
      `canonical esperado ${canonicalEsperado}; recibido ${documento.canonical || 'ninguno'}`,
    ));
  }

  if (!documento.noindex) {
    const requeridas = ['og:title', 'og:description', 'og:url', 'og:image', 'og:image:alt', 'twitter:card'];
    const faltantes = requeridas.filter((meta) => !documento.metas.get(meta));
    if (faltantes.length || documento.metas.get('og:url') !== documento.canonical) {
      problemas.push(problema(
        'social-incompleto',
        documento.url,
        faltantes.length ? `faltan ${faltantes.join(', ')}` : 'og:url no coincide con canonical',
      ));
    }
  }

  const h1 = documento.headings.filter((nivel) => nivel === 1).length;
  if (h1 !== 1) problemas.push(problema('h1-invalido', documento.url, `${h1} etiquetas h1`));
  for (let indice = 1; indice < documento.headings.length; indice += 1) {
    const anterior = documento.headings[indice - 1];
    const actual = documento.headings[indice];
    if (actual > anterior + 1) {
      problemas.push(problema('jerarquia-encabezados', documento.url, `salto de h${anterior} a h${actual}`));
      break;
    }
  }

  for (const imagen of documento.imagenes) {
    if (!imagen.tieneAlt) problemas.push(problema('imagen-sin-alt', documento.url, imagen.src || 'imagen sin src'));
    if (imagen.srcsetVacio) problemas.push(problema('srcset-vacio', documento.url, imagen.src || 'imagen sin src'));
    if (imagen.src.startsWith('http://')) problemas.push(problema('contenido-mixto', documento.url, imagen.src));
  }
  for (const enlace of documento.enlaces) {
    if (ANCHORS_GENERICOS.has(enlace.texto.toLocaleLowerCase('es-MX'))) {
      problemas.push(problema('anchor-generico', documento.url, `${enlace.texto}: ${enlace.href}`));
    }
    if (enlace.href.startsWith('http://')) problemas.push(problema('contenido-mixto', documento.url, enlace.href));
    if (enlace.href.startsWith('#') && !documento.ids.has(decodeURIComponent(enlace.href.slice(1)))) {
      problemas.push(problema('fragmento-inexistente', documento.url, enlace.href));
    }
  }

  for (const [indice, bloque] of documento.jsonLd.entries()) {
    try {
      const schema = JSON.parse(bloque);
      // Un bloque puede ser un nodo suelto o un @graph; cada nodo declara su tipo.
      const nodos: Record<string, unknown>[] = Array.isArray(schema['@graph']) ? schema['@graph'] : [schema];
      if (!schema['@context'] || !nodos.length || nodos.some((n) => !n['@type'])) {
        problemas.push(problema('jsonld-incompleto', documento.url, `bloque ${indice + 1}`));
      }
    } catch (error) {
      problemas.push(problema('jsonld-invalido', documento.url, `bloque ${indice + 1}: ${(error as Error).message}`));
    }
  }

  return problemas;
}

export function auditarSitioSeo(documentos: DocumentoSeo[]): ProblemaSeo[] {
  const problemas: ProblemaSeo[] = [];
  const indexables = documentos.filter((documento) => !documento.noindex && !documento.redireccion);
  const porUrl = new Map(documentos.map((documento) => [documento.url, documento]));

  for (const [campo, codigo] of [
    ['titulo', 'titulo-duplicado'],
    ['descripcion', 'descripcion-duplicada'],
  ] as const) {
    const valores = new Map<string, string[]>();
    for (const documento of indexables) {
      const valor = documento[campo].trim().toLocaleLowerCase('es-MX');
      if (valor) valores.set(valor, [...(valores.get(valor) ?? []), documento.url]);
    }
    for (const urls of valores.values()) {
      if (urls.length > 1) problemas.push(problema(codigo, urls[0], urls.join(', ')));
    }
  }

  for (const documento of documentos) {
    for (const enlace of documento.enlaces) {
      if (!enlace.href.startsWith('/') || !enlace.href.includes('#')) continue;
      const [ruta, fragmento] = enlace.href.split('#');
      if (!fragmento) continue;
      const url = ruta.endsWith('/') ? ruta : `${ruta}/`;
      const destino = porUrl.get(url);
      if (destino && !destino.ids.has(decodeURIComponent(fragmento))) {
        problemas.push(problema('fragmento-inexistente', documento.url, enlace.href));
      }
    }
  }

  return problemas;
}

export function auditarProfundidadEnlaces(documentos: DocumentoSeo[], maximo = 3): ProblemaSeo[] {
  const porUrl = new Map(documentos.map((documento) => [documento.url, documento]));
  const distancias = new Map<string, number>([['/', 0]]);
  const pendientes = ['/'];

  while (pendientes.length) {
    const actual = pendientes.shift()!;
    const documento = porUrl.get(actual);
    if (!documento) continue;
    const distancia = distancias.get(actual)!;

    for (const { href } of documento.enlaces) {
      if (!href.startsWith('/') || href.startsWith('//')) continue;
      const ruta = href.split('#')[0].split('?')[0];
      if (!ruta || /\/[^/]*\.[a-z0-9]{2,6}$/i.test(ruta)) continue;
      const destino = ruta.endsWith('/') ? ruta : `${ruta}/`;
      if (!porUrl.has(destino) || distancias.has(destino)) continue;
      distancias.set(destino, distancia + 1);
      pendientes.push(destino);
    }
  }

  return documentos.flatMap((documento) => {
    if (documento.noindex || documento.redireccion || documento.url === '/404/') return [];
    const distancia = distancias.get(documento.url);
    if (distancia === undefined) {
      return [problema('profundidad-enlaces', documento.url, 'sin ruta interna desde el inicio')];
    }
    return distancia > maximo
      ? [problema('profundidad-enlaces', documento.url, `${distancia} clics desde el inicio; máximo ${maximo}`)]
      : [];
  });
}
