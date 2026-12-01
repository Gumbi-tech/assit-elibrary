'use client';

import React, { useState } from 'react';
import { useAuth } from '@/context/AuthContext';

export type LoginMode = 'member' | 'admin';

interface LoginScreenProps {
  mode?: LoginMode;
}

type ScreenMode = 'login' | 'forgot';
type RecoveryStep = 'verify' | 'reset' | 'done';

const USERS_STORAGE_KEY = 'elibrary_users';
const CURRENT_USER_STORAGE_KEY = 'elibrary_current_user';

export const LoginScreen: React.FC<LoginScreenProps> = ({ mode = 'member' }) => {
  const { login, users, refreshUsers } = useAuth();

  // Sign-in state
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);

  // Forgot-password state
  const [screenMode, setScreenMode] = useState<ScreenMode>('login');
  const [recoveryStep, setRecoveryStep] = useState<RecoveryStep>('verify');
  const [recoveryEmail, setRecoveryEmail] = useState('');
  const [recoveryStudentId, setRecoveryStudentId] = useState('');
  const [recoveryPhone, setRecoveryPhone] = useState('');
  const [recoveryProgram, setRecoveryProgram] = useState('');
  const [recoveryYear, setRecoveryYear] = useState('');
  const [recoveryDept, setRecoveryDept] = useState('');
  const [verifiedLabel, setVerifiedLabel] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [recoveryError, setRecoveryError] = useState('');
  const [recoverySuccess, setRecoverySuccess] = useState('');
  const [isRecovering, setIsRecovering] = useState(false);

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

  const openForgotPassword = () => {
    setError('');
    setRecoveryError('');
    setRecoverySuccess('');
    setRecoveryStep('verify');
    setVerifiedLabel('');
    setRecoveryEmail(identifier.includes('@') ? identifier.trim() : '');
    setRecoveryStudentId(!identifier.includes('@') ? identifier.trim() : '');
    setRecoveryPhone('');
    setRecoveryProgram('');
    setRecoveryYear('');
    setRecoveryDept('');
    setNewPassword('');
    setConfirmPassword('');
    setScreenMode('forgot');
  };

  const returnToLogin = (prefillEmail?: string) => {
    setScreenMode('login');
    setRecoveryError('');
    setRecoverySuccess('');
    setRecoveryStep('verify');
    setVerifiedLabel('');
    setNewPassword('');
    setConfirmPassword('');
    if (prefillEmail) {
      setIdentifier(prefillEmail);
      setPassword('');
    }
  };

  const buildVerificationPayload = () => ({
    email: recoveryEmail.trim().toLowerCase(),
    studentId: recoveryStudentId.trim() || undefined,
    phone: recoveryPhone.trim() || undefined,
    program: recoveryProgram.trim() || undefined,
    yearOfStudy:
      recoveryYear.trim() !== '' && !Number.isNaN(Number(recoveryYear.trim()))
        ? Number(recoveryYear.trim())
        : undefined,
    department: recoveryDept.trim() || undefined,
  });

  const handleVerifyAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setRecoveryError('');
    setRecoverySuccess('');

    const payload = buildVerificationPayload();
    if (!payload.email) {
      setRecoveryError('Registered email address is required.');
      return;
    }

    const checksCount = [
      payload.studentId,
      payload.phone,
      payload.program,
      payload.yearOfStudy,
      payload.department,
    ].filter((v) => v !== undefined).length;

    if (checksCount < 2) {
      setRecoveryError(
        'Provide at least two account details you know (Student/Staff ID, phone number, program, year of study, or department).'
      );
      return;
    }

    setIsRecovering(true);
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setRecoveryError(data?.error || 'Could not verify your account details.');
        return;
      }

      const accountName = data?.account?.fullName || payload.email;
      const accountEmail = data?.account?.email || payload.email;
      setVerifiedLabel(`${accountName} (${accountEmail})`);
      setRecoveryStep('reset');
    } catch {
      setRecoveryError('Unable to reach password recovery service.');
    } finally {
      setIsRecovering(false);
    }
  };

  const handleRenewPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setRecoveryError('');
    setRecoverySuccess('');

    if (newPassword.length < 8) {
      setRecoveryError('New password must be at least 8 characters long.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setRecoveryError('New password and confirmation do not match.');
      return;
    }

    const payload = {
      ...buildVerificationPayload(),
      newPassword,
      confirmPassword,
    };

    setIsRecovering(true);
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        setRecoveryError(data?.error || 'Failed to renew password.');
        return;
      }

      try {
        const targetEmail = (data?.user?.email || payload.email).toLowerCase();
        const rawUsers = localStorage.getItem(USERS_STORAGE_KEY);
        if (rawUsers) {
          const parsed = JSON.parse(rawUsers);
          if (Array.isArray(parsed)) {
            const updated = parsed.map((u) =>
              String(u?.email || '').toLowerCase() === targetEmail
                ? { ...u, password: newPassword, mustChangePassword: false }
                : u
            );
            localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(updated));
          }
        }

        const rawCurrent = localStorage.getItem(CURRENT_USER_STORAGE_KEY);
        if (rawCurrent) {
          const current = JSON.parse(rawCurrent);
          if (String(current?.email || '').toLowerCase() === targetEmail) {
            localStorage.setItem(
              CURRENT_USER_STORAGE_KEY,
              JSON.stringify({ ...current, password: newPassword, mustChangePassword: false })
            );
          }
        }
      } catch {
        // Ignore storage errors
      }

      await refreshUsers();
      setRecoverySuccess(
        data?.message || 'Password renewed successfully. You can now sign in.'
      );
      setRecoveryStep('done');
    } catch {
      setRecoveryError('Unable to complete password renewal.');
    } finally {
      setIsRecovering(false);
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

        {/* Right panel: Sign in OR Forgot Password */}
        <div className="asit-login-panel">
          {screenMode === 'login' ? (
            <>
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

                <div className="asit-login-actions-stack">
                  <button type="submit" disabled={isSubmitting} className="asit-login-submit">
                    {isSubmitting
                      ? 'Signing in...'
                      : isAdmin
                      ? 'Sign in to administration'
                      : 'Sign in to your library'}
                  </button>

                  <button
                    type="button"
                    className="asit-login-forgot-btn"
                    onClick={openForgotPassword}
                  >
                    Forgot password?
                  </button>
                </div>
              </form>

           
            </>
          ) : (
            <>
              <span className="asit-login-kicker">Forgot password &amp; renewal</span>

              <h1>
                {recoveryStep === 'verify'
                  ? 'Verify account details'
                  : recoveryStep === 'reset'
                  ? 'Set a new password'
                  : 'Password renewed'}
              </h1>

              <p className="asit-login-lead">
                {recoveryStep === 'verify'
                  ? 'Enter your email address plus at least two account details you know so we confirm you are updating the right account.'
                  : recoveryStep === 'reset'
                  ? `Verified ${verifiedLabel}. Enter and confirm your new password below.`
                  : 'Your password has been updated in the account directory.'}
              </p>

              {recoveryError && (
                <p role="alert" className="asit-login-error">
                  {recoveryError}
                </p>
              )}

              {recoverySuccess && (
                <p role="status" className="asit-login-notice">
                  {recoverySuccess}
                </p>
              )}

              {recoveryStep === 'verify' && (
                <form onSubmit={handleVerifyAccount} className="asit-login-form">
                  <div className="asit-login-field">
                    <label htmlFor="fp-email">Registered email address *</label>
                    <input
                      id="fp-email"
                      type="email"
                      required
                      placeholder="name@college.ac.sz"
                      value={recoveryEmail}
                      onChange={(e) => setRecoveryEmail(e.target.value)}
                    />
                  </div>

                  <div className="asit-login-two-col">
                    <div className="asit-login-field">
                      <label htmlFor="fp-student-id">Student / Staff ID</label>
                      <input
                        id="fp-student-id"
                        type="text"
                        placeholder="e.g. STU-2026-004"
                        value={recoveryStudentId}
                        onChange={(e) => setRecoveryStudentId(e.target.value)}
                      />
                    </div>

                    <div className="asit-login-field">
                      <label htmlFor="fp-phone">Phone number</label>
                      <input
                        id="fp-phone"
                        type="tel"
                        placeholder="e.g. +268 7600 0000"
                        value={recoveryPhone}
                        onChange={(e) => setRecoveryPhone(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="asit-login-two-col">
                    <div className="asit-login-field">
                      <label htmlFor="fp-program">Program</label>
                      <input
                        id="fp-program"
                        type="text"
                        placeholder="e.g. Diploma in ICT"
                        value={recoveryProgram}
                        onChange={(e) => setRecoveryProgram(e.target.value)}
                      />
                    </div>

                    <div className="asit-login-field">
                      <label htmlFor="fp-year">Year of study</label>
                      <input
                        id="fp-year"
                        type="number"
                        min={1}
                        max={8}
                        placeholder="e.g. 2"
                        value={recoveryYear}
                        onChange={(e) => setRecoveryYear(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="asit-login-field">
                    <label htmlFor="fp-dept">Department</label>
                    <input
                      id="fp-dept"
                      type="text"
                      placeholder="e.g. SOFTWARE_ENGINEERING"
                      value={recoveryDept}
                      onChange={(e) => setRecoveryDept(e.target.value)}
                    />
                  </div>

                  <div className="asit-login-actions-stack">
                    <button
                      type="submit"
                      disabled={isRecovering}
                      className="asit-login-submit"
                    >
                      {isRecovering ? 'Verifying...' : 'Verify account'}
                    </button>

                    <button
                      type="button"
                      className="asit-login-forgot-btn"
                      onClick={() => returnToLogin()}
                    >
                      Back to sign in
                    </button>
                  </div>
                </form>
              )}

              {recoveryStep === 'reset' && (
                <form onSubmit={handleRenewPassword} className="asit-login-form">
                  <div className="asit-login-field">
                    <label htmlFor="fp-new-password">New password *</label>
                    <input
                      id="fp-new-password"
                      type="password"
                      autoComplete="new-password"
                      required
                      placeholder="Minimum 8 characters"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                    />
                  </div>

                  <div className="asit-login-field">
                    <label htmlFor="fp-confirm-password">Confirm new password *</label>
                    <input
                      id="fp-confirm-password"
                      type="password"
                      autoComplete="new-password"
                      required
                      placeholder="Re-enter new password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                    />
                  </div>

                  <div className="asit-login-actions-stack">
                    <button
                      type="submit"
                      disabled={isRecovering}
                      className="asit-login-submit"
                    >
                      {isRecovering ? 'Renewing...' : 'Renew password'}
                    </button>

                    <button
                      type="button"
                      className="asit-login-forgot-btn"
                      onClick={() => {
                        setRecoveryStep('verify');
                        setRecoveryError('');
                      }}
                    >
                      Edit details
                    </button>
                  </div>
                </form>
              )}

              {recoveryStep === 'done' && (
                <div className="asit-login-form">
                  <div className="asit-login-actions-stack">
                    <button
                      type="button"
                      className="asit-login-submit"
                      onClick={() => returnToLogin(recoveryEmail.trim())}
                    >
                      Sign in with new password
                    </button>
                  </div>
                </div>
              )}
            </>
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

        .asit-login-notice {
          margin: 24px 0 0;
          padding-left: 14px;
          color: var(--navy);
          border-left: 2px solid var(--blue);
          font-size: 13px;
          line-height: 1.7;
        }

        /* Fields: underline only */

        .asit-login-form {
          display: flex;
          flex-direction: column;
          gap: 24px;
          margin-top: 32px;
        }

        .asit-login-two-col {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 20px;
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
          height: 44px;
          padding: 0;
          color: var(--navy);
          background: transparent;
          border: 0;
          border-bottom: 1.5px solid #c5d1df;
          border-radius: 0;
          outline: 0;
          font-size: 14px;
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

        .asit-login-actions-stack {
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          gap: 14px;
          margin-top: 6px;
        }

        .asit-login-submit {
          min-width: 230px;
          height: 50px;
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

        .asit-login-forgot-btn {
          padding: 0;
          color: var(--blue);
          background: transparent;
          border: 0;
          text-decoration: none;
          font-size: 13px;
          font-weight: 700;
          cursor: pointer;
          transition: color 0.18s ease;
        }

        .asit-login-forgot-btn:hover {
          color: var(--navy);
          text-decoration: none;
        }

        /* Sandbox: a plain ruled list */

        .asit-login-sandbox {
          margin-top: 40px;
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

        @media (max-width: 540px) {
          .asit-login-two-col {
            grid-template-columns: 1fr;
          }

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