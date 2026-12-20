import "tsx/cjs";
import type { ConfigContext } from "expo/config";
import { colors, darkColors } from "../../packages/shared/design";
import { apiOrigin } from "./api-url";

// Catch a missing release origin before generating an unusable native bundle.
export default function appConfig({ config }: ConfigContext) {
  if (process.env.NODE_ENV === "production" || process.env.EAS_BUILD === "true")
    apiOrigin(process.env.EXPO_PUBLIC_API_URL);
  return {
    ...config,
    plugins: [
      ...(config.plugins ?? []),
      [
        "expo-splash-screen",
        {
          image: "./assets/splash-icon.png",
          imageWidth: 112,
          backgroundColor: colors.canvas,
          dark: {
            image: "./assets/splash-icon-dark.png",
            backgroundColor: darkColors.canvas,
          },
        },
      ],
    ],
  };
}
