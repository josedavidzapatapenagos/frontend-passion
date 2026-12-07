# Notificaciones administrativas por correo

La interfaz reutiliza los endpoints existentes de aprobación y rechazo para
verificaciones de identidad y publicaciones pendientes. El backend continúa
siendo responsable de enviar los correos.

## Comportamiento de interfaz

- La aprobación solo retira el elemento y muestra el mensaje de notificación
  después de una respuesta exitosa.
- El rechazo exige un motivo. El texto escrito permanece visible en el diálogo,
  se envía sin modificar en `rejectionReason` y se conserva si la API falla.
- Los diálogos bloquean acciones durante la solicitud, admiten cierre con
  `Escape`, mantienen el foco dentro del diálogo y restauran el foco al cerrarse.
- Los errores muestran el mensaje seguro devuelto por el backend cuando está
  disponible y usan un mensaje genérico comprensible en los demás casos.

## Validación

Iniciar el backend en el puerto 8080 y ejecutar:

```bash
npm run build
npx playwright test admin-identity-verifications.spec.ts admin-post-review-notifications.spec.ts
```

Validar manualmente desde el panel administrativo:

1. Aprobar y rechazar una verificación pendiente.
2. Aprobar y rechazar un anuncio pendiente.
3. Confirmar que la entrada desaparece o se actualiza tras cada respuesta
   exitosa.
4. Confirmar que los mensajes sobre correo aparecen únicamente después del
   éxito.
5. Provocar un error del backend y comprobar que el diálogo, el elemento y el
   motivo permanecen intactos.
