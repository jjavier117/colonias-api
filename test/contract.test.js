// Pruebas de contrato: verifican que la API real cumple lo que dice openapi.yaml.

const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const YAML = require("yaml");

const { iniciarServidor, DATOS_PRUEBA } = require("./helpers");

const spec = YAML.parse(
  fs.readFileSync(path.join(__dirname, "../src/openapi.yaml"), "utf8")
);

// --- Mini validador de JSON Schema (solo lo que usa este spec) ---
function resolver(ref) {
  return ref
    .replace(/^#\//, "")
    .split("/")
    .reduce((nodo, clave) => nodo[clave], spec);
}

function validar(schema, valor, ruta = "$") {
  if (schema.$ref) return validar(resolver(schema.$ref), valor, ruta);

  const errores = [];
  const tipoReal = Array.isArray(valor) ? "array" : valor === null ? "null" : typeof valor;
  const tipoOk =
    schema.type === "integer"
      ? Number.isInteger(valor)
      : schema.type === undefined || schema.type === tipoReal;
  if (!tipoOk) return [`${ruta}: se esperaba ${schema.type}, llegó ${tipoReal}`];

  if (schema.enum && !schema.enum.includes(valor)) {
    errores.push(`${ruta}: ${valor} no está en [${schema.enum}]`);
  }
  if (schema.pattern && !new RegExp(schema.pattern).test(valor)) {
    errores.push(`${ruta}: no cumple el patrón ${schema.pattern}`);
  }
  if (schema.minimum !== undefined && valor < schema.minimum) {
    errores.push(`${ruta}: menor que ${schema.minimum}`);
  }
  if (schema.type === "object") {
    for (const req of schema.required || []) {
      if (!(req in valor)) errores.push(`${ruta}.${req}: es requerido`);
    }
    for (const [clave, sub] of Object.entries(schema.properties || {})) {
      if (clave in valor) errores.push(...validar(sub, valor[clave], `${ruta}.${clave}`));
    }
  }
  if (schema.type === "array") {
    valor.forEach((item, i) =>
      errores.push(...validar(schema.items, item, `${ruta}[${i}]`))
    );
  }
  return errores;
}

/** Esquema JSON declarado en el spec para una operación y status. */
function esquemaRespuesta(rutaSpec, status) {
  let resp = spec.paths[rutaSpec].get.responses[String(status)];
  if (resp.$ref) resp = resolver(resp.$ref);
  return resp.content["application/json"].schema;
}

describe("Contrato OpenAPI", () => {
  let servidor;

  before(async () => {
    servidor = await iniciarServidor({ datos: DATOS_PRUEBA });
  });
  after(async () => {
    await servidor.close();
  });

  const get = (ruta) => fetch(`${servidor.baseUrl}${ruta}`);

  describe("documento", () => {
    it("es OpenAPI 3.x con info y paths", () => {
      assert.match(spec.openapi, /^3\./);
      assert.ok(spec.info.title);
      assert.ok(spec.info.version);
      assert.ok(Object.keys(spec.paths).length > 0);
    });

    it("todos los $ref apuntan a algo que existe", () => {
      const refs = [];
      JSON.stringify(spec, (clave, valor) => {
        if (clave === "$ref") refs.push(valor);
        return valor;
      });
      assert.ok(refs.length > 0);
      for (const ref of refs) {
        assert.doesNotThrow(() => {
          assert.notEqual(resolver(ref), undefined, `$ref roto: ${ref}`);
        });
      }
    });

    it("cada operación tiene operationId único y al menos una respuesta", () => {
      const ids = new Set();
      for (const [ruta, metodos] of Object.entries(spec.paths)) {
        for (const [metodo, op] of Object.entries(metodos)) {
          assert.ok(op.operationId, `${metodo} ${ruta} sin operationId`);
          assert.equal(ids.has(op.operationId), false, `operationId repetido: ${op.operationId}`);
          ids.add(op.operationId);
          assert.ok(Object.keys(op.responses).length > 0);
        }
      }
    });
  });

  describe("/spec", () => {
    it("sirve el contrato en JSON", async () => {
      const res = await get("/spec");
      assert.equal(res.status, 200);
      assert.match(res.headers.get("content-type"), /application\/json/);
      assert.deepEqual(await res.json(), spec);
    });

    it("/spec.yaml sirve el mismo contrato en YAML", async () => {
      const res = await get("/spec.yaml");
      assert.equal(res.status, 200);
      assert.match(res.headers.get("content-type"), /yaml/);
      assert.deepEqual(YAML.parse(await res.text()), spec);
    });

    it("/docs sirve Swagger UI", async () => {
      const res = await get("/docs/");
      assert.equal(res.status, 200);
      assert.match(res.headers.get("content-type"), /text\/html/);
    });
  });

  describe("las rutas documentadas existen", () => {
    // Para rutas con parámetros se usa un valor de ejemplo.
    const ejemplos = { "/colonias/{cp}": "/colonias/01000", "/colonias": "/colonias?cp=01000" };

    for (const rutaSpec of Object.keys(spec.paths)) {
      it(`GET ${rutaSpec} responde 200`, async () => {
        const url = ejemplos[rutaSpec] || rutaSpec;
        const res = await get(url);
        assert.equal(res.status, 200);
      });
    }
  });

  describe("las respuestas cumplen su esquema", () => {
    const casos = [
      ["/colonias/{cp}", "/colonias/01000", 200],
      ["/colonias/{cp}", "/colonias/99999", 404],
      ["/colonias/{cp}", "/colonias/abc", 400],
      ["/colonias", "/colonias?cp=02000", 200],
      ["/colonias", "/colonias?cp=99999", 404],
      ["/colonias", "/colonias", 400],
      ["/health", "/health", 200],
    ];

    for (const [rutaSpec, url, status] of casos) {
      it(`${url} -> ${status}`, async () => {
        assert.ok(
          spec.paths[rutaSpec].get.responses[String(status)],
          `El spec no documenta el status ${status} para ${rutaSpec}`
        );
        const res = await get(url);
        assert.equal(res.status, status);
        const errores = validar(esquemaRespuesta(rutaSpec, status), await res.json());
        assert.deepEqual(errores, []);
      });
    }

    it("`total` coincide con el tamaño de `colonias`", async () => {
      const body = await (await get("/colonias/01000")).json();
      assert.equal(body.total, body.colonias.length);
    });
  });

  describe("los ejemplos del spec son válidos contra sus esquemas", () => {
    it("ejemplos de respuestas", () => {
      for (const [nombre, resp] of Object.entries(spec.components.responses)) {
        const media = resp.content["application/json"];
        const errores = validar(media.schema, media.example);
        assert.deepEqual(errores, [], `Ejemplo inválido en ${nombre}`);
      }
    });
  });
});
