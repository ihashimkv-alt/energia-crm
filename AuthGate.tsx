"use client";

import React, { useState } from "react";
import { Lock, LogIn, UserPlus } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button, Card, Field, inputCls } from "@/components/ui";

export function AuthGate({ onAuthenticated }: { onAuthenticated: () => void }) {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [fullName, setFullName] = useState("Hashim");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setInfo("");
    setLoading(true);
    try {
      const sb = createClient();
      if (mode === "login") {
        const { error: signInErr } = await sb.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInErr) throw signInErr;
        onAuthenticated();
      } else {
        const { error: signUpErr } = await sb.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: { full_name: fullName.trim() || "Hashim" },
          },
        });
        if (signUpErr) throw signUpErr;
        setInfo(
          "Account created! If email confirmation is enabled in Supabase, check your inbox. Otherwise click Sign In."
        );
        setMode("login");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-[#0e2440] via-[#17365d] to-[#0b3a63] p-4">
      <Card className="w-full max-w-md p-6 sm:p-8">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-3 flex h-14 items-center justify-center rounded-2xl bg-white px-4 shadow-sm ring-1 ring-slate-200">
            <img
              src="/energia-logo.png"
              alt="Energia Weld"
              className="h-9 w-auto object-contain"
            />
          </div>
          <h1 className="text-xl font-bold text-slate-900">Energia CRM System</h1>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
            <Lock className="h-3.5 w-3.5 text-emerald-600" />
            Secured Cloud Login (Supabase)
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === "signup" && (
            <Field label="Full Name" required>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className={inputCls}
                placeholder="Hashim"
              />
            </Field>
          )}
          <Field label="Email Address" required>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={inputCls}
              placeholder="you@company.com"
            />
          </Field>
          <Field label="Password" required>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={inputCls}
              placeholder="Minimum 6 characters"
            />
          </Field>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {error}
            </div>
          )}
          {info && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
              {info}
            </div>
          )}

          <Button type="submit" className="w-full" size="lg" disabled={loading}>
            {mode === "login" ? (
              <>
                <LogIn className="h-4 w-4" /> {loading ? "Signing in..." : "Sign In"}
              </>
            ) : (
              <>
                <UserPlus className="h-4 w-4" /> {loading ? "Creating..." : "Create Account"}
              </>
            )}
          </Button>
        </form>

        <div className="mt-5 text-center text-xs text-slate-600">
          {mode === "login" ? (
            <>
              First time?{" "}
              <button
                type="button"
                onClick={() => {
                  setMode("signup");
                  setError("");
                }}
                className="cursor-pointer font-semibold text-[#0284c7] hover:underline"
              >
                Create your Admin account
              </button>
            </>
          ) : (
            <>
              Already have an account?{" "}
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setError("");
                }}
                className="cursor-pointer font-semibold text-[#0284c7] hover:underline"
              >
                Sign In
              </button>
            </>
          )}
        </div>
      </Card>
    </div>
  );
}
