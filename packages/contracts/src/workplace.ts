const WORKPLACE_QUERY =
  /ноутбук|вайб[-\s]?код|vibe[-\s]?cod|laptop|коворкинг|co[- ]?working|поработать|для (?:удал[её]нной )?работы|розет[ко]/iu;

// Keep these patterns compatible with both JavaScript and PostgreSQL regexes.
const WORKPLACE_EVIDENCE =
  /коворкинг|co[- ]?working|(?:место|зона|пространство) для (?:удал[её]нной )?работы|(?:работ[а-яё]*|посид[а-яё]*|поработ[а-яё]*|можно) с ноутбук|с ноутбуком можно|laptop[- ]friendly|розет[а-яё]* (?:у|возле|рядом со) стол/iu;
const WORKPLACE_RESTRICTION =
  /(?:запрещ[а-яё]*|нельзя) [^.]*ноутбук|с ноутбук[а-яё]* (?:нельзя|запрещ[а-яё]*)|без ноутбук|не (?:подходит для работы|разреш[а-яё]* [^.]*ноутбук)/iu;

const SOCKETS = /розет[а-яё]*/iu;
const WIFI = /wi[- ]?fi|вай[- ]?фай/iu;
const NO_SOCKETS = /(?:нет|без) розет[а-яё]*|розет[а-яё]* нет/iu;
const NO_WIFI = /(?:нет|без) (?:wi[- ]?fi|вай[- ]?фай)|(?:wi[- ]?fi|вай[- ]?фай) нет/iu;
const QUIET = /(^|[^а-яё])(?:тих[а-яё]*|тишин[а-яё]*|спокойн[а-яё]*|негромк[а-яё]*|не шумно)/iu;
const NO_QUIET = /(?<!не )(?<![а-яё])(?:шумн[а-яё]*|громк[а-яё]*|не тих[а-яё]*|не спокойн[а-яё]*)/iu;

export function isWorkplaceQuery(query: string): boolean {
  return WORKPLACE_QUERY.test(query);
}

export function workplaceRequirements(query: string) {
  const needsSockets = SOCKETS.test(query);
  const needsWifi = WIFI.test(query);
  const needsQuiet = QUIET.test(query) && !NO_QUIET.test(query);
  return {
    required: [
      WORKPLACE_EVIDENCE,
      ...(needsSockets ? [SOCKETS] : []),
      ...(needsWifi ? [WIFI] : []),
      ...(needsQuiet ? [QUIET] : []),
    ],
    forbidden: [
      WORKPLACE_RESTRICTION,
      ...(needsSockets ? [NO_SOCKETS] : []),
      ...(needsWifi ? [NO_WIFI] : []),
      ...(needsQuiet ? [NO_QUIET] : []),
    ],
  };
}
