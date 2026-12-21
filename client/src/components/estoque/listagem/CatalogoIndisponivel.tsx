export default function CatalogoIndisponivel({
    aoTentarNovamente,
    destaques = false,
}: {
    aoTentarNovamente: () => void;
    destaques?: boolean;
}) {
    return (
        <div className="col-span-full rounded-3xl border border-gray-200 bg-white px-6 py-12 text-center">
            <div role="alert">
                <h2 className="text-xl md:text-2xl font-black text-black">
                    {destaques
                        ? "Destaques temporariamente indisponíveis"
                        : "Estoque temporariamente indisponível"}
                </h2>

                <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-gray-600">
                    Não foi possível carregar os veículos agora. Tente novamente em instantes.
                </p>
            </div>

            <button
                type="button"
                onClick={aoTentarNovamente}
                className="mt-6 rounded-xl bg-black px-6 py-3 font-bold text-white transition hover:bg-gray-800 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-black"
            >
                Tentar novamente
            </button>
        </div>
    );
}