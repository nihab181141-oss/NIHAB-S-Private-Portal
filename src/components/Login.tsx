/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { signInWithPopup, signOut } from "firebase/auth";
import {
  auth,
  googleProvider,
  ALLOWED_OWNER_EMAIL,
  isAuthorizedUser,
} from "../firebase";
import LiveLocalClock from "./LiveLocalClock";
import {
  ShieldCheck,
  Cloud,
  Building2,
  Coins,
  Sun,
  Moon,
  Lock,
  AlertCircle,
  Loader2,
  ArrowRight,
} from "lucide-react";
import { motion } from "motion/react";

interface LoginProps {
  theme: "light" | "midnight";
  onToggleTheme: () => void;
  externalError?: string | null;
  onClearError?: () => void;
}

function GoogleMark() {
  return (
    <svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

const FEATURES = [
  {
    icon: Cloud,
    title: "Always-On Cloud Sync",
    desc: "Every transaction, snapshot, and venture saves permanently.",
  },
  {
    icon: Building2,
    title: "Multi-Business Command",
    desc: "Manage Floraxen Labs, The Last Bench & custom brands.",
  },
  {
    icon: Coins,
    title: "BDT · USD · EUR Engine",
    desc: "Live currency conversion across your whole portfolio.",
  },
];

export default function Login({
  theme,
  onToggleTheme,
  externalError,
  onClearError,
}: LoginProps) {
  const [signingIn, setSigningIn] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const errorMessage = localError || externalError;

  const handleGoogleSignIn = async () => {
    setSigningIn(true);
    setLocalError(null);
    onClearError?.();

    try {
      const result = await signInWithPopup(auth, googleProvider);
      if (!isAuthorizedUser(result.user)) {
        const attemptedEmail = result.user.email || "this account";
        await signOut(auth);
        setLocalError(
          `Access denied for ${attemptedEmail}. Only ${ALLOWED_OWNER_EMAIL} is authorized to open this private portal.`
        );
      }
    } catch (err: any) {
      const code = err?.code || "";
      if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") {
        setLocalError(null);
      } else if (code === "auth/popup-blocked") {
        setLocalError("Pop-up was blocked by your browser. Please allow pop-ups and try again.");
      } else if (code === "auth/unauthorized-domain") {
        setLocalError("This domain is not yet authorized in Firebase Authentication.");
      } else {
        setLocalError(err?.message || "Unable to complete Google Sign-In. Please try again.");
      }
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex items-center justify-center p-4 sm:p-6 lg:p-10 relative">
      {/* Subtle top-right theme toggle */}
      <button
        type="button"
        onClick={onToggleTheme}
        aria-label="Toggle color theme"
        className="fixed top-4 right-4 sm:top-6 sm:right-6 w-11 h-11 rounded-full bg-sage hover:bg-sage-hover text-ink flex items-center justify-center transition-colors cursor-pointer z-20 shadow-[var(--shadow-soft)]"
      >
        {theme === "light" ? <Moon size={18} strokeWidth={1.9} /> : <Sun size={18} strokeWidth={1.9} />}
      </button>

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-[980px] grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-stretch"
      >
        {/* Left Editorial Sanctuary Panel (Obsidian Dock Card) */}
        <section
          className="lg:col-span-6 bg-nav text-white rounded-[32px] p-7 sm:p-9 flex flex-col justify-between gap-8 relative overflow-hidden"
          style={{ boxShadow: "var(--shadow-dock)" }}
        >
          {/* Subtle organic ambient mint glow */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full opacity-15"
            style={{ background: "radial-gradient(circle, #b7dfd1 0%, transparent 70%)" }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-28 -left-20 w-72 h-72 rounded-full opacity-10"
            style={{ background: "radial-gradient(circle, #8fc8b5 0%, transparent 70%)" }}
          />

          <div className="relative space-y-6">
            {/* Brand identity */}
            <div className="flex items-center gap-3.5">
              <img
                src="/logo-light.png"
                alt="Nihab's Portal"
                className="w-11 h-11 object-contain bg-transparent shrink-0"
              />
              <div className="min-w-0">
                <div className="font-display text-[17px] font-bold tracking-[-0.02em] text-white truncate">
                  Nihab's Portal
                </div>
                <div className="text-[12px] text-white/60 font-medium">
                  Private Wealth & Business OS
                </div>
              </div>
            </div>

            {/* Hero Headline */}
            <div className="space-y-3 pt-2">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-[11px] font-semibold tracking-[0.06em] uppercase text-white/85">
                <Lock size={11} strokeWidth={2.5} />
                <span>Single-Owner Vault</span>
              </div>
              <h1 className="font-display text-[clamp(2rem,4.5vw,2.65rem)] font-bold leading-[1.06] tracking-[-0.035em] text-white [text-wrap:balance]">
                Every asset, business & decision in one calm space
              </h1>
              <p className="text-[14px] leading-relaxed text-white/68 max-w-md">
                Real-time encrypted storage across every device, locked strictly to your verified owner account.
              </p>
            </div>

            {/* Clean feature rows */}
            <div className="space-y-3 pt-1">
              {FEATURES.map((feat) => {
                const Icon = feat.icon;
                return (
                  <div
                    key={feat.title}
                    className="flex items-start gap-3.5 p-3.5 rounded-[20px] bg-white/[0.06] border border-white/[0.06]"
                  >
                    <div className="w-9 h-9 rounded-[12px] bg-white text-[#111312] flex items-center justify-center shrink-0">
                      <Icon size={17} strokeWidth={2.2} />
                    </div>
                    <div className="min-w-0">
                      <div className="font-display text-[14px] font-semibold text-white">
                        {feat.title}
                      </div>
                      <div className="text-[12.5px] text-white/60 leading-snug mt-0.5">
                        {feat.desc}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Live local clock footer */}
          <div className="relative pt-4 border-t border-white/10">
            <LiveLocalClock className="text-white/60 [&_span.text-ink]:text-white [&_span.text-ink-muted]:text-white/40" />
          </div>
        </section>

        {/* Right Pure White Sign-In Card */}
        <section className="lg:col-span-6 os-card-white p-7 sm:p-10 flex flex-col justify-between gap-8">
          <div className="space-y-7 my-auto">
            <div className="flex items-center justify-between gap-3">
              <img
                src={theme === "midnight" ? "/logo-light.png" : "/logo-dark.png"}
                alt="Nihab's Portal monogram"
                className="w-11 h-11 object-contain bg-transparent shrink-0"
              />
              <span className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-positive bg-positive-bg px-3 py-1.5 rounded-full">
                <ShieldCheck size={13} strokeWidth={2.3} />
                <span>Protected Access</span>
              </span>
            </div>

            <div className="space-y-2.5">
              <h2 className="font-display text-[clamp(1.7rem,4vw,2.25rem)] font-bold tracking-[-0.032em] leading-[1.08] text-ink">
                Welcome back, Nihab
              </h2>
              <p className="text-[14.5px] leading-relaxed text-ink-secondary">
                Sign in with your authorized Google account to sync all your wealth records, businesses, and AI briefings.
              </p>
            </div>

            {/* Authorized account callout */}
            <div className="os-card-sage-soft px-4 py-3.5 flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-card text-ink flex items-center justify-center shrink-0">
                <Lock size={15} strokeWidth={2.2} />
              </div>
              <div className="min-w-0">
                <div className="os-label text-[10px] text-ink-muted">Authorized Owner Only</div>
                <div className="text-[13.5px] font-semibold text-ink truncate font-mono mt-0.5">
                  {ALLOWED_OWNER_EMAIL}
                </div>
              </div>
            </div>

            {/* Error alert when unauthorized or popup fails */}
            {errorMessage && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                className="p-4 rounded-[20px] bg-negative-bg text-negative text-[13px] font-medium flex items-start gap-2.5 leading-snug"
                role="alert"
              >
                <AlertCircle size={17} className="shrink-0 mt-0.5" />
                <span>{errorMessage}</span>
              </motion.div>
            )}

            {/* Primary Google Sign-In CTA */}
            <div className="space-y-3 pt-1">
              <button
                type="button"
                disabled={signingIn}
                onClick={() => void handleGoogleSignIn()}
                className="os-btn-primary w-full py-4 px-5 text-[15px] font-semibold flex items-center justify-center gap-3 cursor-pointer disabled:opacity-65 group"
              >
                {signingIn ? (
                  <>
                    <Loader2 size={18} className="animate-spin" />
                    <span>Verifying account...</span>
                  </>
                ) : (
                  <>
                    <span className="w-7 h-7 rounded-full bg-white flex items-center justify-center shrink-0">
                      <GoogleMark />
                    </span>
                    <span>Continue with Google</span>
                    <ArrowRight
                      size={17}
                      className="transition-transform group-hover:translate-x-0.5 ml-auto"
                    />
                  </>
                )}
              </button>

              <p className="text-[12px] text-center text-ink-muted leading-relaxed">
                Any other Google account will be blocked automatically both here and in database security rules.
              </p>
            </div>
          </div>

          <div className="pt-5 border-t border-divider flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-ink-muted">
            <span className="font-medium">Persistent Cloud Backup</span>
            <span className="font-medium">Verified Google Auth</span>
          </div>
        </section>
      </motion.div>
    </div>
  );
}
