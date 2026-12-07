import { expect, test, type Page } from "@playwright/test";

const id = "0bd14d9e-8e33-4440-a691-42285787de8f";
const detail = {
  id,
  status: "PENDING",
  submittedAt: "2026-12-07T01:56:51.256520Z",
  reviewedAt: null,
  rejectionReason: null,
  documentType: "DNI",
  documentNumber: "1000192763",
  documentImageUrl: "https://images.example.com/document.png",
  selfieImageUrl: "https://images.example.com/selfie.png",
  model: { id: "model-id", name: "Ana", lastname: "Prueba", email: "ana@example.com" },
  reviewedByAdmin: null,
  version: 0,
};

const prepare = async (page: Page, permissions: string[]) => {
  await page.addInitScript((values) => {
    localStorage.setItem("catalogId", "1");
    localStorage.setItem("isAdult", "true");
    localStorage.setItem("token", "test-session");
    localStorage.setItem("auth_session", "true");
    localStorage.setItem("accountType", "ADMIN");
    localStorage.setItem("accountPermissions", JSON.stringify(values));
  }, permissions);
  await page.route("**/api/**", (route) => route.fulfill({ json: { data: [] } }));
  await page.route("**/api/v1/admin/identity-verifications/pending?*", (route) =>
    route.fulfill({ json: { data: { content: [{ id }], totalPages: 1, number: 0 } } })
  );
  await page.route("https://images.example.com/*", (route) =>
    route.fulfill({ contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"></svg>' })
  );
};

test("consulta y muestra el detalle y las imágenes antes de rechazar", async ({ page }) => {
  await prepare(page, ["MODEL_REGISTRATION_LIST_VIEW", "MODEL_REGISTRATION_VIEW", "MODEL_REGISTRATION_REJECT"]);
  let detailCalls = 0;
  let rejection: unknown;
  await page.route("**/api/v1/admin/identity-verifications/pending?*", (route) =>
    route.fulfill({ json: { data: { content: rejection ? [] : [{ id }], totalPages: 1, number: 0 } } })
  );
  await page.route(`**/api/v1/admin/identity-verifications/${id}`, (route) => {
    detailCalls += 1;
    return route.fulfill({ json: { data: detail } });
  });
  await page.route(`**/api/v1/admin/identity-verifications/${id}/actions/reject`, (route) => {
    rejection = route.request().postDataJSON();
    return route.fulfill({ json: { data: null } });
  });
  await page.goto("/admin/identity-verifications/pending");
  await expect(page.getByRole("button", { name: "Ver detalle e imágenes" })).toHaveCount(0);
  const section = page.getByRole("region", { name: "Detalle de verificación" });
  await expect(section.getByText("Ana Prueba")).toBeVisible();
  await expect(section.getByText("ana@example.com")).toBeVisible();
  await expect(section.getByText("1000192763")).toBeVisible();
  await expect(section.getByRole("img", { name: "Documento de identidad" })).toHaveAttribute("src", detail.documentImageUrl);
  await expect(section.getByRole("img", { name: "Selfie de la modelo" })).toHaveAttribute("src", detail.selfieImageUrl);
  await expect(section.getByRole("link", { name: "Abrir imagen completa" })).toHaveCount(2);
  expect(detailCalls).toBeGreaterThan(0);
  await page.getByRole("button", { name: "Rechazar verificación" }).click();
  const dialog = page.getByRole("dialog", { name: "¿Deseas rechazar esta verificación?" });
  const reason = "  Imagen ilegible.\nRepite la selfie.  ";
  await dialog.getByLabel("Motivo del rechazo").fill(reason);
  await expect(dialog.getByLabel("Motivo exacto que recibirá la modelo")).toHaveText(reason);
  await dialog.getByRole("button", { name: "Confirmar rechazo" }).click();
  await expect.poll(() => rejection).toEqual({ rejectionReason: reason });
  await expect(dialog).toHaveCount(0);
  await expect(section).toHaveCount(0);
  await expect(page.getByText("El rechazo fue registrado y comunicado por correo a la modelo.")).toBeVisible();
});

test("aprueba una verificación y solo notifica el correo tras una respuesta exitosa", async ({ page }) => {
  await prepare(page, ["MODEL_REGISTRATION_LIST_VIEW", "MODEL_REGISTRATION_APPROVE"]);
  let approved = false;
  await page.route(`**/api/v1/admin/identity-verifications/${id}/actions/approve`, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 100));
    approved = true;
    return route.fulfill({ json: { data: null } });
  });
  await page.route("**/api/v1/admin/identity-verifications/pending?*", (route) =>
    route.fulfill({ json: { data: { content: approved ? [] : [{ id }], totalPages: 1, number: 0 } } })
  );
  await page.goto("/admin/identity-verifications/pending");
  await page.getByRole("button", { name: "Aprobar verificación" }).click();
  const dialog = page.getByRole("dialog", { name: "¿Deseas aprobar esta verificación?" });
  await expect(dialog.getByText("recibirá una confirmación por correo")).toBeVisible();
  await dialog.getByRole("button", { name: "Aprobar verificación" }).click();
  await expect(dialog.getByRole("button", { name: "Aprobando..." })).toBeDisabled();
  await expect(page.getByText("La decisión fue registrada y la modelo será notificada por correo.")).toBeVisible();
  await expect(page.getByText("No hay verificaciones pendientes")).toBeVisible();
});

