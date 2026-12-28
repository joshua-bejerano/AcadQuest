// Shared by the web renderer, API startup checks and Expo release config.
export const publicOrigin = "https://cogni-learning.online";
export const backendOrigin = "https://acadquest-fq5h.onrender.com";
export function checkDeployment(site: string, api: string) {
  if (site !== publicOrigin || ![publicOrigin, backendOrigin].includes(api))
    throw Error(
      "Production web or API origin does not match the Cogni deployment.",
    );
}
