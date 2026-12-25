import { useNavigate } from 'react-router-dom';
import { useAction } from '../../components/feedback';
import { openConversation } from '../../services/messaging';
import { useAuth } from '../auth/AuthProvider';

export interface Topic { product?: string; order?: string; label: string }
/** Opens the conversation with someone, optionally about a product or an order. */
export function useContact() {
  const { userId } = useAuth();
  const navigate = useNavigate();
  const { run, busy } = useAction();
  const contact = (person: string, topic?: Topic) => userId
    ? run(async () => { const id = await openConversation(person); navigate(`/messages/${id}`, { state: topic }); })
    : navigate('/login');
  return { contact, busy };
}
