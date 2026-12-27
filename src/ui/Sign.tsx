/** A small round "!" or tick beside something that is red or green, so it can be told without seeing the colour. */
export function Sign({ bad, className = '' }: { bad: boolean; className?: string }) {
  return (
    <span aria-hidden className={`grid size-5 shrink-0 place-items-center rounded-full bg-white text-sm leading-none font-extrabold ring-1 ring-current ${bad ? 'text-berry' : 'text-leaf'} ${className}`}>
      {bad ? '!' : '✓'}
    </span>
  );
}
