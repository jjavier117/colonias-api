const { createApp } = require("../src/app");

/** Levanta la app en un puerto libre y devuelve { baseUrl, close }. */
async function iniciarServidor(opciones) {
  const server = createApp(opciones).listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  const { port } = server.address();
  return {
    baseUrl: `http://127.0.0.1:${port}`,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

/** Datos pequeños y controlados para no depender del archivo real. */
const DATOS_PRUEBA = [
  { cp: "01000", colonia: "Uno", municipio: "M1", estado: "E1" },
  { cp: "01000", colonia: "Dos", municipio: "M1", estado: "E1" },
  { cp: "02000", colonia: "Tres", municipio: "M2", estado: "E2" },
];

module.exports = { iniciarServidor, DATOS_PRUEBA };
