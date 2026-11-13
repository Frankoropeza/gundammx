export type NivelGuiaArmado = 'principiante' | 'intermedio' | 'avanzado';

export const GUIAS_ARMADO = [
  { id: 'como-armar-tu-primer-gunpla', nivel: 'principiante' },
  { id: 'herramientas-para-armar-gunpla', nivel: 'principiante' },
  { id: 'como-leer-manual-gunpla-y-organizar-runners', nivel: 'principiante' },
  { id: 'como-cortar-piezas-y-eliminar-nub-marks', nivel: 'principiante' },
  { id: 'como-lijar-y-pulir-gunpla', nivel: 'principiante' },
  { id: 'test-fit-y-desmontaje-de-gunpla', nivel: 'principiante' },
  { id: 'panel-lining-topcoat-acabados', nivel: 'intermedio' },
  { id: 'panel-lining-gunpla', nivel: 'intermedio' },
  { id: 'calcomanias-gunpla-stickers-waterslides', nivel: 'intermedio' },
  { id: 'como-aplicar-top-coat-gunpla', nivel: 'intermedio' },
  { id: 'como-eliminar-lineas-de-union-gunpla', nivel: 'intermedio' },
  { id: 'pintar-detalles-gunpla-pincel-marcadores', nivel: 'intermedio' },
  { id: 'como-enmascarar-gunpla', nivel: 'intermedio' },
  { id: 'como-reparar-piezas-y-articulaciones-gunpla', nivel: 'intermedio' },
  { id: 'imprimacion-para-gunpla', nivel: 'avanzado' },
  { id: 'como-pintar-un-gunpla-a-mano', nivel: 'avanzado' },
  { id: 'como-pintar-gunpla-con-aerosol', nivel: 'avanzado' },
  { id: 'aerografia-para-gunpla', nivel: 'avanzado' },
  { id: 'scribing-lineas-de-panel-gunpla', nivel: 'avanzado' },
  { id: 'weathering-y-dano-de-batalla-gunpla', nivel: 'avanzado' },
] as const satisfies readonly { id: string; nivel: NivelGuiaArmado }[];

const IDS_GUIAS_ARMADO = new Set<string>(GUIAS_ARMADO.map((guia) => guia.id));

export function esGuiaArmado(id: string) {
  return IDS_GUIAS_ARMADO.has(id);
}

export function construirRutaGuiasArmado<T extends { id: string }>(idActual: string, articulos: T[]) {
  const posicion = GUIAS_ARMADO.findIndex((guia) => guia.id === idActual);
  if (posicion === -1) return [];

  const porId = new Map(articulos.map((articulo) => [articulo.id, articulo]));
  const inicio = Math.max(0, Math.min(posicion - 1, GUIAS_ARMADO.length - 4));
  return GUIAS_ARMADO
    .slice(inicio, inicio + 4)
    .map((guia) => porId.get(guia.id))
    .filter((articulo): articulo is T => Boolean(articulo));
}
