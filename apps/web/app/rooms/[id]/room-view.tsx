'use client';
import Link from 'next/link';
import { CornerDownRight, FileText, ListChecks, Loader2, Send, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiError, type MessageAnchor, type Room } from '@/lib/api';
import { useApi } from '@/lib/useApi';
import { dateTime } from '@/lib/format';
import { isApiNotFound } from '@/components/claim';
import { PersonaCard, SimulationNotice } from '@/components/persona';
import { ConfidenceTracker } from '@/components/confidence';
import { QuoteUsage } from '@/components/quote-usage';
import { RoomSummaryCard } from '@/components/room-summary';
import { Turn, challengeText, firstSentence } from '@/components/room-turn';
import { Empty, ErrorState, Notice, Skeleton } from '@/components/ui';

const MAX_USER_TURNS = 12;

export function RoomView({ id }: { id: string }) {
  const [room, setRoom] = useState<Room>();
  const [loadError, setLoadError] = useState<ApiError>();
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string>();
  const [summarizing, setSummarizing] = useState(false);
  const [summaryError, setSummaryError] = useState<string>();
  const health = useApi('health', api.health);
  const [anchor, setAnchor] = useState<MessageAnchor>();
  const [pick, setPick] = useState<{ turn: number; quote: string; x: number; y: number }>();
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const refresh = useCallback(async () => {
    try {
      const next = await api.room(id);
      setRoom(next);
      setLoadError(undefined);
      return next;
    } catch (e) {
      setLoadError(e instanceof ApiError ? e : new ApiError(0, null));
      return undefined;
    }
  }, [id]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const persona = useApi(room ? `persona:${room.persona_id}` : null, () => api.persona(room!.persona_id));
  const busy = sending || room?.status === 'generating';

  // The send request is one long call; read the room meanwhile so finished turns appear as they are saved.
  useEffect(() => {
    if (!busy) return;
    const timer = setInterval(refresh, 4000);
    return () => clearInterval(timer);
  }, [busy, refresh]);

  // Follow new turns, but do not jump to the bottom when an existing room is first opened.
  const seen = useRef<number>(undefined);
  useEffect(() => {
    const n = room?.turns.length;
    if (n === undefined) return;
    if (seen.current !== undefined && n > seen.current) endRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    seen.current = n;
  }, [room?.turns.length]);

  const userTurns = room?.turns.filter((t) => t.kind === 'user').length ?? 0;
  // A round that failed has no answer and does not use up the room's allowance (the backend counts the same way).
  const rounds = room?.turns.filter((t) => t.kind === 'author_avatar').length ?? 0;
  const text = message.trim();
  const canSend = !busy && text.length >= 4 && text.length <= 1500 && rounds < MAX_USER_TURNS;

  // A text selection inside one turn's body becomes an offer to ask about exactly that sentence.
  function readSelection() {
    const sel = window.getSelection();
    const quote = sel?.toString().trim() ?? '';
    if (!sel || sel.rangeCount === 0 || quote.length < 2 || quote.length > 300) return setPick(undefined);
    const holder = (n: Node | null) => (n instanceof Element ? n : n?.parentElement)?.closest<HTMLElement>('[data-turn-text]') ?? null;
    const a = holder(sel.anchorNode);
    if (!a || a !== holder(sel.focusNode)) return setPick(undefined);
    const turn = Number(a.closest<HTMLElement>('[data-turn-index]')?.dataset.turnIndex);
    if (!Number.isInteger(turn) || !room?.turns[turn]?.text.includes(quote)) return setPick(undefined);
    const rect = sel.getRangeAt(0).getBoundingClientRect();
    setPick({ turn, quote, x: Math.min(Math.max(rect.left + rect.width / 2, 90), window.innerWidth - 90), y: rect.bottom + 8 });
  }

  function askAbout() {
    if (!pick) return;
    setAnchor({ turn: pick.turn, quote: pick.quote });
    if (!message.trim()) setMessage(`你说“${pick.quote.length > 48 ? `${pick.quote.slice(0, 48)}……` : pick.quote}”，依据是什么？`);
    setSendError(undefined);
    setPick(undefined);
    window.getSelection()?.removeAllRanges();
    inputRef.current?.focus();
  }

  function jumpTo(index: number) {
    const el = document.getElementById(`turn-${index}`);
    if (!el) return;
    el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    el.classList.add('flash');
    setTimeout(() => el.classList.remove('flash'), 1600);
  }

  // Fills the follow-up into the input box; the user reads it and decides whether to send (each send costs model calls).
  function challenge(turn: Parameters<typeof challengeText>[0], index: number) {
    const quote = firstSentence(turn);
    setAnchor(quote ? { turn: index, quote } : undefined);
    setMessage(challengeText(turn));
    setSendError(undefined);
    inputRef.current?.focus();
  }

  async function summarize() {
    setSummarizing(true);
    setSummaryError(undefined);
    try {
      const summary = await api.summarizeRoom(id);
      setRoom((r) => (r ? { ...r, summary } : r));
    } catch (err) {
      setSummaryError(err instanceof ApiError ? err.message : '总结没有生成成功，请重试。');
    } finally {
      setSummarizing(false);
    }
  }

  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!canSend) return;
    setSending(true);
    setSendError(undefined);
    try {
      const next = await api.sendRoomMessage(id, text, anchor);
      setRoom(next);
      setMessage('');
      setAnchor(undefined);
    } catch (err) {
      setSendError(err instanceof ApiError ? err.message : '发送没有成功，请重试。');
      await refresh();
    } finally {
      setSending(false);
    }
  }

  if (loadError && !room) {
    if (isApiNotFound(loadError))
      return (
        <Empty title="找不到这个讨论室">
          <p>
            <Link href="/rooms" style={{ color: 'var(--accent)' }}>回到“作者分身讨论室”</Link>
          </p>
        </Empty>
      );
    return <ErrorState error={loadError} retry={refresh} />;
  }
  if (!room) return <Skeleton h={320} />;

  return (
    <>
      <nav className="crumbs" aria-label="位置" style={{ marginBottom: 16 }}>
        <Link href="/rooms">作者分身讨论室</Link>
        <span aria-hidden>/</span>
        <span aria-current="page">讨论室</span>
      </nav>
      <header className="page-head">
        <div>
          <div className="eyebrow" style={{ letterSpacing: 0 }}>{room.council ? '含 AI 辩论团' : '仅与作者分身讨论'}</div>
          <h1 className="page-title">{room.topic}</h1>
          <p className="lede">正在和“{room.author_label}”讨论。已完成 {rounds} / {MAX_USER_TURNS} 轮。</p>
        </div>
        <a className="btn" href={`/api/v1/rooms/${encodeURIComponent(room.id)}/report`} target="_blank" rel="noreferrer noopener">
          <FileText size={15} aria-hidden /> 查看讨论记录
        </a>
      </header>

      <div style={{ marginBottom: 18, display: 'grid', gap: 12 }}>
        <SimulationNotice />
        {health.data?.official === false && (
          <Notice tone="warn" title="后端还没有配置知乎官方凭证">
            现在发送发言或生成总结会失败，已有的对话仍可查看。配置方法见后端的 .env.example。
          </Notice>
        )}
      </div>

      <div className="two-col">
        <section aria-label="对话" style={{ display: 'grid', gap: 14 }} onMouseUp={readSelection} onKeyUp={readSelection} onTouchEnd={() => setTimeout(readSelection, 250)}>
          {room.turns.length === 0 && (
            <div className="card pad muted" style={{ fontSize: 14 }}>
              还没有发言。先说出你对“{room.topic}”的立场，分身会据此回应。
            </div>
          )}
          {room.turns.map((t, i) => (
            <Turn key={i} index={i} turn={t} persona={persona.data} onChallenge={challenge} challengeDisabled={busy || rounds >= MAX_USER_TURNS} onJump={jumpTo} speakerOf={(n) => room.turns[n]?.name} />
          ))}
          {busy && (
            <div className="card pad" role="status" aria-live="polite" style={{ display: 'flex', gap: 10, alignItems: 'center', fontSize: 14 }}>
              <Loader2 size={16} className="spin" aria-hidden />
              正在生成回应，每轮通常需要几十秒。请不要重复提交。
            </div>
          )}
          {room.status === 'failed' && (
            <Notice tone="error" title="这一轮没有生成完成">
              {room.error ?? '模型调用失败。'} 已生成的部分已经保留，上面显示的就是已保存的内容。
            </Notice>
          )}
          <div ref={endRef} />

          {room.summary && <RoomSummaryCard summary={room.summary} turns={room.turns} />}

          {pick && !busy && rounds < MAX_USER_TURNS && (
            <button type="button" className="btn small primary select-ask" style={{ left: pick.x, top: pick.y }} onMouseDown={(e) => e.preventDefault()} onClick={askAbout}>
              <CornerDownRight size={14} aria-hidden /> 针对这句提问
            </button>
          )}

          <form className="card pad" onSubmit={send} aria-label="发言">
            {anchor && (
              <div className="anchor-chip" role="group" aria-label="针对的原句">
                <CornerDownRight size={14} aria-hidden style={{ marginTop: 3 }} />
                <span>针对{room.turns[anchor.turn]?.name ?? '前面的发言'}的这句：<q>{anchor.quote}</q></span>
                <button type="button" className="btn small" aria-label="取消针对这句" onClick={() => setAnchor(undefined)}>
                  <X size={14} aria-hidden />
                </button>
              </div>
            )}
            <label className="field">
              <span>你的发言</span>
              <textarea
                className="textarea"
                aria-label="你的发言"
                ref={inputRef}
                style={{ minHeight: 96 }}
                placeholder="说出你的立场，或追问分身的某个说法。例如：我想把远程设为默认，你最担心什么？"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                maxLength={1500}
                disabled={rounds >= MAX_USER_TURNS}
              />
              <small>4–1500 字。分身最多参考最近 12 条发言。在对话里选中一句话，可以直接针对它提问。</small>
            </label>
            {rounds >= MAX_USER_TURNS && (
              <div style={{ marginTop: 12 }}>
                <Notice tone="neutral">本场发言次数已用完，请回到入口新建讨论室。</Notice>
              </div>
            )}
            {sendError && (
              <div style={{ marginTop: 12 }}>
                <Notice tone="error">{sendError}</Notice>
              </div>
            )}
            {summaryError && (
              <div style={{ marginTop: 12 }}>
                <Notice tone="error">{summaryError}</Notice>
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 14, flexWrap: 'wrap' }}>
              <button type="button" className="btn" onClick={summarize} disabled={busy || summarizing || rounds < 1} title="共识、分歧、让步和待查证的问题，不判输赢">
                {summarizing ? <Loader2 size={16} className="spin" aria-hidden /> : <ListChecks size={16} aria-hidden />}
                {room.summary ? '重新生成总结' : '生成讨论总结'}
              </button>
              <button className="btn primary" disabled={!canSend}>
                {sending ? <Loader2 size={16} className="spin" aria-hidden /> : <Send size={16} aria-hidden />}
                发送
              </button>
            </div>
          </form>
        </section>

        <aside aria-label="作者画像" style={{ display: 'grid', gap: 16 }}>
          <ConfidenceTracker roomId={room.id} userTurns={userTurns} avatarReplies={room.turns.filter((t) => t.kind === 'author_avatar').length} />
          <QuoteUsage persona={persona.data} turns={room.turns} />
          {persona.error ? <ErrorState error={persona.error} retry={persona.reload} /> : persona.data ? <PersonaCard persona={persona.data} /> : <Skeleton h={240} />}
          <p className="muted" style={{ fontSize: 12 }}>创建于 {dateTime(room.created_at)}</p>
        </aside>
      </div>
    </>
  );
}
