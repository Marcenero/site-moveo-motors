// Centraliza o acesso ao bucket de imagens
import { supabase } from "./supabase.js";
import { BUCKET_IMAGENS } from "./caminhosImagens.js";

export const storageImagens = supabase.storage.from(BUCKET_IMAGENS);

export const storageBase = storageImagens.getPublicUrl("").data.publicUrl;
