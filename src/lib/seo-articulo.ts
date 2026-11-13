import { SITE } from '../config/site.ts';

type Base = { site: URL | undefined; url: string };

type DatosArticulo = {
  titulo: string;
  descripcion: string;
  fecha: Date;
  actualizada?: Date;
  autor?: string;
  imagen?: string;
  seccion?: string;
  keywordPrincipal?: string;
  keywordsSecundarias?: string[];
  temas?: string[];
  palabras?: number;
  citas?: string[];
};

const absoluta = (site: URL | undefined, ruta: string) => new URL(ruta, site).toString();

function unicos(valores: (string | undefined)[]) {
  const vistos = new Set<string>();
  return valores.flatMap((valor) => {
    const limpio = valor?.trim();
    if (!limpio) return [];
    const clave = limpio.toLocaleLowerCase(SITE.locale);
    if (vistos.has(clave)) return [];
    vistos.add(clave);
    return [limpio];
  });
}

export function contarPalabrasEditoriales(markdown: string) {
  const texto = markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/^\s{0,3}(?:#{1,6}|>|[-+*]|\d+[.)])\s+/gm, '')
    .replace(/[*_~|]/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .trim();

  return texto ? texto.split(/\s+/u).filter((palabra) => /[\p{L}\p{N}]/u.test(palabra)).length : 0;
}

export function crearSchemaArticulo(b: Base, a: DatosArticulo) {
  const fechaModificacion = a.actualizada && !Number.isNaN(a.actualizada.getTime())
    ? a.actualizada
    : a.fecha;
  const organizationId = absoluta(b.site, '/#organization');
  const keywords = unicos([a.keywordPrincipal, ...(a.keywordsSecundarias ?? [])]);
  const temas = unicos(a.temas ?? []);
  const citas = unicos(a.citas ?? []);
  const autorPropio = !a.autor || a.autor.startsWith('Redacción');

  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: a.titulo,
    description: a.descripcion,
    datePublished: a.fecha.toISOString(),
    dateModified: fechaModificacion.toISOString(),
    author: autorPropio
      ? { '@id': organizationId }
      : { '@type': 'Person', name: a.autor },
    publisher: { '@id': organizationId },
    image: absoluta(b.site, a.imagen ?? '/og/articulos.png'),
    mainEntityOfPage: absoluta(b.site, b.url),
    isPartOf: {
      '@type': 'CollectionPage',
      '@id': absoluta(b.site, '/articulos/'),
      name: `Artículos de ${SITE.nombre}`,
    },
    ...(a.seccion ? { articleSection: a.seccion } : {}),
    ...(keywords.length ? { keywords } : {}),
    ...(temas.length ? { about: temas.map((name) => ({ '@type': 'Thing', name })) } : {}),
    ...(a.palabras !== undefined ? { wordCount: a.palabras } : {}),
    ...(citas.length ? { citation: citas } : {}),
    inLanguage: SITE.locale,
  };
}

/** Evita que contenido autorable pueda cerrar el elemento `<script>` de JSON-LD. */
export function serializarJsonLd(valor: unknown) {
  return JSON.stringify(valor).replace(/</g, '\\u003c');
}
