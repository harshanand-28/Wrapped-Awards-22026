import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export const CARD_SIZE = { width: 1080, height: 1350 } as const; // 4:5 portrait, ideal for stories/feeds

const fontDir = join(process.cwd(), "lib/sharing/fonts");
let fonts: Promise<Array<{ name: string; data: Buffer; weight: 400 | 600 | 700; style: "normal" | "italic" }>> | undefined;

function loadFonts() {
  fonts ??= Promise.all([
    readFile(join(fontDir, "playfair-display-latin-700-normal.woff")).then((data) => ({ name: "Playfair", data, weight: 700 as const, style: "normal" as const })),
    readFile(join(fontDir, "playfair-display-latin-400-italic.woff")).then((data) => ({ name: "Playfair", data, weight: 400 as const, style: "italic" as const })),
    readFile(join(fontDir, "inter-latin-400-normal.woff")).then((data) => ({ name: "Inter", data, weight: 400 as const, style: "normal" as const })),
    readFile(join(fontDir, "inter-latin-600-normal.woff")).then((data) => ({ name: "Inter", data, weight: 600 as const, style: "normal" as const })),
  ]);
  return fonts;
}

const TROPHY_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 160"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#A8853F"/><stop offset=".3" stop-color="#F2D99A"/><stop offset=".5" stop-color="#D7B56D"/><stop offset=".7" stop-color="#FFF3CF"/><stop offset="1" stop-color="#A8853F"/></linearGradient></defs><path d="M28 26c-18 0-22 30 4 40" fill="none" stroke="url(#g)" stroke-width="6" stroke-linecap="round"/><path d="M92 26c18 0 22 30-4 40" fill="none" stroke="url(#g)" stroke-width="6" stroke-linecap="round"/><path d="M26 14h68v22c0 24-15 40-34 40S26 60 26 36z" fill="url(#g)"/><rect x="24" y="10" width="72" height="8" rx="4" fill="url(#g)"/><path d="M60 28l4.1 8.4 9.2 1.3-6.7 6.5 1.6 9.2L60 49l-8.2 4.4 1.6-9.2-6.7-6.5 9.2-1.3z" fill="#1E1927" opacity=".85"/><path d="M53 76h14l-2 22h-10z" fill="url(#g)"/><rect x="44" y="98" width="32" height="8" rx="3" fill="url(#g)"/><path d="M34 108h52l6 30H28z" fill="#33244A" stroke="url(#g)" stroke-width="2"/><rect x="44" y="118" width="32" height="10" rx="2" fill="url(#g)" opacity=".85"/><rect x="24" y="138" width="72" height="10" rx="3" fill="url(#g)"/></svg>`;
const MARK_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><circle cx="24" cy="24" r="22" fill="#1E1927" stroke="#D7B56D" stroke-width="1.5"/><circle cx="24" cy="24" r="17" fill="none" stroke="#E85D9E" stroke-width="1"/><path d="M24 13.5l2.9 6.2 6.7.7-5 4.6 1.4 6.6L24 28.3l-6 3.3 1.4-6.6-5-4.6 6.7-.7z" fill="#D7B56D"/></svg>`;
const dataUri = (svg: string) => `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;

export type CardContent = { awardName: string; winnerName: string; commentary: string; ceremonyName: string; edition: number; stat?: string };

export async function renderAwardCard(c: CardContent, headers: Record<string, string> = {}) {
  const nameSize = c.winnerName.length > 22 ? 76 : c.winnerName.length > 14 ? 96 : 116;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", padding: 56, background: "radial-gradient(ellipse at top, #33244A 0%, #1E1927 55%, #111014 100%)", color: "#FFFFFF", fontFamily: "Inter" }}>
        <div style={{ position: "absolute", top: 0, left: 0, width: 1080, height: 820, background: "radial-gradient(ellipse 320px 560px at 540px 0px, rgba(242,217,154,0.28), rgba(242,217,154,0))", display: "flex" }} />
        <div style={{ position: "absolute", top: 28, left: 28, width: 1024, height: 1294, border: "2px solid rgba(215,181,109,0.45)", borderRadius: 40, display: "flex" }} />
        <div style={{ display: "flex", alignItems: "center", gap: 18, marginTop: 30 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={dataUri(MARK_SVG)} width={56} height={56} alt="" />
          <div style={{ fontSize: 26, letterSpacing: 10, color: "#D7B56D", fontWeight: 600 }}>{`THE WRAPPED AWARDS · ${c.edition}`}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", flex: 1, width: "100%", textAlign: "center" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={dataUri(TROPHY_SVG)} width={240} height={320} alt="" />
          <div style={{ marginTop: 40, fontSize: 30, letterSpacing: 8, color: "#F2D99A", fontWeight: 600, textTransform: "uppercase" }}>{c.awardName}</div>
          <div style={{ marginTop: 24, fontFamily: "Playfair", fontWeight: 700, fontSize: nameSize, lineHeight: 1.05, color: "#FFFFFF", maxWidth: 900 }}>{c.winnerName}</div>
          {c.stat ? <div style={{ marginTop: 22, fontSize: 40, color: "#FF8A4C", fontFamily: "Playfair", fontWeight: 700 }}>{c.stat}</div> : null}
          <div style={{ marginTop: 34, fontFamily: "Playfair", fontStyle: "italic", fontSize: 38, lineHeight: 1.35, color: "#C5BFCA", maxWidth: 860 }}>{`“${c.commentary}”`}</div>
        </div>
        <div style={{ display: "flex", width: "100%", borderTop: "2px solid rgba(215,181,109,0.3)", paddingTop: 26, marginBottom: 20, justifyContent: "center", fontSize: 24, letterSpacing: 6, color: "#8F879A" }}>
          {c.ceremonyName.toUpperCase()}
        </div>
      </div>
    ),
    { ...CARD_SIZE, fonts: await loadFonts(), headers },
  );
}
