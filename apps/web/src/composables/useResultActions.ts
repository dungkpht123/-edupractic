import { ref } from 'vue';
import { api } from '@/api/client';
import { t } from '@/lib/i18n';
import { ask } from './confirm';

export interface Publishable { enrollmentId: string; fullName: string; holdReason?: string | null; missingEvidence?: string[] }

/** What the lecturer of a group and the office can do with a result that has been worked out. */
export function useResultActions(planId: () => string) {
  const undecided = ref<string[]>([]);

  /** Without rows, every result that is ready and not on hold. */
  function publish(rows?: Publishable[], lacking = 0) {
    const only = rows?.length === 1 ? rows[0]! : null;
    const held = only?.holdReason ? t('Kết quả này đang tạm giữ, lý do: {why}.', { why: only.holdReason }) : '';
    const warning = !rows
      ? t('Ai còn thiếu minh chứng bắt buộc sẽ bị ghi nhận Không hoàn thành. Kết quả đang tạm giữ không được công bố.')
      : only?.missingEvidence?.length ? t('Còn thiếu minh chứng bắt buộc: {list}. Công bố bây giờ thì sinh viên bị ghi nhận Không hoàn thành.', { list: only.missingEvidence.join(', ') })
      : lacking ? t('{count} sinh viên thiếu minh chứng bắt buộc sẽ bị ghi nhận Không hoàn thành.', { count: lacking }) : '';
    const message = !rows
      ? t('Công bố mọi kết quả đã sẵn sàng? Sinh viên sẽ thấy điểm và nhận thông báo.')
      : rows.length === 1
        ? t('Công bố kết quả của {name}? Sinh viên sẽ thấy điểm và nhận thông báo.', { name: rows[0]!.fullName })
        : t('Công bố kết quả của {count} sinh viên? Sinh viên sẽ thấy điểm và nhận thông báo.', { count: rows.length });
    ask({
      title: t('Công bố kết quả'), message: [message, held, warning].filter(Boolean).join(' '), confirmLabel: t('Công bố'), success: 'Đã công bố kết quả.',
      run: async () => {
        const body = rows ? { enrollmentIds: rows.map((row) => row.enrollmentId) } : {};
        undecided.value = (await api.post<{ published: number; undecided: string[] }>(`/plans/${planId()}/results/publish`, body)).undecided;
      },
    });
  }
  const hold = (rows: Publishable[]) =>
    ask({
      title: t('Tạm giữ, chưa công bố'),
      message: rows.length === 1
        ? t('Điểm của {name} được giữ nguyên và chưa hiện với sinh viên. Cán bộ quản lý thấy lý do. Bạn công bố lại lúc nào cũng được.', { name: rows[0]!.fullName })
        : t('Điểm của {count} sinh viên được giữ nguyên và chưa hiện với sinh viên. Cán bộ quản lý thấy lý do. Bạn công bố lại lúc nào cũng được.', { count: rows.length }),
      confirmLabel: t('Tạm giữ'), needsReason: true, success: 'Đã tạm giữ kết quả.',
      run: (reason) => api.post(`/plans/${planId()}/results/hold`, { enrollmentIds: rows.map((row) => row.enrollmentId), reason }),
    });
  const recall = (row: Publishable) =>
    ask({
      title: t('Thu hồi kết quả'),
      message: t('{name} sẽ không còn thấy điểm và sẽ nhận được thông báo. Bản đã công bố vẫn được lưu. Muốn sửa điểm, hãy nhờ cán bộ quản lý mở lại phiếu.', { name: row.fullName }),
      confirmLabel: t('Thu hồi'), danger: true, needsReason: true, success: 'Đã thu hồi kết quả.',
      run: (reason) => api.post(`/enrollments/${row.enrollmentId}/result/recall`, { reason }),
    });
  return { undecided, publish, hold, recall };
}
