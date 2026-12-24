import { useRef, useState } from 'react';
import { copyText, selectContent } from '../clipboard';
import { installCommand, olderInstallCommands } from '../site';
import { strings } from '../strings';

export interface InstallBoxProps {
  plugin: string;
  repo: string;
  marketplace: string;
}

type Status = 'idle' | 'copied' | 'copied-both' | 'denied';

const NOTES: Record<Status, string> = {
  idle: strings.install.idle,
  copied: strings.install.copiedNote,
  'copied-both': strings.install.copiedBothNote,
  denied: strings.install.deniedNote,
};

export function InstallBox({ plugin, repo, marketplace }: InstallBoxProps) {
  const [status, setStatus] = useState<Status>('idle');
  const command = useRef<HTMLElement>(null);
  const olderCommands = useRef<HTMLDivElement>(null);
  const [add, install] = olderInstallCommands({ repo, marketplace }, plugin);

  async function copy(text: string, done: Status, element: Element | null) {
    const ok = await copyText(text);
    setStatus(ok ? done : 'denied');
    if (!ok) selectContent(element);
  }

  return (
    <div className="install">
      <div className="install-row">
        <code ref={command} className="install-command">{installCommand({ repo }, plugin)}</code>
        <button type="button" className="button button-dark" onClick={() => copy(installCommand({ repo }, plugin), 'copied', command.current)}>
          {status === 'copied' ? strings.install.copied : strings.install.copy}
        </button>
      </div>
      <p role="status" className="muted">{NOTES[status]}</p>
      <details>
        <summary>{strings.install.older}</summary>
        <div className="install-older">
          <div ref={olderCommands} className="install-older-commands">
            <code>{add}</code>
            <code>{install}</code>
          </div>
          <button type="button" className="button" onClick={() => copy(`${add}\n${install}`, 'copied-both', olderCommands.current)}>
            {status === 'copied-both' ? strings.install.copied : strings.install.copyBoth}
          </button>
        </div>
      </details>
    </div>
  );
}
