import { useAppData } from '../data/context';
import { CheckIcon, CloseIcon, WarningIcon } from '../components/icons';
import { useToasts } from './toasts';

// The one notice at the top of the screen. An error wins over a lost
// connection, which wins over an ordinary toast.
export default function ToastHost() {
  const { error, clearError, connection } = useAppData();
  const { current, dismiss } = useToasts();

  const base =
    'animate-toast-in fixed top-4 left-1/2 z-[60] flex max-w-[min(460px,calc(100vw-32px))] -translate-x-1/2 items-center gap-2.5 rounded-md px-4 py-[11px] text-[13.5px] shadow-[0_8px_24px_rgba(15,42,27,0.18)]';

  if (error) {
    return (
      <div role="alert" key={`error-${error}`} className={`${base} bg-toast pr-2 text-white`}>
        <WarningIcon className="shrink-0 text-[#F87171]" />
        <span className="min-w-0 flex-1">{error}</span>
        <button
          type="button"
          onClick={clearError}
          aria-label="Dismiss"
          className="rounded-sm p-1 text-white/70 hover:bg-white/10 hover:text-white"
        >
          <CloseIcon />
        </button>
      </div>
    );
  }

  if (connection === 'reconnecting') {
    return (
      <div role="status" key="reconnecting" className={`${base} bg-toast text-white`}>
        <span className="size-2 shrink-0 animate-live rounded-full bg-paused" />
        Live updates paused. Reconnecting…
      </div>
    );
  }

  if (!current) return null;

  return (
    <div
      role="status"
      key={current.id}
      className={`${base} ${current.kind === 'success' ? 'bg-primary-pressed text-white' : 'bg-toast text-white'}`}
    >
      {current.kind === 'success' && <CheckIcon className="shrink-0" />}
      <span className="min-w-0 flex-1">{current.message}</span>
      {current.action && (
        <button
          type="button"
          onClick={() => {
            current.action?.run();
            dismiss(current.id);
          }}
          className="rounded-sm px-1.5 py-1 font-semibold underline underline-offset-2 hover:bg-white/10"
        >
          {current.action.label}
        </button>
      )}
    </div>
  );
}
