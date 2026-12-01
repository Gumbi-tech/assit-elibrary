import { NextRequest, NextResponse } from 'next/server';
import { PrismaClient } from '@prisma/client';
import { hashPassword } from '@/lib/auth';

const prisma = new PrismaClient();

function normalizePhone(val?: string | null): string {
  return (val || '').replace(/[^\d+]/g, '').trim();
}

function normalizeDept(val?: string | null): string {
  return (val || '').trim().toUpperCase().replace(/[\s-]+/g, '_');
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const email = String(body?.email || '').trim().toLowerCase();
    const studentId = String(body?.studentId || '').trim();
    const phone = String(body?.phone || '').trim();
    const program = String(body?.program || '').trim().toLowerCase();
    const yearOfStudy =
      body?.yearOfStudy !== undefined && String(body.yearOfStudy).trim() !== ''
        ? Number(body.yearOfStudy)
        : null;
    const department = String(body?.department || '').trim();
    const newPassword = String(body?.newPassword || '');
    const confirmPassword = String(body?.confirmPassword ?? newPassword);

    if (!email) {
      return NextResponse.json(
        { ok: false, error: 'Registered email address is required.' },
        { status: 400 }
      );
    }

    const dbUser = await prisma.user.findFirst({
      where: {
        email: { equals: email, mode: 'insensitive' },
      },
      select: {
        id: true,
        studentId: true,
        email: true,
        fullName: true,
        role: true,
        status: true,
        department: true,
        departmentId: true,
        departmentRef: {
          select: {
            name: true,
            code: true,
          },
        },
        program: true,
        yearOfStudy: true,
        phone: true,
      },
    });

    if (!dbUser) {
      return NextResponse.json(
        { ok: false, error: 'Account details could not be verified.' },
        { status: 404 }
      );
    }

    if (dbUser.status !== 'ACTIVE') {
      return NextResponse.json(
        {
          ok: false,
          error: `This account is ${dbUser.status.toLowerCase()}. Contact support or administration.`,
        },
        { status: 403 }
      );
    }

    let providedChecks = 0;
    let passedChecks = 0;

    if (studentId) {
      providedChecks += 1;
      if (dbUser.studentId && dbUser.studentId.trim().toLowerCase() === studentId.toLowerCase()) {
        passedChecks += 1;
      }
    }

    if (phone) {
      providedChecks += 1;
      if (dbUser.phone && normalizePhone(dbUser.phone) === normalizePhone(phone)) {
        passedChecks += 1;
      }
    }

    if (program) {
      providedChecks += 1;
      if (dbUser.program && dbUser.program.trim().toLowerCase() === program) {
        passedChecks += 1;
      }
    }

    if (yearOfStudy !== null && !Number.isNaN(yearOfStudy)) {
      providedChecks += 1;
      if (dbUser.yearOfStudy !== null && Number(dbUser.yearOfStudy) === yearOfStudy) {
        passedChecks += 1;
      }
    }

    if (department) {
      providedChecks += 1;
      const reqDept = normalizeDept(department);
      const userDeptCandidates = [
        dbUser.department,
        dbUser.departmentRef?.name,
        dbUser.departmentRef?.code,
      ]
        .filter(Boolean)
        .map((d) => normalizeDept(d));

      if (userDeptCandidates.includes(reqDept)) {
        passedChecks += 1;
      }
    }

    if (providedChecks < 2) {
      return NextResponse.json(
        {
          ok: false,
          error:
            'Provide at least two matching account details (Student ID, phone number, program, year of study, or department).',
        },
        { status: 400 }
      );
    }

    if (passedChecks < providedChecks) {
      return NextResponse.json(
        { ok: false, error: 'One or more account verification details did not match.' },
        { status: 401 }
      );
    }

    // Step 1: verify ownership before renewing password
    if (!newPassword) {
      return NextResponse.json({
        ok: true,
        verified: true,
        account: {
          email: dbUser.email,
          fullName: dbUser.fullName,
        },
      });
    }

    if (newPassword !== confirmPassword) {
      return NextResponse.json(
        { ok: false, error: 'New passwords do not match.' },
        { status: 400 }
      );
    }

    if (newPassword.length < 8) {
      return NextResponse.json(
        { ok: false, error: 'New password must be at least 8 characters long.' },
        { status: 400 }
      );
    }

    const passwordHash = await hashPassword(newPassword);

    const updated = await prisma.user.update({
      where: { id: dbUser.id },
      data: {
        passwordHash,
        mustChangePassword: false,
        passwordChangedAt: new Date(),
      },
      select: {
        id: true,
        email: true,
        studentId: true,
        fullName: true,
        role: true,
        status: true,
        department: true,
        departmentId: true,
        program: true,
        yearOfStudy: true,
        phone: true,
        mustChangePassword: true,
        passwordChangedAt: true,
      },
    });

    return NextResponse.json({
      ok: true,
      message: 'Password renewed successfully.',
      user: {
        ...updated,
        name: updated.fullName,
      },
    });
  } catch (err) {
    console.error('Forgot password error:', err);
    return NextResponse.json(
      { ok: false, error: 'Unable to process password renewal.' },
      { status: 500 }
    );
  } finally {
    await prisma.$disconnect();
  }
}
