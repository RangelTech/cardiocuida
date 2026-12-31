/** Vídeos do site: a equipe cola o link do Instagram ou do YouTube e o site mostra o vídeo incorporado. */
export type Plataforma = "instagram" | "youtube";
export interface VideoLink { plataforma: Plataforma; codigo: string; url: string }

/** Reconhece o link e devolve plataforma + código. Null se não for um vídeo/post público dessas duas redes. */
export function lerLinkVideo(bruto: string): VideoLink | null {
  let u: URL;
  try { u = new URL(bruto.trim()); } catch { return null; }
  const host = u.hostname.replace(/^(www\.|m\.)/, "");
  if (host === "instagram.com") {
    const m = u.pathname.match(/^\/(?:[A-Za-z0-9_.]+\/)?(?:p|reel|reels|tv)\/([A-Za-z0-9_-]{5,40})/);
    if (!m) return null;
    return { plataforma: "instagram", codigo: m[1]!, url: `https://www.instagram.com/p/${m[1]}/` };
  }
  const ID = /^[A-Za-z0-9_-]{11}$/;
  let id: string | null = null;
  if (host === "youtu.be") id = u.pathname.slice(1).split("/")[0] ?? null;
  else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    const m = u.pathname.match(/^\/(?:shorts|embed|live)\/([A-Za-z0-9_-]{11})/);
    id = m ? m[1]! : u.pathname === "/watch" ? u.searchParams.get("v") : null;
  }
  if (!id || !ID.test(id)) return null;
  const curto = /^\/shorts\//.test(u.pathname);
  return { plataforma: "youtube", codigo: id, url: curto ? `https://www.youtube.com/shorts/${id}` : `https://www.youtube.com/watch?v=${id}` };
}
