import { useMemo, useState } from 'react';
import { useData } from '../store/DataContext';
import { QUICK_TYPES, sleepingNow, TYPE_LABEL, TYPE_VALUES, hhmm } from '../lib/records';
import { listenOnce, parseVoice, speechSupported, type VoiceGuess } from '../lib/voice';
import type { RecordItem, RecordType } from '../types';
import { Icon, Seg, Sheet } from './ui';

export const toLocalInput = (ms: number) => {
  if (!Number.isFinite(ms)) return '';
  const d = new Date(ms - new Date(ms).getTimezoneOffset() * 60000);
  return d.toISOString().slice(0, 16);
};
export const fromLocalInput = (s: string) => new Date(s).getTime();

type Target = string; // child id 또는 'both'

/** 3초 기록: 아이 고르고 → 큰 버튼 한 번 = 저장. 상세는 저장 후 "자세히"로. */
export function QuickSheet({ onClose, onEdit }: { onClose: () => void; onEdit: (id: string) => void }) {
  const { kids, records, store, toast } = useData();
  const [target, setTarget] = useState<Target>(kids.length > 1 ? 'both' : kids[0]?.id ?? 'both');
  const [customTime, setCustomTime] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [guess, setGuess] = useState<VoiceGuess | null>(null);

  const ids = target === 'both' ? kids.map((k) => k.id) : [target];
  const names = (cids: string[]) =>
    cids.length === kids.length && kids.length > 1 ? '둘 다' : cids.map((id) => kids.find((k) => k.id === id)?.name).join('·');
  const sleepingIds = ids.filter((id) => sleepingNow(records, id, Date.now()));
  const sleepLabel = sleepingIds.length === 0 ? '잠' : sleepingIds.length === ids.length ? '잠 끝 (깼어요)' : '잠 시작·끝';

  function save(type: RecordType, cids: string[], extra: Partial<RecordItem> = {}, sleepAction?: 'start' | 'end') {
    const at = customTime ? fromLocalInput(customTime) : Date.now();
    if (!Number.isFinite(at)) {
      toast('기록할 시간을 다시 골라 주세요.');
      return;
    }
    if (at > Date.now() + 5 * 60_000) {
      toast('아직 오지 않은 시간은 기록할 수 없어요.');
      return;
    }
    if (type === 'sleep') {
      const undo: (() => void)[] = [];
      const parts: string[] = [];
      for (const id of cids) {
        // 깬 시간을 안 적은 오래된 잠은 건드리지 않고 새 잠으로 기록한다 (며칠짜리 잠이 생기지 않게)
        const s = sleepingNow(records, id, Date.now());
        const name = kids.find((k) => k.id === id)?.name ?? '';
        if (s && sleepAction !== 'start') {
          store.update('records', s.id, { endAt: Math.max(at, s.at) });
          undo.push(() => store.update('records', s.id, { endAt: null }));
          parts.push(`${name} 깸`);
        } else if (!s && sleepAction !== 'end') {
          const nid = store.add('records', { childIds: [id], type: 'sleep', at, endAt: null, ...extra });
          undo.push(() => store.remove('records', nid));
          parts.push(`${name} 잠 시작`);
        }
      }
      toast({ text: parts.join(' · ') || '바뀐 것이 없어요', action: undo.length ? { label: '되돌리기', run: () => undo.forEach((f) => f()) } : undefined });
    } else {
      const id = store.add('records', { childIds: cids, type, at, ...extra });
      toast({
        text: `${names(cids)} ${TYPE_LABEL[type]} 기록 · ${hhmm(at)}`,
        action: { label: '되돌리기', run: () => store.remove('records', id) },
        action2: { label: '자세히', run: () => onEdit(id) },
      });
    }
    onClose();
  }

  function startVoice() {
    setGuess(null);
    setListening(true);
    listenOnce(
      (t) => setGuess(parseVoice(t, kids)),
      (m) => toast(m),
      () => setListening(false),
    );
  }

  return (
    <Sheet title="무엇을 기록할까요?" onClose={onClose}>
      {kids.length > 1 && (
        <Seg
          label="아이 선택"
          value={target}
          onChange={setTarget}
          options={[...kids.map((k) => ({ value: k.id, label: k.name })), { value: 'both', label: '둘 다' }]}
        />
      )}
      <div className="card row between" style={{ padding: '8px 12px' }}>
        {customTime === null ? (
          <>
            <span>
              <span className="sm muted">시간</span> <span className="b">지금 {hhmm(Date.now())}</span>
            </span>
            <button type="button" className="btn sm" onClick={() => setCustomTime(toLocalInput(Date.now()))}>
              시간 바꾸기
            </button>
          </>
        ) : (
          <label className="field grow">
            <span>기록할 시간</span>
            <input className="input" type="datetime-local" value={customTime} max={toLocalInput(Date.now())} onChange={(e) => setCustomTime(e.target.value)} />
          </label>
        )}
      </div>
      <div className="rgrid">
        {QUICK_TYPES.map((q) => (
          <button key={q.type} type="button" className="rbtn" onClick={() => save(q.type, ids)}>
            <Icon name={q.type} lg />
            {q.type === 'sleep' ? sleepLabel : q.label}
          </button>
        ))}
      </div>
      {guess ? (
        <div className="card col">
          <span className="xs muted">들은 말: “{guess.note}”</span>
          <span className="b">
            {names(guess.childIds)} · {TYPE_LABEL[guess.type]}
            {guess.type === 'sleep' ? (guess.sleepAction === 'end' ? ' 끝' : ' 시작') : ''}
            {guess.value ? ` · ${guess.value}` : ''}
            {guess.temp ? ` · ${guess.temp}℃` : ''}
          </span>
          <div className="two">
            <button
              type="button"
              className="btn pri"
              onClick={() =>
                save(
                  guess.type,
                  guess.childIds,
                  { value: guess.value, temp: guess.temp, note: guess.type === 'moment' || guess.type === 'symptom' || guess.type === 'med' ? guess.note : undefined },
                  guess.sleepAction,
                )
              }
            >
              이대로 저장
            </button>
            <button type="button" className="btn" onClick={startVoice}>
              다시 말하기
            </button>
          </div>
        </div>
      ) : (
        speechSupported() && (
          <button type="button" className="btn pri block" style={{ minHeight: 56 }} onClick={startVoice} disabled={listening}>
            <Icon name="mic" />
            {listening ? '듣고 있어요…' : '말로 기록하기'}
          </button>
        )
      )}
      <p className="xs muted" style={{ textAlign: 'center' }}>
        예: “(이름) 낮잠 시작”, “둘 다 점심 잘 먹음”, “(이름) 열 38.5도”
      </p>
      <div className="note">
        <Icon name="sync" />
        <span>인터넷이 끊겨도 저장돼요. 연결되면 자동으로 올라가요.</span>
      </div>
    </Sheet>
  );
}

