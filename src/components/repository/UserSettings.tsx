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
} from 'lucide-react';
import PortalHeader from './PortalHeader';

type Props = {
  onBack?: () => void;
  onLogout?: () => void;
};

export const UserSettings: React.FC<Props> = ({ onBack, onLogout }) => {
  const { currentUser, logout, updateProfile, changePassword } = useAuth() as any;

  // Editable personal details state
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [program, setProgram] = useState('');
  const [yearOfStudy, setYearOfStudy] = useState('');
  const [bio, setBio] = useState('');

  // Locked institutional / system identifiers state
  const [email, setEmail] = useState('');
  const [studentOrStaffId, setStudentOrStaffId] = useState('');
  const [departmentLabel, setDepartmentLabel] = useState('');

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

  const formatDeptName = (dept?: string | null) => {
    if (!dept) return 'Unassigned';
    return dept
      .split('_')
      .map((w) => w.charAt(0) + w.slice(1).toLowerCase())
      .join(' ');
  };

  useEffect(() => {
    if (currentUser) {
      const deptName =
        currentUser.departmentRef?.name ||
        formatDeptName(currentUser.department) ||
        'Unassigned';
      const profileBio =
        typeof currentUser.bio === 'string'
          ? currentUser.bio
          : typeof currentUser.profileData?.bio === 'string'
          ? currentUser.profileData.bio
          : '';

      setFullName(currentUser.fullName || currentUser.name || '');
      setEmail(currentUser.email || '');
      setPhone(currentUser.phone || '');
      setProgram(currentUser.program || '');
      setYearOfStudy(
        currentUser.yearOfStudy !== undefined && currentUser.yearOfStudy !== null
          ? String(currentUser.yearOfStudy)
          : ''
      );
      setStudentOrStaffId(currentUser.studentId || currentUser.staffId || currentUser.id || '');
      setDepartmentLabel(deptName);
      setBio(profileBio);
    }
  }, [currentUser]);

  const isStudent = (currentUser?.role || 'STUDENT') === 'STUDENT';

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileStatus(null);

    if (!fullName.trim()) {
      setProfileStatus({ type: 'error', text: 'Full name is required.' });
      return;
    }

    const parsedYear =
      yearOfStudy.trim() !== '' ? Number(yearOfStudy.trim()) : undefined;

    if (
      parsedYear !== undefined &&
      (!Number.isInteger(parsedYear) || parsedYear < 1 || parsedYear > 8)
    ) {
      setProfileStatus({
        type: 'error',
        text: 'Year of study must be a whole number between 1 and 8.',
      });
      return;
    }

    setIsSavingProfile(true);
    try {
      // Explicitly omit locked fields: id, studentId, staffId, email, department, departmentId, role
      const updates: Record<string, unknown> = {
        fullName: fullName.trim(),
        name: fullName.trim(),
        phone: phone.trim(),
        bio: bio.trim(),
        profileData: {
          ...(currentUser?.profileData && typeof currentUser.profileData === 'object'
            ? currentUser.profileData
            : {}),
          bio: bio.trim(),
        },
      };

      if (isStudent) {
        updates.program = program.trim() || null;
        updates.yearOfStudy = parsedYear ?? null;
      }

      if (typeof updateProfile === 'function') {
        await updateProfile(updates);
      }

      setProfileStatus({ type: 'success', text: 'Personal details saved.' });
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

  const isAccountActive = currentUser?.status
    ? String(currentUser.status).toUpperCase() === 'ACTIVE'
    : Boolean(currentUser?.isActive);

  return (
    <div className="repo-page asit-settings-page">
      <PortalHeader
        appName="Digital Resource Library"
        workspaceName={`Account Settings · ${departmentLabel}`}
        version="v1.0"
        systemStatus="Online"
        onLogout={onLogout || logout}
      />

      <main className="asit-settings-main">
        <div className="asit-settings-sheet">
          {/* Open Header */}
          <header className="asit-settings-head">
            <div className="asit-settings-head-top">
              <span className="asit-settings-kicker">User Account &amp; Identity</span>
              <span className="asit-settings-role">{currentUser?.role || 'STUDENT'}</span>
            </div>

            <div className="asit-settings-title-row">
              <div>
                <h1>My Profile Details</h1>
                <p>
                  Update your personal contact details below. Locked system records stay read-only.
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
            </div>
          </header>

          {/* Listed Locked System Records */}
          <div className="asit-settings-records-list" aria-label="Locked account records">
            <div className="asit-record-row">
              <span>Department (Locked)</span>
              <strong>{departmentLabel}</strong>
            </div>
            <div className="asit-record-row">
              <span>Account Status</span>
              <strong className={isAccountActive ? 'is-active' : 'is-inactive'}>
                {isAccountActive ? 'Active & Verified' : 'Inactive'}
              </strong>
            </div>
            <div className="asit-record-row">
              <span>Student / Staff ID (Locked)</span>
              <strong>{studentOrStaffId || 'Not assigned'}</strong>
            </div>
            <div className="asit-record-row">
              <span>Institutional Email (Locked)</span>
              <strong>{email || '—'}</strong>
            </div>
          </div>

          {/* Listed Editable Personal Form */}
          <form onSubmit={handleProfileSubmit} className="asit-settings-form" noValidate>
            {profileStatus && (
              <div
                role="status"
                className={`asit-settings-notice ${
                  profileStatus.type === 'success' ? 'is-success' : 'is-error'
                }`}
              >
                {profileStatus.type === 'success' ? (
                  <ShieldCheck size={16} />
                ) : (
                  <AlertCircle size={16} />
                )}
                <span>{profileStatus.text}</span>
              </div>
            )}

            <div className="asit-section-label">
              <User size={14} aria-hidden="true" />
              <span>Personal Details</span>
            </div>

            <label className="asit-clear-field">
              <span>Full Name *</span>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Enter your full name"
                required
              />
            </label>

            <label className="asit-clear-field">
              <span>Phone Number</span>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="e.g. +268 7600 0000"
              />
            </label>

            {isStudent && (
              <>
                <label className="asit-clear-field">
                  <span>Program</span>
                  <input
                    type="text"
                    value={program}
                    onChange={(e) => setProgram(e.target.value)}
                    placeholder="e.g. Diploma in ICT"
                  />
                </label>

                <label className="asit-clear-field">
                  <span>Year of Study</span>
                  <input
                    type="number"
                    min={1}
                    max={8}
                    value={yearOfStudy}
                    onChange={(e) => setYearOfStudy(e.target.value)}
                    placeholder="e.g. 2"
                  />
                </label>
              </>
            )}

            <label className="asit-clear-field">
              <span>Short Bio / Academic Focus</span>
              <textarea
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Share a brief note about your studies, research interests, or focus areas..."
              />
            </label>

            <p className="asit-open-caption">
              System IDs, email address, and department assignment are locked and managed by administration.
            </p>

            {/* Open Action Row */}
            <div className="asit-open-actions">
              <button
                type="submit"
                className="asit-save-btn"
                disabled={isSavingProfile}
              >
                <Save size={15} />
                <span>{isSavingProfile ? 'Saving Changes...' : 'Save Personal Details'}</span>
              </button>

              <button
                type="button"
                className="asit-pw-trigger"
                onClick={() => {
                  setPasswordStatus(null);
                  setCurrentPassword('');
                  setNewPassword('');
                  setConfirmPassword('');
                  setIsPasswordModalOpen(true);
                }}
              >
                <KeyRound size={14} />
                <span>Change Password</span>
              </button>
            </div>
          </form>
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
                  className={`asit-settings-notice ${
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

              <label className="asit-clear-field">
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

              <label className="asit-clear-field">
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

              <label className="asit-clear-field">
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

              <p className="asit-open-caption">
                Must be at least 8 characters and different from your current password.
              </p>

              <div className="asit-pw-footer">
                <button
                  type="button"
                  className="asit-pw-trigger"
                  onClick={() => setIsPasswordModalOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="asit-save-btn"
                  disabled={isUpdatingPassword}
                >
                  <span>{isUpdatingPassword ? 'Updating...' : 'Confirm Password Change'}</span>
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
          --text: #26364b;
          --muted: #64748b;
          --line: rgba(15, 41, 74, 0.12);
          --input-bg: #ffffff;
          --input-border: #cbd5e1;

          min-height: 100vh;
          color: var(--text);
          background: linear-gradient(180deg, #f8fafd 0%, #f1f6fb 100%);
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
          width: min(1120px, calc(100% - 48px));
          margin: 0 auto;
          padding: 44px 0 84px;
        }

        .asit-settings-sheet {
          max-width: 680px;
          margin: 0 auto;
        }

        .asit-settings-head {
          padding-bottom: 22px;
          border-bottom: 1px solid var(--line);
        }

        .asit-settings-head-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          margin-bottom: 12px;
        }

        .asit-settings-kicker {
          display: inline-flex;
          align-items: center;
          gap: 9px;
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

        .asit-settings-role {
          color: var(--muted);
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 0.12em;
          text-transform: uppercase;
        }

        .asit-settings-title-row {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 20px;
        }

        .asit-settings-head h1 {
          margin: 0;
          color: var(--navy);
          font-size: clamp(28px, 3.4vw, 38px);
          font-weight: 700;
          letter-spacing: -0.04em;
          line-height: 1.1;
        }

        .asit-settings-head p {
          margin: 10px 0 0;
          max-width: 520px;
          color: var(--muted);
          font-size: 14px;
          line-height: 1.7;
        }

        .asit-settings-back {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          padding: 6px 0;
          flex-shrink: 0;
          color: var(--navy);
          background: transparent;
          border: 0;
          font-size: 12px;
          font-weight: 700;
          cursor: pointer;
          transition: color 0.16s ease;
        }

        .asit-settings-back:hover {
          color: var(--blue);
        }

        /* Vertical listed rows for locked system records */

        .asit-settings-records-list {
          display: flex;
          flex-direction: column;
          padding: 8px 0;
          border-bottom: 1px solid var(--line);
        }

        .asit-record-row {
          display: flex;
          align-items: baseline;
          justify-content: space-between;
          gap: 16px;
          padding: 12px 0;
          border-bottom: 1px solid rgba(15, 41, 74, 0.06);
        }

        .asit-record-row:last-child {
          border-bottom: 0;
        }

        .asit-record-row span {
          color: var(--muted);
          font-size: 12px;
          font-weight: 700;
        }

        .asit-record-row strong {
          color: var(--navy);
          font-size: 13px;
          font-weight: 700;
          text-align: right;
          overflow-wrap: anywhere;
        }

        .asit-record-row strong.is-active {
          color: #059669;
        }

        .asit-record-row strong.is-inactive {
          color: #dc2626;
        }

        /* Single-column listed form with unmistakable input fields */

        .asit-settings-form {
          display: flex;
          flex-direction: column;
          gap: 20px;
          padding-top: 26px;
        }

        .asit-section-label {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          color: var(--navy);
          font-size: 11px;
          font-weight: 700;
          letter-spacing: 0.1em;
          text-transform: uppercase;
        }

        .asit-section-label svg {
          color: var(--blue);
        }

        .asit-settings-notice {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 6px 0 6px 14px;
          font-size: 13px;
          font-weight: 600;
        }

        .asit-settings-notice.is-success {
          color: var(--navy);
          border-left: 2.5px solid var(--blue);
        }

        .asit-settings-notice.is-success svg {
          color: var(--blue);
          flex-shrink: 0;
        }

        .asit-settings-notice.is-error {
          color: #b91c1c;
          border-left: 2.5px solid #d9473f;
        }

        .asit-settings-notice.is-error svg {
          color: #dc2626;
          flex-shrink: 0;
        }

        .asit-clear-field {
          display: flex;
          flex-direction: column;
          gap: 7px;
        }

        .asit-clear-field > span {
          color: var(--navy);
          font-size: 12px;
          font-weight: 700;
          letter-spacing: 0.02em;
        }

        .asit-clear-field input,
        .asit-clear-field textarea {
          width: 100%;
          padding: 11px 14px;
          color: var(--navy);
          background: var(--input-bg);
          border: 1.5px solid var(--input-border);
          border-radius: 8px;
          box-shadow: inset 0 1px 2px rgba(15, 41, 74, 0.05);
          outline: 0;
          font-size: 14px;
          transition: border-color 0.16s ease, box-shadow 0.16s ease;
        }

        .asit-clear-field input::placeholder,
        .asit-clear-field textarea::placeholder {
          color: #94a3b8;
        }

        .asit-clear-field input:hover,
        .asit-clear-field textarea:hover {
          border-color: #94a3b8;
        }

        .asit-clear-field input:focus,
        .asit-clear-field textarea:focus {
          border-color: var(--blue);
          box-shadow: 0 0 0 3px rgba(38, 120, 200, 0.16);
        }

        .asit-clear-field textarea {
          resize: vertical;
          min-height: 84px;
          line-height: 1.65;
        }

        .asit-open-caption {
          margin: -2px 0 0;
          color: var(--muted);
          font-size: 12px;
          line-height: 1.6;
        }

        .asit-open-actions {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 18px;
          padding-top: 18px;
          border-top: 1px solid var(--line);
        }

        .asit-save-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          height: 46px;
          padding: 0 24px;
          color: #ffffff;
          background: var(--blue);
          border: 1px solid var(--blue);
          border-radius: 6px;
          box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.2), 0 6px 16px rgba(15, 41, 74, 0.16);
          font-size: 13px;
          font-weight: 700;
          cursor: pointer;
          transition: transform 0.16s ease, filter 0.16s ease, box-shadow 0.16s ease;
        }

        .asit-save-btn:hover:not(:disabled) {
          transform: translateY(-1px);
          filter: brightness(0.94);
          box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.2), 0 10px 20px rgba(15, 41, 74, 0.2);
        }

        .asit-save-btn:disabled {
          opacity: 0.65;
          cursor: not-allowed;
        }

        .asit-pw-trigger {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          padding: 8px 4px;
          color: var(--navy);
          background: transparent;
          border: 0;
          font-size: 13px;
          font-weight: 700;
          cursor: pointer;
          transition: color 0.16s ease;
        }

        .asit-pw-trigger:hover {
          color: var(--blue);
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
          background: rgba(15, 41, 74, 0.45);
          backdrop-filter: blur(4px);
        }

        .asit-pw-modal {
          width: 100%;
          max-width: 440px;
          background: #ffffff;
          border-radius: 14px;
          box-shadow: 0 28px 65px rgba(15, 41, 74, 0.3);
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
          padding: 22px;
          display: flex;
          flex-direction: column;
          gap: 18px;
        }

        .asit-pw-input-wrap {
          position: relative;
          display: flex;
          align-items: center;
          width: 100%;
        }

        .asit-pw-input-wrap input {
          padding-right: 38px;
        }

        .asit-pw-eye {
          position: absolute;
          right: 10px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          padding: 4px;
          color: var(--muted);
          background: transparent;
          border: 0;
          cursor: pointer;
        }

        .asit-pw-eye:hover {
          color: var(--navy);
        }

        .asit-pw-footer {
          display: flex;
          align-items: center;
          justify-content: flex-end;
          gap: 14px;
          margin-top: 4px;
        }

        @media (max-width: 640px) {
          .asit-settings-main {
            width: calc(100% - 32px);
            padding: 32px 0 64px;
          }

          .asit-settings-title-row {
            flex-direction: column;
            align-items: flex-start;
          }

          .asit-record-row {
            flex-direction: column;
            align-items: flex-start;
            gap: 4px;
          }

          .asit-record-row strong {
            text-align: left;
          }

          .asit-open-actions {
            flex-direction: column;
            align-items: stretch;
          }

          .asit-save-btn {
            width: 100%;
          }
        }
      `}</style>
    </div>
  );
};

export default UserSettings;
