// expo-system-ui uses this resource before React mounts or resumes the activity.
const { AndroidConfig, withAndroidColorsNight } = require("expo/config-plugins");
module.exports = (config, { color }) =>
  withAndroidColorsNight(config, (mod) => {
    mod.modResults = AndroidConfig.Colors.assignColorValue(mod.modResults, {
      name: "activityBackground",
      value: color,
    });
    return mod;
  });
