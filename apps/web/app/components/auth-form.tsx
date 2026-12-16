"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { apiFetch } from "../lib/api";
import { Brand } from "./brand";
import { Icon } from "./ui-icon";
import { useToast } from "./toast";
import "./auth.css";

export default function AuthForm({ signup = false }: { signup?: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const values = Object.fromEntries(new FormData(event.currentTarget));
    setError("");
    setBusy(true);
    try {
      const result = await apiFetch<{ accessToken: string }>(signup ? "/auth/signup" : "/auth/login", {
        method: "POST",
        body: JSON.stringify(values),
      });
      localStorage.setItem("anra_access_token", result.accessToken);
      router.push("/dashboard");
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Could not continue. Try again.";
      setError(message);
      toast(message, "error");
      setBusy(false);
    }
  }
  return (
    <main className="auth-page">
      <header>
        <Link href="/" aria-label="Anra home">
          <Brand />
        </Link>
        <Link href="/">
          <Icon name="arrowRight" size={17} />
          Back to home
        </Link>
      </header>
      <div className="auth-content page-in">
        <div className="auth-intro">
          <div className="auth-art" aria-hidden="true">
            <span>
              <Icon name="message" size={52} />
            </span>
            <span>
              <Icon name="sparkles" size={32} />
            </span>
          </div>
          <h2>Every conversation in one place.</h2>
          <p>Reach customers, manage campaigns and answer questions together on WhatsApp.</p>
        </div>
        <section className="panel auth-panel">
          <h1>{signup ? "Create your workspace" : "Welcome back"}</h1>
          <p>{signup ? "Start free with a workspace for your team." : "Sign in to your Anra workspace."}</p>
          <form className="stack" onSubmit={submit}>
            {signup && (
              <>
                <label className="field">
                  Your name
                  <input name="name" autoComplete="name" maxLength={100} required />
                </label>
                <label className="field">
                  Workspace name
                  <input
                    name="workspaceName"
                    placeholder="Your company or team"
                    autoComplete="organization"
                    minLength={2}
                    maxLength={100}
                    required
                  />
                </label>
              </>
            )}
            <label className="field">
              Email
              <input name="email" type="email" autoComplete="email" maxLength={320} required />
            </label>
            <div className="field">
              <label htmlFor="password">Password</label>
              <div className="secret-field">
                <input
                  id="password"
                  name="password"
                  type={visible ? "text" : "password"}
                  autoComplete={signup ? "new-password" : "current-password"}
                  aria-describedby={signup ? "password-note" : undefined}
                  minLength={signup ? 12 : 1}
                  maxLength={128}
                  required
                />
                <button
                  type="button"
                  aria-label={visible ? "Hide password" : "Show password"}
                  onClick={() => setVisible(!visible)}
                >
                  <Icon name={visible ? "eyeOff" : "eye"} size={18} />
                </button>
              </div>
              {signup && <small id="password-note">Use at least 12 characters.</small>}
            </div>
            {error && <div className="error">{error}</div>}
            <button className="btn" disabled={busy}>
              {busy ? "Please wait…" : signup ? "Create workspace" : "Sign in"}
              <Icon name="arrowRight" size={18} />
            </button>
          </form>
          <p>
            {signup ? "Already have an account? " : "New to Anra? "}
            <Link className="link" href={signup ? "/login" : "/signup"}>
              {signup ? "Log in" : "Create a workspace"}
            </Link>
          </p>
        </section>
      </div>
    </main>
  );
}
