import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';

/**
 * Las tablas de los artículos se desplazan de lado en pantallas angostas. El contenedor
 * recibe foco para poder moverlas con teclado, y la tabla conserva su semántica.
 */
function tablasConFoco() {
  const envolver = (nodo) => {
    if (!nodo.children) return;
    nodo.children = nodo.children.map((hijo) => {
      if (hijo.type !== 'element' || hijo.tagName !== 'table') { envolver(hijo); return hijo; }
      return {
        type: 'element',
        tagName: 'div',
        properties: { className: ['tabla-desliza'], role: 'group', tabIndex: 0, ariaLabel: 'Tabla desplazable' },
        children: [hijo],
      };
    });
  };
  return envolver;
}

// El dominio nunca va en duro: se sobreescribe con PUBLIC_SITE_URL.
// Requisito de arquitectura domain-agnostic del proyecto.
export default defineConfig({
  // Astro 7 cambió el valor inicial a 'jsx', que quita espacios entre texto y
  // elementos en línea; true conserva el comportamiento de Astro 6.
  compressHTML: true,
  site: process.env.PUBLIC_SITE_URL ?? 'https://gundam.mx',
  // Todas las direcciones publicadas terminan en barra (canonical y sitemap).
  trailingSlash: 'always',
  cacheDir: '.astro',
  vite: {
    // COD-05: ningún <script> ejecutable se incrusta en el HTML: los .js salen a
    // /_astro/ (caché de un año) y la CSP puede exigir script-src 'self'.
    build: {
      assetsInlineLimit: (file) => (file.endsWith('.js') ? false : undefined),
    },
    cacheDir: '.astro/vite',
  },
  // Servicio de imagen propio: conserva AVIF como salida cuando el original ya es AVIF.
  // Ver el porqué en src/lib/servicio-imagen.ts.
  image: {
    // Aplica dimensiones y variantes responsivas también a las imágenes de Markdown.
    // Así evitamos `srcset` vacíos y reservamos correctamente su espacio en el layout.
    layout: 'constrained',
    responsiveStyles: true,
    service: {
      entrypoint: './src/lib/servicio-imagen.ts',
      // La fotografía propia ya entra comprimida en AVIF. Recodificarla con la calidad alta
      // por omisión la inflaba: un original de 224 kB salía en 301 kB. Con calidad 52 y
      // effort 4 la variante de 1600 px baja a una fracción de eso sin diferencia visible
      // en foto de vitrina. No afecta a los JPG de banco, que salen en WebP.
      config: { avif: { quality: 52, effort: 4 } },
    },
  },
  // El sitemap lo genera src/pages/sitemap-0.xml.ts con las mismas reglas de indexación
  integrations: [mdx()],
  // Las guías se unificaron en /articulos/. En salida estática Astro emite una página
  // de redirección con meta-refresh, canonical al destino y noindex. Estas rutas quedan
  // fuera del sitemap a propósito (ver src/lib/rutas-indexables.ts).
  //
  // 2026-09-06: el cluster de compra estaba canibalizado por dos artículos con la misma
  // intención. Se consolidaron en /articulos/donde-comprar-gunpla-en-mexico/ y el slug
  // retirado redirige aquí.
  redirects: {
    '/guias': '/articulos/',
    '/articulos/donde-comprar-gunpla-original-en-mexico': '/articulos/donde-comprar-gunpla-en-mexico/',
    '/guias/donde-comprar-gunpla-original-en-mexico': '/articulos/donde-comprar-gunpla-en-mexico/',
    '/guias/cuanto-cuesta-un-gunpla-en-mexico': '/articulos/cuanto-cuesta-un-gunpla-en-mexico/',
    '/guias/como-saber-si-un-gunpla-es-original': '/articulos/como-saber-si-un-gunpla-es-original/',
  },
  markdown: {
    rehypePlugins: [tablasConFoco],
    shikiConfig: { theme: 'github-dark' },
  },
});
