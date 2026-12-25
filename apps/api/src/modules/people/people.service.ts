import { Injectable } from '@nestjs/common';
import type { LecturerRow, MentorRow, Paged, Profile, StudentDetail, StudentRow } from '@edupractic/contract';
import { statusCell } from '../../common/cells.ts';
import { acts, currentUser } from '../../common/context.ts';
import { duplicate, found, notFound, rule } from '../../common/errors.ts';
import { toDayOrNull } from '../../common/format.ts';
import { stored, t } from '../../common/i18n.ts';
import { contains, matching, page, paged, pickRows, skipTake } from '../../common/list.ts';
import { deliver } from '../../common/table-file.ts';
import { audit } from '../../db/log.ts';
import { PrismaService } from '../../db/prisma.service.ts';
import { enrollmentInclude, enrollmentRow, personName } from '../../db/rows.ts';
import { enrollmentScope, isOffice } from '../../db/scope.ts';
import type { Prisma } from '../../generated/prisma/client.ts';
import { hashPassword, randomPassword } from '../auth/passwords.ts';
import { createAccount, updateAccount } from '../users/accounts.ts';
import type { ContactDto } from '../users/users.dto.ts';
import { mentorInclude, mentorRow } from './mentor-row.ts';
import type { CreateLecturerDto, CreateMentorDto, CreateStudentDto, LecturerDto, LecturersExportQuery, LecturersQuery, MentorDto, MentorsExportQuery, MentorsQuery, NextStudentCodeQuery, ProfileDto, StudentDto, StudentsExportQuery, StudentsQuery } from './people.dto.ts';
import { allocateLecturerCode, allocateMentorUsername } from './person-code.ts';
import { allocateStudentCode } from './student-code.ts';

const studentInclude = { user: true, studentClass: { include: { major: true } } } satisfies Prisma.StudentProfileInclude;
const studentRow = (s: Prisma.StudentProfileGetPayload<{ include: typeof studentInclude }>): StudentRow => ({
  id: s.userId, studentCode: s.studentCode, fullName: s.user.fullName, classId: s.classId, className: s.studentClass.name, cohort: s.studentClass.cohort,
  majorName: s.studentClass.major.name, facultyName: s.studentClass.major.faculty,
  email: s.user.email, phone: s.user.phone, dateOfBirth: toDayOrNull(s.dateOfBirth), gender: s.gender, accountStatus: s.user.status,
});
const checkBirthday = (day: Date | null) => void (day && day > new Date() && rule(t('Ngày sinh không được ở tương lai.')));

@Injectable()
export class PeopleService {
  constructor(private readonly db: PrismaService) {}

  // The signed-in person -------------------------------------------------------
  async profile(): Promise<Profile> {
    const { username, fullName, email, phone, roles, lecturerProfile, mentorProfile, studentProfile } = await this.db.user.findUniqueOrThrow({
      where: { id: currentUser().id },
      include: {
        roles: { orderBy: { role: 'asc' } }, lecturerProfile: true, mentorProfile: { include: { hostSchool: true } },
        studentProfile: { include: { studentClass: { include: { major: true } } } },
      },
    });
    const studentClass = studentProfile?.studentClass;
    return {
      username, fullName, email, phone, roles: roles.map((row) => row.role),
      lecturerCode: lecturerProfile?.lecturerCode ?? null, academicTitle: lecturerProfile?.academicTitle ?? null,
      position: mentorProfile?.position ?? null, hostSchoolName: mentorProfile?.hostSchool.name ?? null,
      studentCode: studentProfile?.studentCode ?? null, className: studentClass?.name ?? null, cohort: studentClass?.cohort ?? null, majorName: studentClass?.major.name ?? null,
    };
  }

  /** Contact details of every role, and the position of a school mentor. The name and the codes belong to the office. */
  updateProfile({ position, ...contact }: ProfileDto) {
    const { id, fullName } = currentUser();
    return this.db.write(async (tx) => {
      await updateAccount(tx, id, contact);
      if (acts('MENTOR')) await tx.mentorProfile.update({ where: { userId: id }, data: { position } });
      await audit(tx, 'user.profile', stored('{name} cập nhật thông tin cá nhân', { name: fullName }), { entityId: id });
    });
  }

