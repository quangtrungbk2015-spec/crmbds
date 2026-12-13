import { cn } from '@/lib/utils';

// Single-choice chips. `options` maps stored value → label; clicking the selected chip clears it when allowEmpty.
export default function ChipGroup({ options, value, onChange, label, allowEmpty = true, icons = undefined }) {
  return <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1.5">
    {Object.entries(options).map(([v, text]) => {
      const Icon = icons?.[v]; const on = value === v;
      return <button key={v} type="button" role="radio" aria-checked={on} onClick={() => onChange(on && allowEmpty ? '' : v)}
        className={cn('inline-flex min-h-8 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs transition-colors',
          on ? 'border-primary bg-primary/10 text-primary' : 'border-border text-muted-foreground hover:text-foreground')}>
        {Icon && <Icon className="h-3.5 w-3.5" strokeWidth={1.9} />}{text}
      </button>;
    })}
  </div>;
}
