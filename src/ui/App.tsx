import { current, dismissToast, state, strikeEntry, t, toast, useApp } from '../state';
import { Home, Overdue } from './Home';
import { CustomerScreen } from './Customer';
import { Pad } from './Pad';
import { AddCustomer } from './AddCustomer';
import { Settings } from './Settings';
import { IconUndo } from './icons';

export function App() {
  useApp();
  if (!state.ready) return <div class="screen boot" aria-busy="true" />;
  const s = current();
  return (
    <>
      {s.name === 'home' && <Home />}
      {s.name === 'overdue' && <Overdue />}
      {s.name === 'customer' && <CustomerScreen id={s.id} key={s.id} />}
      {s.name === 'pad' && <Pad id={s.id} kind={s.kind} editId={s.editId} key={s.id + s.kind + (s.editId ?? '')} />}
      {s.name === 'addCustomer' && <AddCustomer prefill={s.prefill} editId={s.editId} />}
      {s.name === 'settings' && <Settings />}
      <Toast />
    </>
  );
}

function Toast() {
  const tt = state.toast;
  if (!tt) return <div class="toast-slot" aria-live="polite" />;
  return (
    <div class="toast-slot" aria-live="polite">
      <div class="toast" key={tt.at}>
        <span>{tt.text}</span>
        {tt.undoEntryId && (
          <button
            class="toast-btn"
            onClick={async () => {
              const id = tt.undoEntryId!;
              dismissToast();
              await strikeEntry(id);
              toast(t('toast.struck'));
            }}
          >
            <IconUndo />
            {t('toast.undo')}
          </button>
        )}
      </div>
    </div>
  );
}
