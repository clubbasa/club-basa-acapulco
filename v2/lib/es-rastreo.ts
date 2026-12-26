/** Pantallas de entrega GPS: van sin menú, pie ni contador. */
export const esRastreo = (path: string) =>
  path.startsWith('/rastreo/') || path.startsWith('/repartidor/') || path === '/admin/rastreo';
