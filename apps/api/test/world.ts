// Creates real records through the API: the same steps an office takes before the first placement.
import type { Client, startServer } from './server.ts';
import { dayFromNow, hoursFromNow, PASSWORD } from './server.ts';

type Server = Awaited<ReturnType<typeof startServer>>;
export const idOf = async (client: Client, url: string, test: (row: any) => boolean) => (await client.get(url)).data.find(test).id as string;

export const evaluationConfig = {
  lecturerWeight: 40, mentorWeight: 60,
  criteria: [
    { evaluatorKind: 'LECTURER', name: 'Hồ sơ kiến tập', maxScore: 10 }, { evaluatorKind: 'LECTURER', name: 'Báo cáo thu hoạch', maxScore: 20 },
    { evaluatorKind: 'MENTOR', name: 'Tác phong sư phạm', maxScore: 10 },
  ],
  gradeLevels: [{ label: 'Giỏi', minScore: 8, isPassing: true }, { label: 'Đạt', minScore: 5, isPassing: true }, { label: 'Chưa đạt', minScore: 0, isPassing: false }],
};

/** Catalogs, two schools, two lecturers, two mentors and three students. */
export async function createPeople({ admin, firstVisit, client }: Server) {
  await admin.post('/academic-years', { name: 'Năm học kiểm thử', startDate: dayFromNow(-200), endDate: dayFromNow(200) });
  await admin.post('/majors', { code: 'SPT', name: 'Sư phạm Toán' });
  const academicYearId = await idOf(admin, '/academic-years', () => true);
  const majorId = await idOf(admin, '/majors', () => true);
  await admin.post('/classes', { code: 'T01', name: 'Toán K50', majorId });
  const classId = await idOf(admin, '/classes', () => true);

  const manager = await admin.post('/users', { username: 'quanly', fullName: 'Trần Thị Quản Lý', roles: ['MANAGER'] });
  const leader = await admin.post('/users', { username: 'lanhdao', fullName: 'Lê Văn Lãnh Đạo', roles: ['LEADER'] });
  const managerClient = await firstVisit(admin, manager.id, 'quanly');

  const schools: string[] = [];
  for (const [code, name] of [['TH01', 'Trường THPT Nguyễn Đức Cảnh'], ['TH02', 'Trường THPT Lê Lợi']]) {
    await managerClient.post('/host-schools', { code, name, address: 'Hà Nội' });
    schools.push(await idOf(managerClient, '/host-schools', (s) => s.code === code));
  }
  const lecturers: { id: string; client: Client }[] = [];
  for (const [code, fullName] of [['GV01', 'Phạm Minh Đức'], ['GV02', 'Hoàng Thu Hà']]) {
    const created = await managerClient.post('/lecturers', { lecturerCode: code, academicTitle: 'TS.', fullName });
    const person = await client().login(code!.toLowerCase(), created.temporaryPassword);
    await person.post('/auth/change-password', { currentPassword: created.temporaryPassword, newPassword: PASSWORD });
    lecturers.push({ id: created.id, client: person });
  }
  const mentors: { id: string; client: Client }[] = [];
  for (const [index, username] of ['coso1', 'coso2'].entries()) {
    const created = await managerClient.post('/mentors', { username, fullName: `Đỗ Văn Cơ Sở ${index + 1}`, hostSchoolId: schools[index] });
    const person = await client().login(username, created.temporaryPassword);
    await person.post('/auth/change-password', { currentPassword: created.temporaryPassword, newPassword: PASSWORD });
    mentors.push({ id: created.id, client: person });
  }
  const students: { id: string; client: Client }[] = [];
  for (const [code, fullName] of [['SV001', 'Nguyễn Thị Ánh'], ['SV002', 'Vũ Đình Bảo'], ['SV003', 'Đặng Quốc Cường']]) {
    const created = await managerClient.post('/students', { studentCode: code, fullName, classId, gender: 'OTHER', dateOfBirth: '2005-03-02', email: `${code}@example.edu.vn`, phone: '0900000000' });
    const person = await client().login(code!.toLowerCase(), created.temporaryPassword);
    await person.post('/auth/change-password', { currentPassword: created.temporaryPassword, newPassword: PASSWORD });
    students.push({ id: created.id, client: person });
  }
  return { academicYearId, classId, schools, lecturers, mentors, students, manager: managerClient, leader: await firstVisit(admin, leader.id, 'lanhdao') };
}

/** A draft plan that is ready to be submitted. */
export async function createDraft(manager: Client, academicYearId: string, code: string) {
  const { id } = await manager.post('/plans', { code, name: `Kiến tập ${code}`, academicYearId, startDate: dayFromNow(-10), endDate: dayFromNow(60) });
  await manager.put(`/plans/${id}/evaluation-config`, evaluationConfig);
  await manager.post(`/plans/${id}/requirements`, { title: 'Nhật ký kiến tập', dueAt: hoursFromNow(48), isMandatory: true, reviewerKind: 'LECTURER' });
  return id as string;
}
