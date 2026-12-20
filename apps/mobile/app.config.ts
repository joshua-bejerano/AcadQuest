import "tsx/cjs";
import type { ConfigContext } from "expo/config";
import { apiOrigin } from "./api-url";

// Catch a missing release origin before generating an unusable native bundle.
export default function appConfig({ config }: ConfigContext) {
  if (process.env.NODE_ENV === "production" || process.env.EAS_BUILD === "true")
    apiOrigin(process.env.EXPO_PUBLIC_API_URL);
  return config;
}
