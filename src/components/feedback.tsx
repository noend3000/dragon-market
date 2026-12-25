import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { errorMessage } from '../utils/errors';

export interface AskField { name: string; label: string; type?: 'text' | 'textarea' | 'select' | 'checkbox'; required?: boolean; value?: string; max?: number; options?: [string, string][] }
export interface AskOptions { title: string; body?: string; fields?: AskField[]; confirm?: string }
type Answers = Record<string, string>;
interface Feedback { toast: (text: string) => void; ask: (options: AskOptions) => Promise<Answers | null> }
const Context = createContext<Feedback>(null!);
export const useFeedback = () => useContext(Context);

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState('');
  const [question, setQuestion] = useState<(AskOptions & { done: (a: Answers | null) => void }) | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const timer = useRef(0);
  const toast = useCallback((text: string) => {
    window.clearTimeout(timer.current);
    setMessage(text);
    timer.current = window.setTimeout(() => setMessage(''), 5000);
  }, []);
  const ask = useCallback((options: AskOptions) => new Promise<Answers | null>((done) => setQuestion({ ...options, done })), []);
  useEffect(() => { if (question && !dialog.current?.open) dialog.current?.showModal(); }, [question]);
  const finish = (answers: Answers | null) => { question?.done(answers); setQuestion(null); };

  return (
    <Context.Provider value={{ toast, ask }}>
      {children}
      {question && (
        <dialog ref={dialog} aria-labelledby="ask-title" onCancel={(e) => { e.preventDefault(); finish(null); }}
          className="w-[min(480px,calc(100vw-32px))] rounded-2xl p-6 text-navy backdrop:bg-navy/70">
          <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); finish(Object.fromEntries(new FormData(e.currentTarget)) as Answers); }}>
            <h2 id="ask-title">{question.title}</h2>
            {question.body && <p>{question.body}</p>}
            {question.fields?.map((f) => f.type === 'checkbox' ? (
              <label key={f.name} className="check"><input type="checkbox" name={f.name} />{f.label}</label>
            ) : (
              <label key={f.name} className="field">{f.label}
                {f.type === 'textarea' ? <textarea name={f.name} className="input min-h-[96px]" required={f.required} maxLength={f.max ?? 500} defaultValue={f.value} />
                  : f.type === 'select' ? <select name={f.name} className="input" defaultValue={f.value}>{f.options?.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
                    : <input name={f.name} className="input" required={f.required} maxLength={f.max ?? 120} defaultValue={f.value} />}
              </label>
            ))}
            <div className="flex flex-wrap gap-2">
              <button className="btn btn-primary">{question.confirm ?? 'Continue'}</button>
              <button type="button" className="btn" onClick={() => finish(null)}>Go back</button>
            </div>
          </form>
        </dialog>
      )}
      <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-4 bottom-24 z-50 flex justify-center md:bottom-8">
        {message && <p className="rounded-xl border border-gold-light bg-navy px-5 py-3 text-white">{message}</p>}
      </div>
    </Context.Provider>
  );
}

/** Runs one change at a time, shows the outcome, and refreshes the affected data. Return false to stay quiet. */
export function useAction() {
  const { toast } = useFeedback();
  const client = useQueryClient();
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const run = async (work: () => Promise<unknown>, options: { ok?: string; refresh?: string[] } = {}) => {
    if (running.current) return false;
    running.current = true;
    setBusy(true);
    try {
      if ((await work()) === false) return false;
      if (options.ok) toast(options.ok);
      return true;
    } catch (error) {
      console.error(error);
      toast(errorMessage(error));
      return false;
    } finally {
      running.current = false;
      setBusy(false);
      for (const key of options.refresh ?? []) void client.invalidateQueries({ queryKey: [key] });
    }
  };
  return { run, busy };
}
