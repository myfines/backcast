'use client';
import Link from 'next/link';
import { ArrowRight, CornerDownRight, X } from 'lucide-react';
import { useState } from 'react';
import type { Persona, Room } from '@/lib/api';
import { dateTime } from '@/lib/format';
import { PersonaCard, SimulationNotice } from '@/components/persona';
import { QuoteUsage } from '@/components/quote-usage';
import { Turn } from '@/components/room-turn';
import { Notice } from '@/components/ui';
import { DEMO } from '@/lib/demo';
import { useTurnSelection } from '@/lib/use-turn-selection';
import recordedRoom from '@/lib/replay/discussion-room.json';
import recordedPersona from '@/lib/replay/author-persona.json';

const REPO = 'https://github.com/myfines/backcast';

// Both files are copies of docs/examples/*.json, saved from a real model run on 2026-11-17.
type Recording = Room & { model?: string; test_user?: string; test_result?: string };
const room = recordedRoom as unknown as Recording;
const persona = recordedPersona as unknown as Persona;

/** A recorded real discussion. It needs no backend and no credentials, and never calls a model. */
export function ReplayView() {
  const userTurns = room.turns.filter((t) => t.kind === 'user').length;
  const selection = useTurnSelection(room.turns);
  const [tried, setTried] = useState<{ turn: number; quote: string }>();
  function jumpTo(i: number) {
    const el = document.getElementById(`turn-${i}`);
    if (!el) return;
    el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    el.classList.add('flash');
    setTimeout(() => el.classList.remove('flash'), 1600);
  }
  return (
    <>
      <header className="page-head">
        <div>
          <div className="eyebrow" style={{ letterSpacing: 0 }}>{DEMO ? 'Backcast 演示站 · 录制回放' : '录制回放'}</div>
          <h1 className="page-title">{room.topic}</h1>
          <p className="lede">这是一次真实模型对话的录制：{userTurns} 次用户发言，作者分身和 AI 辩论团逐轮回应。回放不会调用模型，每条回应都可以展开所依据的原话。</p>
        </div>
        {DEMO ? (
          <a className="btn primary" href={REPO} target="_blank" rel="noreferrer noopener">
            源码与本地运行 <ArrowRight size={15} aria-hidden />
          </a>
        ) : (
          <Link className="btn primary" href="/rooms">
            自己试一试 <ArrowRight size={15} aria-hidden />
          </Link>
        )}
      </header>

      <div style={{ display: 'grid', gap: 12, marginBottom: 18 }}>
        {DEMO && (
          <Notice tone="info" title="怎么看这个演示">
            <ol className="list-plain" style={{ marginTop: 6 }}>
              <li>1. 先读右侧的作者画像：每条判断都带知乎原文来源，也写明了“还不了解的部分”。</li>
              <li>2. 看左侧的讨论：每条分身回应下面可以展开它依据的原话，核对它有没有说过头。</li>
              <li>3. 在任意一条发言里选中一句话，试试“针对这句提问”。</li>
            </ol>
            <p style={{ marginTop: 8 }}>演示站没有后端，也不调用模型，所以不能发送新发言；想真实对话请按仓库说明本地运行。</p>
          </Notice>
        )}
        <SimulationNotice />
        <Notice tone="info" title="关于这份录制">
          <ul className="list-plain" style={{ marginTop: 6 }}>
            <li>· 回应由 {room.model ?? '真实模型'} 生成，录制于 {dateTime(room.created_at)}。</li>
            {room.test_user && <li>· 用户发言：{room.test_user}</li>}
            {room.test_result && <li>· 结果：{room.test_result}</li>}
            <li>· 录制保留了分身说错和被追问后纠正的过程，没有修饰。</li>
          </ul>
        </Notice>
      </div>

      <div className="two-col">
        <section aria-label="对话回放" style={{ display: 'grid', gap: 14 }} onMouseUp={selection.read} onKeyUp={selection.read} onTouchEnd={() => setTimeout(selection.read, 250)}>
          {room.turns.map((t, i) => (
            <Turn key={i} index={i} turn={t} persona={persona} onJump={jumpTo} speakerOf={(n) => room.turns[n]?.name} />
          ))}
          {selection.pick && (
            <button
              type="button"
              className="btn small primary select-ask"
              style={{ left: selection.pick.x, top: selection.pick.y }}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                setTried({ turn: selection.pick!.turn, quote: selection.pick!.quote });
                selection.clear();
                setTimeout(() => document.getElementById('try-ask')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 50);
              }}
            >
              <CornerDownRight size={14} aria-hidden /> 针对这句提问
            </button>
          )}
          {tried && (
            <div className="card pad" role="status" aria-label="选句提问演示" id="try-ask">
              <div className="anchor-chip">
                <CornerDownRight size={14} aria-hidden style={{ marginTop: 3 }} />
                <span>针对{room.turns[tried.turn]?.name}的这句：<q>{tried.quote}</q></span>
                <button type="button" className="btn small" aria-label="关闭演示" onClick={() => setTried(undefined)}>
                  <X size={14} aria-hidden />
                </button>
              </div>
              <p className="muted" style={{ fontSize: 13 }}>
                在真实讨论室里，你的发言会带着这句原句一起发出，后端先检查它确实出现在那条发言里，分身再先回应这一句。回放不会发送，也不会生成新回应。
              </p>
            </div>
          )}
        </section>
        <aside aria-label="作者画像与原话使用" style={{ display: 'grid', gap: 16 }}>
          <QuoteUsage persona={persona} turns={room.turns} />
          <PersonaCard persona={persona} />
        </aside>
      </div>
    </>
  );
}
