const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");

const { iniciarServidor, DATOS_PRUEBA } = require("./helpers");

describe("API de colonias", () => {
  let servidor;

  before(async () => {
    servidor = await iniciarServidor({ datos: DATOS_PRUEBA });
  });

  after(async () => {
    await servidor.close();
  });

  const get = (ruta) => fetch(`${servidor.baseUrl}${ruta}`);

  describe("GET /colonias/:cp", () => {
    it("200 con las colonias del CP", async () => {
      const res = await get("/colonias/01000");
      assert.equal(res.status, 200);
      assert.match(res.headers.get("content-type"), /application\/json/);
      assert.deepEqual(await res.json(), {
        cp: "01000",
        total: 2,
        colonias: [
          { colonia: "Uno", municipio: "M1", estado: "E1" },
          { colonia: "Dos", municipio: "M1", estado: "E1" },
        ],
      });
    });

    it("200 con un solo resultado", async () => {
      const body = await (await get("/colonias/02000")).json();
      assert.equal(body.total, 1);
      assert.equal(body.colonias[0].colonia, "Tres");
    });

    it("404 si el CP no existe", async () => {
      const res = await get("/colonias/99999");
      assert.equal(res.status, 404);
      assert.deepEqual(await res.json(), {
        error: "No se encontraron colonias para el CP 99999",
      });
    });

    for (const cp of ["abc", "1234", "123456", "0100a"]) {
      it(`400 si el CP es inválido (${cp})`, async () => {
        const res = await get(`/colonias/${cp}`);
        assert.equal(res.status, 400);
        assert.deepEqual(await res.json(), {
          error: "El código postal debe tener 5 dígitos",
        });
      });
    }
  });

  describe("GET /colonias?cp=", () => {
    it("200 con el mismo resultado que la ruta con path", async () => {
      const porQuery = await (await get("/colonias?cp=01000")).json();
      const porPath = await (await get("/colonias/01000")).json();
      assert.deepEqual(porQuery, porPath);
    });

    it("400 si falta el parámetro cp", async () => {
      const res = await get("/colonias");
      assert.equal(res.status, 400);
      assert.match((await res.json()).error, /Falta el parámetro/);
    });

    it("400 si cp es inválido", async () => {
      const res = await get("/colonias?cp=12");
      assert.equal(res.status, 400);
    });

    it("400 si cp viene repetido (arreglo)", async () => {
      const res = await get("/colonias?cp=01000&cp=02000");
      assert.equal(res.status, 400);
    });

    it("404 si el CP no existe", async () => {
      const res = await get("/colonias?cp=99999");
      assert.equal(res.status, 404);
    });
  });

  describe("GET /health", () => {
    it("200 con status ok", async () => {
      const res = await get("/health");
      assert.equal(res.status, 200);
      assert.deepEqual(await res.json(), { status: "ok" });
    });
  });

  describe("rutas inexistentes", () => {
    it("404 en una ruta desconocida", async () => {
      const res = await get("/no-existe");
      assert.equal(res.status, 404);
    });
  });
});
