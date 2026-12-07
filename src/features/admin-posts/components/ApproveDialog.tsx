import { ConfirmationDialog } from "@/components/common/ConfirmationDialog";

type ApproveDialogProps = {
  open: boolean;
  loading: boolean;
  onCancel: () => void;
  onConfirm: () => void;
};

export const ApproveDialog = ({ open, loading, onCancel, onConfirm }: ApproveDialogProps) => {
  return (
    <ConfirmationDialog
      open={open}
      title="¿Deseas aprobar esta publicación?"
      description="La publicación quedará disponible para los usuarios y la modelo recibirá una confirmación por correo. Revisa cuidadosamente la información antes de continuar."
      tone="warning"
      confirmLabel="Aprobar"
      loadingLabel="Aprobando..."
      onCancel={onCancel}
      onConfirm={onConfirm}
      loading={loading}
    />
  );
};
