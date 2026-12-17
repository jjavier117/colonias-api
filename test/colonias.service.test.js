const { describe, it } = require("node:test");
const assert = require("node:assert/strict");

const {
  esCpValido,
  construirIndice,
  crearServicio,
} = require("../src/services/colonias.service");
const { DATOS_PRUEBA } = require("./helpers");
const datosReales = require("../src/data/colonias");

describe("esCpValido", () => {
  it("acepta 5 dígitos", () => {
    assert.equal(esCpValido("37150"), true);
  });

  it("acepta ceros a la izquierda", () => {
    assert.equal(esCpValido("06140"), true);
  });

  for (const invalido of ["", "1234", "123456", "abcde", "37 50", "3715a", "-3715"]) {
    it(`rechaza ${JSON.stringify(invalido)}`, () => {
      assert.equal(esCpValido(invalido), false);
    });
  }

  it("rechaza valores que no son string", () => {
    assert.equal(esCpValido(37150), false);
    assert.equal(esCpValido(undefined), false);
    assert.equal(esCpValido(null), false);
    assert.equal(esCpValido(["37150"]), false);
  });
});

describe("construirIndice", () => {
  it("agrupa registros por CP", () => {
    const indice = construirIndice(DATOS_PRUEBA);
    assert.deepEqual([...indice.keys()].sort(), ["01000", "02000"]);
    assert.equal(indice.get("01000").length, 2);
    assert.equal(indice.get("02000").length, 1);
  });

  it("devuelve un índice vacío con lista vacía", () => {
    assert.equal(construirIndice([]).size, 0);
  });
});

describe("crearServicio.buscarPorCp", () => {
  const servicio = crearServicio(DATOS_PRUEBA);

  it("devuelve las colonias del CP sin el campo cp", () => {
    assert.deepEqual(servicio.buscarPorCp("01000"), [
      { colonia: "Uno", municipio: "M1", estado: "E1" },
      { colonia: "Dos", municipio: "M1", estado: "E1" },
    ]);
  });

  it("devuelve null si el CP no existe", () => {
    assert.equal(servicio.buscarPorCp("99999"), null);
  });

  it("no confunde propiedades heredadas con CPs", () => {
    assert.equal(servicio.buscarPorCp("constructor"), null);
  });
});

describe("datos reales (src/data/colonias.js)", () => {
  it("todos los registros tienen cp de 5 dígitos y campos no vacíos", () => {
    assert.ok(datosReales.length > 0);
    for (const r of datosReales) {
      assert.equal(esCpValido(r.cp), true, `CP inválido: ${r.cp}`);
      for (const campo of ["colonia", "municipio", "estado"]) {
        assert.equal(typeof r[campo], "string", `${campo} no es string en ${r.cp}`);
        assert.ok(r[campo].trim().length > 0, `${campo} vacío en ${r.cp}`);
      }
    }
  });

  it("no hay colonias duplicadas dentro del mismo CP", () => {
    const vistos = new Set();
    for (const r of datosReales) {
      const llave = `${r.cp}|${r.colonia}|${r.municipio}`;
      assert.equal(vistos.has(llave), false, `Duplicado: ${llave}`);
      vistos.add(llave);
    }
  });
});
