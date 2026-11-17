// ④ 성장 차트 (M3): 측정값 → 2017 성장도표 LMS 로 백분위·Z 자동 계산, 3·50·97 띠, 두 아이 겹쳐 보기
import { useMemo, useState } from 'react';
import { useData } from '../store/DataContext';
import { ageMonthsExact, ageParts, toYMD } from '../lib/age';
import {
  assess,
  bandPoints,
  bmi,
  formatPercentile,
  INDICATOR_LABEL,
  INDICATOR_UNIT,
  tableRange,
  type Indicator,
} from '../lib/growth';
import { Disclaimer, Icon, Seg, Sheet, Switch, Top } from '../components/ui';
import type { Child, GrowthEntry } from '../types';

const IND: Indicator[] = ['height', 'weight', 'head', 'bmi'];
/** 입력 실수(칸을 바꿔 적음, 0 하나 더 누름)를 걸러내는 넉넉한 범위 — 0~6세 */
const RANGE = { height_cm: [30, 150], weight_kg: [1, 60], head_cm: [25, 65] } as const;

export function valueOf(g: GrowthEntry, ind: Indicator): number | null {
  if (ind === 'height') return g.height_cm ?? null;
  if (ind === 'weight') return g.weight_kg ?? null;
  if (ind === 'head') return g.head_cm ?? null;
  return g.height_cm && g.weight_kg ? bmi(g.weight_kg, g.height_cm) : null;
}

/** 저장할 때 백분위·Z 를 함께 계산해 넣는다 (기획서 §4 growth.pct / growth.z) */
export function computeGrowth(child: Child, g: Pick<GrowthEntry, 'date' | 'height_cm' | 'weight_kg' | 'head_cm'>) {
  const m = ageMonthsExact(child.birth, g.date);
  const pct: Partial<Record<Indicator, number>> = {};
  const z: Partial<Record<Indicator, number>> = {};
  for (const ind of IND) {
    const v = valueOf(g as GrowthEntry, ind);
    const r = v ? assess(ind, child.sex, m, v) : null;
    if (r) {
      pct[ind] = Math.round(r.percentile * 10) / 10;
      z[ind] = Math.round(r.z * 100) / 100;
    }
  }
  return { pct, z };
}

