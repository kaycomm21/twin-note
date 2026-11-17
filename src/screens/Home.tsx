// ① 쌍둥이 홈 (M1): 좌우 2분할 카드 — 마지막 기록, 최근 백분위, 이번 주 놀이
import { useMemo, useState } from 'react';
import { useData } from '../store/DataContext';
import { ageLabel, daysBetween, toYMD } from '../lib/age';
import { ROUNDS } from '../lib/checkups';
import { formatPercentile } from '../lib/growth';
import { daySummary, dayRange, dDay, duration, hhmm, lastLine, latest, relTime, sleepLine, sleepingNow, TYPE_LABEL, weekSummary } from '../lib/records';
import { pickPlays } from '../lib/plays';
import { ChildChip, ChildChips, Disclaimer, Icon, Top } from '../components/ui';
import type { Child, DomainId } from '../types';
import type { Tab } from '../App';

export function Home({ go, onEdit }: { go: (t: Tab) => void; onEdit: (id: string) => void }) {
  const { kids, records, growth, milestones, now, compareOn, store, checkups, toast } = useData();
  const today = toYMD(new Date(now));
  const [solo, setSolo] = useState(0);
  const shown = compareOn ? kids : kids.slice(solo, solo + 1);

  const plays = useMemo(() => {
    const prac = kids.map((k) => milestones.filter((m) => m.childId === k.id && m.status === 'practicing').map((m) => m.domain as DomainId));
    return pickPlays(prac, new Date(now));
  }, [kids, milestones, now]);

  const [d0, d1] = dayRange(today);
  const todays = records.filter((r) => r.at >= d0 && r.at < d1).sort((a, b) => b.at - a.at);
  const lastGrowth = (c: Child) => growth.filter((g) => g.childId === c.id).sort((a, b) => (a.date < b.date ? 1 : -1))[0];
  const openCheckups = checkups.filter((c) => c.bookedAt && !c.doneAt && c.bookedAt >= today).sort((a, b) => (a.bookedAt! < b.bookedAt! ? -1 : 1));

  const next = openCheckups[0];
  const nextLabel = next ? (next.kind === 'vaccine' ? `${next.round} 접종` : ROUNDS.find((r) => r.id === next.round)?.label ?? '검진') : '';
  const nextNames = next
    ? openCheckups
        .filter((c) => c.bookedAt === next.bookedAt && c.round === next.round)
        .map((c) => kids.find((k) => k.id === c.childId)?.name)
        .filter(Boolean)
        .join('·')
    : '';

  /** 자는 중인 아이를 한 번 눌러 깨움 처리 (되돌리기 가능) */
  const wake = (c: Child) => {
    const s = sleepingNow(records, c.id, Date.now());
    if (!s) return;
    const at = Date.now();
    store.update('records', s.id, { endAt: at });
    toast({ text: `${c.name} 깸 · ${hhmm(at)} (${duration(at - s.at)} 잠)`, action: { label: '되돌리기', run: () => store.update('records', s.id, { endAt: null }) } });
  };

  const birth = kids[0]?.birth;
  return (
    <>
      <Top
        sub={new Date(now).toLocaleDateString('ko-KR', { month: 'long', day: 'numeric', weekday: 'long' })}
        title={birth ? ageLabel(birth, today) : '쌍둥이 성장노트'}
        right={
          <>
            <button type="button" className="iconbtn" aria-label="검진·접종" onClick={() => go('checkups')}>
              <Icon name="cal" />
            </button>
            <button type="button" className="iconbtn" aria-label="설정" onClick={() => go('settings')}>
              <Icon name="gear" />
            </button>
          </>
        }
      />
      <main className="scr">
        {kids.length > 1 && (
          <div className="note row between" style={{ alignItems: 'center' }}>
            <span className="row">
              <Icon name="info" />
              {compareOn ? '이란성 쌍둥이는 발달 속도가 서로 다를 수 있어요.' : `${shown[0]?.name}만 보는 중`}
            </span>
            {compareOn ? (
              <button type="button" className="btn sm" onClick={() => store.updateSettings({ compareOn: false })}>
                비교 끄기
              </button>
            ) : (
              <button type="button" className="btn sm" onClick={() => setSolo((solo + 1) % kids.length)}>
                {kids[(solo + 1) % kids.length]?.name} 보기
              </button>
            )}
          </div>
        )}
        <div className={shown.length > 1 ? 'two' : 'col'}>
          {shown.map((c, i) => {
            const g = lastGrowth(c);
            const t = daySummary(records, c.id, d0, d1, now);
            const sick = latest(records, c.id, ['symptom', 'med']);
            const sickRecent = sick && now - sick.at < 24 * 3600_000 ? sick : undefined;
            return (
              <section key={c.id} className={`card kid ${c.color} col`} aria-label={c.name}>
                <span className={`kname ${c.color}`}>{c.name}</span>
                <div className="kv">
                  <span className="xs muted">잠</span>
                  <span className="b sm">{sleepLine(records, c.id, now)}</span>
                  {sleepingNow(records, c.id, now) && (
                    <button type="button" className="btn sm" style={{ marginTop: 4 }} onClick={() => wake(c)}>
                      깼어요
                    </button>
                  )}
                </div>
                <div className="kv">
                  <span className="xs muted">식사</span>
                  <span className="b sm">{lastLine(records, c.id, ['meal'], now)}</span>
                </div>
                <div className="kv">
                  <span className="xs muted">배변</span>
                  <span className="b sm">{lastLine(records, c.id, ['diaper'], now)}</span>
                </div>
                {sickRecent && (
                  <div className="kv">
                    <span className="xs muted">증상·약 (24시간 안)</span>
                    <span className="b sm">
                      {TYPE_LABEL[sickRecent.type]}
                      {sickRecent.value ? ` ${sickRecent.value}` : ''}
                      {sickRecent.temp ? ` ${sickRecent.temp}℃` : ''} · {relTime(sickRecent.at, now)}
                    </span>
                  </div>
                )}
                <div className="kv">
                  <span className="xs muted">오늘 합계</span>
                  <span className="sm">
                    잠 {duration(t.sleepMs)} · 식사 {t.meal} · 배변 {t.diaper}
                  </span>
                </div>
                <button type="button" className="kv" style={{ background: 'none', border: 0, borderTop: '1px solid var(--ln)', textAlign: 'left', padding: '6px 0', cursor: 'pointer' }} onClick={() => go('growth')}>
                  <span className="xs muted">키 · 몸무게</span>
                  {g?.pct ? (
                    <>
                      <span className="b sm">
                        {g.pct.height !== undefined ? formatPercentile(g.pct.height) : '—'} · {g.pct.weight !== undefined ? formatPercentile(g.pct.weight) : '—'}
                      </span>
                      <span className="xs muted">{Number(g.date.slice(5, 7))}월 {Number(g.date.slice(8))}일 측정</span>
                    </>
                  ) : (
                    <span className="sm muted">측정값 입력하기 ›</span>
                  )}
                </button>
                <div className="kv">
                  <span className="xs muted">이번 주 놀이</span>
                  <span className="b sm">{plays[compareOn ? i : solo]?.title}</span>
                  <span className="xs muted">{plays[compareOn ? i : solo]?.minutes}분 · {plays[compareOn ? i : solo]?.stuff}</span>
                </div>
              </section>
            );
          })}
        </div>
        {next && (
          <button type="button" className="card row between" style={{ textAlign: 'left', cursor: 'pointer' }} onClick={() => go('checkups')}>
            <span className="col" style={{ gap: 0 }}>
              <span className="xs muted">다가오는 검진·접종</span>
              <span className="b sm">
                {dDay(daysBetween(today, next.bookedAt!))} · {nextLabel}
              </span>
              <span className="xs muted">
                {next.bookedAt!.replace(/-/g, '.')} · {nextNames}
              </span>
            </span>
            <Icon name="right" />
          </button>
        )}
        <section className="card col">
          <div className="row between">
            <span className="b">오늘 기록</span>
            <button type="button" className="btn sm ghost" onClick={() => go('timeline')}>
              모두 보기
            </button>
          </div>
          {todays.length === 0 && <p className="sm muted">아직 오늘 기록이 없어요. 아래 ＋ 버튼으로 3초 만에 남겨 보세요.</p>}
          <div className="tl">
            {todays.slice(0, 4).map((r) => (
              <FragmentRow key={r.id} t={hhmm(r.at)}>
                <button type="button" className="tli" style={{ background: 'none', border: 0, borderBottom: '1px solid var(--ln)', textAlign: 'left', cursor: 'pointer', padding: '0 0 10px' }} onClick={() => onEdit(r.id)}>
                  <span className="row wrap">
                    <Icon name={r.type} />
                    <span className="b">
                      {TYPE_LABEL[r.type]}
                      {r.type === 'sleep' && !r.endAt ? ' 중' : ''}
                    </span>
                    <ChildChips ids={r.childIds} kids={kids} />
                  </span>
                  <span className="xs muted">
                    {r.byName ?? ''} 기록{r.value ? ` · ${r.value}` : ''}
                    {r.pending ? ' · 올리는 중' : ''}
                  </span>
                </button>
              </FragmentRow>
            ))}
          </div>
        </section>
        <section className="card col">
          <span className="b">최근 7일 하루 평균</span>
          {shown.map((c) => {
            const w = weekSummary(records, c.id, today, now);
            return (
              <div key={c.id} className="col" style={{ gap: 2 }}>
                <span className="row">
                  <ChildChip child={c} />
                  <span className="xs muted">{w.days ? `기록한 날 ${w.days}일` : '아직 기록이 없어요'}</span>
                </span>
                {w.days > 0 && (
                  <span className="sm">
                    잠 {duration(w.sleepMsPerDay)} · 식사 {w.mealPerDay.toFixed(1)}회 · 배변 {w.diaperPerDay.toFixed(1)}회
                    {w.sickDays ? ` · 증상·약 ${w.sickDays}일` : ''}
                    {w.maxTemp ? ` (최고 ${w.maxTemp}℃)` : ''}
                  </span>
                )}
              </div>
            );
          })}
          <span className="xs muted">기록한 날만 평균에 넣어요. 적은 만큼만 반영되는 참고용 숫자예요.</span>
        </section>
        <Disclaimer>기록·참고용 앱이에요. 아이 건강이 걱정되면 소아청소년과나 영유아검진에서 상담하세요.</Disclaimer>
      </main>
    </>
  );
}

function FragmentRow({ t, children }: { t: string; children: React.ReactNode }) {
  return (
    <>
      <span className="t">{t}</span>
      {children}
    </>
  );
}
