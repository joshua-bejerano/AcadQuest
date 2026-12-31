import { surfaceRadius } from "../../../packages/shared/design";
import {Loader} from "./Loader";
import { useIsFocused } from "expo-router";
import { useContext, useState, useEffect } from "react";
import {
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ArrowLeft, Camera, X } from "lucide-react-native";
import {
  validPhone,
  type PersonalDetails,
} from "../../../packages/shared/community";
import { credentialIssue as issue } from "../../../packages/shared/recordFields";
import { type Attachment } from "../../../packages/shared/uploads";
import { useVerification } from "../../../packages/shared/useVerification";
import { Welcome } from "../welcome";
import { Text } from "../Type";
import { palette as c } from "../palette";
import { cogni } from "./cogni";
import { BrandMark } from "./Brand";
import { PrivacyLink } from "./AccountPrivacy";
import { CodeInput } from "./CodeInput";
import { AuthField } from "./AuthField";
import { Overlay } from "./Overlay";
import { PersonalFields, phoneIssue } from "./PersonalDetails";
import { pickProfileImage } from "./profileImage";
import { useDialog } from "./Sheet";
import { api, SessionContext } from "./session";

const headings = {
  entry: "Log in or sign up",
  password: "Enter your password",
  signup: "Create your account",
  details: "Personal information",
  photo: "Add a profile photo",
  verify: "Check your email",
  otp: "Enter your code",
};
type Step = keyof typeof headings;
const registration: Step[] = ["signup", "details", "photo"];
const navButton = {
  width: 44,
  height: 44,
  alignItems: "center",
  justifyContent: "center",
} as const;

export function Credentials() {
  const focused = useIsFocused();
  const [open, show] = useState<"entry" | "signup">();
  return (
    <>
      <Welcome start={show} paused={!focused || !!open} />
      {focused && open && <AuthSheet initial={open} close={() => show(undefined)} />}
    </>
  );
}

