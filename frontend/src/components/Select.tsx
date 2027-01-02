import * as RadixSelect from '@radix-ui/react-select';
import { CheckIcon, ChevronDownIcon } from './icons';

type Size = 'xs' | 'sm' | 'md';

const TRIGGER_SIZES: Record<Size, string> = {
  xs: 'h-8 gap-2 pl-2.5 pr-2 text-[13px]',
  sm: 'h-9 gap-2 pl-3 pr-2.5 text-[13.5px]',
  md: 'h-10 gap-2.5 pl-3.5 pr-3 text-sm',
};

export interface SelectOption {
  value: string;
  label: string;
}

interface SelectProps {
  value: string;
  onValueChange: (value: string) => void;
  options: SelectOption[];
  size?: Size;
  className?: string;
  // For a <label htmlFor>; otherwise give aria-label.
  id?: string;
  'aria-label'?: string;
}

// A dropdown drawn by the app, not the operating system, so it takes the
// theme's colours in every browser. Radix handles the keyboard (arrows,
// Enter, Esc, typing a letter to jump) and screen readers.
export default function Select({ value, onValueChange, options, size = 'md', className = '', id, ...rest }: SelectProps) {
  return (
    <RadixSelect.Root value={value} onValueChange={onValueChange}>
      <RadixSelect.Trigger
        id={id}
        aria-label={rest['aria-label']}
        className={`inline-flex items-center justify-between rounded-md border border-line bg-surface text-ink outline-none hover:bg-sunken focus-visible:border-primary data-[state=open]:border-primary ${TRIGGER_SIZES[size]} ${className}`}
      >
        <RadixSelect.Value />
        <RadixSelect.Icon className="text-muted">
          <ChevronDownIcon />
        </RadixSelect.Icon>
      </RadixSelect.Trigger>

      <RadixSelect.Portal>
        <RadixSelect.Content
          position="popper"
          sideOffset={6}
          className="z-50 max-h-[var(--radix-select-content-available-height)] min-w-[var(--radix-select-trigger-width)] overflow-hidden rounded-lg border border-line bg-surface text-ink shadow-[0_12px_32px_rgba(15,42,27,0.16)]"
        >
          <RadixSelect.Viewport className="p-1">
            {options.map((o) => (
              <RadixSelect.Item
                key={o.value}
                value={o.value}
                className="relative flex cursor-pointer items-center rounded-md py-1.5 pr-8 pl-2.5 text-[13.5px] text-ink-soft outline-none select-none data-[highlighted]:bg-sunken data-[highlighted]:text-ink data-[state=checked]:font-semibold data-[state=checked]:text-ink"
              >
                <RadixSelect.ItemText>{o.label}</RadixSelect.ItemText>
                <RadixSelect.ItemIndicator className="absolute right-2 inline-flex text-primary">
                  <CheckIcon width={14} height={14} />
                </RadixSelect.ItemIndicator>
              </RadixSelect.Item>
            ))}
          </RadixSelect.Viewport>
        </RadixSelect.Content>
      </RadixSelect.Portal>
    </RadixSelect.Root>
  );
}
