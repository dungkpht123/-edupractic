import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { finished } from 'node:stream/promises';
import PDFDocument from 'pdfkit';
import { departments, requirements } from './demo-data.ts';

const font = await readFile(new URL('../src/assets/NotoSans-Regular.ttf', import.meta.url));
const observations = [
  ['giáo viên yêu cầu từng em tự viết câu trả lời trước khi trao đổi theo cặp', 'các em ít phát biểu cũng có ý kiến để chia sẻ trong nhóm'],
  ['lớp được chia thành bốn nhóm và mỗi nhóm nhận một nhiệm vụ cụ thể', 'những nhóm phân vai từ đầu hoàn thành phần trình bày đúng giờ'],
  ['giáo viên dừng lại sau câu hỏi mở để học sinh có thời gian suy nghĩ', 'các câu trả lời sau đó có thêm ví dụ thay vì chỉ nêu kết luận'],
  ['hai nhóm đổi sản phẩm và nhận xét theo ba tiêu chí trên bảng', 'học sinh chỉ ra được điểm cần sửa nhưng còn ngại giải thích lí do'],
  ['giáo viên dùng phiếu cuối giờ để kiểm tra mức độ hiểu bài', 'một số em làm được bài theo mẫu nhưng còn nhầm khi tình huống thay đổi'],
];

interface Report {
  school: string;
  fullName: string;
  studentCode: string;
  department: number;
  item: number;
  index: number;
  date: Date;
}

export async function saveReport(root: string, created: string[], report: Report) {
  const { school, fullName, studentCode, department, item, index, date } = report;
  const { lesson, subject, mentor } = departments[department]!;
  const [method, reaction] = observations[(department + index) % observations.length]!;
  const reportTitle = requirements[item]!.title;
  const doc = new PDFDocument({ size: 'A4', margin: 52, info: { Title: reportTitle, Author: fullName, CreationDate: date } });
  const chunks: Buffer[] = [];
  doc.on('data', (chunk: Buffer) => chunks.push(chunk));
  const done = finished(doc);
  doc.font(font).fontSize(11).fillColor('#08734B').text('EDUPRACTIC    /    HỒ SƠ KIẾN TẬP SƯ PHẠM');
  doc.moveDown().fontSize(20).text(reportTitle.toUpperCase());
  doc.moveDown().fontSize(11).fillColor('#213B33');
  const line = (text: string) => doc.text(text, { lineGap: 4 });
  line(`Sinh viên: ${fullName}    ·    Mã số: ${studentCode}`);
  line(`Trường: ${school}    ·    Lớp: 10A1`);
  line(`Môn: ${subject}    ·    Giáo viên hướng dẫn: ${mentor}`);
  line(`Ngày nộp: ${date.toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}`);
  const sections = item === 0 ? [
    ['Tiến trình quan sát', `Trong tiết “${lesson}”, ${method}. Giáo viên mời đại diện trình bày và tổng kết các ý chính trên bảng.`],
    ['Phản hồi của học sinh', `Em nhận thấy ${reaction}. Phần trao đổi cần thêm khoảng hai phút để các nhóm đối chiếu kết quả.`],
    ['Đề xuất', 'Ghi rõ yêu cầu về sản phẩm trước khi giao nhiệm vụ. Cuối tiết, dành một phút để mỗi em ghi lại một điểm còn thắc mắc.'],
  ] : [
    ['Điều em học được', `Khi dự giờ bài “${lesson}”, em quan sát thấy ${method}. Kết quả là ${reaction}.`],
    ['Công tác chủ nhiệm', 'Trong giờ sinh hoạt, lớp trưởng tổng hợp ý kiến của các tổ. Giáo viên gợi ý mỗi tổ chọn một việc có thể thực hiện ngay trong tuần và tự theo dõi kết quả.'],
    ['Kế hoạch rèn luyện', 'Em sẽ soạn hai phiên bản câu hỏi cho cùng một mục tiêu, thử tổ chức một hoạt động nhóm trong năm phút và nhờ bạn học góp ý về cách hướng dẫn.'],
  ];
  for (const [title, body] of sections) {
    doc.moveDown().fillColor('#08734B').fontSize(13).text(title!);
    doc.moveDown(0.3).fillColor('#213B33').fontSize(11);
    line(body!);
  }
  doc.fontSize(9).fillColor('#60746C').text('DỮ LIỆU MÔ PHỎNG    /    Chỉ dùng để trải nghiệm EduPractic', 52, 760);
  doc.end();
  await done;
  const content = Buffer.concat(chunks);
  const id = randomUUID();
  const storageKey = `${id.slice(0, 2)}/${id}`;
  await mkdir(join(root, id.slice(0, 2)), { recursive: true });
  const file = join(root, storageKey);
  await writeFile(file, content, { flag: 'wx' });
  created.push(file);
  return {
    storageKey, originalName: `${item === 0 ? 'Phieu-du-gio' : 'Thu-hoach'}-${studentCode}.pdf`,
    sizeBytes: content.length, mimeType: 'application/pdf', sha256: createHash('sha256').update(content).digest('hex'), createdAt: date,
  };
}