  // Students -------------------------------------------------------------------
  async students(query: StudentsQuery): Promise<Paged<StudentRow>> {
    const where: Prisma.StudentProfileWhereInput = {
      classId: query.classId ?? undefined, enrollments: query.notInPlan ? { none: { planId: query.notInPlan } } : undefined,
    };
    if (query.search) {
      const rows = await this.db.$queryRaw<{ id: string }[]>`
        SELECT s.user_id AS id FROM student_profiles s JOIN users u ON u.id = s.user_id JOIN student_classes c ON c.id = s.class_id
        WHERE ${contains(query.search, 's.student_code', 'u.full_name', 'c.name', 'c.cohort')}`;
      where.userId = { in: rows.map((row) => row.id) };
    }
    const [rows, total] = await Promise.all([
      this.db.studentProfile.findMany({ where, include: studentInclude, orderBy: { studentCode: 'asc' }, ...skipTake(query) }),
      this.db.studentProfile.count({ where }),
    ]);
    return paged(query, rows.map(studentRow), total);
  }

  async exportStudents(query: StudentsExportQuery) {
    const listed = await this.students({ ...query, page: 1, pageSize: 1000 });
    const rows = [...listed.data];
    for (let page = 2; rows.length < listed.meta.total; page++) rows.push(...(await this.students({ ...query, page, pageSize: 1000 })).data);
    const picked = pickRows(query, rows, (row) => row.id);
    return deliver(this.db, {
      title: 'Hồ sơ sinh viên', kind: 'Hồ sơ sinh viên', fileName: 'Sinh-vien', format: query.format, filter: query.search ?? '',
      columns: [
        { header: 'Mã SV', kind: 'text' }, { header: 'Họ và tên', kind: 'text' }, { header: 'Lớp', kind: 'text' }, { header: 'Khóa học', kind: 'text' },
        { header: 'Ngành', kind: 'text' }, { header: 'Điện thoại', kind: 'text' }, { header: 'Email', kind: 'text' },
      ],
      rows: picked.map((row) => [row.studentCode, row.fullName, row.className, row.cohort, row.majorName, row.phone, row.email]),
    });
  }

  /** Students see their own record only. */
  async student(id: string): Promise<StudentDetail> {
    if (!isOffice() && id !== currentUser().id) notFound();
    const student = found(await this.db.studentProfile.findUnique({ where: { userId: id }, include: studentInclude }));
    const enrollments = await this.db.enrollment.findMany({
      where: { AND: [{ studentId: id }, enrollmentScope()] }, include: enrollmentInclude, orderBy: { plan: { startDate: 'desc' } },
    });
    return { ...studentRow(student), enrollments: enrollments.map(enrollmentRow) };
  }

  async nextStudentCode(classId: NextStudentCodeQuery['classId']) {
    const classroom = found(await this.db.studentClass.findUnique({ where: { id: classId }, include: { major: true } }));
    return { studentCode: await allocateStudentCode(this.db, classroom) };
  }

  async createStudent({ studentCode, classId, dateOfBirth, gender, ...person }: CreateStudentDto) {
    checkBirthday(dateOfBirth);
    const temporaryPassword = randomPassword();
    const passwordHash = await hashPassword(temporaryPassword);
    return this.db.write(async (tx) => {
      const classroom = found(await tx.studentClass.findUnique({ where: { id: classId }, include: { major: true } }));
      const code = studentCode || await allocateStudentCode(tx, classroom);
      if (await tx.studentProfile.findUnique({ where: { studentCode: code } })) duplicate(t('Mã sinh viên {code} đã tồn tại.', { code }));
      const { id } = await createAccount(tx, code.toLowerCase(), person, ['STUDENT']);
      await tx.user.update({ where: { id }, data: { passwordHash, status: 'ACTIVE', mustChangePassword: true } });
      await tx.studentProfile.create({ data: { userId: id, studentCode: code, classId, dateOfBirth, gender } });
      await audit(tx, 'student.create', stored('Thêm hồ sơ sinh viên {name}', { name: person.fullName }), { entityId: id });
      return { id, studentCode: code, username: code.toLowerCase(), temporaryPassword };
    });
  }

