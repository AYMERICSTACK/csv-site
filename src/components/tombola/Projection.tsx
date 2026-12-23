"use client";

import { useEffect, useRef, useState } from "react";
import { Gift, Trophy, Hourglass, Monitor, Maximize2, Minimize2, Sparkles } from "lucide-react";
import { ProjectionSound } from "./projectionSound";
import ProjectionRefresh from "./ProjectionRefresh";

type PendingWinner = {
  id: string;
  prizeNumber: number;
  participant: { firstName: string; lastName: string };
};
type Props = {
  test: boolean;
  pending: PendingWinner | null;
  confirmed: number;
  total: number;
  candidateNames: string[];
};
type Phase = "ready" | "spinning" | "reveal";

const DURATION_MS = 4900;
const CONFETTI = Array.from({ length: 36 }, (_, i) => ({
  left: `${(i * 47.31 + 7) % 100}%`,
  delay: `${(i * 103) % 850}ms`,
  duration: `${2200 + ((i * 137) % 1500)}ms`,
  rotation: `${(i * 37) % 360}deg`,
  orange: i % 3 === 0,
}));

export default function Projection({ test, pending, confirmed, total, candidateNames }: Props) {
  const [phase, setPhase] = useState<Phase>(pending ? "reveal" : "ready");
  const [rollingName, setRollingName] = useState("…");
  const [fullScreen, setFullScreen] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [soundError, setSoundError] = useState(false);
  const soundRef = useRef<ProjectionSound | null>(null);
  const enabledRef = useRef(false);
  const previousConfirmed = useRef(confirmed);
  const play = (effect: "drum" | "reveal" | "confirmed" | "absent") => {
    if (enabledRef.current) { try { soundRef.current?.[effect](); } catch { /* Audio must never interrupt the draw. */ } }
  };
  useEffect(() => () => { soundRef.current?.close(); soundRef.current = null; enabledRef.current = false; }, []);
  const toggleSound = async () => {
    if (enabledRef.current) {
      enabledRef.current = false; soundRef.current?.mute(); setSoundEnabled(false); return;
    }
    try {
      soundRef.current ??= new ProjectionSound();
      await soundRef.current.enable(); enabledRef.current = true; setSoundEnabled(true); setSoundError(false);
    } catch { setSoundError(true); }
  };
  const rootRef = useRef<HTMLDivElement>(null);
  const previousId = useRef<string | null>(pending?.id ?? null);
  const namesRef = useRef(candidateNames);
  namesRef.current = candidateNames;

  useEffect(() => {
    const handle = () => setFullScreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", handle);
    return () => document.removeEventListener("fullscreenchange", handle);
  }, []);

  useEffect(() => {
    const newId = pending?.id ?? null;
    const oldId = previousId.current;
    const oldConfirmed = previousConfirmed.current;
    previousConfirmed.current = confirmed;
    if (newId === oldId) return;
    if (oldId) play(confirmed > oldConfirmed ? "confirmed" : "absent");
    previousId.current = newId;

    if (!pending) {
      setPhase("ready");
      return;
    }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setPhase("reveal");
      play("reveal");
      return;
    }

    // Le gagnant existe DEJA en base ; aucun choix aleatoire ne s'effectue ici.
    // Les noms qui defilent servent uniquement a creer le suspense sur la projection.
    setPhase("spinning");
    const names = namesRef.current.filter(Boolean);
    let frame = 0;
    const tick = () => {
      play("drum");
      if (!names.length) {
        setRollingName("Le tirage est terminé…");
        return;
      }
      // Index visuel deterministe : jamais utilise pour choisir le gagnant.
      setRollingName(names[(frame * 7 + Math.floor(frame / 3)) % names.length]);
      frame += 1;
    };
    tick();
    let timer: ReturnType<typeof setTimeout>;
    const start = Date.now();
    const next = () => {
      const elapsed = Date.now() - start;
      if (elapsed >= DURATION_MS) {
        setPhase("reveal");
        play("reveal");
        return;
      }
      tick();
      const delay = elapsed < 1600 ? 90 : elapsed < 3100 ? 160 : elapsed < 4100 ? 290 : 480;
      timer = setTimeout(next, delay);
    };
    timer = setTimeout(next, 95);
    return () => clearTimeout(timer);
  }, [pending?.id]);

  const toggleFullScreen = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await rootRef.current?.requestFullscreen();
      }
    } catch {
      // Le raccourci F11 reste disponible si le navigateur refuse la demande.
    }
  };

  const isSpinning = Boolean(pending) && phase === "spinning";
  const isRevealed = Boolean(pending) && phase === "reveal";
  const displayedName = isSpinning
    ? rollingName
    : pending
      ? `${pending.participant.firstName} ${pending.participant.lastName}`
      : "Prêts pour le prochain tirage ?";

  return (
    <div ref={rootRef} className="christmas-theme christmas-projection christmas-live-screen">
      <ProjectionRefresh />
      <button type="button" onClick={toggleSound} aria-pressed={soundEnabled} style={{ position: "absolute", top: 18, left: 20, zIndex: 10, padding: "10px 13px", border: "1px solid #eacc82a8", borderRadius: 11, background: "#073d2f", color: "white", fontSize: 13, fontWeight: 700, cursor: "pointer" }}>
        {soundEnabled ? "🔊 Couper le son" : soundError ? "🔇 Réessayer le son" : "🔇 Activer le son"}
      </button>
      <button type="button" className="christmas-fullscreen-toggle" onClick={toggleFullScreen} aria-label={fullScreen ? "Quitter le plein écran" : "Passer en plein écran"} title={fullScreen ? "Quitter le plein écran" : "Plein écran"}>
        {fullScreen ? <Minimize2 size={20} /> : <Maximize2 size={20} />}
        <span>{fullScreen ? "Quitter" : "Plein écran"}</span>
      </button>
      <div className="christmas-project-top">
        {/* Le logo est un fichier public deja present dans le projet du club. */}
        <img src="/logo-csv-couleur.svg" alt="Logo CS Viriat" />
        <span>CS VIRIAT<small>Club Sportif de Viriat</small></span>
      </div>
      {test && <div className="christmas-test-ribbon projection-test">🧪 MODE TEST</div>}
      <div className="christmas-project-title"><p>✦ 🎁 ✦</p><h1>Tombola de Noël <em>2026</em></h1></div>

      <div className={`christmas-project-winner christmas-motion-${isSpinning ? "spinning" : isRevealed ? "revealed" : "ready"}`} aria-live="polite" aria-atomic="true">
        {isRevealed && <div className="christmas-confetti" aria-hidden="true">{CONFETTI.map((piece, i) => <span key={i} style={{ left: piece.left, animationDelay: piece.delay, animationDuration: piece.duration, transform: `rotate(${piece.rotation})`, backgroundColor: piece.orange ? "#ec7217" : "#eac46a" }} />)}</div>}
        <Trophy className="christmas-trophy" size={50} aria-hidden="true" />
        {pending ? (
          <>
            <p className="christmas-project-label">{isSpinning ? "LE SUSPENSE EST À SON COMBLE…" : "GAGNANT TIRÉ AU SORT"}</p>
            <div className="christmas-prize"><Gift size={30} /> Lot n° {pending.prizeNumber}</div>
            <h2 className={isSpinning ? "christmas-rolling-name" : "christmas-final-name"} key={`${pending.id}-${phase}`}>{displayedName}</h2>
            {isSpinning ? <div className="christmas-await christmas-suspense"><Sparkles size={24} /> Le résultat arrive…</div> : <div className="christmas-await"><Hourglass size={25} /> En attente de confirmation</div>}
          </>
        ) : (
          <>
            <p className="christmas-project-label">LA TOMBOLA DE NOËL</p>
            <h2>{displayedName}</h2>
            <div className="christmas-await"><Monitor size={22} /> L'organisateur lance le tirage depuis son espace</div>
          </>
        )}
      </div>
      <div className="christmas-project-footer"><Gift aria-hidden="true" /><span>{confirmed} lots attribués sur {total}</span><div className="christmas-progress"><span style={{ width: `${total ? (confirmed / total) * 100 : 0}%` }} /></div><span>{total ? Math.round((confirmed / total) * 100) : 0} %</span></div>
      <p className="christmas-project-caption">Écran de projection · Actualisation automatique · Validation depuis l'espace organisateur</p>
    </div>
  );
}
