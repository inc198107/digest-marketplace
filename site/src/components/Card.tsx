import { useRef, useState } from 'react';
import { copyText, selectContent } from '../clipboard';
import { highlight, shorten } from '../search';
import { installCommand, siteUrl } from '../site';
import { strings } from '../strings';
import type { Artifact, ArtifactType } from '../types';
import { Icon, TypeIcon } from './Icon';

const CONTENT_TYPES = ['agent', 'skill', 'command', 'mcp'] as const satisfies ArtifactType[];

interface CardProps {
  artifact: Artifact;
  repo: string;
  /** Matched words, empty without a query. */
  words: Set<string>;
  descriptionLength: number;
  /** Where the match is, when it is only in the documentation. */
  fragment: { file: string; text: string } | null;
  onCopied: (message: string) => void;
}

export function Card({ artifact, repo, words, descriptionLength, fragment, onCopied }: CardProps) {
  const [copied, setCopied] = useState<'ok' | 'denied' | null>(null);
  const command = useRef<HTMLElement>(null);
  const text = installCommand({ repo }, artifact.plugin);

  async function copy() {
    const ok = await copyText(text);
    setCopied(ok ? 'ok' : 'denied');
    onCopied(ok ? strings.card.copiedNote : strings.card.deniedNote);
    if (!ok) requestAnimationFrame(() => selectContent(command.current));
  }

  return (
    <article className="card">
      <div className="card-text">
        <div className="card-type">
          <TypeIcon type={artifact.type} />
          <span className="strong">{strings.typeOne(artifact.type)}</span>
          <span>{place(artifact)}</span>
        </div>
        <h3 className="card-name">
          <a href={siteUrl(artifact.path)}><Highlighted text={artifact.name} words={words} /></a>
        </h3>
        <p className="card-description"><Highlighted text={shorten(artifact.description, words, descriptionLength)} words={words} /></p>
        {fragment && (
          <div className="card-fragment">
            <div className="muted">{strings.card.found} <span className="mono">{fragment.file}</span></div>
            <div><Highlighted text={fragment.text} words={words} /></div>
          </div>
        )}
        {copied && (
          <div className="card-copied">
            <span className="strong">{copied === 'ok' ? strings.card.copiedNote : strings.card.deniedNote}</span>
            <code ref={command}>{text}</code>
          </div>
        )}
      </div>
      <button type="button" className="button button-small" onClick={copy} aria-label={strings.card.copyLabel(artifact.plugin)}>
        <Icon name={copied === 'ok' ? 'tick' : 'copy'} size={16} />
        <span>{copied === 'ok' ? strings.card.copied : strings.card.copy}</span>
      </button>
    </article>
  );
}

function place(artifact: Artifact): string {
  if (artifact.external) return strings.card.external;
  if (artifact.type !== 'plugin') return strings.card.in(artifact.plugin);
  const contents = CONTENT_TYPES.filter((type) => artifact.counts?.[type]).map((type) => strings.typeCount(type, artifact.counts![type]));
  return contents.length > 0 ? strings.card.with(strings.list(contents)) : '';
}

function Highlighted({ text, words }: { text: string; words: Set<string> }) {
  if (words.size === 0) return text;
  return highlight(text, words).map((part, i) => (part.match ? <mark key={i}>{part.text}</mark> : part.text));
}