  updateStudent(id: string, { studentCode, classId, dateOfBirth, gender, ...person }: StudentDto) {
    checkBirthday(dateOfBirth);
    return this.db.write(async (tx) => {
      found(await tx.studentProfile.findUnique({ where: { userId: id } }));
      found(await tx.studentClass.findUnique({ where: { id: classId } }));
      if (await tx.studentProfile.findFirst({ where: { studentCode, userId: { not: id } } })) duplicate(t('Mã sinh viên {code} đã tồn tại.', { code: studentCode }));
      await updateAccount(tx, id, person);
      await tx.studentProfile.update({ where: { userId: id }, data: { studentCode, classId, dateOfBirth, gender } });
      await audit(tx, 'student.update', stored('Cập nhật hồ sơ sinh viên {name}', { name: person.fullName }), { entityId: id });
    });
  }

  updateMyContact(contact: ContactDto) {
    const { id, fullName } = currentUser();
    return this.db.write(async (tx) => {
      await updateAccount(tx, id, contact);
      await audit(tx, 'student.update', stored('Cập nhật hồ sơ sinh viên {name}', { name: fullName }), { entityId: id });
    });
  }

  // Lecturers ------------------------------------------------------------------
  async lecturers(query: LecturersQuery): Promise<Paged<LecturerRow>> {
    const rows = await this.db.lecturerProfile.findMany({
      include: { user: true, _count: { select: { groups: { where: { planId: query.planId ?? undefined } } } } }, orderBy: { lecturerCode: 'asc' },
    });
    const data = rows.map<LecturerRow>((l) => ({
      id: l.userId, lecturerCode: l.lecturerCode, academicTitle: l.academicTitle, fullName: l.user.fullName, email: l.user.email, phone: l.user.phone,
      displayName: personName({ ...l.user, lecturerProfile: l }), accountStatus: l.user.status, groupCount: l._count.groups,
    }));
    return page(query, data, (l) => [l.lecturerCode, l.fullName]);
  }

  async exportLecturers(query: LecturersExportQuery) {
    const listed = await this.lecturers({ ...query, page: 1, pageSize: 5000 });
    const rows = [...listed.data];
    for (let pageNo = 2; rows.length < listed.meta.total; pageNo++) rows.push(...(await this.lecturers({ ...query, page: pageNo, pageSize: 5000 })).data);
    const picked = pickRows(query, rows, (row) => row.id);
    return deliver(this.db, {
      title: 'Giảng viên hướng dẫn', kind: 'Giảng viên', fileName: 'Giang-vien', format: query.format, filter: query.search ?? '',
      columns: [
        { header: 'Mã GV', kind: 'text' }, { header: 'Họ và tên', kind: 'text' }, { header: 'Học hàm', kind: 'text' },
        { header: 'Email', kind: 'text' }, { header: 'Điện thoại', kind: 'text' }, { header: 'Số nhóm', kind: 'int' }, { header: 'Tài khoản', kind: 'text' },
      ],
      rows: picked.map((row) => [row.lecturerCode, row.fullName, row.academicTitle, row.email, row.phone, row.groupCount, statusCell('user', row.accountStatus)]),
    });
  }

  async nextLecturerCode() {
    return { lecturerCode: await allocateLecturerCode(this.db) };
  }

  async createLecturer({ lecturerCode, academicTitle, ...person }: CreateLecturerDto) {
    const temporaryPassword = randomPassword();
    const passwordHash = await hashPassword(temporaryPassword);
    return this.db.write(async (tx) => {
      const code = lecturerCode || await allocateLecturerCode(tx);
      if (await tx.lecturerProfile.findUnique({ where: { lecturerCode: code } })) duplicate(t('Mã giảng viên {code} đã tồn tại.', { code }));
      const { id } = await createAccount(tx, code.toLowerCase(), person, ['LECTURER']);
      await tx.user.update({ where: { id }, data: { passwordHash, status: 'ACTIVE', mustChangePassword: true } });
      await tx.lecturerProfile.create({ data: { userId: id, lecturerCode: code, academicTitle } });
      await audit(tx, 'lecturer.create', stored('Thêm hồ sơ giảng viên {name}', { name: person.fullName }), { entityId: id });
      return { id, lecturerCode: code, username: code.toLowerCase(), temporaryPassword };
    });
  }

