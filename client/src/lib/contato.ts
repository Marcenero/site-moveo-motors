/**
 * Dados públicos da loja. Preencha apenas valores confirmados.
 * Telefone e WhatsApp devem incluir o código do país e o DDD.
 */
type ContatoLoja = {
    telefone: string | null;
    whatsapp: string | null;
    email: string;
    instagram: string;
    facebook: string | null;
    horario: string | null;
    endereco: string | null;
    googleMaps: string | null;
    waze: string | null;
};

export const contatoLoja: ContatoLoja = {
    telefone: null,
    whatsapp: null,
    email: "moveomotors@gmail.com",
    instagram: "https://www.instagram.com/moveomotors",
    facebook: null,
    horario: null,
    endereco: null,
    googleMaps: null,
    waze: null,
};

export function linkTelefone(numero: string | null): string | null {
    const digitos = numero?.replace(/\D/g, "");

    return digitos ? `tel:+${digitos}` : null;
}

export function linkWhatsapp(numero: string | null): string | null {
    const digitos = numero?.replace(/\D/g, "");

    return digitos ? `https://wa.me/${digitos}` : null;
}