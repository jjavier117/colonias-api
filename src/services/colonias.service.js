const CP_REGEX = /^\d{5}$/;

/** Un CP válido son exactamente 5 dígitos (se conservan ceros a la izquierda). */
function esCpValido(cp) {
  return typeof cp === "string" && CP_REGEX.test(cp);
}

/** Agrupa los registros por código postal (Map: sin claves heredadas de Object). */
function construirIndice(datos) {
  const indice = new Map();
  for (const item of datos) {
    if (!indice.has(item.cp)) indice.set(item.cp, []);
    indice.get(item.cp).push(item);
  }
  return indice;
}

/**
 * Crea un servicio de búsqueda sobre una lista de registros.
 * Recibe los datos por parámetro para poder probarlo con datos propios.
 */
function crearServicio(datos) {
  const indice = construirIndice(datos);

  return {
    /** Devuelve las colonias del CP, o null si no existe. */
    buscarPorCp(cp) {
      const registros = indice.get(cp);
      if (!registros) return null;
      return registros.map(({ colonia, municipio, estado }) => ({
        colonia,
        municipio,
        estado,
      }));
    },
  };
}

module.exports = { esCpValido, construirIndice, crearServicio };