test("conserva el motivo y muestra el error del servidor al fallar el rechazo", async ({ page }) => {
  await prepare(page, ["MODEL_REGISTRATION_LIST_VIEW", "MODEL_REGISTRATION_REJECT"]);
  await page.route(`**/api/v1/admin/identity-verifications/${id}/actions/reject`, (route) =>
    route.fulfill({ status: 500, json: { message: "El correo de la modelo no está disponible." } })
  );
  await page.goto("/admin/identity-verifications/pending");
  await page.getByRole("button", { name: "Rechazar verificación" }).click();
  const dialog = page.getByRole("dialog", { name: "¿Deseas rechazar esta verificación?" });
  const reason = "Documento vencido. Solicita uno vigente.";
  await dialog.getByLabel("Motivo del rechazo").fill(reason);
  await dialog.getByRole("button", { name: "Confirmar rechazo" }).click();
  await expect(page.getByText("El correo de la modelo no está disponible.")).toBeVisible();
  await expect(dialog).toBeVisible();
  await expect(dialog.getByLabel("Motivo del rechazo")).toHaveValue(reason);
  await expect(page.getByText("El rechazo fue registrado y comunicado por correo a la modelo.")).toHaveCount(0);
  await expect(page.getByText("Solicitud de verificación")).toBeVisible();
});

test("permite reintentar errores y muestra imágenes no disponibles", async ({ page }) => {
  await prepare(page, ["MODEL_REGISTRATION_LIST_VIEW", "MODEL_REGISTRATION_VIEW"]);
  let shouldFail = true;
  await page.route(`**/api/v1/admin/identity-verifications/${id}`, (route) => {
    return route.fulfill(shouldFail
      ? { status: 500, json: { message: "Error" } }
      : { json: { data: { ...detail, documentImageUrl: null, selfieImageUrl: "https://images.example.com/broken.png" } } });
  });
  await page.route("https://images.example.com/broken.png", (route) => route.abort());
  await page.goto("/admin/identity-verifications/pending");
  await expect(page.getByRole("alert")).toContainText("No se pudo cargar el detalle");
  shouldFail = false;
  await page.getByRole("button", { name: "Reintentar detalle" }).click();
  await expect(page.getByText("No se proporcionó esta imagen.")).toBeVisible();
  await expect(page.getByText("No se pudo cargar la imagen.", { exact: false })).toBeVisible();
  await expect(page.getByRole("button", { name: "Aprobar verificación" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Rechazar verificación" })).toHaveCount(0);
});

test("no consulta el detalle sin permiso para verlo", async ({ page }) => {
  await prepare(page, ["MODEL_REGISTRATION_LIST_VIEW", "MODEL_REGISTRATION_APPROVE"]);
  let detailCalls = 0;
  await page.route(`**/api/v1/admin/identity-verifications/${id}`, (route) => {
    detailCalls += 1;
    return route.fulfill({ json: { data: detail } });
  });
  await page.goto("/admin/identity-verifications/pending");
  await expect(page.getByRole("button", { name: "Aprobar verificación" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Ver detalle e imágenes" })).toHaveCount(0);
  expect(detailCalls).toBe(0);
});

test("muestra todas las solicitudes y actualiza sus detalles al refrescar", async ({ page }) => {
  await prepare(page, ["MODEL_REGISTRATION_LIST_VIEW", "MODEL_REGISTRATION_VIEW"]);
  const secondId = "second-verification";
  let email = "ana@example.com";
  await page.route("**/api/v1/admin/identity-verifications/pending?*", (route) =>
    route.fulfill({ json: { data: { content: [{ id }, { id: secondId }], totalPages: 1, number: 0 } } })
  );
  await page.route(`**/api/v1/admin/identity-verifications/${id}`, (route) =>
    route.fulfill({ json: { data: { ...detail, model: { ...detail.model, email } } } })
  );
  await page.route(`**/api/v1/admin/identity-verifications/${secondId}`, (route) =>
    route.fulfill({ json: { data: { ...detail, id: secondId, model: { ...detail.model, name: "Laura", lastname: "García" } } } })
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/admin/identity-verifications/pending");
  await expect(page.getByRole("region", { name: "Detalle de verificación" })).toHaveCount(2);
  await expect(page.getByText("Ana Prueba")).toBeVisible();
  await expect(page.getByText("Laura García")).toBeVisible();
  email = "actualizada@example.com";
  await page.getByRole("button", { name: "Actualizar", exact: true }).click();
  await expect(page.getByText(email)).toBeVisible();
});
