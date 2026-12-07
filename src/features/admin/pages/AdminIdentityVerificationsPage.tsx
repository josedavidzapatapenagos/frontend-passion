import { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle2, RefreshCw, ShieldCheck, XCircle } from "lucide-react";
import { ConfirmationDialog } from "@/components/common/ConfirmationDialog";
import { EmptyState } from "@/components/common/EmptyState";
import { InfoCard } from "@/components/common/InfoCard";
import { useNotification } from "@/hooks/useNotification";
import {
  approveIdentityVerification,
  getPendingIdentityVerifications,
  rejectIdentityVerification,
  type PendingIdentityVerification,
} from "@/features/admin/services/adminIdentityVerificationService";
import { getUserFacingErrorMessage } from "@/utils/errors/errorMapper";
import { useAccountPermissions } from "@/features/auth/services/accountPermissions";
import { IdentityVerificationDetail } from "@/features/admin/components/IdentityVerificationDetail";

export const AdminIdentityVerificationsPage = () => {
  const { success, error: notifyError, warning } = useNotification();
  const { hasPermission } = useAccountPermissions();
  const canApprove = hasPermission("MODEL_REGISTRATION_APPROVE");
  const canReject = hasPermission("MODEL_REGISTRATION_REJECT");
  const canView = hasPermission("MODEL_REGISTRATION_VIEW");
  const [items, setItems] = useState<PendingIdentityVerification[]>([]);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(false);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [selectedRejectId, setSelectedRejectId] = useState<string | null>(null);
  const [selectedApproveId, setSelectedApproveId] = useState<string | null>(null);
  const [listRevision, setListRevision] = useState(0);
  const processingRef = useRef<string | null>(null);

  const loadPending = useCallback(async (targetPage: number) => {
    setLoading(true);

    try {
      const response = await getPendingIdentityVerifications(targetPage, 10);
      setItems(response.content || []);
      setTotalPages(response.totalPages || 0);
      setPage(response.number || 0);
      setListRevision((revision) => revision + 1);
    } catch (err: unknown) {
      notifyError({
        title: "No se pudo cargar el listado",
        description: getUserFacingErrorMessage(err, {
          defaultMessage: "No se pudo cargar el listado de verificaciones.",
          forbiddenMessage: "No tienes permisos para revisar verificaciones.",
        }),
      });
    } finally {
      setLoading(false);
    }
  }, [notifyError]);

  const handleApprove = async (id: string) => {
    if (processingRef.current) {
      return;
    }

    processingRef.current = id;
    setProcessingId(id);

    try {
      await approveIdentityVerification(id);
      setItems((currentItems) => currentItems.filter((item) => item.id !== id));
      setSelectedApproveId(null);
      setSelectedRejectId(null);
      setRejectionReason("");
      success({
        title: "Verificación aprobada",
        description: "La decisión fue registrada y la modelo será notificada por correo.",
      });
      void loadPending(page);
    } catch (err: unknown) {
      notifyError({
        title: "No se pudo aprobar",
        description: getUserFacingErrorMessage(err, {
          defaultMessage: "No se pudo aprobar la solicitud.",
          allowBackendMessageForServerError: true,
        }),
      });
    } finally {
      processingRef.current = null;
      setProcessingId(null);
    }
  };

  const handleReject = async (id: string) => {
    if (!rejectionReason.trim()) {
      warning({
        title: "Motivo requerido",
        description: "Debes escribir un motivo de rechazo.",
      });
      return;
    }

    if (processingRef.current) {
      return;
    }

    processingRef.current = id;
    setProcessingId(id);

    try {
      await rejectIdentityVerification(id, rejectionReason);
      setItems((currentItems) => currentItems.filter((item) => item.id !== id));
      setSelectedApproveId(null);
      success({
        title: "Verificación rechazada",
        description: "El rechazo fue registrado y comunicado por correo a la modelo.",
      });
      setRejectionReason("");
      setSelectedRejectId(null);
      void loadPending(page);
    } catch (err: unknown) {
      notifyError({
        title: "No se pudo rechazar",
        description: getUserFacingErrorMessage(err, {
          defaultMessage: "No se pudo rechazar la solicitud.",
          allowBackendMessageForServerError: true,
        }),
      });
    } finally {
      processingRef.current = null;
      setProcessingId(null);
    }
  };

  useEffect(() => {
    void loadPending(0);
  }, [loadPending]);

  return (
    <div className="min-h-screen p-6 md:p-10 vp-text-primary">
      <div className="max-w-6xl mx-auto vp-surface border vp-border rounded-3xl p-5 md:p-8 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl md:text-3xl font-black text-[#FD0083]">
              Verificacion de identidad
            </h2>
            <p className="mt-2 vp-text-muted">
              Revisa los datos y documentos de cada solicitud pendiente.
            </p>
          </div>

          <button
            type="button"
            onClick={() => loadPending(page)}
            disabled={loading}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#00BCD4] text-[#012a33] font-bold hover:opacity-90 disabled:opacity-50"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            {loading ? "Cargando..." : "Actualizar"}
          </button>
        </div>

        <div className="mt-4">
          <InfoCard
            title="Ayuda para la revisión"
            description="Revisa la información con atención antes de aprobar o rechazar. Si rechazas, indica claramente qué debe corregirse."
          />
        </div>

        <div className="mt-6 space-y-6">
          {items.length === 0 && !loading && (
            <EmptyState
              title="No hay verificaciones pendientes"
              description="Cuando haya nuevas solicitudes por revisar aparecerán aquí."
            />
          )}

          {items.map((item) => (
            <article key={item.id} className="overflow-hidden rounded-3xl border vp-border vp-surface-soft shadow-sm">
              <div className="flex items-start gap-3 border-b vp-border px-5 py-4 sm:px-6">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FD0083]/10 text-[#FD0083]">
                  <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h3 className="font-bold">Solicitud de verificación</h3>
                  <p className="mt-1 break-all text-xs vp-text-muted">ID: {item.id}</p>
                </div>
              </div>

              <div className="px-5 pb-5 sm:px-6 sm:pb-6">
                {canView ? (
                  <IdentityVerificationDetail key={`${item.id}-${listRevision}`} id={item.id} />
                ) : (
                  <div className="mt-5 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
                    <p className="break-words"><span className="vp-text-muted">Modelo:</span> {item.modelAlias || item.modelId || "No disponible"}</p>
                    <p><span className="vp-text-muted">Documento:</span> {item.documentType || "No disponible"}</p>
                    <p><span className="vp-text-muted">Número:</span> {item.documentNumber || "No disponible"}</p>
                    <p><span className="vp-text-muted">Enviado:</span> {item.submittedAt || item.submissionDate ? new Date(item.submittedAt || item.submissionDate || "").toLocaleString() : "-"}</p>
                  </div>
                )}

                {(canApprove || canReject) && (
                  <div className="mt-6 flex flex-wrap gap-3 border-t vp-border pt-5">
                    {canApprove && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedRejectId(null);
                          setRejectionReason("");
                          setSelectedApproveId(item.id);
                        }}
                        disabled={processingId !== null}
                        className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 text-white font-bold hover:bg-emerald-700 disabled:opacity-50"
                      >
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        {processingId === item.id ? "Procesando..." : "Aprobar verificación"}
                      </button>
                    )}
                    {canReject && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedApproveId(null);
                          setSelectedRejectId(item.id);
                          setRejectionReason("");
                        }}
                        disabled={processingId !== null}
                        className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl border border-rose-500/40 text-rose-700 dark:text-rose-300 font-bold hover:bg-rose-500/10 disabled:opacity-50"
                      >
                        <XCircle className="h-4 w-4" aria-hidden="true" />
                        Rechazar verificación
                      </button>
                    )}
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>

        <div className="mt-6 flex items-center justify-between text-sm">
          <button
            type="button"
            onClick={() => loadPending(Math.max(page - 1, 0))}
            disabled={loading || page <= 0}
            className="px-4 py-2 rounded-xl vp-surface-soft hover:opacity-90 disabled:opacity-50"
          >
            Anterior
          </button>

          <span className="vp-text-muted">
            Pagina {page + 1} de {Math.max(totalPages, 1)}
          </span>

          <button
            type="button"
            onClick={() => loadPending(page + 1)}
            disabled={loading || (totalPages > 0 && page + 1 >= totalPages)}
            className="px-4 py-2 rounded-xl vp-surface-soft hover:opacity-90 disabled:opacity-50"
          >
            Siguiente
          </button>
        </div>
      </div>

      <ConfirmationDialog
        open={Boolean(selectedApproveId)}
        title="¿Deseas aprobar esta verificación?"
        tone="success"
        confirmLabel="Aprobar verificación"
        loadingLabel="Aprobando..."
        loading={Boolean(selectedApproveId && processingId === selectedApproveId)}
        description="La identidad quedará aprobada y la modelo recibirá una confirmación por correo."
        onCancel={() => setSelectedApproveId(null)}
        onConfirm={() => {
          if (selectedApproveId) {
            void handleApprove(selectedApproveId);
          }
        }}
      />

      <ConfirmationDialog
        open={Boolean(selectedRejectId)}
        title="¿Deseas rechazar esta verificación?"
        tone="error"
        confirmLabel="Confirmar rechazo"
        loadingLabel="Rechazando..."
        confirmDisabled={!rejectionReason.trim()}
        loading={Boolean(selectedRejectId && processingId === selectedRejectId)}
        description={
          <div className="space-y-4">
            <p>El mismo motivo se conservará en la decisión y se enviará por correo a la modelo.</p>
            <div>
              <label htmlFor="identity-rejection-reason" className="block font-semibold">
                Motivo del rechazo
              </label>
              <textarea
                id="identity-rejection-reason"
                data-dialog-initial-focus
                value={rejectionReason}
                onChange={(event) => setRejectionReason(event.target.value)}
                required
                rows={5}
                disabled={Boolean(selectedRejectId && processingId === selectedRejectId)}
                aria-invalid={!rejectionReason.trim()}
                aria-describedby="identity-rejection-help"
                className="mt-2 w-full rounded-xl vp-input border px-4 py-3 disabled:opacity-60"
              />
              <p id="identity-rejection-help" className="mt-1 text-xs vp-text-muted">
                El motivo es obligatorio.
              </p>
            </div>
            {rejectionReason ? (
              <div className="rounded-xl vp-surface-soft p-3">
                <p className="text-xs font-bold uppercase tracking-wide vp-text-muted">
                  Motivo que recibirá la modelo
                </p>
                <p
                  aria-label="Motivo exacto que recibirá la modelo"
                  className="mt-2 whitespace-pre-wrap break-words"
                >
                  {rejectionReason}
                </p>
              </div>
            ) : null}
          </div>
        }
        onCancel={() => setSelectedRejectId(null)}
        onConfirm={() => {
          if (selectedRejectId) {
            void handleReject(selectedRejectId);
          }
        }}
      />
    </div>
  );
};
