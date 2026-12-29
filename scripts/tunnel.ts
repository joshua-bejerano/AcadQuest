import { spawn } from "node:child_process";
import { apiOrigin } from "../apps/mobile/api-url.ts";
import { backendOrigin, publicOrigin } from "../packages/shared/deployment.ts";

// npm runs this in the Expo workspace. Never derive the API from the Metro tunnel.
const api = apiOrigin(process.env.COGNI_TUNNEL_API_URL || backendOrigin);
const child = spawn("npx", ["expo", "start", "--tunnel", "--go"], {
  stdio: "inherit",
  env: { ...process.env, EXPO_PUBLIC_API_URL: api, EXPO_PUBLIC_APP_URL: publicOrigin },
});
child.once("exit", code => {process.exitCode = code ?? 1});
