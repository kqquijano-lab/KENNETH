// app.json tiene la configuración. Aquí solo se ajusta la subcarpeta de la versión web al publicarla.
module.exports = ({ config }) =>
  process.env.WEB_BASE ? { ...config, experiments: { ...config.experiments, baseUrl: process.env.WEB_BASE } } : config;