export function Growth() {
  const { kids, growth, compareOn, now } = useData();
  const [ind, setInd] = useState<Indicator>('height');
  const [sel, setSel] = useState(kids[0]?.id ?? '');
  const [overlay, setOverlay] = useState(false);
  const [edit, setEdit] = useState<GrowthEntry | 'new' | null>(null);
  const today = toYMD(new Date(now));
  const showKids = compareOn && overlay ? kids : kids.filter((k) => k.id === sel);

  const series = useMemo(
    () =>
      showKids.map((k) => ({
        kid: k,
        pts: growth
          .filter((g) => g.childId === k.id)
          .map((g) => ({ m: ageMonthsExact(k.birth, g.date), v: valueOf(g, ind) }))
          .filter((p): p is { m: number; v: number } => p.v !== null)
          .sort((a, b) => a.m - b.m),
      })),
    [showKids, growth, ind],
  );

  const ref = showKids[0];
  const chart = ref ? buildChart(ind, ref, series, ageMonthsExact(ref.birth, today)) : null;
  const sexMixed = showKids.length > 1 && showKids.some((k) => k.sex !== ref?.sex);

  const latestOf = (k: Child) => growth.filter((g) => g.childId === k.id).sort((a, b) => (a.date < b.date ? 1 : -1));
  const anyRef = kids.some((k) => ageMonthsExact(k.birth, today) >= 36);

  return (
    <>
      <Top
        title="성장"
        right={
          <button type="button" className="btn sm" onClick={() => setEdit('new')}>
            ＋ 측정값 입력
          </button>
        }
      />
      <main className="scr">
        <Seg label="지표" small value={ind} onChange={setInd} options={IND.map((i) => ({ value: i, label: INDICATOR_LABEL[i] }))} />
        {kids.length > 1 && compareOn && (
          <div className="row between">
            <span className="sm">두 아이 겹쳐 보기</span>
            <Switch on={overlay} onChange={setOverlay} label="두 아이 겹쳐 보기" />
          </div>
        )}
        {kids.length > 1 && !(compareOn && overlay) && (
          <Seg label="아이 선택" value={sel} onChange={setSel} options={kids.map((k) => ({ value: k.id, label: k.name }))} />
        )}
        <div className="card">
          {chart ? (
            <>
              <svg className="chart" viewBox="0 0 360 250" role="img" aria-label={`${INDICATOR_LABEL[ind]} 성장 곡선`}>
                {chart.yTicks.map((t) => (
                  <g key={t.v}>
                    <line className="grid" x1="40" x2="340" y1={t.y} y2={t.y} />
                    <text className="lab" x="4" y={t.y + 3}>
                      {t.v}
                    </text>
                  </g>
                ))}
                <line className="grid" x1="40" y1="20" x2="40" y2="220" />
                <path className="band" d={chart.band} />
                <path className="p50" d={chart.p50} />
                <text className="lab" x="300" y={Math.max(12, chart.labelY.p97 - 4)}>P97</text>
                <text className="lab" x="300" y={chart.labelY.p50 - 4}>P50</text>
                <text className="lab" x="306" y={chart.labelY.p3 + 12}>P3</text>
                {chart.xTicks.map((t) => (
                  <text key={t.m} className="lab" x={t.x - 6} y="238">
                    {t.m}
                  </text>
                ))}
                <text className="lab" x="300" y="249">개월</text>
                {chart.lines.map((l) => (
                  <g key={l.kid.id}>
                    <path className={`l-${l.kid.color}`} d={l.d} />
                    {l.pts.map((p, i) =>
                      l.kid.color === 'blue' ? (
                        <circle key={i} className="m-blue" cx={p.x} cy={p.y} r="4" />
                      ) : (
                        <rect key={i} className="m-orange" x={p.x - 4} y={p.y - 4} width="8" height="8" />
                      ),
                    )}
                  </g>
                ))}
              </svg>
              <div className="row wrap" style={{ justifyContent: 'center' }}>
                {showKids.map((k) => (
                  <span key={k.id} className={`chip ${k.color}`}>
                    <span className={`mk ${k.color}`} />
                    {k.name} {k.color === 'blue' ? '실선' : '점선'}
                  </span>
                ))}
                <span className="chip">회색 띠 = P3~P97</span>
              </div>
              {series.every((s) => s.pts.length === 0) && <p className="sm muted" style={{ textAlign: 'center', marginTop: 8 }}>아직 측정값이 없어요. 오른쪽 위 “측정값 입력”을 눌러 주세요.</p>}
              {sexMixed && <p className="xs muted">띠는 {ref!.name} 기준이에요 (성별이 달라 기준 곡선이 달라요).</p>}
            </>
          ) : (
            <p className="muted sm">{INDICATOR_LABEL[ind]}은(는) 이 월령 범위의 기준표가 없어요.</p>
          )}
        </div>
        <div className="card">
          <table className="tbl">
            <thead>
              <tr>
                <th>아이</th>
                <th>측정일</th>
                <th>{INDICATOR_LABEL[ind]}</th>
                <th>백분위</th>
                <th>Z</th>
              </tr>
            </thead>
            <tbody>
              {kids.map((k) => {
                const g = latestOf(k).find((x) => valueOf(x, ind) !== null);
                const v = g ? valueOf(g, ind) : null;
                const r = g && v ? assess(ind, k.sex, ageMonthsExact(k.birth, g.date), v) : null;
                return (
                  <tr key={k.id}>
                    <td className={`b t-${k.color}`}>{k.name}</td>
                    <td>{g ? g.date.slice(2).replace(/-/g, '.') : '—'}</td>
                    <td>{v ? `${v.toFixed(1)}${INDICATOR_UNIT[ind]}` : '—'}</td>
                    <td>{r ? formatPercentile(r.percentile) : '—'}</td>
                    <td>{r ? (r.z >= 0 ? '+' : '−') + Math.abs(r.z).toFixed(1) : '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {kids.map((k) => {
            const g = latestOf(k).find((x) => valueOf(x, ind) !== null);
            const v = g ? valueOf(g, ind) : null;
            const r = g && v ? assess(ind, k.sex, ageMonthsExact(k.birth, g.date), v) : null;
            return r?.talkToDoctor ? (
              <p key={k.id} className="sm" style={{ marginTop: 8 }}>
                {k.name}: 다음 검진 때 의사와 이야기해 보세요.
              </p>
            ) : null;
          })}
        </div>
        <section className="card col">
          <span className="b">측정 기록 · {kids.find((k) => k.id === (showKids.length === 1 ? showKids[0].id : sel))?.name}</span>
          {latestOf(kids.find((k) => k.id === sel) ?? kids[0]).map((g) => (
            <button key={g.id} type="button" className="lrow" style={{ background: 'none', border: 0, borderBottom: '1px solid var(--ln)', cursor: 'pointer', textAlign: 'left' }} onClick={() => setEdit(g)}>
              <span className="sm">
                {g.date} {g.pending ? <span className="pend">올리는 중</span> : null}
              </span>
              <span className="sm muted">
                {[g.height_cm && `${g.height_cm}cm`, g.weight_kg && `${g.weight_kg}kg`, g.head_cm && `머리 ${g.head_cm}cm`].filter(Boolean).join(' · ')}
              </span>
            </button>
          ))}
        </section>
        <Disclaimer>
          기준: 2017 소아청소년 성장도표(질병관리청·대한소아청소년과학회). 3세 미만은 이 도표가 채택한 WHO 성장기준으로 계산해요.
          {anyRef && ' 36개월 이상은 한국 3세 이상 자료를 아직 앱에 넣지 않아 WHO 기준을 참고로 보여줘요.'} 기록·참고용이며 진단이 아니에요. 3백분위 미만이나 97백분위 초과면 “다음 검진 때 의사와 이야기해 보세요”라고만 안내해요.
        </Disclaimer>
      </main>
      {edit && <GrowthSheet entry={edit === 'new' ? null : edit} defaultChild={sel} onClose={() => setEdit(null)} />}
    </>
  );
}

function buildChart(ind: Indicator, ref: Child, series: { kid: Child; pts: { m: number; v: number }[] }[], nowM: number) {
  const [lo, hi] = tableRange(ind, ref.sex);
  const ms = series.flatMap((s) => s.pts.map((p) => p.m)).concat(nowM);
  let x0 = Math.max(lo, Math.floor(Math.min(...ms) - 2));
  let x1 = Math.min(hi, Math.ceil(Math.max(...ms) + 3));
  if (x1 - x0 < 6) {
    x1 = Math.min(hi, x0 + 6);
    x0 = Math.max(lo, x1 - 6);
  }
  if (x1 <= x0) return null;
  const band = bandPoints(ind, ref.sex, x0, x1, (x1 - x0) / 24);
  if (band.length < 2) return null;
  const vals = series.flatMap((s) => s.pts.filter((p) => p.m >= x0 && p.m <= x1).map((p) => p.v));
  let y0 = Math.min(...band.map((b) => b.p3), ...vals);
  let y1 = Math.max(...band.map((b) => b.p97), ...vals);
  const pad = (y1 - y0) * 0.08;
  y0 -= pad;
  y1 += pad;
  const X = (m: number) => 40 + ((m - x0) / (x1 - x0)) * 300;
  const Y = (v: number) => 220 - ((v - y0) / (y1 - y0)) * 200;
  const path = (pts: { x: number; y: number }[]) => pts.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const top = band.map((b) => ({ x: X(b.m), y: Y(b.p97) }));
  const bot = band.map((b) => ({ x: X(b.m), y: Y(b.p3) })).reverse();
  const stepY = niceStep((y1 - y0) / 4);
  const yTicks: { v: number; y: number }[] = [];
  for (let v = Math.ceil(y0 / stepY) * stepY; v <= y1; v += stepY) yTicks.push({ v: Math.round(v * 10) / 10, y: Y(v) });
  const stepX = x1 - x0 > 24 ? 12 : x1 - x0 > 12 ? 6 : 3;
  const xTicks: { m: number; x: number }[] = [];
  for (let m = Math.ceil(x0 / stepX) * stepX; m <= x1; m += stepX) xTicks.push({ m, x: X(m) });
  const last = band[band.length - 1];
  return {
    band: `${path(top)} ${path(bot).replace('M', 'L')} Z`,
    p50: path(band.map((b) => ({ x: X(b.m), y: Y(b.p50) }))),
    labelY: { p97: Y(last.p97), p50: Y(last.p50), p3: Y(last.p3) },
    yTicks,
    xTicks,
    lines: series.map((s) => {
      const pts = s.pts.filter((p) => p.m >= x0 && p.m <= x1).map((p) => ({ x: X(p.m), y: Y(p.v) }));
      return { kid: s.kid, d: path(pts), pts };
    }),
  };
}

function niceStep(raw: number) {
  const p = Math.pow(10, Math.floor(Math.log10(raw)));
  const n = raw / p;
  return (n < 1.5 ? 1 : n < 3.5 ? 2 : n < 7.5 ? 5 : 10) * p;
}

function GrowthSheet({ entry, defaultChild, onClose }: { entry: GrowthEntry | null; defaultChild: string; onClose: () => void }) {
  const { kids, store, toast, now } = useData();
  const [childId, setChildId] = useState(entry?.childId ?? defaultChild ?? kids[0]?.id);
  const [date, setDate] = useState(entry?.date ?? toYMD(new Date(now)));
  const [h, setH] = useState(entry?.height_cm?.toString() ?? '');
  const [w, setW] = useState(entry?.weight_kg?.toString() ?? '');
  const [hc, setHc] = useState(entry?.head_cm?.toString() ?? '');
  const [saved, setSaved] = useState<string[]>([]);
  const child = kids.find((k) => k.id === childId)!;
  const num = (s: string) => (s.trim() ? Number(s.replace(',', '.')) : null);
  const vals = { date, height_cm: num(h), weight_kg: num(w), head_cm: num(hc) };
  const outOfRange = (Object.keys(RANGE) as (keyof typeof RANGE)[]).some((k) => {
    const v = vals[k];
    return v !== null && !(v >= RANGE[k][0] && v <= RANGE[k][1]);
  });
  const valid =
    child &&
    date >= child.birth &&
    (vals.height_cm || vals.weight_kg || vals.head_cm) &&
    !outOfRange;
  const preview = valid ? computeGrowth(child, vals) : null;
  const age = child ? ageParts(child.birth, date) : null;

  function save() {
    if (!valid || !preview) return;
    const data = { childId, ...vals, pct: preview.pct, z: preview.z };
    if (entry) store.update('growth', entry.id, data);
    else store.add('growth', data);
    const done = [...saved, childId];
    const next = entry ? undefined : kids.find((k) => !done.includes(k.id));
    if (next) {
      // 쌍둥이: 같은 날짜로 다른 아이를 이어서 입력
      setSaved(done);
      setChildId(next.id);
      setH('');
      setW('');
      setHc('');
      toast(`${child.name} 저장 · 이어서 ${next.name} 입력 (안 하려면 닫기)`);
      return;
    }
    toast(`${child.name} 측정값 저장`);
    onClose();
  }

  return (
    <Sheet title={entry ? '측정값 고치기' : '측정값 입력'} onClose={onClose}>
      {kids.length > 1 && <Seg label="아이" value={childId} onChange={setChildId} options={kids.map((k) => ({ value: k.id, label: k.name }))} />}
      <label className="field">
        <span>측정일 {age ? `(생후 ${age.months}개월 ${age.days}일)` : ''}</span>
        <input className="input" type="date" value={date} min={child?.birth} max={toYMD(new Date(now))} onChange={(e) => setDate(e.target.value)} />
      </label>
      <div className="three">
        <label className="field">
          <span>키 cm</span>
          <input className="input" inputMode="decimal" value={h} onChange={(e) => setH(e.target.value)} placeholder="93.6" />
        </label>
        <label className="field">
          <span>몸무게 kg</span>
          <input className="input" inputMode="decimal" value={w} onChange={(e) => setW(e.target.value)} placeholder="14.2" />
        </label>
        <label className="field">
          <span>머리 cm</span>
          <input className="input" inputMode="decimal" value={hc} onChange={(e) => setHc(e.target.value)} placeholder="49.0" />
        </label>
      </div>
      {outOfRange && (
        <p role="alert" className="sm" style={{ color: 'var(--warn)' }}>
          값을 다시 확인해 주세요. 키 30~150cm · 몸무게 1~60kg · 머리둘레 25~65cm 안에서 적을 수 있어요.
        </p>
      )}
      {preview && (
        <div className="note" style={{ flexDirection: 'column', gap: 2 }}>
          {IND.filter((i) => preview.pct[i] !== undefined).map((i) => (
            <span key={i}>
              {INDICATOR_LABEL[i]} {formatPercentile(preview.pct[i]!)} (Z {preview.z[i]! >= 0 ? '+' : ''}
              {preview.z[i]!.toFixed(2)})
            </span>
          ))}
          {Object.keys(preview.pct).length === 0 && <span>이 월령은 기준표 범위 밖이라 백분위를 계산하지 않아요.</span>}
        </div>
      )}
      <div className="two">
        {entry ? (
          <button
            type="button"
            className="btn danger"
            onClick={() => {
              if (!confirm('이 측정값을 지울까요?')) return;
              store.remove('growth', entry.id);
              onClose();
            }}
          >
            지우기
          </button>
        ) : (
          <span />
        )}
        <button type="button" className="btn pri" disabled={!valid} onClick={save}>
          저장
        </button>
      </div>
      <p className="xs muted">
        <Icon name="lock" /> 측정값은 가족 계정에만 저장되고, 백분위 계산은 이 휴대폰 안에서 해요.
      </p>
    </Sheet>
  );
}
