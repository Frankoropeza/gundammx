import type { LocalImageService } from 'astro';
import sharpService from 'astro/assets/services/sharp';

// Variantes responsivas que superaron 200 KB en la medición de producción.
const imagenesPesadas = new Set([
  'gen-ser-requiem-for-vengeance',
  'gen-ms-nz-666-kshatriya',
  'gen-ms-rx-78ge-gundam-ex',
  'gen-ms-rx-78al-atlas-gundam',
  'foto-bandai-namco-shop-mexico-fachada-exterior',
  'hub-kits',
  'gen-universo-as',
  'gen-universo-pd',
  'gen-universo-cc',
  'gen-grado-perfect-grade',
  'foto-bandai-namco-shop-mexico-entrada-gunpla',
  'guia-como-pintar-gunpla-con-aerosol-resultado',
  'foto-estatua-rx-78-2-bandai-namco-shop-cdmx-frente',
  'guia-herramientas-para-armar-gunpla-resultado',
  'guia-imprimacion-para-gunpla-resultado',
  'foto-mgex-strike-freedom-gundam-caja',
  'guia-pintar-detalles-gunpla-pincel-marcadores-resultado',
  'foto-gunpla-sd-block-cross-expositor-cajas',
  'guia-weathering-y-dano-de-batalla-gunpla-resultado',
]);

function esImagenPesada(src: string) {
  // Astro incluye el hash del original entre el nombre y la extensión en producción.
  const nombre = src.split('?')[0].split('/').pop()?.split('.')[0];
  return nombre !== undefined && imagenesPesadas.has(nombre);
}

const servicioImagen: LocalImageService = {
  ...sharpService,
  validateOptions(opciones, configuracion, registro) {
    // Las imágenes para metadatos solicitan su propio formato o una calidad explícita.
    if (
      typeof opciones.src === 'object' &&
      esImagenPesada(opciones.src.src) &&
      (!opciones.format || (opciones.format === 'avif' && opciones.quality === undefined))
    ) {
      opciones.format = 'avif';
      opciones.quality = 50;
    }
    // También conserva AVIF en las fotografías que se insertan desde Markdown.
    if (!opciones.format) {
      const origen =
        typeof opciones.src === 'object' && opciones.src !== null && 'format' in opciones.src
          ? (opciones.src as { format?: string }).format
          : String(opciones.src).split('?')[0].split('.').pop()?.toLowerCase();
      if (origen === 'avif') opciones.format = 'avif';
    }
    return sharpService.validateOptions!(opciones, configuracion, registro);
  },
  transform(buffer, opciones, configuracion, registro) {
    if (opciones.width >= 1024 && opciones.format === 'avif' && Number(opciones.quality) === 50 && esImagenPesada(opciones.src)) {
      const { service } = configuracion;
      return sharpService.transform(buffer, opciones, {
        ...configuracion,
        service: {
          ...service,
          config: {
            ...service.config,
            avif: { ...service.config.avif, effort: 7, chromaSubsampling: '4:2:0' },
          },
        },
      }, registro);
    }
    return sharpService.transform(buffer, opciones, configuracion, registro);
  },
};

export default servicioImagen;
