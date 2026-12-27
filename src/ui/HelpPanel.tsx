import { useState } from 'react';
import { assetUrl } from '../assetUrl';
import { t } from '../i18n/t';
import { useGameStore } from '../store/gameStore';
import { Button } from './Button';
import { HELP_ICONS, HELP_KEYS, HELP_TOPICS, helpLines, type HelpTopic } from './help';
import { Icon } from './Icon';
import { Panel } from './Panel';

/** The help: short topics (src/ui/help.ts), one open at a time. */
export function HelpPanel({ onClose }: { onClose: () => void }) {
  const [open, setOpen] = useState<HelpTopic | null>('care');
  const state = useGameStore((s) => s.state);
  return (
    <Panel title={t('help.title')} icon="help" onClose={onClose}>
      <img src={assetUrl('/brand/logo.webp')} alt="" className="mx-auto h-40" />
      {HELP_TOPICS.map((topic) => (
        <section key={topic} className="flex flex-col gap-2">
          <Button expanded={topic === open} onClick={() => setOpen(topic === open ? null : topic)}>
            <span className="flex w-full items-center gap-2 text-base">
              <Icon name={HELP_ICONS[topic]} className="size-6" />
              <span className="flex-1 text-left">{t(`help.topic.${topic}`)}</span>
              <span aria-hidden>{topic === open ? '▴' : '▾'}</span>
            </span>
          </Button>
          {topic === open &&
            (topic === 'keys' ? (
              <Keys />
            ) : (
              <ul className="flex list-disc flex-col gap-1.5 pl-6 text-sm font-semibold marker:text-leaf">
                {helpLines(topic, state).map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            ))}
        </section>
      ))}
    </Panel>
  );
}

function Keys() {
  return (
    <dl className="grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-1.5 px-1 text-sm font-semibold">
      {HELP_KEYS.map(({ key, does }) => (
        <div key={does} className="contents">
          <dt>
            <kbd className="block rounded bg-mint px-2 py-0.5 text-center font-sans font-extrabold ring-1 ring-edge">{key}</kbd>
          </dt>
          <dd>{t(does)}</dd>
        </div>
      ))}
    </dl>
  );
}
