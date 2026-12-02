'use client';

import React, { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';

export const ForceChangePasswordModal: React.FC = () => {
  const { currentUser, changePassword, logout } = useAuth();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);

  useEffect(() => {
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setError('');
    setNotice('');
    setIsSubmitting(false);
  }, [currentUser?.id, currentUser?.mustChangePassword]);

  if (!currentUser || !currentUser.mustChangePassword) {
    return null;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    setError('');
    setNotice('');

    if (!currentPassword.trim()) {
      setError('Enter your temporary or current password.');
      return;
    }

    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters long.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }

    if (newPassword === currentPassword) {
      setError('New password must be different from your temporary password.');
      return;
    }

    setIsSubmitting(true);
    try {
      await changePassword(currentPassword, newPassword, confirmPassword);
      setNotice('Password updated. Opening your library workspace...');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to update password. Verify your temporary password and try again.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="asit-force-pwd-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="force-pwd-heading"
    >
      <div className="asit-login">
        <div className="asit-login-stage">
          {/* Left: Recessed ASIT emblem matching LoginScreen */}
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

          {/* Right: Underline-styled password update form */}
          <div className="asit-login-panel">
            <span className="asit-login-kicker">Password renewal required</span>

            <h1 id="force-pwd-heading">Set a new password</h1>

            <p className="asit-login-lead">
              Signed in as <strong>{currentUser.name}</strong> (
              {currentUser.email || currentUser.studentId}). Update your temporary
              password (minimum 8 characters) before accessing the digital library.
            </p>

            {error && (
              <p role="alert" className="asit-login-error">
                {error}
              </p>
            )}

            {notice && (
              <p role="status" className="asit-login-notice">
                {notice}
              </p>
            )}

            <form onSubmit={handleSubmit} className="asit-login-form">
              <div className="asit-login-field">
                <label htmlFor="force-current-password">
                  Temporary or current password *
                </label>
                <input
                  id="force-current-password"
                  type="password"
                  autoComplete="current-password"
                  required
                  autoFocus
                  placeholder="Enter temporary password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  disabled={isSubmitting}
                />
              </div>

              <div className="asit-login-field">
                <label htmlFor="force-new-password">New password *</label>
                <input
                  id="force-new-password"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  placeholder="Minimum 8 characters"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  disabled={isSubmitting}
                />
              </div>

              <div className="asit-login-field">
                <label htmlFor="force-confirm-password">
                  Confirm new password *
                </label>
                <input
                  id="force-confirm-password"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  placeholder="Re-enter new password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  disabled={isSubmitting}
                />
              </div>

              <div className="asit-login-actions-stack">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="asit-login-submit"
                >
                  {isSubmitting
                    ? 'Updating password...'
                    : 'Set new password & continue'}
                </button>

                <button
                  type="button"
                  className="asit-login-forgot-btn"
                  disabled={isSubmitting}
                  onClick={() => void logout()}
                >
                  Sign out and switch account
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>

      <style jsx>{`
        .asit-force-pwd-overlay {
          position: fixed;
          inset: 0;
          z-index: 9999;
          overflow-y: auto;
          background: linear-gradient(180deg, #f3f6fa 0%, #e9eff6 100%);
        }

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
          box-shadow: inset 22px 26px 46px rgba(15, 41, 74, 0.22),
            inset 5px 6px 12px rgba(15, 41, 74, 0.14),
            inset -16px -18px 34px rgba(255, 255, 255, 1),
            0 0 0 1px rgba(255, 255, 255, 0.9),
            -1px -1px 3px rgba(15, 41, 74, 0.08);
        }

        .asit-pit {
          inset: 15.6%;
          display: grid;
          place-items: center;
          background: linear-gradient(145deg, #c4d4e6 0%, #dae6f1 55%, #ebf2f9 100%);
          box-shadow: inset 16px 20px 34px rgba(15, 41, 74, 0.28),
            inset 4px 5px 9px rgba(15, 41, 74, 0.16),
            inset -12px -14px 26px rgba(255, 255, 255, 0.95),
            2px 3px 6px rgba(255, 255, 255, 1),
            -1px -1px 3px rgba(15, 41, 74, 0.1);
        }

        .asit-pit img {
          width: 66%;
          height: 66%;
          object-fit: contain;
          mix-blend-mode: multiply;
        }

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

        .asit-login-lead strong {
          color: var(--navy);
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

        .asit-login-form {
          display: flex;
          flex-direction: column;
          gap: 24px;
          margin-top: 32px;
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
          box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.2),
            0 6px 16px rgba(15, 41, 74, 0.2);
          font-size: 14px;
          font-weight: 700;
          cursor: pointer;
          transition: transform 0.18s ease, box-shadow 0.18s ease, filter 0.18s ease;
        }

        .asit-login-submit:hover:not(:disabled) {
          transform: translateY(-1px);
          filter: brightness(0.92);
          box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.2),
            0 10px 22px rgba(15, 41, 74, 0.26);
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
          font-size: 13px;
          font-weight: 700;
          cursor: pointer;
          transition: color 0.18s ease;
        }

        .asit-login-forgot-btn:hover:not(:disabled) {
          color: var(--navy);
        }

        .asit-login-forgot-btn:disabled {
          opacity: 0.6;
          cursor: not-allowed;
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