  updateLecturer(id: string, { lecturerCode, academicTitle, ...person }: LecturerDto) {
    return this.db.write(async (tx) => {
      found(await tx.lecturerProfile.findUnique({ where: { userId: id } }));
      if (await tx.lecturerProfile.findFirst({ where: { lecturerCode, userId: { not: id } } })) duplicate(t('Mã giảng viên {code} đã tồn tại.', { code: lecturerCode }));
      await updateAccount(tx, id, person);
      await tx.lecturerProfile.update({ where: { userId: id }, data: { lecturerCode, academicTitle } });
      await audit(tx, 'lecturer.update', stored('Cập nhật hồ sơ giảng viên {name}', { name: person.fullName }), { entityId: id });
    });
  }

  // Mentors --------------------------------------------------------------------
  async mentors(query: MentorsQuery): Promise<Paged<MentorRow>> {
    const rows = await this.db.mentorProfile.findMany({
      where: { hostSchoolId: query.hostSchoolId ?? undefined }, include: mentorInclude, orderBy: [{ hostSchool: { code: 'asc' } }, { user: { seq: 'asc' } }],
    });
    return page(query, rows.map(mentorRow), (m) => [m.fullName, m.hostSchoolName, m.position]);
  }

  async exportMentors(query: MentorsExportQuery) {
    const rows = await this.db.mentorProfile.findMany({
      where: { hostSchoolId: query.hostSchoolId ?? undefined }, include: mentorInclude, orderBy: [{ hostSchool: { code: 'asc' } }, { user: { seq: 'asc' } }],
    });
    const picked = pickRows(query, matching(query, rows.map(mentorRow), (row) => [row.fullName, row.hostSchoolName, row.position]), (row) => row.id);
    return deliver(this.db, {
      title: 'Giáo viên cơ sở', kind: 'Giáo viên cơ sở', fileName: 'Giao-vien-co-so', format: query.format, filter: query.search ?? '',
      columns: [
        { header: 'Họ và tên', kind: 'text' }, { header: 'Cơ sở', kind: 'text' }, { header: 'Chức vụ', kind: 'text' },
        { header: 'Email', kind: 'text' }, { header: 'Điện thoại', kind: 'text' }, { header: 'Tài khoản', kind: 'text' },
      ],
      rows: picked.map((row) => [row.fullName, row.hostSchoolName, row.position, row.email, row.phone, statusCell('user', row.accountStatus)]),
    });
  }

  async nextMentorUsername() {
    return { username: await allocateMentorUsername(this.db) };
  }

  async createMentor({ username, hostSchoolId, position, ...person }: CreateMentorDto) {
    const temporaryPassword = randomPassword();
    const passwordHash = await hashPassword(temporaryPassword);
    return this.db.write(async (tx) => {
      found(await tx.hostSchool.findUnique({ where: { id: hostSchoolId } }));
      const login = username || await allocateMentorUsername(tx);
      const { id } = await createAccount(tx, login, person, ['MENTOR']);
      await tx.user.update({ where: { id }, data: { passwordHash, status: 'ACTIVE', mustChangePassword: true } });
      await tx.mentorProfile.create({ data: { userId: id, hostSchoolId, position } });
      await audit(tx, 'mentor.create', stored('Thêm hồ sơ giáo viên cơ sở {name}', { name: person.fullName }), { entityId: id });
      return { id, username: login, temporaryPassword };
    });
  }

  updateMentor(id: string, { hostSchoolId, position, ...person }: MentorDto) {
    return this.db.write(async (tx) => {
      found(await tx.mentorProfile.findUnique({ where: { userId: id } }));
      found(await tx.hostSchool.findUnique({ where: { id: hostSchoolId } }));
      await updateAccount(tx, id, person);
      await tx.mentorProfile.update({ where: { userId: id }, data: { hostSchoolId, position } });
      await audit(tx, 'mentor.update', stored('Cập nhật hồ sơ giáo viên cơ sở {name}', { name: person.fullName }), { entityId: id });
    });
  }
}
