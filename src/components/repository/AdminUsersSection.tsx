'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import type { Department, Role } from '@/types/elibrary';
import type { ProvisionedUser } from '@/app/api/auth';
import {
  AlertCircle,
  Check,
  Download,
  FileSpreadsheet,
  KeyRound,
  Loader2,
  Search,
  Upload,
  UserCheck,
  UserCog,
  UserPlus,
  UserX,
  X,
} from 'lucide-react';

type Props = {
  externalSearch?: string;
  onNotify: (type: 'success' | 'error', message: string) => void;
  openCreateSignal?: number;
};

type ParsedBulkRow = Record<string, unknown> & {
  studentId?: string;
  name: string;
  email: string;
  role: Role;
  department?: Department;
};

const EXCEL_SAMPLE_ROWS = [
  {
    rowNum: 2,
    studentId: 'STU-2026-101',
    name: 'Thabo Mthethwa',
    email: 'thabo.mthethwa@college.ac.sz',
    role: 'STUDENT',
    department: 'SOFTWARE_ENGINEERING',
  },
  {
    rowNum: 3,
    studentId: 'STU-2026-102',
    name: 'Zanele Dlamini',
    email: 'zanele.dlamini@college.ac.sz',
    role: 'STUDENT',
    department: 'CYBER_SECURITY',
  },
  {
    rowNum: 4,
    studentId: 'STF-2026-201',
    name: 'Dr. B. Zwane',
    email: 'b.zwane@college.ac.sz',
    role: 'INSTRUCTOR',
    department: 'MULTIMEDIA',
  },
];

