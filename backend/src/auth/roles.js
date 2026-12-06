export const roles = Object.freeze(['ADMIN', 'MANAGER', 'SALES']);

const salesModuleRoutes = [
  ['GET', /^\/(conversations|messages|messaging\/capabilities|broadcasts)$/],
  ['POST', /^\/(messages|scheduler|typing|jid\/plot|vcard|status|groups|privacy|messaging\/send|files|broadcasts)$/],
  ['PUT', /^\/broadcasts\/[^/]+$/],
  ['POST', /^\/broadcasts\/[^/]+\/(run|cancel)$/],
  ['DELETE', /^\/broadcasts\/[^/]+$/]
];

export const canSalesAccessModule = (method, path) => {
  const normalizedPath = path.replace(/\/+$/, '') || '/';
  return salesModuleRoutes.some(([allowedMethod, route]) =>
    method === allowedMethod && route.test(normalizedPath)
  );
};
