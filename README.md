# colonias-api

API de ejemplo en Node.js + Express. Le pasas un código postal y te devuelve las colonias.
Los datos viven en `src/data/colonias.js` (un arreglo de objetos, puedes editarlo).
Sin autenticación. El contrato está documentado con OpenAPI 3.

## Estructura

```
src/
  index.js                      # arranca el servidor
  app.js                        # rutas de Express (createApp)
  openapi.yaml                  # contrato OpenAPI
  services/colonias.service.js  # validación de CP y búsqueda
  data/colonias.js              # datos
test/
  colonias.service.test.js      # pruebas unitarias del servicio y de los datos
  api.test.js                   # pruebas de las rutas
  contract.test.js              # pruebas de contrato contra openapi.yaml
k8s/                            # deployment y service
```

## Endpoints

| Método | Ruta                  | Descripción                          |
|--------|-----------------------|--------------------------------------|
| GET    | `/colonias/:cp`       | Colonias de un CP                    |
| GET    | `/colonias?cp=37000`  | Igual, con query string              |
| GET    | `/health`             | Healthcheck                          |
| GET    | `/spec`               | Contrato OpenAPI en JSON             |
| GET    | `/spec.yaml`          | Contrato OpenAPI en YAML             |
| GET    | `/docs`               | Swagger UI (documentación interactiva) |

Códigos de respuesta de `/colonias`: `200` ok, `400` CP faltante o que no tiene 5 dígitos, `404` CP sin colonias registradas.

Ejemplo:

```bash
curl http://localhost:3000/colonias/37150
```

```json
{
  "cp": "37150",
  "total": 2,
  "colonias": [
    { "colonia": "Lomas del Campestre", "municipio": "León", "estado": "Guanajuato" },
    { "colonia": "Campestre", "municipio": "León", "estado": "Guanajuato" }
  ]
}
```

## Correr en local (sin Docker)

```bash
npm install
npm start
# API:  http://localhost:3000/colonias/37150
# Docs: http://localhost:3000/docs
# Spec: http://localhost:3000/spec
```

## Pruebas

```bash
npm test
```

Usa el test runner integrado de Node (`node:test`), sin dependencias extra. Requiere Node 18 o superior.

- **Unitarias**: validación de CP, índice y búsqueda del servicio, e integridad de los datos
  (CP de 5 dígitos, campos no vacíos, sin duplicados).
- **Rutas**: la app se levanta en un puerto libre con datos de prueba y se consulta por HTTP.
- **Contrato**: verifica que `openapi.yaml` sea coherente (`$ref` válidos, `operationId` únicos,
  ejemplos válidos), que todas las rutas documentadas existan y que las respuestas reales
  (200, 400, 404) cumplan los esquemas del spec.

Si agregas un endpoint, documéntalo en `src/openapi.yaml`: la prueba de contrato falla si
una ruta del spec no responde.

## Docker

```bash
docker build -t colonias-api:1.0.0 .
docker run --rm -p 3000:3000 colonias-api:1.0.0
```

## Kubernetes local

La imagen se usa local (`imagePullPolicy: IfNotPresent`), así que primero hay que
dejarla disponible dentro de tu cluster, según cuál uses:

**Docker Desktop (Kubernetes activado)**: ya comparte las imágenes locales, no hay que hacer nada extra.

**minikube**
```bash
minikube image load colonias-api:1.0.0
# o: eval $(minikube docker-env) y luego docker build ...
```

**kind**
```bash
kind load docker-image colonias-api:1.0.0
```

**k3d**
```bash
k3d image import colonias-api:1.0.0
```

Despliegue:

```bash
kubectl apply -f k8s/
kubectl get pods
kubectl get svc colonias-api
```

Acceso:

```bash
# Opción 1 (funciona en cualquier cluster): port-forward
kubectl port-forward svc/colonias-api 8080:80
curl http://localhost:8080/colonias/37150
# Docs en http://localhost:8080/docs

# Opción 2: NodePort 30080
# minikube:  minikube service colonias-api --url
# Docker Desktop: http://localhost:30080/colonias/37150
```

Limpiar:

```bash
kubectl delete -f k8s/
```
