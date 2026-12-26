export type AppRoute =
  | { screen: "home" }
  | { screen: "search"; query?: string }
  | { screen: "details"; mediaId: string }
  | { screen: "episodes"; mediaId: string }
  | { screen: "settings" };

export type RemoteKey =
  | "up"
  | "down"
  | "left"
  | "right"
  | "select"
  | "back"
  | "play"
  | "rewind"
  | "fast-forward";

/** Pure navigation helpers; visual focus remains owned by the Roku UI layer. */
export function routeKey(route: AppRoute): string {
  switch (route.screen) {
    case "home":
    case "settings":
      return route.screen;
    case "search":
      return route.query ? `search:${route.query}` : "search";
    case "details":
    case "episodes":
      return `${route.screen}:${route.mediaId}`;
  }
}
