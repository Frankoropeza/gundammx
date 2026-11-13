const MIN_DESCRIPCION = 140;
const MAX_DESCRIPCION = 165;

export function tituloConMarca(titulo: string, marca: string, maximo = 60) {
  const base = titulo.trim();
  const marcaLimpia = marca.trim();
  const tituloNormalizado = base.toLocaleLowerCase('es-MX');
  const marcaNormalizada = marcaLimpia.toLocaleLowerCase('es-MX');
  if (tituloNormalizado === marcaNormalizada || tituloNormalizado.endsWith(`| ${marcaNormalizada}`)) return base;

  const candidato = `${base} | ${marcaLimpia}`;
  return candidato.length <= maximo ? candidato : base;
}

export function completarDescripcionSeo(descripcion: string, marca: string) {
  const base = descripcion.trim();
  if (base.length >= MIN_DESCRIPCION) return base;

  const sufijos = [
    ` Consulta más información y enlaces en ${marca}.`,
    ` Consulta más información en ${marca}.`,
    ` Más información en ${marca}.`,
    ` En ${marca}.`,
  ];
  return sufijos
    .map((sufijo) => `${base}${sufijo}`)
    .find((candidato) => candidato.length >= MIN_DESCRIPCION && candidato.length <= MAX_DESCRIPCION)
    ?? base;
}
