const fs = require("node:fs");
const path = require("node:path");
const express = require("express");
const swaggerUi = require("swagger-ui-express");
const YAML = require("yaml");

const datosPorDefecto = require("./data/colonias");
const { esCpValido, crearServicio } = require("./services/colonias.service");

const SPEC_PATH = path.join(__dirname, "openapi.yaml");

/**
 * Construye la app de Express. Se separa de index.js para poder probarla
 * sin abrir un puerto fijo.
 */
function createApp({ datos = datosPorDefecto } = {}) {
  const app = express();
  const servicio = crearServicio(datos);

  const specYaml = fs.readFileSync(SPEC_PATH, "utf8");
  const spec = YAML.parse(specYaml);

  // --- Contrato OpenAPI ---
  // /spec       -> JSON (por defecto)
  // /spec.yaml  -> YAML original
  // /docs       -> Swagger UI
  app.get("/spec", (_req, res) => res.json(spec));
  app.get("/spec.yaml", (_req, res) => {
    res.type("application/yaml").send(specYaml);
  });
  app.use("/docs", swaggerUi.serve, swaggerUi.setup(spec));

  // --- Healthcheck (lo usan las probes de k8s) ---
  app.get("/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  // --- Lógica compartida por las dos formas de consulta ---
  function responderColonias(cp, res) {
    if (!esCpValido(cp)) {
      return res
        .status(400)
        .json({ error: "El código postal debe tener 5 dígitos" });
    }

    const colonias = servicio.buscarPorCp(cp);
    if (!colonias) {
      return res
        .status(404)
        .json({ error: `No se encontraron colonias para el CP ${cp}` });
    }

    return res.json({ cp, total: colonias.length, colonias });
  }

  // GET /colonias/:cp
  app.get("/colonias/:cp", (req, res) => responderColonias(req.params.cp, res));

  // GET /colonias?cp=XXXXX
  app.get("/colonias", (req, res) => {
    const { cp } = req.query;
    if (cp === undefined) {
      return res
        .status(400)
        .json({ error: "Falta el parámetro ?cp=XXXXX o usa /colonias/:cp" });
    }
    return responderColonias(cp, res);
  });

  return app;
}

module.exports = { createApp };
