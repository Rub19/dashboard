"use client";

import { markLoginEntry } from "@/lib/login-entry";
import { useEffect, useRef, useState, useCallback, useMemo, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { useAuth } from "@/components/AuthProvider";
import { safeLoginNext } from "@/components/BootProvider";
import { useToast } from "@/components/ToastProvider";
import { useI18n } from "@/lib/hooks/useI18n";
import { authLog } from "@/lib/auth-log";
import { required, email as emailValidator, minLength, maxLength, passwordStrength, match, validate } from "@/lib/form-validation";
import {
  signInWithPassword,
  signInWithOAuth,
  signInWithPasskey,
  signUpWithPassword,
} from "@/lib/auth";
import Switch from "@/components/Switch";
import GoogleIcon from "@/components/icons/GoogleIcon";
import GithubIcon from "@/components/icons/GithubIcon";
import DiscordIcon from "@/components/DiscordIcon";
import { triggerHaptic } from "@/lib/haptics";
import AuthInputField from "@/components/auth/AuthInputField";
import AuthCardShell from "@/components/auth/AuthCardShell";
import AuthScreen from "@/components/auth/AuthScreen";
import OtpCodeInput from "@/components/auth/OtpCodeInput";
import PasswordStrengthMeter from "@/components/auth/PasswordStrengthMeter";
import TurnstileWidget, { type TurnstileWidgetHandle } from "@/components/auth/TurnstileWidget";
import { stepEnter } from "@/lib/motion-variants";
import { useMotionPref } from "@/lib/hooks/useMotionPref";
import { Check, Eye, EyeOff, KeyRound, Loader2 } from "@/components/icons/ph";

const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || "";

type AuthMode = "password" | "otp" | "register";
type OtpStep = "email" | "code";
type AuthState = "idle" | "loading" | "verifying" | "success" | "error";

function maskEmail(email: string) {
  const at = email.indexOf("@");
  if (at <= 0) return email;
  const local = email.slice(0, at);
  const domain = email.slice(at + 1);
  const maskedLocal = local.length > 2 ? `${local.slice(0, 1)}${"•".repeat(Math.min(local.length - 2, 5))}${local.slice(-1)}` : `${local.slice(0, 1)}••`;
  return `${maskedLocal}@${domain}`;
}

function humanError(err: unknown, i18n: (key: string, fallback?: string) => string) {
  const errObj = typeof err === "object" && err !== null ? (err as { status?: number; name?: string; message?: string }) : null;
  const msg = err instanceof Error ? err.message : errObj?.message ? String(errObj.message) : String(err || "");
  const lower = msg.toLowerCase();

  if (lower.includes("rate") || lower.includes("trop de") || lower.includes("too many")) {
    return i18n("tooManyAttempts", "Trop de tentatives. Veuillez patienter quelques instants.");
  }
  if (lower.includes("expir")) {
    return i18n("otpExpired", "Ce code a expiré. Demandez-en un nouveau.");
  }
  if (lower.includes("invalid") || lower.includes("incorrect") || lower.includes("wrong") || lower.includes("invalide")) {
    return i18n("invalidCredentials", "Identifiants ou code incorrects.");
  }
  if (lower.includes("already registered") || lower.includes("déjà utilisé")) {
    return i18n("emailTaken", "Cette adresse e-mail est déjà associée à un compte.");
  }
  if (lower.includes("network") || lower.includes("fetch") || lower.includes("offline")) {
    return i18n("networkError", "Impossible de contacter les serveurs ETHONE. Vérifiez votre connexion.");
  }
  // Motif inconnu : on garde le message générique mais on ajoute le détail technique (court), pour pouvoir diagnostiquer.
  const detail = msg.trim().replace(/\s+/g, " ").slice(0, 140);
  if (detail) console.error("[login] erreur d'authentification :", msg);
  return i18n("unknownAuthError", "Une erreur est survenue lors de l'authentification.") + (detail ? ` (${detail})` : "");
}

export default function LoginPage() {
  useEffect(() => markLoginEntry("os"), []);
  const i18n = useI18n();
  const router = useRouter();
  const { success } = useToast();
  const { session, loading: authLoading, signInOtp, verifyOtp } = useAuth();
  const { reduced } = useMotionPref();

  const [mode, setMode] = useState<AuthMode>("password");
  const [otpStep, setOtpStep] = useState<OtpStep>("email");
  const [authState, setAuthState] = useState<AuthState>("idle");
  const [error, setError] = useState<string | null>(null);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [username, setUsername] = useState("");
  const [code, setCode] = useState("");
  const [maskedEmail, setMaskedEmail] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [resendIn, setResendIn] = useState(0);
  const [oauthLoading, setOauthLoading] = useState<string | null>(null);

  const [passkeyReady, setPasskeyReady] = useState(false);
  const successRedirected = useRef(false);

  const [registerTurnstileToken, setRegisterTurnstileToken] = useState("");
  const registerTurnstileRef = useRef<TurnstileWidgetHandle>(null);
  const [otpTurnstileToken, setOtpTurnstileToken] = useState("");
  const otpTurnstileRef = useRef<TurnstileWidgetHandle>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setPasskeyReady(!!window.PublicKeyCredential);
    }
  }, []);

  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = setInterval(() => setResendIn((v) => v - 1), 1000);
    return () => clearInterval(timer);
  }, [resendIn]);

  // A signed-in user landing here directly (bookmark, back button, a stale
  // tab) previously saw the login form rendered right over the live app
  // shell instead of being sent back to it — this only fires for that
  // "arrived already authenticated" case (authState stays "idle" the whole
  // time), never for the fresh-login success flow below, which drives its
  // own redirect through authState transitioning to "success".
  useEffect(() => {
    if (!authLoading && session && authState === "idle" && !successRedirected.current) {
      successRedirected.current = true;
      const nextParam = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("next") || "" : "";
      const safeNext = safeLoginNext(nextParam);
      router.replace(safeNext);
    }
  }, [authLoading, session, authState, router]);

  useEffect(() => {
    if (authState === "success" && session && !successRedirected.current) {
      successRedirected.current = true;
      authLog("Redirecting to app dashboard");
      // `next` (e.g. from a shared-space invite link) is read straight off
      // window.location rather than useSearchParams() so this page doesn't
      // need a Suspense boundary just for one param. Only a same-origin
      // relative path we actually expect is honoured — anything else falls
      // back to "/", never an open redirect to an arbitrary URL.
      const nextParam = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("next") || "" : "";
      const safeNext = safeLoginNext(nextParam);
      const timer = setTimeout(() => router.replace(safeNext), 750);
      return () => clearTimeout(timer);
    }
  }, [authState, session, router]);

  const resetForm = useCallback(() => {
    setAuthState("idle");
    setError(null);
    setCode("");
  }, []);

  const setModeAndReset = useCallback(
    (next: AuthMode) => {
      setMode(next);
      setOtpStep("email");
      resetForm();
      setMaskedEmail("");
      setResendIn(0);
    },
    [resetForm]
  );

  const handleSendOtp = async (e?: FormEvent) => {
    e?.preventDefault();
    const emailErr = validate(email, [required(i18n("errorEmailRequired", "L'adresse e-mail est requise")), emailValidator(i18n("errorEmailInvalid", "E-mail invalide"))]);
    if (emailErr) {
      setError(emailErr);
      triggerHaptic("error");
      return;
    }

    // Sans jeton anti-robot le Worker refuse la demande (« requête invalide ») : on attend qu'il soit prêt au lieu d'envoyer dans le vide.
    if (TURNSTILE_SITE_KEY && !otpTurnstileToken) {
      setError(i18n("turnstilePending", "Vérification anti-robot en cours… patientez une seconde puis réessayez."));
      triggerHaptic("error");
      return;
    }

    setAuthState("loading");
    setError(null);
    authLog("Requesting OTP code for:", email);

    const result = await signInOtp(email, otpTurnstileToken);
    otpTurnstileRef.current?.reset();
    setOtpTurnstileToken("");
    if (!result.error) {
      setMaskedEmail(maskEmail(email));
      setOtpStep("code");
      setResendIn(60);
      setAuthState("idle");
      triggerHaptic("success");
      success(i18n("toastOtpSentTitle", "Code de sécurité envoyé"), i18n("toastOtpSentDesc", "Consultez votre boîte de réception."));
      return;
    }

    setAuthState("error");
    triggerHaptic("error");
    const human = humanError(result.error, i18n);
    setError(human);
  };

  const handleVerifyOtp = async (codeToVerify?: string) => {
    const activeCode = codeToVerify || code;
    if (activeCode.length !== 6) return;

    setAuthState("verifying");
    setError(null);
    authLog("Verifying OTP code...");

    const result = await verifyOtp(email, activeCode, rememberMe);
    if (result.error) {
      setAuthState("error");
      triggerHaptic("error");
      setError(humanError(result.error, i18n));
      return;
    }

    setAuthState("success");
    triggerHaptic("success");
    success(i18n("toastLoginSuccessTitle", "Connexion réussie"), i18n("toastWelcomeDesc", "Bienvenue sur ETHONE."));
  };

  const handlePasswordLogin = async (e?: FormEvent) => {
    e?.preventDefault();
    const emailErr = validate(email, [required(i18n("errorEmailRequired", "L'adresse e-mail est requise")), emailValidator(i18n("errorEmailInvalid", "E-mail invalide"))]);
    const passErr = validate(password, [required(i18n("errorPasswordRequired", "Le mot de passe est requis"))]);
    if (emailErr || passErr) {
      setError(emailErr || passErr);
      triggerHaptic("error");
      return;
    }

    setAuthState("loading");
    setError(null);

    const res = await signInWithPassword(email, password, rememberMe);
    if (!res.ok || res.error) {
      setAuthState("error");
      triggerHaptic("error");
      setError(humanError(res.error, i18n));
      return;
    }

    setAuthState("success");
    triggerHaptic("success");
    success(i18n("toastLoginSuccessTitle", "Connexion réussie"), i18n("toastWelcomeDesc", "Bienvenue sur ETHONE."));
  };

  const handleRegister = async (e?: FormEvent) => {
    e?.preventDefault();
    const usernameErr = validate(username.trim(), [
      required(i18n("errorUsernameRequired", "Le nom d'utilisateur est requis")),
      minLength(2, i18n("errorMinLength2", "2 caractères minimum")),
      maxLength(32, i18n("errorMaxLength32", "32 caractères maximum")),
    ]);
    const emailErr = validate(email, [required(i18n("errorEmailRequired", "L'adresse e-mail est requise")), emailValidator(i18n("errorEmailInvalid", "E-mail invalide"))]);
    const passErr = validate(password, [required(i18n("errorPasswordRequired", "Le mot de passe est requis")), passwordStrength(i18n("passwordRequirement"))]);
    const confirmErr = validate(confirmPassword, [
      required(i18n("errorConfirmPasswordRequired", "Confirmez votre mot de passe")),
      match(() => password, i18n("errorPasswordMismatch", "Les mots de passe ne correspondent pas")),
    ]);

    const firstErr = usernameErr || emailErr || passErr || confirmErr;
    if (firstErr) {
      setError(firstErr);
      triggerHaptic("error");
      return;
    }

    setAuthState("loading");
    setError(null);

    const { ok, session: newSession, error: err } = await signUpWithPassword(email, password, username.trim(), registerTurnstileToken);
    registerTurnstileRef.current?.reset();
    setRegisterTurnstileToken("");
    if (!ok || err) {
      setAuthState("error");
      triggerHaptic("error");
      setError(humanError(err, i18n));
      return;
    }

    if (newSession) {
      setAuthState("success");
      triggerHaptic("success");
      success(i18n("toastAccountCreatedTitle", "Compte créé"), i18n("toastWelcomeDesc", "Bienvenue sur ETHONE."));
    } else {
      setAuthState("idle");
      triggerHaptic("success");
      success(i18n("toastConfirmEmailSentTitle", "E-mail de confirmation envoyé"), i18n("toastConfirmEmailSentDesc", "Vérifiez vos e-mails pour activer votre compte."));
    }
  };

  const handleOAuth = async (provider: "google" | "github" | "discord") => {
    setOauthLoading(provider);
    setAuthState("loading");
    setError(null);
    triggerHaptic("light");

    const { ok, url, error: err } = await signInWithOAuth(provider);
    if (!ok || err || !url) {
      setAuthState("error");
      setOauthLoading(null);
      triggerHaptic("error");
      setError(humanError(err, i18n));
      return;
    }
    window.location.href = url;
  };

  const handlePasskey = async () => {
    if (!passkeyReady) return;
    const emailErr = validate(email, [required(i18n("errorEmailRequired", "L'adresse e-mail est requise")), emailValidator(i18n("errorEmailInvalid", "E-mail invalide"))]);
    if (emailErr) {
      setError(emailErr);
      triggerHaptic("error");
      return;
    }

    setAuthState("loading");
    setError(null);
    triggerHaptic("medium");

    try {
      const { ok, error: err } = await signInWithPasskey(email);
      if (!ok || err) throw err || new Error("Passkey failed");
      setAuthState("success");
      triggerHaptic("success");
      success(i18n("toastPasskeyValidTitle", "Passkey validé"), i18n("toastConnectingEthone", "Connexion à ETHONE..."));
    } catch (err) {
      setAuthState("error");
      triggerHaptic("error");
      setError(humanError(err, i18n));
    }
  };

  const isLoading = authState === "loading" || authState === "verifying";
  const isSuccess = authState === "success";

  const headerTitle = useMemo(() => {
    if (mode === "otp") {
      return otpStep === "code"
        ? i18n("loginTitleOtpVerify", "Vérification du code")
        : i18n("loginTitleOtp", "Connexion sans mot de passe");
    }
    if (mode === "register") {
      return i18n("loginTitleRegister", "Créer votre espace");
    }
    return i18n("loginTitleDefault", "Bienvenue sur ETHONE");
  }, [mode, otpStep, i18n]);

  const headerSubtitle = useMemo(() => {
    if (mode === "otp" && otpStep === "code") {
      return `${i18n("loginSubtitleOtpCodePrefix", "Code sécurisé envoyé à")} ${maskedEmail}`;
    }
    if (mode === "otp") {
      return i18n("loginSubtitleOtp", "Recevez un code instantané à 6 chiffres par e-mail.");
    }
    if (mode === "register") {
      return i18n("loginSubtitleRegister", "Configurez votre profil pour démarrer sur l'OS.");
    }
    return i18n("loginSubtitleDefault", "Connectez-vous à votre environnement numérique unifié.");
  }, [mode, otpStep, maskedEmail, i18n]);

  const busy = isLoading || isSuccess;
  const verifyingCode = mode === "otp" && otpStep === "code";
  const step = mode === "password" ? 0 : mode === "register" ? 3 : otpStep === "email" ? 1 : 2;

  const switchMode = (next: AuthMode) => {
    triggerHaptic("light");
    setModeAndReset(next);
  };

  const togglePassword = (
    <button
      type="button"
      onClick={() => setShowPassword((visible) => !visible)}
      aria-label={i18n("togglePasswordVisibility", "Afficher ou masquer le mot de passe")}
      aria-pressed={showPassword}
    >
      {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
    </button>
  );

  const submitButton = (labels: { idle: string; loading: string; done: string }) => (
    <button type="submit" className="auth-submit" disabled={busy} data-done={isSuccess} aria-busy={isLoading}>
      {isLoading && <Loader2 className="h-5 w-5 animate-spin" />}
      {isSuccess && <Check className="h-5 w-5" />}
      {isLoading ? labels.loading : isSuccess ? labels.done : labels.idle}
    </button>
  );

  const flow = {
    variants: stepEnter,
    initial: reduced ? "animate" : "initial",
    animate: "animate",
    exit: "exit",
    className: "auth-form",
  };

  return (
    <AuthScreen step={step}>
      <AuthCardShell
        success={isSuccess}
        shakeKey={error}
        title={headerTitle}
        subtitle={headerSubtitle}
        below={
          <button type="button" className="auth-link" disabled={busy} onClick={() => switchMode(mode === "register" ? "password" : "register")}>
            {mode === "register"
              ? i18n("alreadyHaveAccount", "Déjà un compte ? Se connecter")
              : `${i18n("noAccountYet", "Pas encore de compte ?")} ${i18n("createAccount", "Créer un compte")}`}
          </button>
        }
      >
        {error && (
          <p role="alert" className="auth-error">
            {error}
          </p>
        )}

        <AnimatePresence mode="wait" initial={false}>
          {mode === "password" && (
            <motion.form key="password-flow" onSubmit={handlePasswordLogin} {...flow}>
              <div className="auth-group">
                <AuthInputField
                  id="login-email"
                  label={i18n("fieldEmail", "Adresse e-mail")}
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={busy}
                />
                <AuthInputField
                  id="login-password"
                  label={i18n("tabPassword", "Mot de passe")}
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={busy}
                  rightElement={togglePassword}
                />
              </div>
              <div className="auth-line">
                <Switch id="remember-me-toggle" checked={rememberMe} onChange={setRememberMe} label={i18n("rememberMe", "Rester connecté")} size="md" />
                <button type="button" className="auth-link" onClick={() => router.push("/password-recovery")}>
                  {i18n("forgotPassword", "Mot de passe oublié ?")}
                </button>
              </div>
              {submitButton({
                idle: i18n("loginSubmit", "Se connecter"),
                loading: i18n("loginSubmitLoading", "Connexion en cours..."),
                done: i18n("loginSubmitSuccess", "Connecté !"),
              })}
            </motion.form>
          )}

          {mode === "otp" && otpStep === "email" && (
            <motion.form key="otp-email-flow" onSubmit={handleSendOtp} {...flow}>
              <AuthInputField
                id="otp-email"
                label={i18n("fieldEmail", "Adresse e-mail")}
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={busy}
              />
              <div className="auth-line">
                <Switch
                  id="remember-me-otp"
                  checked={rememberMe}
                  onChange={setRememberMe}
                  label={i18n("rememberMeDevice", "Rester connecté sur cet appareil")}
                  size="md"
                />
              </div>
              {TURNSTILE_SITE_KEY && (
                <TurnstileWidget
                  ref={otpTurnstileRef}
                  siteKey={TURNSTILE_SITE_KEY}
                  action="login_otp"
                  onToken={setOtpTurnstileToken}
                  onExpire={() => setOtpTurnstileToken("")}
                />
              )}
              {submitButton({
                idle: i18n("otpSend", "Recevoir le code de connexion"),
                loading: i18n("otpSendLoading", "Envoi du code..."),
                done: i18n("loginSubmitSuccess", "Connecté !"),
              })}
            </motion.form>
          )}

          {verifyingCode && (
            <motion.form
              key="otp-code-flow"
              onSubmit={(e: FormEvent) => {
                e.preventDefault();
                void handleVerifyOtp();
              }}
              {...flow}
            >
              <OtpCodeInput value={code} onChange={setCode} onComplete={handleVerifyOtp} disabled={busy} error={!!error} state={authState} />
              {TURNSTILE_SITE_KEY && (
                <TurnstileWidget
                  ref={otpTurnstileRef}
                  siteKey={TURNSTILE_SITE_KEY}
                  action="login_otp"
                  onToken={setOtpTurnstileToken}
                  onExpire={() => setOtpTurnstileToken("")}
                />
              )}
              <div className="auth-line">
                <button
                  type="button"
                  className="auth-link"
                  disabled={isLoading}
                  onClick={() => {
                    triggerHaptic("light");
                    setOtpStep("email");
                    setCode("");
                    setError(null);
                  }}
                >
                  {i18n("otpEditEmail", "Modifier l'adresse")}
                </button>
                <button type="button" className="auth-link" disabled={isLoading || resendIn > 0} onClick={() => handleSendOtp()}>
                  {resendIn > 0 ? `${i18n("otpResendPrefix", "Renvoyer")} (${resendIn}s)` : i18n("otpResend", "Renvoyer le code")}
                </button>
              </div>
              <button type="submit" className="auth-submit" disabled={busy || code.length !== 6} data-done={isSuccess} aria-busy={isLoading}>
                {authState === "verifying"
                  ? i18n("otpVerifyLoading", "Vérification du code...")
                  : isSuccess
                  ? i18n("otpVerifySuccess", "Code accepté !")
                  : i18n("otpVerify", "Valider le code")}
              </button>
            </motion.form>
          )}

          {mode === "register" && (
            <motion.form key="register-flow" onSubmit={handleRegister} {...flow}>
              <div className="auth-group">
                <AuthInputField
                  id="register-username"
                  label={i18n("fieldUsername", "Nom d'utilisateur")}
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  disabled={busy}
                />
                <AuthInputField
                  id="register-email"
                  label={i18n("fieldEmail", "Adresse e-mail")}
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={busy}
                />
                <AuthInputField
                  id="register-password"
                  label={i18n("tabPassword", "Mot de passe")}
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={busy}
                  rightElement={togglePassword}
                />
                <AuthInputField
                  id="register-confirm-password"
                  label={i18n("fieldConfirmPassword", "Confirmer le mot de passe")}
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  disabled={busy}
                />
              </div>
              {password ? <PasswordStrengthMeter password={password} /> : <p className="auth-hint">{i18n("passwordRequirement")}</p>}
              {TURNSTILE_SITE_KEY && (
                <TurnstileWidget
                  ref={registerTurnstileRef}
                  siteKey={TURNSTILE_SITE_KEY}
                  action="signup"
                  onToken={setRegisterTurnstileToken}
                  onExpire={() => setRegisterTurnstileToken("")}
                />
              )}
              {submitButton({
                idle: i18n("createAccount", "Créer un compte"),
                loading: i18n("registerSubmitLoading", "Création en cours..."),
                done: i18n("registerSubmitSuccess", "Espace créé !"),
              })}
            </motion.form>
          )}
        </AnimatePresence>

        {mode !== "register" && !verifyingCode && (
          <>
            <button type="button" className="auth-link auth-alt" disabled={busy} onClick={() => switchMode(mode === "otp" ? "password" : "otp")}>
              {mode === "otp" ? i18n("loginWithPassword", "Utiliser mon mot de passe") : i18n("loginByCode", "Recevoir un code par e-mail")}
            </button>
            <div className="auth-other" role="group" aria-label={i18n("otherSignIn", "Autres façons de se connecter")}>
              {(
                [
                  ["google", "Google", <GoogleIcon key="google" className="h-6 w-6" />],
                  ["github", "GitHub", <GithubIcon key="github" className="h-6 w-6" />],
                  ["discord", "Discord", <DiscordIcon key="discord" className="h-6 w-6" />],
                ] as const
              ).map(([provider, label, icon]) => (
                <button key={provider} type="button" aria-label={label} title={label} disabled={busy} onClick={() => handleOAuth(provider)}>
                  {oauthLoading === provider ? <Loader2 className="h-5 w-5 animate-spin" /> : icon}
                </button>
              ))}
              {passkeyReady && (
                <button
                  type="button"
                  aria-label={i18n("passkeyLogin", "Se connecter avec une clé de sécurité (Passkey)")}
                  title={i18n("passkeyLogin", "Se connecter avec une clé de sécurité (Passkey)")}
                  disabled={busy}
                  onClick={handlePasskey}
                >
                  <KeyRound className="h-6 w-6" />
                </button>
              )}
            </div>
          </>
        )}
      </AuthCardShell>
    </AuthScreen>
  );
}
