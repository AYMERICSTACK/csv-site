import Link from "next/link";
import { requireRole } from "@/lib/auth-guard";
import QrGenerator from "@/components/tombola/QrGenerator";
export const dynamic = 'force-dynamic';
export default async function TombolaQrPage(){
  await requireRole(['admin','festivite']);
  return <main className="qr-page"><Link href="/espace-festivite/tombola" className="qr-back">← Retour à la tombola</Link><div className="qr-card"><p className="qr-eyebrow">CS VIRIAT · TOMBOLA DE NOËL</p><h1>QR code des inscriptions</h1><p>Génère un QR code à placer sur les affiches du 23 décembre. Les participants arriveront directement sur le formulaire public, sans avoir besoin d'un compte du club.</p><QrGenerator/></div><div className="qr-card"><h2>Avant d'imprimer les affiches</h2><ol><li>Vérifier que l'adresse publique de la page <code>/tombola</code> est définitive.</li><li>Scanner le QR depuis un autre téléphone en 4G/5G (pas seulement depuis le Wi-Fi).</li><li>Vérifier que le message « inscriptions fermées » apparaît avant la soirée.</li><li>Garder l'ouverture des inscriptions réservée aux organisateurs le 23 décembre.</li></ol><p>Le formulaire TEST est privé : il nécessite un compte organisateur et ne doit pas figurer sur les affiches publiques.</p></div></main>;
}
