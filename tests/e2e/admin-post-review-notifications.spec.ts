import { expect, test, type Page } from "@playwright/test";

const postId = "pending-post-1";
const detail = {
  id: postId,
  title: "Anuncio de prueba",
  description: "Descripción del anuncio",
  coverImageUrl: null,
  contents: [],
  priceAmount: 120,
  currency: "COP",
  createdAt: "2026-12-07T10:00:00Z",
  status: "PENDING",
};

const prepare = async (page: Page) => {
  await page.addInitScript(() => {
    localStorage.setItem("catalogId", "1");
    localStorage.setItem("isAdult", "true");
    localStorage.setItem("token", "test-session");
    localStorage.setItem("auth_session", "true");
    localStorage.setItem("accountType", "ADMIN");
    localStorage.setItem(
      "accountPermissions",
      JSON.stringify(["POST_REVIEW_LIST_VIEW", "POST_REVIEW_VIEW", "POST_REVIEW_APPROVE", "POST_REVIEW_REJECT"])
    );
  });
  await page.route("**/api/**", (route) => route.fulfill({ json: { data: [] } }));
};

const openPostDetail = async (page: Page) => {
  await page.goto("/admin/ads");
  await page.getByRole("button", { name: "Revisar" }).click();
  await expect(page.getByText(detail.title)).toBeVisible();
};

test("aprueba un anuncio, lo retira y confirma la notificación por correo", async ({ page }) => {
  await prepare(page);
  let approved = false;
  await page.route("**/api/v1/admin/posts/pending?*", (route) =>
    route.fulfill({
      json: {
        data: {
          content: approved ? [] : [{ id: postId, createdAt: detail.createdAt, status: "PENDING" }],
          totalElements: approved ? 0 : 1,
          totalPages: approved ? 0 : 1,
          number: 0,
          size: 20,
        },
      },
    })
  );
  await page.route(`**/api/v1/admin/posts/pending/${postId}`, (route) =>
    route.fulfill({ json: { data: detail } })
  );
  await page.route(`**/api/v1/admin/posts/${postId}/approve`, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 100));
    approved = true;
    return route.fulfill({ json: { data: null } });
  });
  await openPostDetail(page);
  await page.getByRole("button", { name: "Aprobar publicacion" }).click();
  const dialog = page.getByRole("dialog", { name: "¿Deseas aprobar esta publicación?" });
  await expect(dialog.getByText("recibirá una confirmación por correo")).toBeVisible();
  await dialog.getByRole("button", { name: "Aprobar" }).click();
  await expect(dialog.getByRole("button", { name: "Aprobando..." })).toBeDisabled();
  await expect(page.getByText("La decisión fue registrada y la modelo será notificada por correo.")).toBeVisible();
  await expect(page.getByText(detail.title)).toHaveCount(0);
});

test("rechaza un anuncio enviando el motivo sin alteraciones", async ({ page }) => {
  await prepare(page);
  let rejection: unknown;
  await page.route("**/api/v1/admin/posts/pending?*", (route) =>
    route.fulfill({
      json: {
        data: {
          content: rejection ? [] : [{ id: postId, createdAt: detail.createdAt, status: "PENDING" }],
          totalElements: rejection ? 0 : 1,
          totalPages: rejection ? 0 : 1,
          number: 0,
          size: 20,
        },
      },
    })
  );
  await page.route(`**/api/v1/admin/posts/pending/${postId}`, (route) =>
    route.fulfill({ json: { data: detail } })
  );
  await page.route(`**/api/v1/admin/posts/${postId}/reject`, (route) => {
    rejection = route.request().postDataJSON();
    return route.fulfill({ json: { data: null } });
  });
  await openPostDetail(page);
  await page.getByRole("button", { name: "Rechazar publicacion" }).click();
  const dialog = page.getByRole("dialog", { name: "¿Deseas rechazar esta publicación?" });
  const reason = "  La portada no coincide.\nActualiza la imagen.  ";
  await dialog.getByLabel("Motivo del rechazo").fill(reason);
  await expect(dialog.getByLabel("Motivo exacto que recibirá la modelo")).toHaveText(reason);
  await dialog.getByRole("button", { name: "Confirmar rechazo" }).click();
  await expect.poll(() => rejection).toEqual({ rejectionReason: reason });
  await expect(page.getByText("El rechazo fue registrado y comunicado por correo a la modelo.")).toBeVisible();
  await expect(dialog).toHaveCount(0);
});

test("conserva el anuncio y el motivo cuando falla el servidor", async ({ page }) => {
  await prepare(page);
  await page.route("**/api/v1/admin/posts/pending?*", (route) =>
    route.fulfill({
      json: {
        data: {
          content: [{ id: postId, createdAt: detail.createdAt, status: "PENDING" }],
          totalElements: 1,
          totalPages: 1,
          number: 0,
          size: 20,
        },
      },
    })
  );
  await page.route(`**/api/v1/admin/posts/pending/${postId}`, (route) =>
    route.fulfill({ json: { data: detail } })
  );
  await page.route(`**/api/v1/admin/posts/${postId}/reject`, (route) =>
    route.fulfill({ status: 500, json: { message: "No se pudo enviar la notificación al correo." } })
  );
  await openPostDetail(page);
  await page.getByRole("button", { name: "Rechazar publicacion" }).click();
  const dialog = page.getByRole("dialog", { name: "¿Deseas rechazar esta publicación?" });
  const reason = "La descripción no explica la condición del anuncio.";
  await dialog.getByLabel("Motivo del rechazo").fill(reason);
  await dialog.getByRole("button", { name: "Confirmar rechazo" }).click();
  await expect(page.getByText("No se pudo enviar la notificación al correo.")).toBeVisible();
  await expect(dialog).toBeVisible();
  await expect(dialog.getByLabel("Motivo del rechazo")).toHaveValue(reason);
  await expect(page.getByText(detail.title)).toBeVisible();
  await expect(page.getByText("El rechazo fue registrado y comunicado por correo a la modelo.")).toHaveCount(0);
});
