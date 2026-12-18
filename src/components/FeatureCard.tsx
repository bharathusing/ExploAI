import { useState } from 'react';
import type { CardView } from '@/lib/types';
import { Badge, copyText, ToolMark } from './ui';

type Props = {
  card: CardView;
  saved?: boolean;
  tried?: boolean;
  onSave?: () => void;
  onTried?: () => void;
  /** Show the keyboard hints next to actions (on the active deck card). */
  hints?: boolean;
};

const TYPE_LABEL: Record<CardView['type'], string> = {
  feature: 'feature',
  news: 'news',
  tip: 'tip',
  free: 'free',
};

/** Fields we show in "View JSON": the raw content file, not our computed extras. */
function rawJson(card: CardView) {
  const { toolName, toolCategory, toolUrl, snippetHtml, editUrl, isNew, ...raw } = card;
  return JSON.stringify(raw, null, 2);
}

export default function FeatureCard({ card, saved, tried, onSave, onTried, hints }: Props) {
  const [showJson, setShowJson] = useState(false);
  const [showCode, setShowCode] = useState(false);

  return (
    <article
      className="flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-xl shadow-black/10"
      aria-labelledby={`card-title-${card.id}`}
    >
      {/* header */}
      <div className="flex items-center gap-3 border-b border-border px-5 py-3">
        <ToolMark name={card.toolName} category={card.toolCategory} />
        <div className="min-w-0">
          <a
            href={`/tools/${card.toolId}`}
            className="block truncate text-sm font-semibold hover:text-accent"
            onPointerDown={(e) => e.stopPropagation()}
          >
            {card.toolName}
          </a>
          <p className="font-mono text-[11px] text-muted">
            {TYPE_LABEL[card.type]}
            {card.publishedOn && <> · {card.publishedOn}</>} · {card.level}
          </p>
        </div>
        <div className="ml-auto flex flex-wrap justify-end gap-1.5">
          {card.isNew && <Badge kind="new">new</Badge>}
          {card.badges
            .filter((b) => !(b === 'new' && card.isNew))
            .map((b) => (
              <Badge key={b} kind={b}>
                {b}
              </Badge>
            ))}
          {card.status === 'draft' && (
            <span
              className="rounded-full border border-dashed border-yellow/50 px-2 py-0.5 font-mono text-[10px] text-yellow uppercase"
              title="Written from official sources but not yet double-checked by a person"
            >
              <span className="dev-only">draft</span>
              <span className="simple-only">unverified</span>
            </span>
          )}
        </div>
      </div>

      {/* body */}
      <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4" data-scroll>
        {showJson ? (
          <pre className="overflow-x-auto rounded-lg bg-surface-2 p-3 font-mono text-[11.5px] leading-relaxed text-text">
            {rawJson(card)}
          </pre>
        ) : (
          <>
            <h2 id={`card-title-${card.id}`} className="text-xl leading-snug font-bold tracking-tight text-balance">
              {card.title}
            </h2>
            <p className="text-[15px] leading-relaxed">{card.what}</p>
            <p className="rounded-lg border-l-2 border-accent-2 bg-surface-2/60 px-3 py-2 text-sm">
              <span className="font-mono text-xs text-accent-2">
                <span className="dev-only">// why devs care</span>
                <span className="simple-only font-sans font-semibold">Why it matters</span>
              </span>
              <br />
              {card.whyDevsCare}
            </p>

            {card.tryIt && (
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => setShowCode((v) => !v)}
                aria-expanded={showCode}
                className="code-reveal flex w-full items-center gap-2 rounded-lg border border-dashed border-border px-3 py-2 text-left text-sm text-muted transition hover:border-accent hover:text-text"
              >
                <span aria-hidden="true">{showCode ? '▾' : '▸'}</span>
                {showCode ? 'Hide how to try it' : 'Show me how to try it'}
                <span className="ml-auto text-xs">for developers</span>
              </button>
            )}
            {card.tryIt && (
              <div className={`code-gated overflow-hidden rounded-xl border border-border bg-bg ${showCode ? 'revealed' : ''}`}>
                <div className="flex items-center gap-2 border-b border-border px-3 py-1.5 font-mono text-[11px] text-muted">
                  <span className="text-accent">▶</span> try it
                  <span className="rounded bg-surface-2 px-1.5">{card.tryIt.lang}</span>
                  <button
                    type="button"
                    className="ml-auto rounded px-2 py-0.5 transition hover:bg-surface-2 hover:text-text"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={() => copyText(card.tryIt!.code, 'Snippet copied')}
                  >
                    copy {hints && <kbd>C</kbd>}
                  </button>
                </div>
                {card.snippetHtml ? (
                  <div className="snippet" dangerouslySetInnerHTML={{ __html: card.snippetHtml }} />
                ) : (
                  <pre className="snippet p-3 font-mono text-xs">{card.tryIt.code}</pre>
                )}
                {card.tryIt.note && (
                  <p className="border-t border-border px-3 py-1.5 font-mono text-[11px] text-muted"># {card.tryIt.note}</p>
                )}
              </div>
            )}

            {card.gotchas.length > 0 && (
              <ul className="space-y-1 text-sm">
                {card.gotchas.map((g) => (
                  <li key={g} className="flex gap-2 text-muted">
                    <span className="text-yellow" aria-hidden="true">
                      ⚠
                    </span>
                    {g}
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>

      {/* footer */}
      <div
        className="flex flex-wrap items-center gap-1 border-t border-border px-3 py-2 font-mono text-[11px] text-muted"
        onPointerDown={(e) => e.stopPropagation()}
      >
        <a href={card.source} target="_blank" rel="noopener" className="rounded px-2 py-1 hover:bg-surface-2 hover:text-text">
          ↗ <span className="dev-only">source</span>
          <span className="simple-only">read more</span>
        </a>
        <button
          type="button"
          aria-pressed={showJson}
          onClick={() => setShowJson((v) => !v)}
          className={`dev-only rounded px-2 py-1 hover:bg-surface-2 hover:text-text ${showJson ? 'text-accent' : ''}`}
        >
          {'{ }'} json
        </button>
        <a href={card.editUrl} target="_blank" rel="noopener" className="dev-only rounded px-2 py-1 hover:bg-surface-2 hover:text-text">
          ✎ edit
        </a>
        <span className="ml-auto flex gap-1">
          {onTried && (
            <button
              type="button"
              aria-pressed={tried}
              onClick={onTried}
              className={`rounded-md border px-2.5 py-1 transition ${tried ? 'border-accent-2 text-accent-2' : 'border-border hover:text-text'}`}
            >
              {tried ? '✓ tried' : 'tried it'} {hints && <kbd>T</kbd>}
            </button>
          )}
          {onSave && (
            <button
              type="button"
              aria-pressed={saved}
              onClick={onSave}
              className={`rounded-md border px-2.5 py-1 transition ${saved ? 'border-green text-green' : 'border-border hover:text-text'}`}
            >
              {saved ? '★ saved' : '☆ save'} {hints && <kbd>S</kbd>}
            </button>
          )}
        </span>
      </div>
    </article>
  );
}
