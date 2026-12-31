import "tsx/cjs";
import {themes} from "./src/design";
import {checkDeployment} from "../../packages/shared/deployment";
import { existsSync } from "node:fs";
import type { ConfigContext } from "expo/config";
import { apiOrigin } from "./api-url";

// Catch a missing release origin before generating an unusable native bundle.
export default function appConfig({ config }: ConfigContext) {
  if (process.env.NODE_ENV === "production" || process.env.EAS_BUILD === "true")
    checkDeployment(apiOrigin(process.env.EXPO_PUBLIC_APP_URL),apiOrigin(process.env.EXPO_PUBLIC_API_URL));
  const unsignedIOS = process.env.COGNI_UNSIGNED_IOS === "1";
  const host = process.env.EXPO_PUBLIC_APP_URL
    ? new URL(apiOrigin(process.env.EXPO_PUBLIC_APP_URL)).hostname
    : undefined;
  const apns = ["production", "preview"].includes(
    process.env.EAS_BUILD_PROFILE ?? "",
  )
    ? "production"
    : "development";
  return {
    ...config,
    ios: {
      ...config.ios,
      ...(!unsignedIOS && {
        entitlements: { ...config.ios?.entitlements, "aps-environment": apns },
      }),
      ...(host &&
        !unsignedIOS &&
        process.env.IOS_UNIVERSAL_LINKS === "1" && {
          associatedDomains: ["applinks:" + host],
        }),
    },
    android: {
      ...config.android,
      allowBackup: false,
      backgroundColor: themes.light.canvas,
      ...(host && {
        intentFilters: [
          {
            action: "VIEW",
            autoVerify: true,
            category: ["BROWSABLE", "DEFAULT"],
            data: ["/verify-email", "/delete-account"].map((path) => ({
              scheme: "https",
              host,
              path,
            })),
          },
        ],
      }),
      googleServicesFile:
        process.env.GOOGLE_SERVICES_JSON ||
        (existsSync("./google-services.json")
          ? "./google-services.json"
          : config.android?.googleServicesFile),
    },
    extra: {
      ...config.extra,
      unsignedIOS,
      iosDownload: process.env.VITE_IOS_DOWNLOAD_URL,
      androidDownload: process.env.VITE_ANDROID_DOWNLOAD_URL,
      ...(process.env.EAS_PROJECT_ID && {
        eas: { ...config.extra?.eas, projectId: process.env.EAS_PROJECT_ID },
      }),
    },
    plugins: [
      ...(config.plugins ?? []),
      ["./withNightCanvas.cjs",{color:themes.dark.canvas}],
      ["expo-audio",{microphonePermission:false,recordAudioAndroid:false,enableBackgroundPlayback:false}],
      [
        "expo-build-properties",
        { android: { extraMavenRepos: ["https://jitpack.io"] } },
      ],
      ...(unsignedIOS
        ? []
        : [
            [
              "expo-notifications",
              {
                defaultChannel: "default",
                icon: "./assets/notification-icon.png",
                color: "#4F6BFF",
                mode: apns,
              },
            ] as [string, Record<string, unknown>],
          ]),
      [
        "expo-splash-screen",
        {
          image: "./assets/splash-icon.png",
          imageWidth: 148,
          backgroundColor: themes.light.canvas,
          dark: {
            image: "./assets/splash-icon-dark.png",
            backgroundColor: themes.dark.canvas,
          },
        },
      ],
    ],
  };
}
