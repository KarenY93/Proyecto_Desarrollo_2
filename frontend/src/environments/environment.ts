// Producción (ng build). Los valores que cambian entre despliegues (URL de la
// API, versión y commit) viven en public/config.json, no aquí.
export const environment = {
  production: true,
  /** Login simulado sin backend. Nunca debe estar activo en producción. */
  mockAuth: false,
};
