/**
 * Onion Architecture rings as path regexes, relative to the backend folder. Copy this file to
 * `<backend>/.onion-rings.cjs` and adapt it. .dependency-cruiser.cjs and the convention check of the
 * onion-architecture skill both read it.
 *
 * A file's ring comes from its name and folder, so new code must follow the module layout:
 * domain.ts · constants.ts · ports.ts · service.ts · repository.ts · routes.ts · schemas.ts
 * (or the domain/ application/ infrastructure/ http/ folders once a module grows).
 */
module.exports = {
  /** Pure center: business rules, value objects, data contracts, literals. */
  DOMAIN: ['^src/modules/[^/]+/domain(\\.ts$|/)', '^src/modules/[^/]+/constants\\.ts$', '^src/contracts/'],
  /** Use cases and the ports (interfaces) they need. */
  APPLICATION: ['^src/modules/[^/]+/(service|ports)\\.ts$', '^src/modules/[^/]+/application/'],
  /** Driven adapters: persistence and every external system. */
  INFRASTRUCTURE: ['^src/modules/[^/]+/repository(\\.ts$|/)', '^src/modules/[^/]+/infrastructure/', '^src/adapters/', '^src/db/'],
  /** Driving adapters: routes, request/response schemas, request context. */
  HTTP: ['^src/modules/[^/]+/(routes|schemas)\\.ts$', '^src/modules/[^/]+/http/', '^src/modules/_shared/'],
  /** Route files specifically (subset of HTTP): where handlers are declared. */
  ROUTES: ['^src/modules/[^/]+/routes\\.ts$', '^src/modules/[^/]+/http/.*routes?\\.ts$'],
  /** The only place that may wire everything together. */
  COMPOSITION_ROOT: ['^src/(app|server)\\.ts$', '^src/platform/container\\.ts$', '^src/modules/index\\.ts$'],
  /** Test files. */
  TESTS: ['^test/', '\\.test\\.ts$'],
};
