// ① 쌍둥이 홈 (M1): 좌우 2분할 카드 — 마지막 기록, 최근 백분위, 이번 주 놀이
import { useMemo, useState } from 'react';
import { useData } from '../store/DataContext';
import { ageLabel, toYMD } from '../lib/age';
import { formatPercentile } from '../lib/growth';
import { dayRange, hhmm, lastLine, sleepLine, TYPE_LABEL } from '../lib/records';
import { pickPlays } from '../lib/plays';
import { ChildChips, Disclaimer, Icon, Top } from '../components/ui';
import type { Child, DomainId } from '../types';
import type { Tab } from '../App';

export function Home({ go, onEdit }: { go: (t: Tab) => void; onEdit: (id: string) => void }) {
  const { kids, records, growth, milestones, now, compareOn, store, checkups } = useData();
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
            return (
              <section key={c.id} className={`card kid ${c.color} col`} aria-label={c.name}>
                <span className={`kname ${c.color}`}>{c.name}</span>
                <div className="kv">
                  <span className="xs muted">잠</span>
                  <span className="b sm">{sleepLine(records, c.id, now)}</span>
                </div>
                <div className="kv">
                  <span className="xs muted">식사</span>
                  <span className="b sm">{lastLine(records, c.id, ['meal'], now)}</span>
                </div>
                <div className="kv">
                  <span className="xs muted">배변</span>
                  <span className="b sm">{lastLine(records, c.id, ['diaper'], now)}</span>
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
        {openCheckups[0] && (
          <button type="button" className="card row between" style={{ textAlign: 'left', cursor: 'pointer' }} onClick={() => go('checkups')}>
            <span className="col" style={{ gap: 0 }}>
              <span className="xs muted">다가오는 검진·접종</span>
              <span className="b sm">
                {openCheckups[0].bookedAt} · {kids.find((k) => k.id === openCheckups[0].childId)?.name}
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
