import { useEffect, useId, useRef, type KeyboardEvent, type ReactNode } from "react";
import { AppIcon } from "@/components/ui/AppIcon";
import type { AlertTone } from "@/components/ui/AlertTone";
import { getAlertToneClasses } from "@/components/ui/AlertTone";

type Props = {
  open: boolean;
  title: string;
  description?: ReactNode;
  tone?: AlertTone;
  confirmLabel?: string;
  loadingLabel?: string;
  cancelLabel?: string;
  loading?: boolean;
  confirmDisabled?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
};

export const ConfirmationDialog = ({
  open,
  title,
  description,
  tone = "warning",
  confirmLabel = "Confirmar",
  loadingLabel = "Procesando...",
  cancelLabel = "Cancelar",
  loading = false,
  confirmDisabled = false,
  onCancel,
  onConfirm,
}: Props) => {
  const titleId = useId();
  const descriptionId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) {
      return;
    }

    const previouslyFocused = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;
    const dialog = dialogRef.current;
    const initialFocus = dialog?.querySelector<HTMLElement>("[data-dialog-initial-focus]")
      || dialog?.querySelector<HTMLElement>("button:not(:disabled), textarea:not(:disabled), input:not(:disabled)");
    initialFocus?.focus();

    return () => {
      previouslyFocused?.focus();
    };
  }, [open]);

  if (!open) {
    return null;
  }

  const classes = getAlertToneClasses(tone);
  const iconName = tone === "error" ? "error" : tone === "success" ? "success" : tone === "warning" ? "warning" : "info";

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape" && !loading) {
      event.preventDefault();
      onCancel();
      return;
    }

    if (event.key !== "Tab") {
      return;
    }

    const focusable = Array.from(
      event.currentTarget.querySelectorAll<HTMLElement>(
        'button:not(:disabled), textarea:not(:disabled), input:not(:disabled), select:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])'
      )
    );
    const first = focusable[0];
    const last = focusable[focusable.length - 1];

    if (!first || !last) {
      event.preventDefault();
      return;
    }

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/55 p-4">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        onKeyDown={handleKeyDown}
        className="max-h-[calc(100dvh-2rem)] overflow-y-auto break-words w-full max-w-lg rounded-[28px] border border-slate-200 bg-white p-4 sm:p-6 shadow-2xl dark:border-white/10 dark:bg-[#013440]"
      >
        <div className="flex items-start gap-3">
          <div className={`rounded-2xl p-2 ${classes.container}`}>
            <AppIcon name={iconName} />
          </div>
          <div className="min-w-0 flex-1">
            <p id={titleId} className="text-base font-black text-slate-900 dark:text-white">{title}</p>
            {description ? <div id={descriptionId} className="mt-2 text-sm text-slate-700 dark:text-white/75">{description}</div> : null}
          </div>
        </div>

        <div className="mt-6 flex flex-col-reverse sm:flex-row justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-bold text-slate-700 hover:opacity-90 disabled:opacity-50 dark:border-white/15 dark:text-white/80"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading || confirmDisabled}
            className="rounded-xl bg-[#FD0083] px-4 py-2 text-sm font-bold text-white hover:opacity-90 disabled:opacity-50"
          >
            {loading ? loadingLabel : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};