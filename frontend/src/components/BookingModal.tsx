import { useEffect, useRef } from 'react';
import type { EventItem } from '../types';
import BookingPanel from './BookingPanel';

interface Props {
  event: EventItem;
  onClose: () => void;
  onChanged: () => void; // called after each booking attempt so the list can refresh
}

// A popup built on the browser's own <dialog>: Esc, backdrop and focus handling come for free
export default function BookingModal({ event, onClose, onChanged }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      // A click on the dark backdrop lands on the dialog element itself
      onClick={(click) => {
        if (click.target === click.currentTarget) onClose();
      }}
      className="m-auto max-h-[90vh] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-2xl bg-canvas p-0 text-ink backdrop:bg-black/50"
    >
      <div className="p-4">
        <div className="mb-3 flex items-start justify-between gap-3">
          <div>
            <p className="text-sm text-slate-500">Book tickets</p>
            <h2 className="font-bold leading-snug">{event.name}</h2>
          </div>
          <button type="button" className="btn btn-ghost px-3 py-1.5" aria-label="Close" onClick={onClose}>
            ✕
          </button>
        </div>
        <BookingPanel event={event} onChanged={onChanged} />
      </div>
    </dialog>
  );
}