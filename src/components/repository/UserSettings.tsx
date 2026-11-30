'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import {
  User,
  Lock,
  ShieldCheck,
  AlertCircle,
  Eye,
  EyeOff,
  Save,
  KeyRound,
  ArrowLeft,
  X,
  BadgeInfo,
  BookOpen,
} from 'lucide-react';
import PortalHeader from './PortalHeader';

type Props = {
  onBack?: () => void;
  onLogout?: () => void;
};

export const UserSettings: React.FC<Props> = ({ onBack, onLogout }) => {
  const { currentUser, logout, updateProfile, changePassword } = useAuth() as any;

  // Profile Form State
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [studentOrStaffId, setStudentOrStaffId] = useState('');
  const [bio, setBio] = useState('');

  // Password Modal State
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);

  // Feedback Banners
  const [profileStatus, setProfileStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [passwordStatus, setPasswordStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);

  useEffect(() => {
    if (currentUser) {
      setFullName(currentUser.name || currentUser.fullName || '');
      setEmail(currentUser.email || '');
      setPhone(currentUser.phone || '');
      setStudentOrStaffId(currentUser.studentId || currentUser.staffId || currentUser.id || '');
      setBio(currentUser.bio || '');
    }
  }, [currentUser]);

  const formatDeptName = (dept?: string) => {
    if (!dept) return 'Unassigned';
    return dept
      .split('_')
      .map((w) => w.charAt(0) + w.slice(1).toLowerCase())
      .join(' ');
  };

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileStatus(null);

    if (!fullName.trim()) {
      setProfileStatus({ type: 'error', text: 'Full name is required.' });
      return;
    }

    setIsSavingProfile(true);
    try {
      if (typeof updateProfile === 'function') {
        await updateProfile({
          name: fullName.trim(),
          phone: phone.trim(),
          bio: bio.trim(),
        });
      }
      setProfileStatus({ type: 'success', text: 'Profile details updated successfully.' });
      setTimeout(() => setProfileStatus(null), 4000);
    } catch (err: any) {
      setProfileStatus({
        type: 'error',
        text: err?.message || 'Failed to update profile details.',
      });
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordStatus(null);

    if (!currentPassword || !newPassword || !confirmPassword) {
      setPasswordStatus({ type: 'error', text: 'Please fill in all password fields.' });
      return;
    }

    if (newPassword.length < 8) {
      setPasswordStatus({
        type: 'error',
        text: 'New password must be at least 8 characters long.',
      });
      return;
    }

    if (newPassword === currentPassword) {
      setPasswordStatus({
        type: 'error',
        text: 'New password must be different from your current password.',
      });
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordStatus({
        type: 'error',
        text: 'New password and confirmation do not match.',
      });
      return;
    }

    setIsUpdatingPassword(true);
    try {
      if (typeof changePassword === 'function') {
        await changePassword(currentPassword, newPassword);
      }
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordStatus({
        type: 'success',
        text: 'Your password has been changed successfully.',
      });

      setTimeout(() => {
        setPasswordStatus(null);
        setIsPasswordModalOpen(false);
      }, 2000);
    } catch (err: any) {
      setPasswordStatus({
        type: 'error',
        text: err?.message || 'Current password is incorrect or update failed.',
      });
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  return (
    <div className="repo-page asit-settings-page">
      <PortalHeader
        appName="Digital Resource Library"
        workspaceName={`Account Settings · ${formatDeptName(currentUser?.department)}`}
        version="v1.0"
        systemStatus="Online"
        onLogout={onLogout || logout}
      />

      <main className="asit-settings-main">
        <div className="asit-settings-container">
          {/* Page Header */}
          <header className="asit-settings-head">
            <div>
              <span className="asit-settings-kicker">User Account &amp; Identity Management</span>
              <h1>My Profile Details</h1>
              <p>
                Review your institutional role and locked ID, update your contact details, or change your password.
              </p>
            </div>

            {onBack && (
              <button
                type="button"
                className="asit-settings-back"
                onClick={onBack}
              >
                <ArrowLeft size={14} />
                <span>Back to Library</span>
              </button>
            )}
          </header>

          {/* Main Profile Card */}
          <section className="asit-settings-card" aria-label="Account profile information">
            <div className="asit-settings-card-top">
              <div className="asit-settings-card-title">
                <User size={16} aria-hidden="true" />
                <span>Account Profile Information</span>
              </div>
              <span className="asit-settings-role-pill">
                {currentUser?.role || 'STUDENT'}
              </span>
            </div>

            <form onSubmit={handleProfileSubmit} className="asit-settings-form">
              {profileStatus && (
                <div
                  role="status"
                  className={`asit-settings-banner ${
                    profileStatus.type === 'success' ? 'is-success' : 'is-error'
                  }`}
                >
                  {profileStatus.type === 'success' ? (
                    <ShieldCheck size={15} />
                  ) : (
                    <AlertCircle size={15} />
                  )}
                  <span>{profileStatus.text}</span>
                </div>
              )}

              {/* System Summary Grid */}
              <div className="asit-settings-meta-grid">
                <div className="asit-settings-meta-item">
                  <BookOpen size={16} aria-hidden="true" />
                  <div>
                    <span>DEPARTMENT</span>
                    <strong>{formatDeptName(currentUser?.department)}</strong>
                  </div>
                </div>
                <div className="asit-settings-meta-item">
                  <BadgeInfo size={16} aria-hidden="true" />
                  <div>
                    <span>ACCOUNT STATUS</span>
                    <strong className={currentUser?.isActive ? 'is-active' : 'is-inactive'}>
                      {currentUser?.isActive ? 'Active & Verified' : 'Inactive'}
                    </strong>
                  </div>
                </div>
              </div>

              {/* Full Name */}
              <label className="asit-settings-field">
                <span>Full Name *</span>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Enter your full name"
                  required
                />
              </label>

              {/* Locked Email & Locked Student/Staff ID */}
              <div className="asit-settings-two-col">
                <label className="asit-settings-field">
                  <span>Institutional Email (Locked)</span>
                  <input
                    type="email"
                    value={email}
                    disabled
                    readOnly
                    aria-readonly="true"
                    title="Email address is managed by system administration"
                    className="is-locked"
                  />
                </label>

                <label className="asit-settings-field">
                  <span>Student / Staff ID (Locked)</span>
                  <input
                    type="text"
                    value={studentOrStaffId}
                    disabled
                    readOnly
                    aria-readonly="true"
                    title="Student or Staff ID is locked and managed by system administration"
                    placeholder="Not assigned"
                    className="is-locked"
                  />
                </label>
              </div>

              <p className="asit-settings-lock-note">
                Your Student / Staff ID and institutional email are locked to preserve academic records. Contact the library or IT helpdesk if a correction is needed.
              </p>

              {/* Phone */}
              <label className="asit-settings-field">
                <span>Phone Number</span>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="e.g. +268 7600 0000"
                />
              </label>

              {/* Bio */}
              <label className="asit-settings-field">
                <span>Short Bio / Academic Focus</span>
                <textarea
                  rows={3}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Optional notes about your study group or research interests..."
                />
              </label>

              {/* Footer Actions */}
              <div className="asit-settings-actions">
                <button
                  type="button"
                  className="asit-btn-secondary"
                  onClick={() => {
                    setPasswordStatus(null);
                    setCurrentPassword('');
                    setNewPassword('');
                    setConfirmPassword('');
                    setIsPasswordModalOpen(true);
                  }}
                >
                  <KeyRound size={14} />
                  <span>Change Password...</span>
                </button>

                <button
                  type="submit"
                  className="asit-btn-primary"
                  disabled={isSavingProfile}
                >
                  <Save size={14} />
                  <span>{isSavingProfile ? 'Saving Changes...' : 'Save Profile Details'}</span>
                </button>
              </div>
            </form>
          </section>
        </div>
      </main>

      {/* ON-DEMAND CHANGE PASSWORD MODAL */}
      {isPasswordModalOpen && (
        <div
          className="asit-pw-backdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setIsPasswordModalOpen(false);
          }}
        >
          <div className="asit-pw-modal" role="dialog" aria-modal="true" aria-labelledby="asit-pw-title">
            <div className="asit-pw-header">
              <div id="asit-pw-title" className="asit-pw-title">
                <Lock size={15} />
                <span>Change Account Password</span>
              </div>
              <button
                type="button"
                onClick={() => setIsPasswordModalOpen(false)}
                className="asit-pw-close"
                aria-label="Close modal"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handlePasswordSubmit} className="asit-pw-form">
              {passwordStatus && (
                <div
                  role="status"
                  className={`asit-settings-banner ${
                    passwordStatus.type === 'success' ? 'is-success' : 'is-error'
                  }`}
                >
                  {passwordStatus.type === 'success' ? (
                    <ShieldCheck size={15} />
                  ) : (
                    <AlertCircle size={15} />
                  )}
                  <span>{passwordStatus.text}</span>
                </div>
              )}

              <label className="asit-settings-field">
                <span>Current Password *</span>
                <div className="asit-pw-input-wrap">
                  <input
                    type={showCurrentPw ? 'text' : 'password'}
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Enter existing password"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrentPw(!showCurrentPw)}
                    className="asit-pw-eye"
                    aria-label={showCurrentPw ? 'Hide current password' : 'Show current password'}
                  >
                    {showCurrentPw ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                </div>
              </label>

              <label className="asit-settings-field">
                <span>New Password *</span>
                <div className="asit-pw-input-wrap">
                  <input
                    type={showNewPw ? 'text' : 'password'}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPw(!showNewPw)}
                    className="asit-pw-eye"
                    aria-label={showNewPw ? 'Hide new password' : 'Show new password'}
                  >
                    {showNewPw ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                </div>
              </label>

              <label className="asit-settings-field">
                <span>Confirm New Password *</span>
                <div className="asit-pw-input-wrap">
                  <input
                    type={showConfirmPw ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter new password"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPw(!showConfirmPw)}
                    className="asit-pw-eye"
                    aria-label={showConfirmPw ? 'Hide confirm password' : 'Show confirm password'}
                  >
                    {showConfirmPw ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                </div>
              </label>

              <div className="asit-pw-hint">
                Password must be at least 8 characters and differ from your current password.
              </div>

              <div className="asit-pw-footer">
                <button
                  type="button"
                  className="asit-btn-secondary"
                  onClick={() => setIsPasswordModalOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="asit-btn-primary"
                  disabled={isUpdatingPassword}
                >
                  {isUpdatingPassword ? 'Updating...' : 'Confirm Password Change'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <style jsx>{`
        .asit-settings-page.repo-page {
          --navy: #0f294a;
          --blue: #2678c8;
          --blue-soft: #eaf3fc;
          --text: #26364b;
          --muted: #718096;
          --line: #e1e9f2;
          --raised: linear-gradient(145deg, #ffffff 0%, #eef3f9 100%);
          --raised-shadow: 8px 10px 24px rgba(15, 41, 74, 0.08), -6px -6px 16px rgba(255, 255, 255, 0.95);
          --recess-shadow: inset 3px 4px 9px rgba(15, 41, 74, 0.09), inset -2px -2px 6px rgba(255, 255, 255, 0.9);

          min-height: 100vh;
          color: var(--text);
          background: linear-gradient(180deg, #f7f9fc 0%, #f0f5fa 100%);
          font-family: Arial, Helvetica, sans-serif;
          -webkit-font-smoothing: antialiased;
        }

        .asit-settings-page *,
        .asit-settings-page *::before,
        .asit-settings-page *::after {
          box-sizing: border-box;
        }

        .asit-settings-page button,
        .asit-settings-page input,
        .asit-settings-page textarea {
          font-family: inherit;
        }

        .asit-settings-page button:focus-visible,
        .asit-settings-page input:focus-visible,
        .asit-settings-page textarea:focus-visible {
          outline: 3px solid var(--blue);
          outline-offset: 2px;
        }

        .asit-settings-main {
          width: min(1240px, calc(100% - 48px));
          margin: 0 auto;
          padding: 40px 0 72px;
        }

        .asit-settings-container {
          max-width: 820px;
          margin: 0 auto;
        }

        .asit-settings-head {
          display: flex;
          align-items: flex-end;
          justify-content: space-between;
          gap: 20px;
          margin-bottom: 24px;
        }

        .asit-settings-kicker {
          display: inline-flex;
          align-items: center;
          gap: 9px;
          margin-bottom: 10px;
          color: var(--blue);
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 0.14em;
          text-transform: uppercase;
        }

        .asit-settings-kicker::before {
          content: '';
          width: 22px;
          height: 2px;
          background: #e5b900;
        }

        .asit-settings-head h1 {
          margin: 0;
          color: var(--navy);
          font-size: clamp(26px, 3vw, 36px);
          font-weight: 700;
          letter-spacing: -0.04em;
          line-height: 1.15;
        }

        .asit-settings-head p {
          margin: 10px 0 0;
          color: var(--muted);
          font-size: 13px;
          line-height: 1.75;
        }

        .asit-settings-back {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          height: 38px;
          padding: 0 14px;
          flex-shrink: 0;
          color: var(--navy);
          background: var(--raised);
          border: 1px solid #ffffff;
          border-radius: 10px;
          box-shadow: 4px 5px 12px rgba(15, 41, 74, 0.09), -3px -3px 8px rgba(255, 255, 255, 0.95);
          font-size: 12px;
          font-weight: 700;
          cursor: pointer;
          transition: transform 0.16s ease, color 0.16s ease;
        }

        .asit-settings-back:hover {
          color: var(--blue);
          transform: translateY(-1px);
        }

        .asit-settings-card {
          background: var(--raised);
          border: 1px solid #ffffff;
          border-radius: 16px;
          box-shadow: var(--raised-shadow);
          overflow: hidden;
        }

        .asit-settings-card-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          padding: 16px 22px;
          background: #f3f7fb;
          border-bottom: 1px solid var(--line);
        }

        .asit-settings-card-title {
          display: inline-flex;
          align-items: center;
          gap: 9px;
          color: var(--navy);
          font-size: 12px;
          font-weight: 700;
          letter-spacing: 0.06em;
          text-transform: uppercase;
        }

        .asit-settings-card-title svg {
          color: var(--blue);
        }

        .asit-settings-role-pill {
          padding: 4px 12px;
          color: var(--navy);
          background: #ffffff;
          border: 1px solid #d4e0ec;
          border-radius: 999px;
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 0.08em;
          text-transform: uppercase;
        }

        .asit-settings-form {
          padding: 22px;
          display: flex;
          flex-direction: column;
          gap: 16px;
        }

        .asit-settings-banner {
          display: flex;
          align-items: center;
          gap: 9px;
          padding: 11px 14px;
          border-radius: 10px;
          font-size: 12px;
          font-weight: 600;
        }

        .asit-settings-banner.is-success {
          color: #0f294a;
          background: var(--blue-soft);
          border: 1px solid #c9ddf2;
        }

        .asit-settings-banner.is-success svg {
          color: var(--blue);
          flex-shrink: 0;
        }

        .asit-settings-banner.is-error {
          color: #991b1b;
          background: #fef2f2;
          border: 1px solid #fecaca;
        }

        .asit-settings-banner.is-error svg {
          color: #dc2626;
          flex-shrink: 0;
        }

        .asit-settings-meta-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
          gap: 12px;
          padding: 14px;
          background: #edf2f8;
          border: 1px solid var(--line);
          border-radius: 12px;
          box-shadow: var(--recess-shadow);
        }

        .asit-settings-meta-item {
          display: flex;
          align-items: center;
          gap: 10px;
        }

        .asit-settings-meta-item svg {
          color: var(--blue);
          flex-shrink: 0;
        }

        .asit-settings-meta-item span {
          display: block;
          color: var(--muted);
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 0.06em;
        }

        .asit-settings-meta-item strong {
          display: block;
          margin-top: 2px;
          color: var(--navy);
          font-size: 12px;
        }

        .asit-settings-meta-item strong.is-active {
          color: #059669;
        }

        .asit-settings-meta-item strong.is-inactive {
          color: #dc2626;
        }

        .asit-settings-two-col {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 14px;
        }

        .asit-settings-field {
          display: flex;
          flex-direction: column;
          gap: 6px;
        }

        .asit-settings-field > span {
          color: var(--navy);
          font-size: 12px;
          font-weight: 700;
        }

        .asit-settings-field input,
        .asit-settings-field textarea {
          width: 100%;
          padding: 10px 12px;
          color: var(--navy);
          background: #ffffff;
          border: 1px solid #cbd5e1;
          border-radius: 10px;
          font-size: 13px;
          transition: border-color 0.16s ease, box-shadow 0.16s ease;
        }

        .asit-settings-field input:focus,
        .asit-settings-field textarea:focus {
          outline: none;
          border-color: var(--blue);
          box-shadow: 0 0 0 3px rgba(38, 120, 200, 0.16);
        }

        .asit-settings-field input.is-locked {
          background: #edf2f8;
          color: #64748b;
          border-color: #dce5ef;
          box-shadow: var(--recess-shadow);
          cursor: not-allowed;
        }

        .asit-settings-field textarea {
          resize: vertical;
          min-height: 76px;
          line-height: 1.6;
        }

        .asit-settings-lock-note {
          margin: -4px 0 0;
          color: var(--muted);
          font-size: 11px;
          line-height: 1.6;
        }

        .asit-settings-actions {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          margin-top: 6px;
          padding-top: 16px;
          border-top: 1px solid var(--line);
        }

        .asit-btn-secondary,
        .asit-btn-primary {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 7px;
          height: 38px;
          padding: 0 16px;
          border-radius: 9px;
          font-size: 12px;
          font-weight: 700;
          cursor: pointer;
          transition: transform 0.16s ease, background-color 0.16s ease, border-color 0.16s ease;
        }

        .asit-btn-secondary {
          color: var(--navy);
          background: #ffffff;
          border: 1px solid #cbd5e1;
          box-shadow: 3px 4px 10px rgba(15, 41, 74, 0.06);
        }

        .asit-btn-secondary:hover {
          color: var(--blue);
          border-color: var(--blue);
          transform: translateY(-1px);
        }

        .asit-btn-primary {
          color: #ffffff;
          background: var(--blue);
          border: 1px solid var(--blue);
          box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.22), 0 6px 14px rgba(38, 120, 200, 0.24);
        }

        .asit-btn-primary:hover:not(:disabled) {
          background: #1b67ad;
          border-color: #1b67ad;
          transform: translateY(-1px);
        }

        .asit-btn-primary:disabled {
          opacity: 0.65;
          cursor: not-allowed;
        }

        /* Password Modal */

        .asit-pw-backdrop {
          position: fixed;
          inset: 0;
          z-index: 1000;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 18px;
          background: rgba(15, 41, 74, 0.48);
          backdrop-filter: blur(4px);
        }

        .asit-pw-modal {
          width: 100%;
          max-width: 440px;
          background: linear-gradient(180deg, #ffffff 0%, #f3f7fb 100%);
          border: 1px solid #ffffff;
          border-radius: 16px;
          box-shadow: 0 28px 65px rgba(15, 41, 74, 0.32);
          overflow: hidden;
        }

        .asit-pw-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 14px 18px;
          color: #ffffff;
          background: var(--navy);
        }

        .asit-pw-title {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          font-size: 12px;
          font-weight: 700;
          letter-spacing: 0.05em;
          text-transform: uppercase;
        }

        .asit-pw-close {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 28px;
          height: 28px;
          color: #ffffff;
          background: rgba(255, 255, 255, 0.12);
          border: 0;
          border-radius: 7px;
          cursor: pointer;
        }

        .asit-pw-close:hover {
          background: rgba(255, 255, 255, 0.22);
        }

        .asit-pw-form {
          padding: 20px;
          display: flex;
          flex-direction: column;
          gap: 14px;
        }

        .asit-pw-input-wrap {
          position: relative;
          display: flex;
          align-items: center;
        }

        .asit-pw-input-wrap input {
          padding-right: 36px;
        }

        .asit-pw-eye {
          position: absolute;
          right: 10px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          padding: 2px;
          color: var(--muted);
          background: transparent;
          border: 0;
          cursor: pointer;
        }

        .asit-pw-eye:hover {
          color: var(--navy);
        }

        .asit-pw-hint {
          padding: 9px 12px;
          color: var(--muted);
          background: #edf2f8;
          border: 1px solid var(--line);
          border-radius: 9px;
          font-size: 11px;
          line-height: 1.5;
        }

        .asit-pw-footer {
          display: flex;
          justify-content: flex-end;
          gap: 8px;
          margin-top: 4px;
        }

        @media (max-width: 640px) {
          .asit-settings-main {
            width: calc(100% - 32px);
            padding: 28px 0 56px;
          }

          .asit-settings-head {
            flex-direction: column;
            align-items: flex-start;
          }

          .asit-settings-two-col {
            grid-template-columns: 1fr;
          }

          .asit-settings-actions {
            flex-direction: column-reverse;
            align-items: stretch;
          }
        }
      `}</style>
    </div>
  );
};

export default UserSettings;