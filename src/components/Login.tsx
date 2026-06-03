/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { auth } from "../firebase";
import { 
  signInWithPopup, 
  GoogleAuthProvider, 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword,
  signOut
} from "firebase/auth";
import { ShieldCheck, Lock, Mail, ChevronRight, AlertTriangle, Cpu } from "lucide-react";
import { motion } from "motion/react";

interface LoginProps {
  onAuthSuccess: (email: string) => void;
}

export default function Login({ onAuthSuccess }: LoginProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isRegistering, setIsRegistering] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const NIHAB_EMAIL = "nihabalmahjabin@gmail.com";

  const handleAuthorizedUser = async (userEmail: string | null) => {
    if (userEmail !== NIHAB_EMAIL) {
      await signOut(auth);
      throw new Error(`Unauthorized access. This system is locked exclusively for NIHAB (` + NIHAB_EMAIL + `).`);
    }
    onAuthSuccess(userEmail);
  };

  const handleGoogleLogin = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const provider = new GoogleAuthProvider();
      // Configure prompt to select account
      provider.setCustomParameters({ prompt: 'select_account' });
      const result = await signInWithPopup(auth, provider);
      await handleAuthorizedUser(result.user.email);
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || "Google Authentication failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleEmailPasswordAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      setErrorMsg("Please fill in all security fields.");
      return;
    }

    if (email.trim().toLowerCase() !== NIHAB_EMAIL) {
      setErrorMsg(`Access Rejected: This platform only accepts the master owner email (${NIHAB_EMAIL}).`);
      return;
    }

    setLoading(true);
    setErrorMsg(null);

    try {
      if (isRegistering) {
        const result = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await handleAuthorizedUser(result.user.email);
      } else {
        const result = await signInWithEmailAndPassword(auth, email.trim(), password);
        await handleAuthorizedUser(result.user.email);
      }
    } catch (err: any) {
      console.error(err);
      if (err.code === "auth/user-not-found" || err.code === "auth/wrong-password") {
        setErrorMsg("Invalid credentials. If this is your first time logging in with passwords, please switch to the 'Register Core Account' tab below.");
      } else if (err.code === "auth/operation-not-allowed") {
        setErrorMsg("Email & Password sign-in is not yet enabled in the Firebase console. Please use Google Login (fully pre-configured) or enable Email/Password auth in your Firebase Console under Authentication > Sign-in Method.");
      } else {
        setErrorMsg(err.message || "Authentication checkpoint failed.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div id="login-screen" className="min-h-screen bg-white flex flex-col justify-center items-center px-4 relative select-none">
      {/* Soft natural ambient lighting */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-neutral-100/20 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-neutral-100/10 rounded-full blur-3xl pointer-events-none" />

      <motion.div 
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
        className="w-full max-w-sm bg-white border border-neutral-200/80 rounded-[28px] shadow-[0_8px_30px_rgb(0,0,0,0.01)] p-8 relative z-10 font-sans text-center"
      >
        {/* Mock-up Branding */}
        <div className="flex flex-col items-center mb-10">
          <h1 className="text-4xl font-extrabold tracking-widest text-neutral-900 font-sans mb-1 mt-4">
            PORTAL
          </h1>
          <p className="text-[10px] text-neutral-400 font-mono tracking-widest uppercase mt-1">
            NIHAB'S PRIVATE PORTAL
          </p>
        </div>

        {/* Error Notification */}
        {errorMsg && (
          <motion.div 
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-red-50 border border-red-100 rounded-xl p-3 mb-6 flex items-start gap-2.5 text-red-600 text-xs text-left"
          >
            <AlertTriangle className="shrink-0 mt-0.5" size={14} />
            <div>{errorMsg}</div>
          </motion.div>
        )}

        {/* Form Inputs (Exactly formatted to mockup layout) */}
        <form onSubmit={handleEmailPasswordAuth} className="space-y-4">
          <div className="space-y-1">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter Email"
              className="w-full bg-white border border-neutral-200 focus:border-neutral-400 rounded-xl px-4 py-3 text-center text-sm text-neutral-800 placeholder-neutral-400 transition-colors duration-200 outline-none"
            />
          </div>

          <div className="space-y-1">
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter Password"
              className="w-full bg-white border border-neutral-200 focus:border-neutral-400 rounded-xl px-4 py-3 text-center text-sm text-neutral-800 placeholder-neutral-400 transition-colors duration-200 outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[#828282] hover:bg-[#6c6c6c] disabled:opacity-50 text-white font-semibold text-sm py-3 px-4 rounded-xl flex items-center justify-center gap-1.5 transition-colors duration-200 shadow-sm cursor-pointer mt-5"
          >
            {loading ? (
              <span className="inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              <span>{isRegistering ? "Create Account" : "Login"}</span>
            )}
          </button>
        </form>

        {/* Divider */}
        <div className="relative my-7">
          <div className="absolute inset-0 flex items-center">
            <span className="w-full border-t border-neutral-100" />
          </div>
          <div className="relative flex justify-center text-[10px]">
            <span className="bg-white px-3 font-mono text-neutral-400 uppercase tracking-wider">
              Secure Auth Hub
            </span>
          </div>
        </div>

        {/* Google Authentication Button */}
        <button
          onClick={handleGoogleLogin}
          disabled={loading}
          className="w-full bg-neutral-50 hover:bg-neutral-100 border border-neutral-200 text-neutral-700 font-medium text-xs py-2.5 px-4 rounded-xl flex items-center justify-center gap-2 transition-colors duration-200 cursor-pointer"
        >
          {loading ? (
            <span className="inline-block w-4 h-3 border-2 border-neutral-400 border-t-transparent rounded-full animate-spin" />
          ) : (
            <>
              <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none">
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22c-.22-.67-.35-1.37-.35-2.09z" fill="#FBBC05" />
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" fill="#EA4335" />
              </svg>
              <span>Verify with Google Account</span>
            </>
          )}
        </button>

        {/* View Toggle */}
        <div className="mt-8">
          <button
            onClick={() => setIsRegistering(!isRegistering)}
            className="text-[11px] text-neutral-400 hover:text-neutral-700 tracking-wide font-sans cursor-pointer transition-colors"
          >
            {isRegistering 
              ? "Already configured? Login" 
              : "Create Account"}
          </button>
        </div>

        {/* Footer info */}
        <div className="mt-10 pt-4 border-t border-neutral-100 text-[9px] font-mono text-neutral-400 tracking-widest uppercase">
          Authorized Operator Zone Only
        </div>
      </motion.div>
    </div>
  );
}
