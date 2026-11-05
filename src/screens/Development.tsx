// ⑤ 발달 6영역 (M4): 해냄 / 연습 중 / 아직(회색 중립) · 관찰 메모 · 사진/영상 첨부
import { useEffect, useRef, useState } from 'react';
import { useData } from '../store/DataContext';
import { ageParts, toYMD } from '../lib/age';
import { BANDS, bandFor, DOMAINS, milestoneDocId, STATUS_LABEL } from '../lib/milestones';
import { Icon, Seg, Sheet, Top } from '../components/ui';
import type { DomainId, MilestoneEntry, MilestoneStatus } from '../types';

export function Development() {
  const { kids, milestones, store, now, toast } = useData();
  const today = toYMD(new Date(now));
  const [sel, setSel] = useState(kids[0]?.id ?? '');
  const kid = kids.find((k) => k.id === sel) ?? kids[0];
  const months = kid ? ageParts(kid.birth, today).months : 0;
  const [bandId, setBandId] = useState(bandFor(months).id);
  const band = BANDS.find((b) => b.id === bandId)!;
  const [dom, setDom] = useState<DomainId>('lang');
  const [memo, setMemo] = useState<{ itemId: string; text: string } | null>(null);

  if (!kid) return null;
  const entry = (itemId: string) => milestones.find((m) => m.id === milestoneDocId(kid.id, itemId));
  const stats = (d: DomainId) => {
    const items = band.items[d];
    const st = items.map((i) => entry(i.id)?.status);
    return { n: items.length, done: st.filter((s) => s === 'done').length, prac: st.filter((s) => s === 'practicing').length };
  };

  function setStatus(itemId: string, d: DomainId, status: MilestoneStatus) {
    const id = milestoneDocId(kid.id, itemId);
    const cur = entry(itemId);
    if (cur) store.update('milestones', id, { status, observedAt: today });
    else store.set('milestones', id, { childId: kid.id, domain: d, itemId, status, observedAt: today, note: '' });
  }

  return (
    <>
      <Top title="발달" right={<span className="chip">{band.label}</span>} />
      <main className="scr">
        {kids.length > 1 && <Seg label="아이 선택" value={kid.id} onChange={setSel} options={kids.map((k) => ({ value: k.id, label: k.name }))} />}
        <Seg label="월령 구간" small value={bandId} onChange={setBandId} options={BANDS.map((b) => ({ value: b.id, label: b.label + (b.id === bandFor(months).id ? ' ·지금' : '') }))} />
        <div className="three">
          {DOMAINS.map((d) => {
            const s = stats(d.id);
            return (
              <button key={d.id} type="button" className="dom" aria-pressed={dom === d.id} onClick={() => setDom(d.id)}>
                <span className="b sm">{d.label}</span>
                <span className="bar" aria-hidden="true">
                  <i className="f1" style={{ width: `${(s.done / s.n) * 100}%` }} />
                  <i className="f2" style={{ width: `${(s.prac / s.n) * 100}%` }} />
                </span>
                <span className="xs muted">
                  해냄 {s.done}
                  {s.prac ? ` · 연습 ${s.prac}` : ''}
                </span>
              </button>
            );
          })}
        </div>
        <section className="card col" style={{ gap: 0 }}>
          <span className="b">{DOMAINS.find((d) => d.id === dom)?.label} · 요즘 해 볼 수 있는 것들</span>
          {band.items[dom].map((it) => {
            const e = entry(it.id);
            return (
              <div key={it.id} className="item">
                <span>{it.text}</span>
                <Seg
                  label="상태"
                  small
                  value={e?.status ?? null}
                  onChange={(v) => setStatus(it.id, dom, v)}
                  className={(v) => `st-${v}`}
                  options={(Object.keys(STATUS_LABEL) as MilestoneStatus[]).map((s) => ({ value: s, label: STATUS_LABEL[s] }))}
                />
                {e && (
                  <span className="xs muted">
                    {e.observedAt} · {e.byName ?? ''} 관찰{e.pending ? ' · 올리는 중' : ''}
                  </span>
                )}
                {e?.note && <span className="sm">“{e.note}”</span>}
                {e?.mediaPath && <Media entry={e} />}
                {e && (
                  <div className="row">
                    <button type="button" className="btn sm" onClick={() => setMemo({ itemId: it.id, text: e.note ?? '' })}>
                      ＋ 메모
                    </button>
                    {store.canUpload && (
                    <Attach
                      disabled={false}
                      onPick={async (f) => {
                        try {
                          toast('올리는 중…');
                          const path = await store.uploadMedia(f);
                          store.update('milestones', e.id, { mediaPath: path, mediaType: f.type });
                          toast('사진·영상을 붙였어요');
                        } catch (err) {
                          toast(err instanceof Error ? err.message : '올리지 못했어요');
                        }
                      }}
                    />
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </section>
        <p className="foot">관찰·기록용이에요. 발달이 궁금하면 영유아검진 때 상담해 보세요. 항목은 앱 자체 문구이며 검사(K-DST) 문항이 아니에요. “아직”은 나쁜 뜻이 아니에요 — 아이마다 시기가 달라요.</p>
      </main>
      {memo && (
        <Sheet title="관찰 메모" onClose={() => setMemo(null)}>
          <textarea className="input" autoFocus value={memo.text} onChange={(e) => setMemo({ ...memo, text: e.target.value })} placeholder="예: 블록 5개까지 쌓고 박수 침" />
          <button
            type="button"
            className="btn pri"
            onClick={() => {
              store.update('milestones', milestoneDocId(kid.id, memo.itemId), { note: memo.text });
              setMemo(null);
            }}
          >
            저장
          </button>
        </Sheet>
      )}
    </>
  );
}

function Attach({ onPick, disabled }: { onPick: (f: File) => void; disabled: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <>
      <button type="button" className="btn sm" disabled={disabled} onClick={() => ref.current?.click()}>
        <Icon name="clip" />
        사진·영상
      </button>
      <input
        ref={ref}
        type="file"
        accept="image/*,video/*"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onPick(f);
          e.target.value = '';
        }}
      />
    </>
  );
}

function Media({ entry }: { entry: MilestoneEntry }) {
  const { store } = useData();
  const [url, setUrl] = useState<string | null>(null);
  const [err, setErr] = useState(false);
  useEffect(() => {
    let u: string | null = null;
    let alive = true;
    store
      .loadMedia(entry.mediaPath!)
      .then((x) => {
        u = x;
        if (alive) setUrl(x);
      })
      .catch(() => alive && setErr(true));
    return () => {
      alive = false;
      if (u) URL.revokeObjectURL(u);
    };
  }, [entry.mediaPath, store]);
  if (err) return <span className="xs muted">첨부 파일을 불러오지 못했어요 (인터넷 연결 확인).</span>;
  if (!url) return <span className="xs muted">첨부 불러오는 중…</span>;
  return entry.mediaType?.startsWith('video') ? <video className="thumb" src={url} controls playsInline /> : <img className="thumb" src={url} alt="관찰 사진" />;
}
