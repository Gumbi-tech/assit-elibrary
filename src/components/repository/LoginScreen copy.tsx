'use client';

import React, { useState } from 'react';
import { useAuth } from '@/context/AuthContext';

export type LoginMode = 'member' | 'admin';

interface LoginScreenProps {
  mode?: LoginMode;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ mode = 'member' }) => {
  const { login, users } = useAuth();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);

  const isAdmin = mode === 'admin';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsSubmitting(true);

    try {
      const result = await login(identifier.trim(), password);
      if (!result.ok) {
        setError(
          result.error ||
            (isAdmin
              ? 'Unable to sign in. Verify your administrator credentials.'
              : 'Account not found or inactive. Verify your Student ID or work email and password.')
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSandboxLaunch = async (email: string, userPassword?: string) => {
    setError('');
    setIdentifier(email);
    const pwd = userPassword || 'password123';
    setPassword(pwd);
    setIsSubmitting(true);
    try {
      const result = await login(email, pwd);
      if (!result.ok) {
        setError(result.error || 'Unable to launch sandbox user.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const quickAccessUsers = users.filter((u) =>
    isAdmin ? u.role === 'SYSTEM_ADMIN' : u.role !== 'SYSTEM_ADMIN'
  );

  const idId = isAdmin ? 'admin-identifier' : 'member-identifier';
  const pwId = isAdmin ? 'admin-password' : 'member-password';

  return (
    <div className={`asit-login ${isAdmin ? 'is-admin' : ''}`}>
      <div className="asit-login-stage">
        {/* The logo sits in the recessed circle, on the page itself */}
        <div className="asit-login-visual">
          <div className="asit-bowl" aria-hidden="true" />
          <div className="asit-pit">
            {!logoFailed && (
              <img
                src="/asit-logo.png"
                alt="Advanced School of Information Technology"
                onError={() => setLogoFailed(true)}
              />
            )}
          </div>
        </div>

        {/* The form is open on the page: no box around it */}
        <div className="asit-login-panel">
          <span className="asit-login-kicker">
            {isAdmin ? 'Administration access' : 'Digital Resource Library'}
          </span>

          <h1>{isAdmin ? 'Administrator sign in' : 'Welcome back'}</h1>
          <p className="asit-login-lead">
            {isAdmin
              ? 'Sign in with your authorised administrator account to manage library resources and users.'
              : 'Sign in using your Student ID or institutional email address and password.'}
          </p>

          {error && (
            <p role="alert" className="asit-login-error">
              {error}
            </p>
          )}

          <form onSubmit={handleSubmit} className="asit-login-form">
            <div className="asit-login-field">
              <label htmlFor={idId}>
                {isAdmin ? 'Administrator email or account ID' : 'Student ID or institutional email'}
              </label>
              <input
                id={idId}
                type="text"
                autoComplete="username"
                required
                placeholder={
                  isAdmin ? 'Enter administrator email or ID' : 'e.g. STU-2026-004 or name@college.ac.sz'
                }
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
              />
            </div>

            <div className="asit-login-field">
              <label htmlFor={pwId}>{isAdmin ? 'Administrator password' : 'Password'}</label>
              <input
                id={pwId}
                type="password"
                autoComplete="current-password"
                required
                placeholder={isAdmin ? 'Enter administrator password' : 'Enter your password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            <button type="submit" disabled={isSubmitting} className="asit-login-submit">
              {isSubmitting
                ? 'Signing in...'
                : isAdmin
                ? 'Sign in to administration'
                : 'Sign in to your library'}
            </button>
          </form>

          {quickAccessUsers.length > 0 && (
            <div className="asit-login-sandbox">
              <span className="asit-login-sandbox-title">
                {isAdmin ? 'Sandbox administrator access' : 'Sandbox member access'}
              </span>

              <ul>
                {quickAccessUsers.map((u) => (
                  <li key={u.id}>
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => handleSandboxLaunch(u.email, u.password)}
                    >
                      <span className="asit-login-user">
                        <strong>{u.name}</strong>
                        <span>
                          {u.studentId ? `${u.studentId} · ` : ''}
                          {u.role} {u.department ? `(${u.department.replace('_', ' ')})` : ''}
                        </span>
                      </span>
                      <span className="asit-login-launch">Launch</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      <style jsx>{`
        .asit-login {
          --navy: #0f294a;
          --blue: #2678c8;
          --accent: var(--blue);
          --muted: #718096;

          display: flex;
          align-items: center;
          justify-content: center;
          width: 100%;
          min-height: 100%;
          padding: 48px 24px;
          color: #26364b;
          font-family: Arial, Helvetica, sans-serif;
          -webkit-font-smoothing: antialiased;
        }

        .asit-login.is-admin {
          --accent: var(--navy);
        }

        .asit-login *,
        .asit-login *::before,
        .asit-login *::after {
          box-sizing: border-box;
        }

        .asit-login button,
        .asit-login input {
          font-family: inherit;
        }

        .asit-login button:focus-visible {
          outline: 3px solid var(--blue);
          outline-offset: 3px;
        }

        .asit-login-stage {
          display: grid;
          grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
          align-items: center;
          gap: 80px;
          width: 100%;
          max-width: 1000px;
        }

        /* Left: the logo set into a recessed circle */

        .asit-login-visual {
          position: relative;
          justify-self: center;
          width: min(100%, 420px);
          aspect-ratio: 1 / 1;
        }

        .asit-bowl,
        .asit-pit {
          position: absolute;
          border-radius: 50%;
        }

        .asit-bowl {
          inset: 0;
          background: linear-gradient(145deg, #d3dfec 0%, #e4ecf5 50%, #f5f8fc 100%);
          box-shadow: inset 22px 26px 46px rgba(15, 41, 74, 0.22), inset 5px 6px 12px rgba(15, 41, 74, 0.14),
            inset -16px -18px 34px rgba(255, 255, 255, 1), 0 0 0 1px rgba(255, 255, 255, 0.9),
            -1px -1px 3px rgba(15, 41, 74, 0.08);
        }

        .asit-pit {
          inset: 15.6%;
          display: grid;
          place-items: center;
          background: linear-gradient(145deg, #c4d4e6 0%, #dae6f1 55%, #ebf2f9 100%);
          box-shadow: inset 16px 20px 34px rgba(15, 41, 74, 0.28), inset 4px 5px 9px rgba(15, 41, 74, 0.16),
            inset -12px -14px 26px rgba(255, 255, 255, 0.95), 2px 3px 6px rgba(255, 255, 255, 1),
            -1px -1px 3px rgba(15, 41, 74, 0.1);
        }

        .asit-pit img {
          width: 66%;
          height: 66%;
          object-fit: contain;
          mix-blend-mode: multiply;
        }

        /* Right: the sign-in, open on the page */

        .asit-login-panel {
          width: 100%;
          max-width: 420px;
        }

        .asit-login-kicker {
          display: inline-flex;
          align-items: center;
          gap: 9px;
          margin-bottom: 16px;
          color: var(--accent);
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 0.14em;
          text-transform: uppercase;
        }

        .asit-login-kicker::before {
          content: '';
          width: 22px;
          height: 2px;
          background: #e5b900;
        }

        .asit-login-panel h1 {
          margin: 0;
          color: var(--navy);
          font-size: clamp(32px, 4vw, 44px);
          font-weight: 700;
          letter-spacing: -0.045em;
          line-height: 1.08;
        }

        .asit-login-lead {
          margin: 16px 0 0;
          color: var(--muted);
          font-size: 14px;
          line-height: 1.85;
        }

        .asit-login-error {
          margin: 24px 0 0;
          padding-left: 14px;
          color: #b91c1c;
          border-left: 2px solid #d9473f;
          font-size: 13px;
          line-height: 1.7;
        }

        /* Fields: underline only */

        .asit-login-form {
          display: flex;
          flex-direction: column;
          gap: 26px;
          margin-top: 36px;
        }

        .asit-login-field {
          display: flex;
          flex-direction: column;
          gap: 4px;
        }

        .asit-login-field label {
          color: var(--muted);
          font-size: 11px;
          font-weight: 700;
          letter-spacing: 0.04em;
        }

        .asit-login-field input {
          height: 46px;
          padding: 0;
          color: var(--navy);
          background: transparent;
          border: 0;
          border-bottom: 1.5px solid #c5d1df;
          border-radius: 0;
          outline: 0;
          font-size: 15px;
          transition: border-color 0.18s ease, box-shadow 0.18s ease;
        }

        .asit-login-field input::placeholder {
          color: #9aa6b6;
        }

        .asit-login-field input:hover {
          border-bottom-color: #9fb2c8;
        }

        .asit-login-field input:focus {
          border-bottom-color: var(--accent);
          box-shadow: 0 1.5px 0 var(--accent);
        }

        .asit-login-submit {
          align-self: flex-start;
          min-width: 230px;
          height: 50px;
          margin-top: 6px;
          padding: 0 30px;
          color: #ffffff;
          background: var(--accent);
          border: 1px solid var(--accent);
          border-radius: 4px;
          box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.2), 0 6px 16px rgba(15, 41, 74, 0.2);
          font-size: 14px;
          font-weight: 700;
          cursor: pointer;
          transition: transform 0.18s ease, box-shadow 0.18s ease, filter 0.18s ease;
        }

        .asit-login-submit:hover:not(:disabled) {
          transform: translateY(-1px);
          filter: brightness(0.92);
          box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.2), 0 10px 22px rgba(15, 41, 74, 0.26);
        }

        .asit-login-submit:disabled {
          cursor: not-allowed;
          opacity: 0.7;
        }

        /* Sandbox: a plain ruled list */

        .asit-login-sandbox {
          margin-top: 44px;
        }

        .asit-login-sandbox-title {
          display: block;
          margin-bottom: 4px;
          color: var(--muted);
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 0.1em;
          text-transform: uppercase;
        }

        .asit-login-sandbox ul {
          margin: 0;
          padding: 0;
          list-style: none;
        }

        .asit-login-sandbox li {
          border-bottom: 1px solid rgba(15, 41, 74, 0.1);
        }

        .asit-login-sandbox button {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 14px;
          width: 100%;
          padding: 13px 0;
          text-align: left;
          background: transparent;
          border: 0;
          cursor: pointer;
        }

        .asit-login-sandbox button:disabled {
          cursor: not-allowed;
          opacity: 0.6;
        }

        .asit-login-user {
          display: flex;
          flex-direction: column;
          min-width: 0;
        }

        .asit-login-user strong {
          color: var(--navy);
          font-size: 13px;
        }

        .asit-login-user span {
          margin-top: 2px;
          color: var(--muted);
          font-size: 11px;
          overflow-wrap: anywhere;
        }

        .asit-login-launch {
          flex-shrink: 0;
          color: var(--blue);
          font-size: 12px;
          font-weight: 700;
          border-bottom: 1px solid currentColor;
        }

        .asit-login-sandbox button:hover:not(:disabled) .asit-login-user strong {
          color: var(--blue);
        }

        @media (max-width: 860px) {
          .asit-login {
            padding: 32px 20px;
          }

          .asit-login-stage {
            grid-template-columns: 1fr;
            gap: 40px;
          }

          .asit-login-visual {
            width: min(100%, 260px);
          }

          .asit-login-panel {
            max-width: 440px;
            margin: 0 auto;
          }
        }

        @media (max-width: 480px) {
          .asit-login-submit {
            width: 100%;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .asit-login * {
            transition: none !important;
          }
        }
      `}</style>
    </div>
  );
};