// Manage institutional user accounts, roles, bulk imports, and activation status
export const AdminUsersSection: React.FC<Props> = ({
  externalSearch = '',
  onNotify,
  openCreateSignal = 0,
}) => {
  const { users, createUser, bulkImportUsers, updateUserStatus } = useAuth();

  // Single user provisioning form state
  const [studentId, setStudentId] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<Role>('STUDENT');
  const [department, setDepartment] = useState<Department>('SOFTWARE_ENGINEERING');
  const [tempPasswordInput, setTempPasswordInput] = useState('');
  const [singleError, setSingleError] = useState('');
  const [isCreatingSingle, setIsCreatingSingle] = useState(false);

  // Provisioning modal state and mode ('single' or 'bulk')
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [modalTab, setModalTab] = useState<'single' | 'bulk'>('single');

  // Bulk roster import state
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [bulkFileName, setBulkFileName] = useState('');
  const [bulkPreview, setBulkPreview] = useState<ParsedBulkRow[]>([]);
  const [bulkTempPassword, setBulkTempPassword] = useState('password123');
  const [bulkError, setBulkError] = useState('');
  const [onDuplicate, setOnDuplicate] = useState<'skip' | 'update'>('skip');
  const [isImporting, setIsImporting] = useState(false);

  // Temporary credentials report after bulk import
  const [provisionedReport, setProvisionedReport] = useState<ProvisionedUser[]>([]);

  // Directory filters, row selection, and status toggle state
  const [searchQuery, setSearchQuery] = useState(externalSearch);
  const [roleFilter, setRoleFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [togglingUserId, setTogglingUserId] = useState<string | null>(null);
  const [isBatchUpdating, setIsBatchUpdating] = useState(false);

  useEffect(() => {
    setSearchQuery(externalSearch);
  }, [externalSearch]);

  useEffect(() => {
    if (openCreateSignal > 0) {
      setModalTab('single');
      setSingleError('');
      setBulkError('');
      setIsCreateModalOpen(true);
    }
  }, [openCreateSignal]);

  // Filter users by role, account status, and search query
  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      const matchesRole = roleFilter === 'ALL' || u.role === roleFilter;
      const matchesStatus =
        statusFilter === 'ALL' ||
        (statusFilter === 'ACTIVE' && u.isActive) ||
        (statusFilter === 'DISABLED' && !u.isActive);
      const q = searchQuery.trim().toLowerCase();
      const matchesQuery =
        !q ||
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.studentId && u.studentId.toLowerCase().includes(q)) ||
        (u.department && u.department.toLowerCase().includes(q));
      return matchesRole && matchesStatus && matchesQuery;
    });
  }, [users, roleFilter, statusFilter, searchQuery]);

  const visibleIds = useMemo(() => filteredUsers.map((u) => u.id), [filteredUsers]);
  const selectedUsers = useMemo(
    () => filteredUsers.filter((u) => selectedIds.has(u.id)),
    [filteredUsers, selectedIds]
  );
  const allVisibleSelected =
    visibleIds.length > 0 && visibleIds.every((id) => selectedIds.has(id));
  const someVisibleSelected = visibleIds.some((id) => selectedIds.has(id));

  const toggleOne = (userId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(userId)) next.delete(userId);
      else next.add(userId);
      return next;
    });
  };

  const toggleAllVisible = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allVisibleSelected) {
        visibleIds.forEach((id) => next.delete(id));
      } else {
        visibleIds.forEach((id) => next.add(id));
      }
      return next;
    });
  };

  // Toggle active/disabled status for a single user
  const handleToggleSingleStatus = async (userId: string, nextActive: boolean) => {
    setTogglingUserId(userId);
    try {
      await Promise.resolve(updateUserStatus(userId, nextActive));
      onNotify('success', `Account ${nextActive ? 'activated' : 'deactivated'}.`);
    } finally {
      setTogglingUserId(null);
    }
  };

  // Apply active/disabled status across all selected users
  const handleBulkStatus = async (isActive: boolean) => {
    if (selectedUsers.length === 0) return;
    setIsBatchUpdating(true);
    try {
      for (const u of selectedUsers) {
        await Promise.resolve(updateUserStatus(u.id, isActive));
      }
      const count = selectedUsers.length;
      setSelectedIds(new Set());
      onNotify('success', `${isActive ? 'Activated' : 'Deactivated'} ${count} account(s).`);
    } finally {
      setIsBatchUpdating(false);
    }
  };

  const openModal = (tab: 'single' | 'bulk') => {
    setModalTab(tab);
    setSingleError('');
    setBulkError('');
    setIsCreateModalOpen(true);
  };

  // Create an individual user account and assign a role
  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setSingleError('');

    const trimmedId = studentId.trim().toUpperCase();
    const trimmedEmail = email.trim().toLowerCase();
    const trimmedName = name.trim();

    if (role === 'STUDENT' && !trimmedId) {
      setSingleError('Student ID is required for STUDENT accounts.');
      return;
    }

    const duplicate = users.find(
      (u) =>
        u.email.toLowerCase() === trimmedEmail ||
        (trimmedId && u.studentId && u.studentId.toUpperCase() === trimmedId)
    );
    if (duplicate) {
      setSingleError('An account with this Email or Student ID already exists.');
      return;
    }

    setIsCreatingSingle(true);
    try {
      const initialPassword = tempPasswordInput.trim() || 'password123';
      await Promise.resolve(
        createUser({
          studentId: trimmedId || undefined,
          name: trimmedName,
          email: trimmedEmail,
          role,
          department: role === 'SYSTEM_ADMIN' ? undefined : department,
          password: initialPassword,
          mustChangePassword: true,
          isActive: true,
        })
      );

      setStudentId('');
      setName('');
      setEmail('');
      setTempPasswordInput('');
      setIsCreateModalOpen(false);
      onNotify(
        'success',
        `Account created for ${trimmedName} (temp password: ${initialPassword}).`
      );
    } finally {
      setIsCreatingSingle(false);
    }
  };

  const normalizeDepartment = (raw?: string): Department => {
    const val = (raw || '').trim().toUpperCase().replace(/\s+/g, '_');
    if (val === 'CYBER_SECURITY' || val === 'CYBERSECURITY') return 'CYBER_SECURITY';
    if (val === 'MULTIMEDIA' || val === 'MULTI_MEDIA') return 'MULTIMEDIA';
    return 'SOFTWARE_ENGINEERING';
  };

  const normalizeRole = (raw?: string): Role => {
    const val = (raw || '').trim().toUpperCase().replace(/\s+/g, '_');
    if (val === 'SYSTEM_ADMIN' || val === 'ADMIN') return 'SYSTEM_ADMIN';
    if (val === 'INSTRUCTOR' || val === 'LECTURER' || val === 'STAFF') return 'INSTRUCTOR';
    return 'STUDENT';
  };

  // Parse CSV/delimited rows into user records for bulk import
  const parseSpreadsheetRows = (text: string): ParsedBulkRow[] => {
    const lines = text
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);

    if (lines.length === 0) {
      throw new Error('The uploaded file is empty.');
    }

    const delimiter = lines[0].includes('\t') ? '\t' : ',';
    const rawHeaders = lines[0]
      .split(delimiter)
      .map((c) => c.replace(/^"|"$/g, '').trim());
    const lowerHeaders = rawHeaders.map((h) => h.toLowerCase().replace(/\s+/g, '_'));

    const hasHeader =
      lowerHeaders.includes('name') ||
      lowerHeaders.includes('full_name') ||
      lowerHeaders.includes('email');
    const dataLines = hasHeader ? lines.slice(1) : lines;

    const findCol = (aliases: string[], fallback: number) => {
      if (!hasHeader) return fallback;
      for (const alias of aliases) {
        const idx = lowerHeaders.indexOf(alias);
        if (idx !== -1) return idx;
      }
      return -1;
    };

    const studentIdIdx = findCol(['student_id', 'studentid', 'student_number', 'reg_no'], -1);
    const nameIdx = findCol(['name', 'full_name', 'fullname'], studentIdIdx === 0 ? 1 : 0);
    const emailIdx = findCol(['email', 'email_address'], studentIdIdx === 0 ? 2 : 1);
    const roleIdx = findCol(['role', 'user_type'], -1);
    const deptIdx = findCol(['department', 'dept'], -1);

    const parsed: ParsedBulkRow[] = [];

    dataLines.forEach((line, idx) => {
      const cols = line.split(delimiter).map((c) => c.replace(/^"|"$/g, '').trim());
      const rowStudentId =
        studentIdIdx >= 0 && cols[studentIdIdx] ? cols[studentIdIdx].toUpperCase() : undefined;
      const rowName = nameIdx >= 0 ? cols[nameIdx] || '' : '';
      const rowEmail = emailIdx >= 0 ? (cols[emailIdx] || '').toLowerCase() : '';

      if (!rowName || !rowEmail || !rowEmail.includes('@')) {
        throw new Error(`Invalid name or email on data row ${idx + 1}: "${line}"`);
      }

      const parsedRole = normalizeRole(roleIdx >= 0 ? cols[roleIdx] : undefined);
      if (parsedRole === 'STUDENT' && !rowStudentId) {
        throw new Error(`Missing student_id for STUDENT on row ${idx + 1} (${rowEmail}).`);
      }

      const parsedDept =
        parsedRole === 'SYSTEM_ADMIN'
          ? undefined
          : normalizeDepartment(deptIdx >= 0 ? cols[deptIdx] : undefined);

      parsed.push({
        studentId: rowStudentId,
        name: rowName,
        email: rowEmail,
        role: parsedRole,
        department: parsedDept,
      });
    });

    if (parsed.length === 0) {
      throw new Error('No valid student or staff records found in the file.');
    }

    return parsed;
  };

  const handleBulkFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setBulkError('');
    setBulkPreview([]);
    const file = e.target.files?.[0];
    if (!file) return;

    setBulkFileName(file.name);

    try {
      const ext = file.name.split('.').pop()?.toLowerCase();
      if (ext === 'csv' || ext === 'txt' || ext === 'tsv') {
        const text = await file.text();
        setBulkPreview(parseSpreadsheetRows(text));
      } else if (ext === 'xlsx' || ext === 'xls') {
        const buffer = await file.arrayBuffer();
        const rawText = new TextDecoder('utf-8', { fatal: false }).decode(buffer);
        if (rawText.startsWith('PK')) {
          setBulkError(
            'Binary .xlsx detected. Save your sheet as "CSV (Comma delimited) (*.csv)" to import.'
          );
          return;
        }
        setBulkPreview(parseSpreadsheetRows(rawText));
      } else {
        setBulkError('Unsupported file format. Please upload a .csv or Excel file.');
      }
    } catch (err: unknown) {
      setBulkError(err instanceof Error ? err.message : 'Unable to parse the uploaded file.');
    }
  };

  const handleConfirmBulkImport = async () => {
    if (bulkPreview.length === 0) return;
    setIsImporting(true);
    setBulkError('');

    try {
      const result = await bulkImportUsers(bulkPreview, {
        onDuplicate,
        ...(bulkTempPassword.trim() ? { defaultTempPassword: bulkTempPassword.trim() } : {}),
      });
      setProvisionedReport(result.created);
      setBulkPreview([]);
      setBulkFileName('');
      if (fileInputRef.current) fileInputRef.current.value = '';
      setIsCreateModalOpen(false);
      onNotify(
        'success',
        `Bulk import complete: ${result.created.length} created, ${result.updated.length} updated, ${result.skipped.length} skipped.`
      );
    } catch (err: unknown) {
      setBulkError(err instanceof Error ? err.message : 'Bulk import failed.');
    } finally {
      setIsImporting(false);
    }
  };

  const handleDownloadCredentialsCsv = () => {
    if (provisionedReport.length === 0) return;
    const header = 'student_id,name,email,role,department,temporary_password,must_change_password';
    const rows = provisionedReport.map((u) =>
      [
        u.studentId || '',
        `"${u.name.replace(/"/g, '""')}"`,
        u.email,
        u.role,
        u.department || '',
        u.tempPassword,
        'true',
      ].join(',')
    );
    const blob = new Blob([[header, ...rows].join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'provisioned_temp_credentials.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleDownloadSampleCsv = () => {
    const sampleCsv = [
      'student_id,name,email,role,department',
      'STU-2026-101,Thabo Mthethwa,thabo.mthethwa@college.ac.sz,STUDENT,SOFTWARE_ENGINEERING',
      'STU-2026-102,Zanele Dlamini,zanele.dlamini@college.ac.sz,STUDENT,CYBER_SECURITY',
      'STF-2026-201,Dr. B. Zwane,b.zwane@college.ac.sz,INSTRUCTOR,MULTIMEDIA',
    ].join('\n');

    const blob = new Blob([sampleCsv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'college_bulk_users_template.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const formatDepartment = (dept?: Department) => {
    if (!dept) return 'System-Wide';
    return dept
      .split('_')
      .map((w) => w.charAt(0) + w.slice(1).toLowerCase())
      .join(' ');
  };

  const formatRoleLabel = (r: Role) => {
    switch (r) {
      case 'SYSTEM_ADMIN':
        return 'System Admin';
      case 'INSTRUCTOR':
        return 'Instructor';
      default:
        return 'Student';
    }
  };

  const resetFilters = () => {
    setRoleFilter('ALL');
    setStatusFilter('ALL');
    setSearchQuery('');
  };

  return (
    <div className="adm-users">
      {/* Section header and account provisioning actions */}
      <header className="adm-users-head">
        <h2>User directory</h2>
        <div className="adm-users-actions">
          <button
            type="button"
            className="adm-u-btn"
            onClick={() => openModal('bulk')}
          >
            <FileSpreadsheet size={14} aria-hidden="true" />
            <span>Bulk import</span>
          </button>
          <button
            type="button"
            className="adm-u-btn adm-u-btn-blue"
            onClick={() => openModal('single')}
          >
            <UserPlus size={14} aria-hidden="true" />
            <span>Provision account</span>
          </button>
        </div>
      </header>

      {/* Temporary credentials report */}
      {provisionedReport.length > 0 && (
        <section className="adm-u-card" aria-label="Provisioned temporary credentials">
          <div className="adm-u-card-head">
            <strong>
              <KeyRound size={15} aria-hidden="true" /> Temporary credentials ({provisionedReport.length})
            </strong>
            <div className="adm-users-actions">
              <button
                type="button"
                className="adm-u-btn adm-u-btn-small"
                onClick={handleDownloadCredentialsCsv}
              >
                <Download size={12} aria-hidden="true" />
                <span>Download CSV</span>
              </button>
              <button
                type="button"
                className="adm-u-btn adm-u-btn-small"
                onClick={() => setProvisionedReport([])}
              >
                Dismiss
              </button>
            </div>
          </div>
          <div className="adm-u-table-wrap">
            <table className="adm-u-table">
              <thead>
                <tr>
                  <th>Student ID</th>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Temporary password</th>
                </tr>
              </thead>
              <tbody>
                {provisionedReport.map((item) => (
                  <tr key={item.id}>
                    <td><code>{item.studentId || '—'}</code></td>
                    <td><strong>{item.name}</strong></td>
                    <td>{item.email}</td>
                    <td><span className="adm-u-chip">{formatRoleLabel(item.role)}</span></td>
                    <td><code>{item.tempPassword}</code></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Filter tray */}
      <section className="adm-u-tray" aria-label="Filter users">
        <label className="adm-u-field">
          <span>System role</span>
          <select
            className="adm-u-select"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
          >
            <option value="ALL">All roles</option>
            <option value="STUDENT">Student</option>
            <option value="INSTRUCTOR">Instructor</option>
            <option value="SYSTEM_ADMIN">System Admin</option>
          </select>
        </label>

        <label className="adm-u-field">
          <span>Account status</span>
          <select
            className="adm-u-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="ALL">All statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="DISABLED">Disabled</option>
          </select>
        </label>

        <label className="adm-u-field adm-u-field-wide">
          <span>Search directory</span>
          <div className="adm-u-search">
            <Search size={15} aria-hidden="true" />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search student ID, name, email or department"
            />
          </div>
        </label>

        <button type="button" className="adm-u-link" onClick={resetFilters}>
          Reset
        </button>
      </section>

      {/* Batch selection bar */}
      {selectedUsers.length > 0 && (
        <div className="adm-u-selection" aria-live="polite">
          <div className="adm-u-selection-info">
            <strong>{selectedUsers.length} selected</strong>
            <span>Activate or deactivate selected accounts.</span>
          </div>
          <div className="adm-users-actions">
            <button
              type="button"
              className="adm-u-btn adm-u-btn-small adm-u-btn-blue"
              disabled={isBatchUpdating}
              onClick={() => void handleBulkStatus(false)}
            >
              {isBatchUpdating ? (
                <Loader2 size={13} className="animate-spin" />
              ) : (
                <UserX size={13} aria-hidden="true" />
              )}
              <span>Deactivate ({selectedUsers.length})</span>
            </button>
            <button
              type="button"
              className="adm-u-btn adm-u-btn-small adm-u-btn-blue"
              disabled={isBatchUpdating}
              onClick={() => void handleBulkStatus(true)}
            >
              {isBatchUpdating ? (
                <Loader2 size={13} className="animate-spin" />
              ) : (
                <UserCheck size={13} aria-hidden="true" />
              )}
              <span>Activate ({selectedUsers.length})</span>
            </button>
          </div>
        </div>
      )}

      {/* User directory table */}
      <section className="adm-u-card" aria-label="User accounts">
        <div className="adm-u-card-head">
          <strong>User accounts</strong>
          <span>
            {filteredUsers.length}{' '}
            {filteredUsers.length === 1 ? 'account' : 'accounts'}
          </span>
        </div>

        <div className="adm-u-table-wrap">
          <table className="adm-u-table">
            <thead>
              <tr>
                <th className="adm-u-col-check">
                  <button
                    type="button"
                    className="adm-u-check-btn"
                    onClick={toggleAllVisible}
                    aria-label={
                      allVisibleSelected
                        ? 'Deselect all visible users'
                        : 'Select all visible users'
                    }
                    disabled={filteredUsers.length === 0}
                  >
                    <span
                      className={`adm-u-check${allVisibleSelected ? ' is-checked' : ''}${
                        someVisibleSelected && !allVisibleSelected ? ' is-partial' : ''
                      }`}
                      aria-hidden="true"
                    >
                      {allVisibleSelected ? <Check size={12} /> : null}
                      {someVisibleSelected && !allVisibleSelected ? <i /> : null}
                    </span>
                  </button>
                </th>
                <th>User</th>
                <th>Role</th>
                <th>Department</th>
                <th>Status</th>
                <th className="adm-u-right">Actions</th>
              </tr>
            </thead>

            <tbody>
              {filteredUsers.map((u) => {
                const isSelected = selectedIds.has(u.id);
                const isRowBusy = togglingUserId === u.id || isBatchUpdating;

                return (
                  <tr
                    key={u.id}
                    className={`adm-u-row${isSelected ? ' is-selected' : ''}`}
                    onClick={() => toggleOne(u.id)}
                  >
                    <td
                      className="adm-u-col-check"
                      onClick={(event) => event.stopPropagation()}
                    >
                      <button
                        type="button"
                        className="adm-u-check-btn"
                        onClick={() => toggleOne(u.id)}
                        aria-label={isSelected ? `Deselect ${u.name}` : `Select ${u.name}`}
                        aria-pressed={isSelected}
                      >
                        <span
                          className={`adm-u-check${isSelected ? ' is-checked' : ''}`}
                          aria-hidden="true"
                        >
                          {isSelected ? <Check size={12} /> : null}
                        </span>
                      </button>
                    </td>

                    <td>
                      <div className="adm-u-user-cell">
                        <span className="adm-u-avatar">
                          <UserCog size={15} aria-hidden="true" />
                        </span>
                        <div className="adm-u-user-meta">
                          <strong>{u.name}</strong>
                          <span>
                            {u.studentId ? `${u.studentId} · ` : ''}
                            {u.email}
                            {u.mustChangePassword ? ' · Password reset required' : ''}
                          </span>
                        </div>
                      </div>
                    </td>

                    <td>
                      <span className="adm-u-chip">{formatRoleLabel(u.role)}</span>
                    </td>

                    <td>{formatDepartment(u.department)}</td>

                    <td>
                      {u.isActive ? (
                        <span className="adm-u-status is-active">
                          <i />
                          Active
                        </span>
                      ) : (
                        <span className="adm-u-status is-disabled">
                          <i />
                          Disabled
                        </span>
                      )}
                    </td>

                    <td
                      className="adm-u-right"
                      onClick={(event) => event.stopPropagation()}
                    >
                      <button
                        type="button"
                        disabled={isRowBusy}
                        onClick={() => void handleToggleSingleStatus(u.id, !u.isActive)}
                        className="adm-u-btn adm-u-btn-small adm-u-btn-blue"
                      >
                        {togglingUserId === u.id ? (
                          <Loader2 size={13} className="animate-spin" />
                        ) : u.isActive ? (
                          <UserX size={13} aria-hidden="true" />
                        ) : (
                          <UserCheck size={13} aria-hidden="true" />
                        )}
                        <span>{u.isActive ? 'Deactivate' : 'Activate'}</span>
                      </button>
                    </td>
                  </tr>
                );
              })}

              {filteredUsers.length === 0 && (
                <tr>
                  <td colSpan={6} className="adm-u-empty">
                    No user accounts match your filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="adm-u-foot">
          <span>
            Showing {filteredUsers.length} of {users.length} accounts
          </span>
          <span>
            {selectedUsers.length > 0
              ? `${selectedUsers.length} selected`
              : 'Select rows for batch status updates'}
          </span>
        </div>
      </section>

      {/* Provision Account Modal */}
      {isCreateModalOpen && (
        <div
          className="adm-u-backdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !isCreatingSingle && !isImporting) {
              setIsCreateModalOpen(false);
            }
          }}
        >
          <section
            className="adm-u-modal"
            style={{ width: 'min(720px, 100%)' }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-modal-title"
          >
            <header className="adm-u-modal-head">
              <div className="adm-u-modal-top">
                <h2 id="create-modal-title">Account provisioning</h2>
                <button
                  type="button"
                  className="adm-u-close"
                  onClick={() => setIsCreateModalOpen(false)}
                  disabled={isCreatingSingle || isImporting}
                  aria-label="Close modal"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="adm-u-tabs" role="group" aria-label="Provisioning mode">
                <button
                  type="button"
                  className={modalTab === 'single' ? 'is-active' : ''}
                  onClick={() => setModalTab('single')}
                >
                  <UserPlus size={13} />
                  <span>Single account</span>
                </button>
                <button
                  type="button"
                  className={modalTab === 'bulk' ? 'is-active' : ''}
                  onClick={() => setModalTab('bulk')}
                >
                  <FileSpreadsheet size={13} />
                  <span>Bulk upload (CSV / Excel)</span>
                </button>
              </div>
            </header>

            <div className="adm-u-modal-body">
              {modalTab === 'single' ? (
                <>
                  <p className="adm-u-modal-desc">
                    Create a student, instructor, or admin account. Users must set a new password on first sign-in.
                  </p>

                  {singleError && (
                    <div role="alert" className="adm-u-alert">
                      <AlertCircle size={14} aria-hidden="true" />
                      <span>{singleError}</span>
                    </div>
                  )}

                  <form id="single-user-form" onSubmit={handleCreateUser} className="adm-u-form">
                    <label className="adm-u-field">
                      <span>Student ID {role === 'STUDENT' ? '(Required)' : '(Optional)'}</span>
                      <input
                        id="modal-user-student-id"
                        className="adm-u-input"
                        type="text"
                        required={role === 'STUDENT'}
                        placeholder="e.g. STU-2026-105"
                        value={studentId}
                        onChange={(e) => setStudentId(e.target.value)}
                        disabled={isCreatingSingle}
                      />
                    </label>

                    <label className="adm-u-field">
                      <span>Full name</span>
                      <input
                        id="modal-user-name"
                        className="adm-u-input"
                        type="text"
                        required
                        placeholder="e.g. Thabo Mthethwa"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        disabled={isCreatingSingle}
                      />
                    </label>

                    <label className="adm-u-field">
                      <span>Institutional email</span>
                      <input
                        id="modal-user-email"
                        className="adm-u-input"
                        type="email"
                        required
                        placeholder="e.g. thabo@college.ac.sz"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        disabled={isCreatingSingle}
                      />
                    </label>

                    <label className="adm-u-field">
                      <span>Temporary password (defaults to password123)</span>
                      <input
                        id="modal-user-temp-pass"
                        className="adm-u-input"
                        type="text"
                        placeholder="Leave blank to use default temporary password"
                        value={tempPasswordInput}
                        onChange={(e) => setTempPasswordInput(e.target.value)}
                        disabled={isCreatingSingle}
                      />
                    </label>

                    <label className="adm-u-field">
                      <span>System role</span>
                      <select
                        id="modal-user-role"
                        className="adm-u-select"
                        value={role}
                        onChange={(e) => setRole(e.target.value as Role)}
                        disabled={isCreatingSingle}
                      >
                        <option value="STUDENT">Student</option>
                        <option value="INSTRUCTOR">Instructor</option>
                        <option value="SYSTEM_ADMIN">System Administrator</option>
                      </select>
                    </label>

                    {role !== 'SYSTEM_ADMIN' && (
                      <label className="adm-u-field">
                        <span>Assigned department</span>
                        <select
                          id="modal-user-dept"
                          className="adm-u-select"
                          value={department}
                          onChange={(e) => setDepartment(e.target.value as Department)}
                          disabled={isCreatingSingle}
                        >
                          <option value="SOFTWARE_ENGINEERING">Software Engineering</option>
                          <option value="CYBER_SECURITY">Cyber Security</option>
                          <option value="MULTIMEDIA">Multimedia</option>
                        </select>
                      </label>
                    )}
                  </form>
                </>
              ) : (
                <>
                  <p className="adm-u-modal-desc">
                    Upload a CSV or Excel roster matching the column layout below.
                  </p>

                  {/* Realistic Excel Workbook Window */}
                  <div className="xl-window" role="region" aria-label="Excel template preview">
                    <div className="xl-titlebar">
                      <div className="xl-title-left">
                        <span className="xl-badge">X</span>
                        <span className="xl-filename">college_bulk_users_template.xlsx</span>
                        <span className="xl-saved">Saved</span>
                      </div>
                      <button
                        type="button"
                        className="xl-dl-btn"
                        onClick={handleDownloadSampleCsv}
                      >
                        <Download size={12} />
                        <span>Download template</span>
                      </button>
                    </div>

                    <div className="xl-formula-bar">
                      <span className="xl-name-box">A1</span>
                      <span className="xl-fx">fx</span>
                      <span className="xl-formula-val">student_id</span>
                    </div>

                    <div className="xl-grid-wrap">
                      <table className="xl-grid">
                        <thead>
                          <tr>
                            <th className="xl-corner" />
                            <th>A</th>
                            <th>B</th>
                            <th>C</th>
                            <th>D</th>
                            <th>E</th>
                          </tr>
                        </thead>
                        <tbody>
                          <tr>
                            <td className="xl-row-num">1</td>
                            <td className="xl-cell xl-col-hdr xl-active-cell">student_id</td>
                            <td className="xl-cell xl-col-hdr">name</td>
                            <td className="xl-cell xl-col-hdr">email</td>
                            <td className="xl-cell xl-col-hdr">role</td>
                            <td className="xl-cell xl-col-hdr">department</td>
                          </tr>
                          {EXCEL_SAMPLE_ROWS.map((sample) => (
                            <tr key={sample.rowNum}>
                              <td className="xl-row-num">{sample.rowNum}</td>
                              <td className="xl-cell xl-mono">{sample.studentId}</td>
                              <td className="xl-cell">{sample.name}</td>
                              <td className="xl-cell xl-mono">{sample.email}</td>
                              <td className="xl-cell xl-mono">{sample.role}</td>
                              <td className="xl-cell xl-mono">{sample.department}</td>
                            </tr>
                          ))}
                          <tr>
                            <td className="xl-row-num">5</td>
                            <td className="xl-cell" />
                            <td className="xl-cell" />
                            <td className="xl-cell" />
                            <td className="xl-cell" />
                            <td className="xl-cell" />
                          </tr>
                        </tbody>
                      </table>
                    </div>

                    <div className="xl-sheetbar">
                      <span className="xl-sheet-tab is-active">Sheet1</span>
                      <span className="xl-sheet-add">+</span>
                      <span className="xl-ready">Ready</span>
                    </div>
                  </div>

                  <div className="adm-u-form" style={{ marginBottom: '14px' }}>
                    <label className="adm-u-field">
                      <span>Duplicate account handling</span>
                      <select
                        id="bulk-duplicate-mode"
                        className="adm-u-select"
                        value={onDuplicate}
                        onChange={(e) => setOnDuplicate(e.target.value as 'skip' | 'update')}
                        disabled={isImporting}
                      >
                        <option value="skip">Skip existing accounts (by Student ID or Email)</option>
                        <option value="update">Update existing profile details (keep password)</option>
                      </select>
                    </label>

                    <label className="adm-u-field">
                      <span>Batch temporary password</span>
                      <input
                        id="bulk-temp-password"
                        className="adm-u-input"
                        type="text"
                        placeholder="Auto-generated if left blank"
                        value={bulkTempPassword}
                        onChange={(e) => setBulkTempPassword(e.target.value)}
                        disabled={isImporting}
                      />
                    </label>
                  </div>

                  <div className="adm-u-dropzone">
                    <input
                      ref={fileInputRef}
                      id="bulk-user-file"
                      type="file"
                      accept=".csv,.xlsx,.xls,.txt"
                      onChange={handleBulkFileChange}
                      disabled={isImporting}
                      style={{ display: 'none' }}
                    />
                    <button
                      type="button"
                      className="adm-u-btn adm-u-btn-blue"
                      disabled={isImporting}
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <Upload size={13} />
                      <span>{bulkFileName ? `Selected: ${bulkFileName}` : 'Choose CSV / Excel file'}</span>
                    </button>
                  </div>

                  {bulkError && (
                    <div role="alert" className="adm-u-alert">
                      <AlertCircle size={14} aria-hidden="true" />
                      <span>{bulkError}</span>
                    </div>
                  )}

                  {bulkPreview.length > 0 && (
                    <div style={{ marginTop: '14px' }}>
                      <div className="adm-u-preview-count">
                        Ready to import: {bulkPreview.length}{' '}
                        {bulkPreview.length === 1 ? 'account' : 'accounts'}
                      </div>
                      <div className="adm-u-table-wrap" style={{ maxHeight: '160px' }}>
                        <table className="adm-u-table">
                          <thead>
                            <tr>
                              <th>Student ID</th>
                              <th>Name</th>
                              <th>Email</th>
                              <th>Role</th>
                              <th>Department</th>
                            </tr>
                          </thead>
                          <tbody>
                            {bulkPreview.slice(0, 50).map((row, i) => (
                              <tr key={`${row.email}-${i}`}>
                                <td><code>{row.studentId || '—'}</code></td>
                                <td><strong>{row.name}</strong></td>
                                <td>{row.email}</td>
                                <td><span className="adm-u-chip">{formatRoleLabel(row.role)}</span></td>
                                <td>{formatDepartment(row.department)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            <footer className="adm-u-modal-foot">
              <button
                type="button"
                className="adm-u-btn"
                disabled={isCreatingSingle || isImporting}
                onClick={() => setIsCreateModalOpen(false)}
              >
                Cancel
              </button>
              {modalTab === 'single' ? (
                <button
                  type="submit"
                  form="single-user-form"
                  className="adm-u-btn adm-u-btn-blue"
                  disabled={isCreatingSingle}
                >
                  {isCreatingSingle ? (
                    <>
                      <Loader2 size={13} className="animate-spin" aria-hidden="true" />
                      <span>Creating...</span>
                    </>
                  ) : (
                    <>
                      <UserPlus size={13} aria-hidden="true" />
                      <span>Create account</span>
                    </>
                  )}
                </button>
              ) : (
                <button
                  type="button"
                  className="adm-u-btn adm-u-btn-blue"
                  disabled={bulkPreview.length === 0 || isImporting}
                  onClick={() => void handleConfirmBulkImport()}
                >
                  {isImporting ? (
                    <>
                      <Loader2 size={13} className="animate-spin" aria-hidden="true" />
                      <span>Importing...</span>
                    </>
                  ) : (
                    <>
                      <Upload size={13} aria-hidden="true" />
                      <span>
                        {`Import ${bulkPreview.length > 0 ? `${bulkPreview.length} accounts` : 'accounts'}`}
                      </span>
                    </>
                  )}
                </button>
              )}
            </footer>
          </section>
        </div>
      )}

      <style jsx>{`
        .adm-users {
          --navy: #0f294a;
          --blue: #2678c8;
          --blue-hover: #1b67ad;
          --text: #26364b;
          --muted: #64748b;
          --line: #e1e9f2;

          display: flex;
          flex-direction: column;
          gap: 16px;
          max-width: 100%;
          color: var(--text);
          font-family: Arial, Helvetica, sans-serif;
          -webkit-font-smoothing: antialiased;
        }

        .adm-users *,
        .adm-users *::before,
        .adm-users *::after {
          box-sizing: border-box;
        }

        .adm-users-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 12px;
        }

        .adm-users-head h2 {
          margin: 0;
          color: var(--navy);
          font-size: 20px;
          font-weight: 700;
          letter-spacing: -0.02em;
        }

        .adm-users-actions {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 8px;
        }

        .adm-u-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
          height: 36px;
          padding: 0 14px;
          color: var(--navy);
          background: #f7f9fc;
          border: 1px solid #cbd5e1;
          border-radius: 8px;
          font-size: 12px;
          font-weight: 700;
          white-space: nowrap;
          cursor: pointer;
          transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;
        }

        .adm-u-btn:hover:not(:disabled) {
          background: #eaf3fc;
          border-color: var(--blue);
        }

        .adm-u-btn:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }

        .adm-u-btn-small {
          height: 30px;
          padding: 0 11px;
          font-size: 11px;
        }

        /* Signature blue button with white text and icons */
        .adm-users :global(button.adm-u-btn-blue),
        .adm-u-modal :global(button.adm-u-btn-blue) {
          color: #ffffff;
          background: #2678c8;
          border-color: #2678c8;
        }

        .adm-users :global(button.adm-u-btn-blue:hover:not(:disabled)),
        .adm-u-modal :global(button.adm-u-btn-blue:hover:not(:disabled)) {
          color: #ffffff;
          background: #1b67ad;
          border-color: #1b67ad;
        }

        .adm-users :global(button.adm-u-btn-blue svg),
        .adm-u-modal :global(button.adm-u-btn-blue svg),
        .adm-users :global(button.adm-u-btn-blue span),
        .adm-u-modal :global(button.adm-u-btn-blue span) {
          color: #ffffff;
        }

        .adm-u-link {
          align-self: center;
          padding: 4px 2px;
          color: var(--navy);
          background: transparent;
          border: 0;
          border-bottom: 1px solid currentColor;
          font-size: 12px;
          font-weight: 700;
          white-space: nowrap;
          cursor: pointer;
        }

        .adm-u-link:hover {
          color: var(--blue);
        }

        .adm-u-tray {
          display: flex;
          flex-wrap: wrap;
          align-items: flex-end;
          gap: 12px;
          padding: 14px 16px;
          background: linear-gradient(180deg, #f7f9fc 0%, #f0f5fa 100%);
          border: 1px solid var(--line);
          border-radius: 12px;
        }

        .adm-u-field {
          display: flex;
          flex-direction: column;
          gap: 6px;
          min-width: 0;
        }

        .adm-u-field > span {
          color: var(--navy);
          font-size: 12px;
          font-weight: 700;
        }

        .adm-u-field-wide {
          flex: 1 1 240px;
        }

        .adm-u-select,
        .adm-u-input {
          height: 36px;
          padding: 0 12px;
          color: var(--navy);
          background: #edf2f8;
          border: 1px solid #cbd5e1;
          border-radius: 8px;
          font-size: 12px;
        }

        .adm-u-select:focus,
        .adm-u-input:focus {
          outline: none;
          background: #ffffff;
          border-color: var(--blue);
          box-shadow: 0 0 0 3px rgba(38, 120, 200, 0.16);
        }

        .adm-u-search {
          display: flex;
          align-items: center;
          gap: 8px;
          height: 36px;
          padding: 0 12px;
          color: #53647a;
          background: #edf2f8;
          border: 1px solid #cbd5e1;
          border-radius: 8px;
        }

        .adm-u-search:focus-within {
          background: #ffffff;
          border-color: var(--blue);
          box-shadow: 0 0 0 3px rgba(38, 120, 200, 0.16);
        }

        .adm-u-search input {
          flex: 1;
          min-width: 0;
          color: var(--navy);
          background: transparent;
          border: 0;
          outline: 0;
          font-size: 12px;
        }

        /* Clean light bulk selection bar so blue buttons stand out clearly */
        .adm-u-selection {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 12px;
          padding: 12px 16px;
          background: #f8fafc;
          border: 1px solid #cbd5e1;
          border-radius: 10px;
        }

        .adm-u-selection-info {
          display: flex;
          align-items: baseline;
          flex-wrap: wrap;
          gap: 8px;
        }

        .adm-u-selection strong {
          color: var(--navy);
          font-size: 13px;
        }

        .adm-u-selection span {
          color: var(--muted);
          font-size: 12px;
        }

        .adm-u-card {
          background: linear-gradient(180deg, #f7f9fc 0%, #f0f5fa 100%);
          border: 1px solid var(--line);
          border-radius: 12px;
          overflow: hidden;
        }

        .adm-u-card-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          padding: 12px 18px;
          background: #edf2f8;
          border-bottom: 1px solid var(--line);
        }

        .adm-u-card-head strong {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          color: var(--navy);
          font-size: 13px;
        }

        .adm-u-card-head > span {
          color: var(--muted);
          font-size: 12px;
        }

        .adm-u-table-wrap {
          width: 100%;
          overflow-x: auto;
        }

        .adm-u-table {
          width: 100%;
          border-collapse: collapse;
          font-size: 12px;
        }

        .adm-u-table th {
          padding: 10px 16px;
          color: #53647a;
          background: #f2f6fb;
          border-bottom: 1px solid var(--line);
          font-size: 11px;
          font-weight: 700;
          letter-spacing: 0.05em;
          text-align: left;
          text-transform: uppercase;
          white-space: nowrap;
        }

        .adm-u-table td {
          padding: 11px 16px;
          border-bottom: 1px solid var(--line);
          white-space: nowrap;
          vertical-align: middle;
        }

        .adm-u-right {
          text-align: right !important;
        }

        .adm-u-col-check {
          width: 44px;
          padding-right: 0 !important;
        }

        .adm-u-row {
          cursor: pointer;
        }

        .adm-u-row:hover {
          background: #edf2f8;
        }

        .adm-u-row.is-selected {
          background: #e4effb;
        }

        .adm-u-user-cell {
          display: flex;
          align-items: center;
          gap: 10px;
        }

        .adm-u-avatar {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 30px;
          height: 30px;
          color: var(--navy);
          background: #edf2f8;
          border: 1px solid #cbd5e1;
          border-radius: 8px;
          flex-shrink: 0;
        }

        .adm-u-user-meta {
          display: flex;
          flex-direction: column;
          gap: 2px;
        }

        .adm-u-user-meta strong {
          color: var(--navy);
          font-size: 12px;
        }

        .adm-u-user-meta span {
          color: var(--muted);
          font-size: 11px;
        }

        .adm-u-chip {
          display: inline-block;
          padding: 3px 10px;
          color: var(--navy);
          background: #edf2f8;
          border: 1px solid #cbd5e1;
          border-radius: 999px;
          font-size: 11px;
          font-weight: 600;
        }

        .adm-u-status {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          font-size: 11px;
          font-weight: 700;
        }

        .adm-u-status i {
          width: 7px;
          height: 7px;
          border-radius: 999px;
        }

        .adm-u-status.is-active {
          color: var(--navy);
        }

        .adm-u-status.is-active i {
          background: #16a34a;
        }

        .adm-u-status.is-disabled {
          color: var(--muted);
        }

        .adm-u-status.is-disabled i {
          background: #94a3b8;
        }

        .adm-u-check-btn {
          display: inline-flex;
          padding: 4px;
          background: transparent;
          border: 0;
          cursor: pointer;
        }

        .adm-u-check {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 18px;
          height: 18px;
          color: #ffffff;
          background: #f7f9fc;
          border: 1.5px solid #94a3b8;
          border-radius: 4px;
        }

        .adm-u-check.is-checked,
        .adm-u-check.is-partial {
          background: var(--blue);
          border-color: var(--blue);
        }

        .adm-u-check i {
          width: 9px;
          height: 2px;
          background: #ffffff;
          border-radius: 1px;
        }

        .adm-u-empty {
          padding: 32px 16px !important;
          color: var(--muted);
          text-align: center;
        }

        .adm-u-foot {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 10px;
          padding: 11px 18px;
          color: var(--muted);
          background: #edf2f8;
          font-size: 11px;
        }

        .adm-u-backdrop {
          position: fixed;
          inset: 0;
          z-index: 100;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 20px;
          background: rgba(15, 35, 59, 0.48);
        }

        .adm-u-modal {
          display: flex;
          flex-direction: column;
          max-height: calc(100vh - 40px);
          overflow: hidden;
          background: linear-gradient(180deg, #f7f9fc 0%, #f0f5fa 100%);
          border: 1px solid #ffffff;
          border-radius: 16px;
          box-shadow: 0 24px 60px rgba(15, 41, 74, 0.24);
        }

        .adm-u-modal-head {
          display: flex;
          flex-direction: column;
          gap: 12px;
          padding: 16px 22px;
          background: #edf2f8;
          border-bottom: 1px solid var(--line);
        }

        .adm-u-modal-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
        }

        .adm-u-modal-top h2 {
          margin: 0;
          color: var(--navy);
          font-size: 17px;
          font-weight: 700;
        }

        .adm-u-close {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 34px;
          height: 34px;
          color: #53647a;
          background: linear-gradient(145deg, #ffffff 0%, #eef3f9 100%);
          border: 1px solid #ffffff;
          border-radius: 10px;
          box-shadow: 3px 4px 9px rgba(15, 41, 74, 0.1), -2px -2px 6px #ffffff;
          cursor: pointer;
          transition: color 0.18s ease, transform 0.18s ease;
        }

        .adm-u-close:hover:not(:disabled) {
          color: #b42318;
          transform: translateY(-1px);
        }

        .adm-u-tabs {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
        }

        .adm-u-tabs button {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          height: 32px;
          padding: 0 12px;
          color: var(--navy);
          background: #f7f9fc;
          border: 1px solid #cbd5e1;
          border-radius: 8px;
          font-size: 12px;
          font-weight: 700;
          cursor: pointer;
        }

        .adm-u-tabs button.is-active {
          color: #ffffff;
          background: var(--blue);
          border-color: var(--blue);
        }

        .adm-u-modal-body {
          padding: 18px 22px;
          overflow-y: auto;
        }

        .adm-u-modal-desc {
          margin: 0 0 14px;
          color: var(--muted);
          font-size: 12px;
          line-height: 1.5;
        }

        .adm-u-form {
          display: flex;
          flex-direction: column;
          gap: 12px;
        }

        .adm-u-alert {
          display: flex;
          align-items: center;
          gap: 8px;
          margin-top: 12px;
          padding: 10px 14px;
          color: #991b1b;
          background: #fef2f2;
          border: 1px solid #fecaca;
          border-radius: 8px;
          font-size: 12px;
          font-weight: 600;
        }

        .adm-u-modal-foot {
          display: flex;
          justify-content: flex-end;
          gap: 10px;
          padding: 14px 22px;
          background: #edf2f8;
          border-top: 1px solid var(--line);
        }

        /* Realistic Excel Spreadsheet UI */
        .xl-window {
          margin-bottom: 14px;
          background: #ffffff;
          border: 1px solid #9fb3c8;
          border-radius: 6px;
          overflow: hidden;
          box-shadow: 0 4px 12px rgba(15, 41, 74, 0.08);
          font-family: Calibri, 'Segoe UI', Arial, sans-serif;
        }

        .xl-titlebar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          padding: 6px 10px;
          background: #217346;
          color: #ffffff;
        }

        .xl-title-left {
          display: flex;
          align-items: center;
          gap: 7px;
          min-width: 0;
        }

        .xl-badge {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 18px;
          height: 18px;
          background: #ffffff;
          color: #217346;
          border-radius: 3px;
          font-size: 11px;
          font-weight: 800;
          flex-shrink: 0;
        }

        .xl-filename {
          font-size: 12px;
          font-weight: 600;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .xl-saved {
          font-size: 10px;
          color: #d1fae5;
          font-style: italic;
        }

        .xl-dl-btn {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          height: 24px;
          padding: 0 9px;
          background: rgba(255, 255, 255, 0.16);
          color: #ffffff;
          border: 1px solid rgba(255, 255, 255, 0.35);
          border-radius: 4px;
          font-size: 11px;
          font-weight: 600;
          cursor: pointer;
          white-space: nowrap;
        }

        .xl-dl-btn:hover {
          background: rgba(255, 255, 255, 0.26);
        }

        .xl-formula-bar {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 4px 8px;
          background: #f8fafc;
          border-bottom: 1px solid #cbd5e1;
          font-size: 11px;
        }

        .xl-name-box {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          min-width: 36px;
          height: 20px;
          padding: 0 6px;
          background: #ffffff;
          border: 1px solid #cbd5e1;
          color: #1e293b;
          font-weight: 600;
        }

        .xl-fx {
          color: #64748b;
          font-style: italic;
          font-family: Georgia, serif;
          font-weight: 700;
          padding: 0 4px;
          border-right: 1px solid #cbd5e1;
        }

        .xl-formula-val {
          flex: 1;
          padding: 2px 6px;
          background: #ffffff;
          border: 1px solid #e2e8f0;
          color: #0f172a;
          font-family: Consolas, monospace;
        }

        .xl-grid-wrap {
          width: 100%;
          overflow-x: auto;
          background: #ffffff;
        }

        .xl-grid {
          width: 100%;
          border-collapse: collapse;
          table-layout: fixed;
          font-size: 11px;
          color: #1e293b;
        }

        .xl-grid thead th {
          height: 22px;
          background: #f3f4f6;
          color: #4b5563;
          font-weight: 600;
          font-size: 11px;
          text-align: center;
          border-right: 1px solid #d1d5db;
          border-bottom: 1px solid #b8c2cc;
        }

        .xl-corner {
          width: 34px;
          background: #e5e7eb !important;
        }

        .xl-row-num {
          width: 34px;
          background: #f3f4f6;
          color: #4b5563;
          font-weight: 600;
          text-align: center;
          border-right: 1px solid #b8c2cc;
          border-bottom: 1px solid #d1d5db;
          user-select: none;
        }

        .xl-cell {
          height: 24px;
          padding: 0 7px;
          background: #ffffff;
          border-right: 1px solid #d4dce4;
          border-bottom: 1px solid #d4dce4;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          vertical-align: middle;
        }

        .xl-col-hdr {
          font-weight: 700;
          color: #111827;
          background: #f9fafb;
        }

        .xl-active-cell {
          outline: 2px solid #217346;
          outline-offset: -2px;
          background: #ffffff;
        }

        .xl-mono {
          font-family: Consolas, monospace;
          font-size: 10.5px;
        }

        .xl-sheetbar {
          display: flex;
          align-items: center;
          gap: 4px;
          padding: 4px 8px 0;
          background: #e6eaef;
          border-top: 1px solid #cbd5e1;
          font-size: 11px;
        }

        .xl-sheet-tab {
          padding: 4px 12px;
          background: #ffffff;
          color: #217346;
          font-weight: 700;
          border-top: 2px solid #217346;
          border-left: 1px solid #cbd5e1;
          border-right: 1px solid #cbd5e1;
          border-radius: 3px 3px 0 0;
        }

        .xl-sheet-add {
          padding: 2px 7px;
          color: #4b5563;
          font-weight: 700;
          cursor: default;
        }

        .xl-ready {
          margin-left: auto;
          padding-bottom: 4px;
          color: #4b5563;
          font-size: 10px;
        }

        .adm-u-dropzone {
          padding: 16px;
          text-align: center;
          background: #edf2f8;
          border: 1px dashed #94a3b8;
          border-radius: 8px;
        }

        .adm-u-preview-count {
          margin-bottom: 8px;
          color: var(--navy);
          font-size: 11px;
          font-weight: 700;
        }
      `}</style>
    </div>
  );
};