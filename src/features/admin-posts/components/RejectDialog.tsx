import { ConfirmationDialog } from "@/components/common/ConfirmationDialog";

type RejectDialogProps = {
  open: boolean;
  loading: boolean;
  reason: string;
  reasonError: string;
  maxLength: number;
  onReasonChange: (value: string) => void;
  onCancel: () => void;
  onConfirm: () => void;
};

export const RejectDialog = ({
  open,
  loading,
  reason,
  reasonError,
  maxLength,
  onReasonChange,
  onCancel,
  onConfirm,
}: RejectDialogProps) => {
  if (!open) {
    return null;
  }

  return (
    <ConfirmationDialog
      open={open}
      title="¿Deseas rechazar esta publicación?"
      tone="error"
      confirmLabel="Confirmar rechazo"
      loadingLabel="Rechazando..."
      confirmDisabled={Boolean(reasonError)}
      loading={loading}
      onCancel={onCancel}
      onConfirm={onConfirm}
      description={
        <div className="space-y-4">
          <div className="rounded-2xl border border-amber-400/30 bg-amber-50/70 dark:bg-amber-400/10 px-4 py-3">
            <p className="font-bold text-amber-900 dark:text-amber-200">Explica claramente el motivo</p>
            <p className="mt-1 text-sm text-amber-800 dark:text-amber-100/90">
              Este mismo mensaje se enviará por correo a la modelo.
            </p>
          </div>

          <div>
            <label htmlFor="post-rejection-reason" className="block text-sm font-semibold text-slate-700 dark:text-white/80">
              Motivo del rechazo
            </label>
            <textarea
              id="post-rejection-reason"
              data-dialog-initial-focus
              value={reason}
              onChange={(event) => onReasonChange(event.target.value)}
              rows={6}
              required
              maxLength={maxLength}
              aria-invalid={Boolean(reasonError)}
              aria-describedby="post-rejection-help post-rejection-count"
              disabled={loading}
              placeholder="Escribe un motivo claro para el rechazo."
              className="mt-2 w-full rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-[#013440] px-4 py-3 text-slate-900 dark:text-white outline-none focus:border-[#FD0083] disabled:opacity-60"
            />

            <div id="post-rejection-count" className="mt-2 flex items-center justify-between gap-3 text-xs">
              <span className="text-slate-500 dark:text-white/60">{reason.length}/{maxLength}</span>
              {reasonError ? <span className="text-red-600 dark:text-red-300">{reasonError}</span> : null}
            </div>
          </div>

          {reason ? (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-white/10 dark:bg-white/5">
              <p className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-white/60">
                Motivo que recibirá la modelo
              </p>
              <p
                aria-label="Motivo exacto que recibirá la modelo"
                className="mt-2 whitespace-pre-wrap break-words text-sm text-slate-800 dark:text-white"
              >
                {reason}
              </p>
            </div>
          ) : null}

          <p id="post-rejection-help" className="text-sm text-slate-700 dark:text-white/80">
            La publicación quedará marcada para correcciones y la decisión se comunicará por correo.
          </p>
        </div>
      }
    />
  );
};
