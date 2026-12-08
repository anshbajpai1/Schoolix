// Browser traffic goes through the Schoolix gateway. Local static previews
// Static previews use the Node gateway on port 3002.
const browserLocation = globalThis.location;
const isLocalPreview = ["localhost", "127.0.0.1", "[::1]"].includes(String(browserLocation?.hostname || "").toLowerCase());
// Express replaces this marker only when it serves the config itself.
const isLocalGateway = "__SCHOOLIX_SAME_ORIGIN_GATEWAY__" === "enabled";
const localGatewayOrigin = isLocalPreview && !isLocalGateway
  ? `${browserLocation.protocol}//127.0.0.1:3002`
  : "";
export const SUPABASE_URL = `${localGatewayOrigin}/api/supabase`;

export const MAPLIBRE_CDN_JS =
  "https://cdn.jsdelivr.net/npm/maplibre-gl@4.7.1/dist/maplibre-gl.js";

export const MAPLIBRE_CDN_CSS =
  "https://cdn.jsdelivr.net/npm/maplibre-gl@4.7.1/dist/maplibre-gl.css";

// Development/default raster tiles. For production, point this to a school-owned
// or paid OSM-compatible tile service to avoid overusing public OSM tile servers.
export const MAP_TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";

export const MAP_STYLE_URL = "";
