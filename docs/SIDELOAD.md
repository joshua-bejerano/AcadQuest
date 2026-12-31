# Local device builds

Use a clean checkout with the committed lockfile. Keep existing signing material and private environment files outside Git. Start at the repository root.

```sh
npm ci
npm run check
npm run lint
npm test
npm run build
node scripts/release.test.mjs
npm run test:services
npm run ui:layout
(cd apps/mobile && npx expo-doctor)
export EXPO_PUBLIC_APP_URL=https://cogni-learning.online
export EXPO_PUBLIC_API_URL=https://acadquest-fq5h.onrender.com
mkdir -p exports
```

The mobile app uses the public HTTPS API origin without a path suffix. The Expo configuration preserves `com.acadquest.student` on both platforms. Keep the production signing identity for in-place upgrades.

## Android release APK on macOS

Install Android Studio, the command-line tools, and a compatible JDK via Android Studio's SDK Manager and Gradle settings. The commands below assume the default Android SDK path and Android Studio's bundled JDK. Use SDK Manager to review and accept the applicable licenses yourself. Set the path to your existing private release keystore and its signing alias in the shell when prompted. The script will never generate a signing key. Keep the keystore and passwords backed up.

```bash
export JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home"
export ANDROID_HOME="$HOME/Library/Android/sdk"
export PATH="$JAVA_HOME/bin:$ANDROID_HOME/platform-tools:$ANDROID_HOME/cmdline-tools/latest/bin:$PATH"
java -version
sdkmanager --licenses
sdkmanager 'platform-tools' 'platforms;android-37' 'build-tools;37.0.0' 'ndk;27.1.12297006' 'cmake;3.30.5'
bash scripts/android-release.sh
```

The release task uses the Expo-generated Android project. The default Expo template uses the debug keystore even for the Release variant. The script re-signs that artifact with your supplied private key, then compares the output certificate digest with the public certificate for your alias. The final APK appears only after the signature, package ID and embedded JavaScript checks pass. If you use Firebase, put the correct client configuration in `apps/mobile/google-services.json` before generating Android. Preserve custom native changes if updating an existing Android project.

Enable USB debugging and authorize the computer on the device. Run

```sh
adb devices
adb install -r exports/Cogni.apk
```

Alternatively transfer the APK and allow installation from the selected file manager. An incompatible signature prevents an in-place update. Locate the original key before proceeding to preserve local data. See [Android's signer documentation](https://developer.android.com/tools/apksigner).

## Unsigned iPhone or iPad IPA on macOS

Install Xcode with the iPhoneOS SDK, select it as the active developer directory and install CocoaPods. With the public variables above still exported, run

```sh
COGNI_UNSIGNED_IOS=1 npm run ios:unsigned
unzip -tq exports/Cogni.ipa
shasum -a 256 exports/Cogni.ipa
```

The [export script](../scripts/unsigned-ios.sh) retains the existing native workspace, installs pods when necessary, builds the Cogni scheme in Release for physical arm64 devices with signing disabled and packages `Payload/Cogni.app`. It validates the binary and resources before replacing the export.

1. Install [Sideloadly](https://sideloadly.io/) on your computer. Connect, unlock and trust your device.
2. Select the device, open `exports/Cogni.ipa` in Sideloadly and sign locally with your Apple account. Follow the device prompts for developer trust and Developer Mode if required.
3. Launch Cogni, try login and refresh, and check Messages. A personal signature expires and requires periodic renewal. The unsigned build uses browser fallback for HTTPS links. Native background push needs an APNs-enabled provisioning profile. Foreground Socket.IO notifications do not depend on it.