export function RecordEditor({ id, initial, onClose }: { id: string; initial?: RecordItem; onClose: () => void }) {
  const { records, kids, store, toast } = useData();
  // 최근 기록은 실시간 목록에서, 오래된 기록은 타임라인이 넘겨준 값으로
  const r = useMemo(() => records.find((x) => x.id === id) ?? initial, [records, id, initial]);
  const [form, setForm] = useState<RecordItem | null>(r ? { ...r } : null);
  if (!form) {
    return (
      <Sheet title="기록 고치기" onClose={onClose}>
        <p className="muted">이 기록을 찾을 수 없어요. 타임라인에서 날짜를 골라 다시 열어 주세요.</p>
      </Sheet>
    );
  }
  const set = (p: Partial<RecordItem>) => setForm({ ...form, ...p });
  const toggleKid = (cid: string) => {
    const has = form.childIds.includes(cid);
    const next = has ? form.childIds.filter((x) => x !== cid) : [...form.childIds, cid];
    if (next.length) set({ childIds: next });
  };
  const values = TYPE_VALUES[form.type];
  return (
    <Sheet title="기록 고치기" onClose={onClose}>
      <div className="row wrap">
        {kids.map((k) => (
          <button
            key={k.id}
            type="button"
            className={`btn sm`}
            aria-pressed={form.childIds.includes(k.id)}
            style={form.childIds.includes(k.id) ? { borderColor: 'var(--tx)', borderWidth: 2, fontWeight: 700 } : {}}
            onClick={() => toggleKid(k.id)}
          >
            <span className={`mk ${k.color}`} />
            {k.name}
          </button>
        ))}
      </div>
      <label className="field">
        <span>종류</span>
        <select className="input" value={form.type} onChange={(e) => set({ type: e.target.value as RecordType, value: undefined })}>
          {(Object.keys(TYPE_LABEL) as RecordType[]).map((t) => (
            <option key={t} value={t}>
              {TYPE_LABEL[t]}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <span>{form.type === 'sleep' ? '잠든 시간' : '시간'}</span>
        <input className="input" type="datetime-local" value={toLocalInput(form.at)} onChange={(e) => e.target.value && set({ at: fromLocalInput(e.target.value) })} />
      </label>
      {form.type === 'sleep' && (
        <label className="field">
          <span>깬 시간 (비우면 자는 중)</span>
          <input
            className="input"
            type="datetime-local"
            value={form.endAt ? toLocalInput(form.endAt) : ''}
            onChange={(e) => set({ endAt: e.target.value ? fromLocalInput(e.target.value) : null })}
          />
        </label>
      )}
      {values && (
        <Seg label="상태" small value={form.value ?? null} onChange={(v) => set({ value: v })} options={values.map((v) => ({ value: v, label: v }))} />
      )}
      {(form.type === 'symptom' || form.type === 'med') && (
        <label className="field">
          <span>체온 ℃ (선택)</span>
          <input
            className="input"
            type="number"
            inputMode="decimal"
            step="0.1"
            min="34"
            max="43"
            value={form.temp ?? ''}
            onChange={(e) => {
              const n = Number(e.target.value);
              set({ temp: e.target.value && Number.isFinite(n) ? n : null });
            }}
          />
        </label>
      )}
      <label className="field">
        <span>{form.type === 'med' ? '약 이름·용량' : '메모'}</span>
        <textarea className="input" value={form.note ?? ''} onChange={(e) => set({ note: e.target.value })} />
      </label>
      <div className="two">
        <button
          type="button"
          className="btn danger"
          onClick={() => {
            if (!confirm('이 기록을 지울까요?')) return;
            const copy = { ...r! };
            store.remove('records', id);
            toast({ text: '지웠어요', action: { label: '되돌리기', run: () => store.set('records', id, copy) } });
            onClose();
          }}
        >
          지우기
        </button>
        <button
          type="button"
          className="btn pri"
          onClick={() => {
            if (!Number.isFinite(form.at)) {
              toast('시간을 다시 골라 주세요.');
              return;
            }
            if (form.type === 'sleep' && form.endAt && form.endAt < form.at) {
              toast('깬 시간이 잠든 시간보다 빨라요.');
              return;
            }
            store.update('records', id, {
              childIds: form.childIds,
              type: form.type,
              at: form.at,
              endAt: form.type === 'sleep' ? form.endAt ?? null : null,
              value: form.value ?? null,
              temp: form.temp && form.temp >= 30 && form.temp <= 45 ? form.temp : null,
              note: form.note ?? '',
            });
            toast('고쳤어요');
            onClose();
          }}
        >
          저장
        </button>
      </div>
    </Sheet>
  );
}