function AuthSheet({ initial, close }: { initial: "entry" | "signup"; close: () => void }) {
  const safe = useSafeAreaInsets();
  const notify = useDialog();
  const verification = useVerification(api);
  const { run, restoreAccount, say, message, busy, stagePhoto } =
    useContext(SessionContext)!;
  const [step, setStep] = useState<Step>(initial);
  const [identifier, identify] = useState("");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [code,setCode]=useState("");
  const [requested,stamp]=useState(0);
  const [now,tick]=useState(Date.now);
  const otp=step==="otp";
  const remaining=Math.max(0,Math.ceil((requested+60000-now)/1000));
  const expired=otp && now>=requested+300000;
  useEffect(()=>{
    if(!otp||expired)return;
    const timer=setInterval(()=>tick(Date.now()),1000);
    return ()=>clearInterval(timer);
  },[otp,expired]);
  const [password, setPassword] = useState("");
  const [details, changeDetails] = useState<PersonalDetails>({});
  const [picture, choose] = useState<Attachment>();
  const [picking, setPicking] = useState(false);
  const [attempted, validate] = useState(false);
  const locked = busy || verification.sending || picking;
  const account = identifier.trim();
  const phone = validPhone(account);
  const index = registration.indexOf(step);
  const note = {
    color: c.muted,
    fontSize: 16,
    lineHeight: 22,
    textAlign: "center",
  } as const;

  function go(next: Step) {
    Keyboard.dismiss();
    say("");
    validate(false);
    if(next!=="otp")setCode("");
    setStep(next);
  }
  function dismiss() {
    if (locked) return;
    Keyboard.dismiss();
    say("");
    close();
  }
  function back() {
    if (locked) return;
    if (step === "entry") return dismiss();
    if (step === "verify") {
      verification.back();
      return go("entry");
    }
    if (index > 0) return go(registration[index - 1]);
    setPassword("");
    choose(undefined);
    changeDetails({});
    setName("");
    go("entry");
  }
  function signup() {
    setEmail(phone ? "" : account);
    if (phone) changeDetails({ contactNumber: account });
    setPassword("");
    go("signup");
  }
  async function selectPhoto() {
    setPicking(true);
    say("");
    try {
      const image = await pickProfileImage("library", notify);
      if (image) choose(image);
    } catch (error) {
      say((error as Error).message);
    } finally {
      setPicking(false);
    }
  }
  function requestCode(){
    if(locked)return;
    Keyboard.dismiss();
    return run(async()=>{
      await api.call("auth/otp",{email:account,mobile:true},false);
      const start=Date.now();
      stamp(start);tick(start);setPassword("");setCode("");go("otp");
    });
  }
  function requestReset() {
    validate(true);
    if (phone || issue("email", account)) return;
    return run(async () => {
      await verification.request(account, "reset");
      setPassword("");
      go("verify");
    });
  }
  function submit() {
    if (locked) return;
    validate(true);
    if (step === "entry") {
      if (!phone && issue("email", account)) return;
      identify(account);
      if (phone) return go("password");
      return requestCode();
    }
    if (otp) {
      if(expired||code.length!==6)return;
      Keyboard.dismiss();
      return run(()=>restoreAccount({purpose:"mobile-login",email:account,code},account));
    }
    if (step === "signup") {
      if (
        issue("name", name) ||
        issue("email", email) ||
        issue("password", password)
      )
        return;
      return go("details");
    }
    if (step === "details") {
      if (!phoneIssue(details)) go("photo");
      return;
    }
    if (step === "password" && issue("password", password)) return;
    Keyboard.dismiss();
    return run(async () => {
      if (step === "photo") {
        const address = email.trim().toLowerCase();
        await verification.attempt(address, () =>
          api.call(
            "register",
            {
              email: address,
              name: name.trim(),
              password,
              ...details,
            },
            false,
          ),
        );
        stagePhoto(address, picture);
        identify(address);
        setPassword("");
        changeDetails({});
        setName("");
        return go("verify");
      }
      const signedIn = await verification.attempt(account, () =>
        restoreAccount(
          phone ? { phone: account, password } : { email: account, password },
          phone ? undefined : account,
        ),
      );
      setPassword("");
      if (!signedIn) return go("verify");
    });
  }
  const link = (label: string, action: () => void, disabled = locked) => (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={action}
      style={{
        minHeight: 44,
        justifyContent: "center",
        opacity: disabled ? 0.55 : 1,
      }}
    >
      <Text
        style={{
          textAlign: "center",
          color: c.ink,
          fontSize: 16,
          fontWeight: "600",
          textDecorationLine: "underline",
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
  const entry = step === "entry";
  const keyboardInsets = Platform.OS === "ios" && index >= 0;
  const verify = step === "verify";
  const blocked = locked || (otp && (expired || code.length !== 6));
  return (
    <Overlay close={back}>
      <KeyboardAvoidingView
        enabled={Platform.OS==="ios" && !keyboardInsets}
        behavior="padding"
        style={{
          flex: 1,
          backgroundColor: c.mode === "dark" ? "#000000" : c.line,
          paddingTop: safe.top + 12,
        }}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: c.canvas,
            borderTopLeftRadius: 32,
            borderTopRightRadius: 32,
            paddingHorizontal: Math.max(safe.left, safe.right),
          }}
        >
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              paddingHorizontal: 12,
              height: 62,
            }}
          >
            {!entry && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Back"
                disabled={locked}
                onPress={back}
                style={navButton}
              >
                <ArrowLeft size={21} color={c.ink} />
              </Pressable>
            )}
            <View style={{ flex: 1 }}>
              {index >= 0 && (
                <Text style={note}>
                  Step {index + 1} of {registration.length}
                </Text>
              )}
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close"
              disabled={locked}
              onPress={dismiss}
              style={navButton}
            >
              <X size={21} color={c.ink} />
            </Pressable>
          </View>
          <ScrollView
            key={step}
            automaticallyAdjustKeyboardInsets={keyboardInsets}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode={
              Platform.OS === "ios" ? "interactive" : "on-drag"
            }
            contentContainerStyle={{
              flexGrow: 1,
              justifyContent: entry ? "center" : "flex-start",
              paddingBottom: Math.max(24, safe.bottom + 12),
              paddingTop: 12,
            }}
          >
            <View
              style={{
                width: "100%",
                maxWidth: 520,
                alignSelf: "center",
                paddingHorizontal: 24,
                gap: 16,
              }}
            >
              {entry && (
                <View style={{ alignSelf: "center", marginBottom: 8 }}>
                  <BrandMark size={92} />
                </View>
              )}
              <Text
                accessibilityRole="header"
                style={{
                  textAlign: "center",
                  fontWeight: "600",
                  fontSize: 30,
                  lineHeight: 36,
                  letterSpacing: -0.7,
                  marginBottom: entry ? 20 : 0,
                }}
              >
                {headings[step]}
              </Text>
              {entry && (
                <AuthField
                  label="Phone number or email"
                  value={identifier}
                  onChangeText={identify}
                  autoComplete="username"
                  keyboardType="email-address"
                  returnKeyType="next"
                  onSubmitEditing={submit}
                  issue={
                    attempted && !phone && issue("email", account)
                      ? "Enter a valid email address or phone number."
                      : ""
                  }
                />
              )}
              {step === "password" && <Text style={note}>{account}</Text>}
              {step === "signup" && (
                <>
                  <Text style={note}>
                    Register as a student. Instructors can sign in with their
                    school account.
                  </Text>
                  <AuthField
                    label="Full name"
                    value={name}
                    autoCapitalize="words"
                    autoComplete="name"
                    onChangeText={setName}
                    issue={attempted ? issue("name", name) : ""}
                  />
                  <AuthField
                    label="Email address"
                    value={email}
                    keyboardType="email-address"
                    autoComplete="email"
                    onChangeText={setEmail}
                    issue={attempted ? issue("email", email) : ""}
                  />
                </>
              )}
              {(step === "password" || step === "signup") && (
                <>
                  <AuthField
                    label="Password"
                    password
                    autoComplete={
                      step === "signup" ? "new-password" : "current-password"
                    }
                    value={password}
                    onChangeText={setPassword}
                    editable={!busy}
                    returnKeyType="go"
                    onSubmitEditing={submit}
                    issue={attempted ? issue("password", password) : ""}
                  />
                  {step === "signup" && (
                    <Text style={note}>Use at least 10 characters.</Text>
                  )}
                </>
              )}
              {step === "details" && (
                <PersonalFields
                  registration
                  value={details}
                  set={changeDetails}
                  submitted={attempted}
                />
              )}
              {step === "photo" && (
                <>
                  <Text style={note}>
                    Choose a photo now or add one later from your profile.
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Choose profile photo"
                    disabled={locked}
                    onPress={selectPhoto}
                    style={{
                      alignSelf: "center",
                      backgroundColor: c.group,
                      borderRadius: 56,
                      width: 112,
                      height: 112,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {picture ? (
                      <Image
                        source={{ uri: picture.uri }}
                        style={{ width: 112, height: 112, borderRadius: 56 }}
                      />
                    ) : (
                      <Camera size={32} color={c.ink} />
                    )}
                  </Pressable>
                  {picture
                    ? link("Remove photo", () => choose(undefined))
                    : link("Choose photo", selectPhoto)}
                  <Text style={note}>
                    We’ll email you a link to verify your address.
                  </Text>
                </>
              )}
              {otp && <>
                <Text style={note}>If eligible, check {account.replace(/^(.).*@/,"$1•••@")} for a six-digit code. It expires in five minutes.</Text>
                <CodeInput key={requested} value={code} disabled={locked||expired}
                  onChange={digits=>{setCode(digits);say("");}}/>
                {expired && <Text accessibilityRole="alert" style={{color:c.danger}}>Code expired. Request a new code.</Text>}
              </>}
              {verify && (
                <>
                  <Text style={note}>
                    If eligible, look for a{" "}
                    {verification.purpose === "verify"
                      ? "verification"
                      : "password reset"}{" "}
                    link at{" "}
                    {verification.email.replace(/^(.).*@/, "$1•••@")}. Open it
                    within 30 minutes.
                  </Text>
                  {!!picture && (
                    <Text style={note}>
                      Log in here to save your photo. Closing this sheet
                      discards the selection.
                    </Text>
                  )}
                  {!!verification.notice && (
                    <Text accessibilityRole="alert" style={note}>
                      {verification.notice}
                    </Text>
                  )}
                </>
              )}
              {!!message && (
                <Text
                  accessibilityRole="alert"
                  style={{ color: c.danger, fontSize: 15 }}
                >
                  {message}
                </Text>
              )}
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ busy, disabled: blocked }}
                disabled={blocked}
                onPress={verify ? back : submit}
                style={({ pressed }) => ({
                  backgroundColor: cogni.blue,
                  minHeight: 54,
                  borderRadius: surfaceRadius,
                  justifyContent: "center",
                  alignItems: "center",
                  opacity: blocked ? 0.5 : pressed ? 0.78 : 1,
                })}
              >
                {busy ? (
                  <Loader color="#FFFFFF" />
                ) : (
                  <Text
                    style={{
                      fontSize: 17,
                      fontWeight: "600",
                      color: "#FFFFFF",
                    }}
                  >
                    {otp ? "Verify and sign in" : verify
                      ? "Change email"
                      : step === "photo"
                        ? "Create account"
                        : step === "password"
                          ? "Log in"
                          : entry && !phone
                            ? "Continue with email"
                            : "Continue"}
                  </Text>
                )}
              </Pressable>
              {entry && (
                <>
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 12,
                    }}
                  >
                    <View
                      style={{ flex: 1, height: 1, backgroundColor: c.line }}
                    />
                    <Text style={note}>or</Text>
                    <View
                      style={{ flex: 1, height: 1, backgroundColor: c.line }}
                    />
                  </View>
                  {!phone &&
                    link("Use password", () => {
                      validate(true);
                      if (!issue("email", account)) go("password");
                    })}
                  {link("Create account", signup)}
                </>
              )}
              {step === "password" && (
                <>
                  {link("Forgot password?", () => {
                    if (phone) {
                      identify("");
                      go("entry");
                      say("Enter your email address to recover your account.");
                      return;
                    }
                    void requestReset();
                  })}
                  {link("Create account", signup)}
                </>
              )}
              {otp && <>
                {link(remaining ? "Resend code in "+remaining+"s" : "Resend code",requestCode,locked||!!remaining)}
                {link("Change email",back)}
                {link("Use password",()=>go("password"))}
              </>}
              {verify &&
                link(
                  verification.label,
                  verification.resend,
                  verification.disabled,
                )}
              {(entry || step === "photo") && <PrivacyLink />}
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Overlay>
  );
}
