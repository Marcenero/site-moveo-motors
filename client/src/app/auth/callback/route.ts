import type { NextRequest } from "next/server";
import { createClient } from "../../../lib/auth/server";

function redirecionar(caminho: "/admin" | "/admin/login?error=auth") {
    // Um Location relativo mantém a origem que recebeu o cookie, inclusive atrás de um proxy.
    return new Response(null, {
        status: 307,
        headers: { Location: caminho, "Cache-Control": "no-store" },
    });
}

export async function GET(request: NextRequest) {
    const code = request.nextUrl.searchParams.get("code");

    if (code) {
        const supabase = await createClient();
        const { error } = await supabase.auth.exchangeCodeForSession(code);

        if (!error) return redirecionar("/admin");
    }
    return redirecionar("/admin/login?error=auth");
}
