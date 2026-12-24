import { t } from '../i18n/t';
import { useGameStore } from '../store/gameStore';
import { Button } from './Button';
import { Icon } from './Icon';
import { KeyHint } from './KeyHint';
import { SWEEP_TOOLS, sweepIcon, type SweepTool } from './sweep';

/** Whether the sweep tools are offered: once there is an animal to care for. */
export const useSweepOffered = () => useGameStore((s) => s.state.objects.some((o) => o.kind === 'habitat' && o.animals.length > 0));

/** The sweep tools at the bottom of the map, and how to use the picked one. Clicking the picked one puts it away. */
export function SweepBar({ tool, onTool }: { tool: SweepTool | null; onTool: (tool: SweepTool) => void }) {
  if (!useSweepOffered()) return null;
  return (
    <div className="pointer-events-none absolute inset-x-2 bottom-2 flex flex-col items-center gap-2">
      {tool && (
        <p className="rounded-full bg-board/95 px-3 py-1 text-center text-xs font-bold text-ink shadow-board ring-1 ring-edge" aria-live="polite">
          {t(tool === 'tidy' ? 'sweep.tidyHint' : 'sweep.careHint')}
        </p>
      )}
      <div role="toolbar" aria-label={t('sweep.title')} className="pointer-events-auto flex gap-1.5">
        {SWEEP_TOOLS.map((s, i) => (
          <Button key={s} shape="icon" label={t(`sweep.${s}`)} pressed={s === tool} onClick={() => onTool(s)} className="relative">
            <KeyHint k={String(i + 1)} />
            <span className="grid size-8 place-items-center rounded-full bg-mint">
              <Icon name={sweepIcon(s)} className="size-6" />
            </span>
          </Button>
        ))}
      </div>
    </div>
  );
}
