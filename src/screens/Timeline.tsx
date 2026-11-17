// ③ 타임라인: 날짜별 기록, 아이 필터, 누가 기록했는지, 바로 수정, 동기화 대기 표시
import { useEffect, useState } from 'react';
import { RECENT_DAYS, useData } from '../store/DataContext';
import { toYMD } from '../lib/age';
import { countByType, dayRange, duration, hhmm, inDay, isStaleSleep, sleepMsIn, TYPE_LABEL, validRecord } from '../lib/records';
import { ChildChips, Icon, Seg, Top } from '../components/ui';
import type { RecordItem, RecordType } from '../types';

type Kind = 'all' | 'sleep' | 'meal' | 'diaper' | 'care' | 'etc';
const KIND_TYPES: Record<Exclude<Kind, 'all'>, RecordType[]> = {
  sleep: ['sleep'],
  meal: ['meal'],
  diaper: ['diaper'],
  care: ['symptom', 'med'],
  etc: ['mood', 'moment'],
};
const KINDS: { value: Kind; label: string }[] = [
  { value: 'all', label: '전체' },
  { value: 'sleep', label: '잠' },
  { value: 'meal', label: '식사' },
  { value: 'diaper', label: '배변' },
  { value: 'care', label: '증상·약' },
  { value: 'etc', label: '기타' },
];
/** 밤잠은 전날 시작하므로, 오래된 날짜를 불러올 때 전날 저녁부터 읽는다 */
const NIGHT_MS = 18 * 3600_000;

export function Timeline({ onEdit }: { onEdit: (id: string, rec?: RecordItem) => void }) {
  const { kids, records, store, now, online } = useData();
  const [day, setDay] = useState(toYMD(new Date(now)));
  const [who, setWho] = useState<string>('all');
  const [kind, setKind] = useState<Kind>('all');
  const [old, setOld] = useState<RecordItem[] | null>(null);
  const [d0, d1] = dayRange(day);
  const isOld = d0 < now - (RECENT_DAYS - 1) * 86400000;

  // RECENT_DAYS 보다 오래된 날짜는 그날 것만 따로 불러온다 (읽기량 절약)
  useEffect(() => {
    if (!isOld) {
      setOld(null);
      return;
    }
    return store.subscribe<RecordItem>('records', (v) => setOld(v.filter(validRecord)), { field: 'at', from: d0 - NIGHT_MS, to: d1 });
  }, [isOld, d0, d1, store]);

  const src = isOld ? old ?? [] : records;
  const dayList = src.filter((r) => inDay(r, d0, d1, now) && (who === 'all' || r.childIds.includes(who))).sort((a, b) => b.at - a.at);
  const list = kind === 'all' ? dayList : dayList.filter((r) => KIND_TYPES[kind].includes(r.type));
  const c = countByType(dayList);
  const sleepTotals = kids
    .filter((k) => who === 'all' || k.id === who)
    .map((k) => ({ k, ms: sleepMsIn(src, k.id, d0, d1, now) }))
    .filter((x) => x.ms > 0);
  const pending = records.filter((r) => r.pending).length;
  const shift = (n: number) => {
    const [y, m, d] = day.split('-').map(Number);
    setDay(toYMD(new Date(y, m - 1, d + n)));
  };
  const today = toYMD(new Date(now));
  const label = day === today ? '오늘' : new Date(d0).toLocaleDateString('ko-KR', { month: 'long', day: 'numeric', weekday: 'short' });

  return (
    <>
      <Top
        title="기록"
        right={
          <div className="row" style={{ gap: 4 }}>
            <button type="button" className="iconbtn" aria-label="전날" onClick={() => shift(-1)}>
              <Icon name="left" />
            </button>
            <label className="btn sm" style={{ position: 'relative' }}>
              {label}
              <input type="date" aria-label="날짜 고르기" value={day} max={today} onChange={(e) => e.target.value && setDay(e.target.value)} style={{ position: 'absolute', inset: 0, opacity: 0 }} />
            </label>
            <button type="button" className="iconbtn" aria-label="다음날" disabled={day >= today} onClick={() => shift(1)}>
              <Icon name="right" />
            </button>
          </div>
        }
      />
      <main className="scr">
        {kids.length > 1 && (
          <Seg label="아이 필터" small value={who} onChange={setWho} options={[{ value: 'all', label: '전체' }, ...kids.map((k) => ({ value: k.id, label: k.name }))]} />
        )}
        <div className="three">
          <div className="card col" style={{ gap: 0 }}>
            <span className="xs muted">잠</span>
            <span className="b">{c.sleep}건</span>
          </div>
          <div className="card col" style={{ gap: 0 }}>
            <span className="xs muted">식사</span>
            <span className="b">{c.meal}건</span>
          </div>
          <div className="card col" style={{ gap: 0 }}>
            <span className="xs muted">배변</span>
            <span className="b">{c.diaper}건</span>
          </div>
        </div>
        {sleepTotals.length > 0 && (
          <p className="sm muted" style={{ textAlign: 'center' }}>
            이날 잔 시간: {sleepTotals.map((x) => `${kids.length > 1 ? x.k.name + ' ' : ''}${duration(x.ms)}`).join(' · ')}
          </p>
        )}
        <Seg label="기록 종류" small value={kind} onChange={setKind} options={KINDS} />
        {(pending > 0 || !online) && (
          <div className="note">
            <Icon name="sync" />
            <span>{online ? `${pending}건 올리는 중` : `오프라인 · ${pending}건은 연결되면 자동으로 올라가요`}</span>
          </div>
        )}
        {list.length === 0 && (
          <p className="muted sm" style={{ textAlign: 'center', padding: 24 }}>
            {dayList.length === 0 ? '이날 기록이 없어요.' : '이 종류의 기록은 없어요.'}
          </p>
        )}
        <div className="tl">
          {list.map((r) => (
            <Row key={r.id} r={r} onEdit={onEdit} />
          ))}
        </div>
      </main>
    </>
  );

  function Row({ r, onEdit }: { r: RecordItem; onEdit: (id: string, rec?: RecordItem) => void }) {
    const detail = [
      r.byName,
      r.type === 'sleep' && r.at < d0 ? '전날 잠듦' : null,
      r.type === 'sleep'
        ? r.endAt
          ? `${hhmm(r.endAt)} 깸 · ${duration(r.endAt - r.at)}`
          : isStaleSleep(r, now)
            ? '깬 시간 미입력 (연필을 눌러 적어 주세요)'
            : `자는 중 ${duration(now - r.at)}`
        : null,
      r.value,
      r.temp ? `${r.temp}℃` : null,
      r.note ? `“${r.note}”` : null,
      r.pending ? '올리는 중' : null,
    ]
      .filter(Boolean)
      .join(' · ');
    return (
      <>
        <span className="t">{hhmm(r.at)}</span>
        <div className="tli">
          <div className="row between">
            <div className="row wrap" style={{ minWidth: 0 }}>
              <Icon name={r.type} />
              <span className="b">{TYPE_LABEL[r.type]}</span>
              <ChildChips ids={r.childIds} kids={kids} />
            </div>
            <button type="button" className="iconbtn" style={{ width: 36, height: 36 }} aria-label="수정" onClick={() => onEdit(r.id, r)}>
              <Icon name="edit" />
            </button>
          </div>
          <span className="xs muted" style={{ overflowWrap: 'anywhere' }}>
            {detail}
          </span>
        </div>
      </>
    );
  }
}
