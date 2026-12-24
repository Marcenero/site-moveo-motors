import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import CookieConsent from "../../src/components/privacidade/CookieConsent";

describe("Preferências de cookies", () => {
    it("não monta rastreadores antes da autorização; rejeita e persiste; permite reabrir", async () => {
        vi.stubEnv(
            "NEXT_PUBLIC_GA_MEASUREMENT_ID",
            "G-TESTE123",
        );

        vi.stubEnv(
            "NEXT_PUBLIC_META_PIXEL_ID",
            "123456",
        );

        const user = userEvent.setup();

        const { unmount } = render(<CookieConsent />);

        expect(
            screen.getByText("Sua privacidade é importante"),
        ).toBeInTheDocument();

        expect(
            screen.queryByTestId("google-analytics"),
        ).not.toBeInTheDocument();

        expect(
            screen.queryByTestId("meta-pixel"),
        ).not.toBeInTheDocument();

        await user.click(
            screen.getByRole("button", {
                name: "Rejeitar não essenciais",
            }),
        );

        expect(document.cookie).toContain(
            "moveo_cookie_consent=rejected",
        );

        expect(
            screen.queryByTestId("google-analytics"),
        ).not.toBeInTheDocument();

        unmount();

        render(<CookieConsent />);

        expect(
            screen.queryByText("Sua privacidade é importante"),
        ).not.toBeInTheDocument();

        act(() =>
            window.dispatchEvent(
                new Event("moveo:open-cookie-preferences"),
            ),
        );

        expect(
            screen.getByText("cookies opcionais rejeitados"),
        ).toBeInTheDocument();

        await user.click(
            screen.getByRole("button", {
                name: "Aceitar todos",
            }),
        );

        expect(document.cookie).toContain(
            "moveo_cookie_consent=accepted",
        );

        expect(
            screen.getByTestId("google-analytics"),
        ).toBeInTheDocument();

        expect(
            screen.getByTestId("meta-pixel"),
        ).toBeInTheDocument();
    });

    it("não monta scripts com IDs inválidos mesmo com consentimento", () => {
        vi.stubEnv(
            "NEXT_PUBLIC_GA_MEASUREMENT_ID",
            "invalido",
        );

        vi.stubEnv(
            "NEXT_PUBLIC_META_PIXEL_ID",
            "invalido",
        );

        document.cookie =
            "moveo_cookie_consent=accepted; Path=/";

        render(<CookieConsent />);

        expect(
            screen.queryByTestId("google-analytics"),
        ).not.toBeInTheDocument();

        expect(
            screen.queryByTestId("meta-pixel"),
        ).not.toBeInTheDocument();
    });
});