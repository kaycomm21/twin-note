// ⑦ 검진·접종 캘린더 (M5): 영유아검진 차수 예상 기간 · 예약/완료 · Google 캘린더로 보내기(알림은 캘린더가 해 준다)
import { useState } from 'react';
import { useData } from '../store/DataContext';
import { toYMD } from '../lib/age';
import { checkupDocId, googleCalendarUrl, icsFile, ROUNDS, roundWindow, windowState, type CheckupRound } from '../lib/checkups';
import { ChildChip, Disclaimer, Icon, Seg, Sheet, Top } from '../components/ui';
import type { CheckupEntry, Child } from '../types';

const fmt = (d: string) => d.replace(/-/g, '.');

function downloadIcs(title: string, date: string, details: string) {
  const blob = new Blob([icsFile(title, date, details)], { type: 'text/calendar' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${title}.ics`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export function Checkups({ onBack }: { onBack: () => void }) {
  const { kids, checkups, now } = useData();
  const today = toYMD(new Date(now));
  const [kind, setKind] = useState<'checkup' | 'dental'>('checkup');
  const [showPast, setShowPast] = useState(false);
  const [editing, setEditing] = useState<{ round: CheckupRound } | null>(null);
  const [vacc, setVacc] = useState<CheckupEntry | 'new' | null>(null);
  const birth = kids[0]?.birth;
  if (!birth) return null;

  const rounds = ROUNDS.filter((r) => r.kind === kind).map((r) => ({ r, w: roundWindow(birth, r), st: windowState(birth, r, today) }));
  const upcoming = rounds.filter((x) => x.st !== 'past');
  const past = rounds.filter((x) => x.st === 'past');
  const entry = (c: Child, r: CheckupRound) => checkups.find((e) => e.id === checkupDocId(c.id, r.id));
  const vaccines = checkups.filter((e) => e.kind === 'vaccine').sort((a, b) => ((a.doneAt ?? a.bookedAt ?? '') < (b.doneAt ?? b.bookedAt ?? '') ? 1 : -1));

  const RoundCard = ({ r, w, st }: (typeof rounds)[number]) => (
    <div className="card col">
      <div className="row between">
        <span className="b">
          영유아 {r.label} <span className="muted sm">(생후 {r.fromDays !== undefined ? `${r.fromDays}~${r.toDays}일` : `${r.fromM}~${r.toM}개월`})</span>
        </span>
        <span className={st === 'now' ? 'chip warn' : 'chip'}>{st === 'now' ? '지금 대상' : st === 'soon' ? '곧 시작' : st === 'past' ? '지남' : '예정'}</span>
      </div>
      <span className="xs muted">
        예상 기간 {fmt(w.start)} ~ {fmt(w.end)} · 정확한 기간은 국민건강보험공단 안내로 확인
      </span>
      {kids.map((c) => {
        const e = entry(c, r);
        return (
          <div key={c.id} className="row between">
            <ChildChip child={c} />
            <span className="sm">{e?.doneAt ? `${fmt(e.doneAt)} 완료` : e?.bookedAt ? `${fmt(e.bookedAt)} 예약` : '미정'}</span>
          </div>
        );
      })}
      <button type="button" className="btn sm" onClick={() => setEditing({ round: r })}>
        예약·완료 입력
      </button>
    </div>
  );

  return (
    <>
      <Top title="검진·접종" onBack={onBack} />
      <main className="scr">
        <Seg label="검진 종류" value={kind} onChange={setKind} options={[{ value: 'checkup', label: '건강검진' }, { value: 'dental', label: '구강검진' }]} />
        {upcoming.slice(0, 3).map((x) => (
          <RoundCard key={x.r.id} {...x} />
        ))}
        {past.length > 0 && (
          <button type="button" className="btn sm ghost" onClick={() => setShowPast(!showPast)}>
            지난 차수 {past.length}개 {showPast ? '접기' : '보기'}
          </button>
        )}
        {showPast && past.map((x) => <RoundCard key={x.r.id} {...x} />)}

        <span className="sec">예방접종 기록</span>
        {vaccines.length === 0 && <p className="sm muted">아직 접종 기록이 없어요.</p>}
        {vaccines.map((v) => (
          <button key={v.id} type="button" className="card row between" style={{ textAlign: 'left', cursor: 'pointer' }} onClick={() => setVacc(v)}>
            <span className="col" style={{ gap: 2 }}>
              <span className="b">{v.round}</span>
              <span className="row">
                <ChildChip child={kids.find((k) => k.id === v.childId)} />
              </span>
            </span>
            <span className="sm">{v.doneAt ? `${fmt(v.doneAt)} 완료` : v.bookedAt ? `${fmt(v.bookedAt)} 예약` : '미정'}</span>
          </button>
        ))}
        <button type="button" className="btn" onClick={() => setVacc('new')}>
          ＋ 접종 기록 추가
        </button>
        <Disclaimer>
          일정 안내용이에요. 검진 대상 기간은 국민건강보험공단, 접종 시기는 병원과 질병관리청 예방접종도우미(nip.kdca.go.kr)에서 확인하세요. “캘린더에 추가”를 누르면 휴대폰 캘린더가 알림을 보내 줘요.
        </Disclaimer>
      </main>
      {editing && <RoundSheet round={editing.round} birth={birth} onClose={() => setEditing(null)} />}
      {vacc && <VaccineSheet entry={vacc === 'new' ? null : vacc} onClose={() => setVacc(null)} />}
    </>
  );
}

function CalendarButtons({ title, date, details }: { title: string; date: string; details: string }) {
  return (
    <div className="two">
      <a className="btn sm" href={googleCalendarUrl(title, date, details)} target="_blank" rel="noopener noreferrer">
        <Icon name="cal" />
        Google 캘린더
      </a>
      <button type="button" className="btn sm" onClick={() => downloadIcs(title, date, details)}>
        다른 캘린더(.ics)
      </button>
    </div>
  );
}

function RoundSheet({ round, birth, onClose }: { round: CheckupRound; birth: string; onClose: () => void }) {
  const { kids, checkups, store } = useData();
  const w = roundWindow(birth, round);
  const get = (c: Child) => checkups.find((e) => e.id === checkupDocId(c.id, round.id));
  const [form, setForm] = useState(() =>
    Object.fromEntries(kids.map((c) => [c.id, { bookedAt: get(c)?.bookedAt ?? '', doneAt: get(c)?.doneAt ?? '' }])) as Record<string, { bookedAt: string; doneAt: string }>,
  );
  const set = (cid: string, k: 'bookedAt' | 'doneAt', v: string) => setForm({ ...form, [cid]: { ...form[cid], [k]: v } });
  const same = kids.length > 1 && form[kids[0].id].bookedAt && kids.every((c) => form[c.id].bookedAt === form[kids[0].id].bookedAt);

  function save() {
    for (const c of kids) {
      const f = form[c.id];
      const id = checkupDocId(c.id, round.id);
      const data = { childId: c.id, kind: round.kind, round: round.id, due: w.start, bookedAt: f.bookedAt || null, doneAt: f.doneAt || null };
      if (get(c)) store.update('checkups', id, data);
      else if (f.bookedAt || f.doneAt) store.set('checkups', id, data);
    }
    onClose();
  }

  return (
    <Sheet title={`영유아 ${round.label}`} onClose={onClose}>
      <span className="xs muted">
        예상 기간 {fmt(w.start)} ~ {fmt(w.end)}
      </span>
      {kids.map((c, i) => (
        <div key={c.id} className="card col">
          <div className="row between">
            <ChildChip child={c} />
            {i === 0 && kids.length > 1 && (
              <button
                type="button"
                className="btn sm ghost"
                onClick={() => setForm(Object.fromEntries(kids.map((k) => [k.id, { ...form[c.id] }])))}
              >
                둘 다 같은 날로
              </button>
            )}
          </div>
          <div className="two">
            <label className="field">
              <span>예약일</span>
              <input className="input" type="date" value={form[c.id].bookedAt} onChange={(e) => set(c.id, 'bookedAt', e.target.value)} />
            </label>
            <label className="field">
              <span>받은 날</span>
              <input className="input" type="date" value={form[c.id].doneAt} onChange={(e) => set(c.id, 'doneAt', e.target.value)} />
            </label>
          </div>
          {form[c.id].bookedAt && !same && (
            <CalendarButtons title={`${c.name} 영유아 ${round.label}`} date={form[c.id].bookedAt} details="쌍둥이 성장노트에서 추가한 일정" />
          )}
        </div>
      ))}
      {same && (
        <CalendarButtons
          title={`${kids.map((k) => k.name).join('·')} 영유아 ${round.label}`}
          date={form[kids[0].id].bookedAt}
          details="쌍둥이 성장노트에서 추가한 일정"
        />
      )}
      <button type="button" className="btn pri" onClick={save}>
        저장
      </button>
    </Sheet>
  );
}

function VaccineSheet({ entry, onClose }: { entry: CheckupEntry | null; onClose: () => void }) {
  const { kids, store } = useData();
  const [name, setName] = useState(entry?.round ?? '');
  const [who, setWho] = useState<string[]>(entry ? [entry.childId] : kids.map((k) => k.id));
  const [bookedAt, setBooked] = useState(entry?.bookedAt ?? '');
  const [doneAt, setDone] = useState(entry?.doneAt ?? '');
  const [note, setNote] = useState(entry?.note ?? '');
  const ok = name.trim() && who.length && (bookedAt || doneAt);

  function save() {
    const base = { kind: 'vaccine', round: name.trim(), bookedAt: bookedAt || null, doneAt: doneAt || null, note };
    if (entry) store.update('checkups', entry.id, { ...base, childId: who[0] });
    else who.forEach((cid) => store.add('checkups', { ...base, childId: cid }));
    onClose();
  }
  return (
    <Sheet title={entry ? '접종 기록 고치기' : '접종 기록 추가'} onClose={onClose}>
      <label className="field">
        <span>접종 이름</span>
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="예: 인플루엔자" list="vaccine-names" />
        <datalist id="vaccine-names">
          <option value="인플루엔자" />
          <option value="일본뇌염" />
          <option value="DTaP" />
          <option value="IPV" />
          <option value="MMR" />
          <option value="수두" />
        </datalist>
      </label>
      {!entry && kids.length > 1 && (
        <div className="row wrap">
          {kids.map((k) => (
            <button
              key={k.id}
              type="button"
              className="btn sm"
              aria-pressed={who.includes(k.id)}
              style={who.includes(k.id) ? { borderColor: 'var(--tx)', borderWidth: 2, fontWeight: 700 } : {}}
              onClick={() => setWho(who.includes(k.id) ? who.filter((x) => x !== k.id) : [...who, k.id])}
            >
              <span className={`mk ${k.color}`} />
              {k.name}
            </button>
          ))}
        </div>
      )}
      <div className="two">
        <label className="field">
          <span>예약일</span>
          <input className="input" type="date" value={bookedAt} onChange={(e) => setBooked(e.target.value)} />
        </label>
        <label className="field">
          <span>맞은 날</span>
          <input className="input" type="date" value={doneAt} onChange={(e) => setDone(e.target.value)} />
        </label>
      </div>
      <label className="field">
        <span>메모 (병원, 차수 등)</span>
        <input className="input" value={note} onChange={(e) => setNote(e.target.value)} />
      </label>
      {bookedAt && !doneAt && name && <CalendarButtons title={`${kids.filter((k) => who.includes(k.id)).map((k) => k.name).join('·')} ${name} 접종`} date={bookedAt} details={note} />}
      <div className="two">
        {entry ? (
          <button
            type="button"
            className="btn danger"
            onClick={() => {
              if (confirm('이 접종 기록을 지울까요?')) {
                store.remove('checkups', entry.id);
                onClose();
              }
            }}
          >
            지우기
          </button>
        ) : (
          <span />
        )}
        <button type="button" className="btn pri" disabled={!ok} onClick={save}>
          저장
        </button>
      </div>
    </Sheet>
  );
}
