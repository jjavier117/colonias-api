const { createApp } = require("./app");

const PORT = process.env.PORT || 3000;

createApp().listen(PORT, () => {
  console.log(`API de colonias escuchando en el puerto ${PORT}`);
  console.log(`Documentación:  http://localhost:${PORT}/docs`);
  console.log(`Contrato:       http://localhost:${PORT}/spec`);
});
