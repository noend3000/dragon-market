import { useNavigate } from 'react-router-dom';
import { useAction, useFeedback } from '../../components/feedback';
import { submitReport } from '../../services/buying';
import type { ReportTarget } from '../../types';
import { useAuth } from '../auth/AuthProvider';

export function useReport() {
  const { ask } = useFeedback();
  const { run } = useAction();
  const { userId } = useAuth();
  const navigate = useNavigate();
  return async (type: ReportTarget, id: string, isFood = false) => {
    if (!userId) return navigate('/login');
    const a = await ask({ title: 'Report this', body: 'Only Dragon Market’s moderators see your report.', confirm: 'Send report', fields: [
      { name: 'reason', label: 'What’s wrong?', type: 'textarea', required: true, max: 1000 },
      ...(isFood ? [{ name: 'food', label: 'This is about food safety', type: 'checkbox' as const }] : []),
    ] });
    if (a) await run(() => submitReport(type, id, a.reason, a.food === 'on'), { ok: 'Report sent to the moderators' });
  };
}
