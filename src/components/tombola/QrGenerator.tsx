"use client";
import { useEffect, useState } from "react";
import QRCode from "qrcode";

function checkUrl(raw: string): { url?: string; error?: string; local?: boolean } {
  try {
    const parsed = new URL(raw.trim());
    if (!['http:', 'https:'].includes(parsed.protocol)) return {error:'Adresse HTTP ou HTTPS uniquement.'};
    if (parsed.username || parsed.password) return {error:'L’adresse ne doit pas contenir d’identifiants.'};
    if (parsed.pathname.replace(/\/$/, '') !== '/tombola') return {error:'L’adresse doit se terminer par /tombola.'};
    if (parsed.search || parsed.hash) return {error:'Retire les paramètres et les fragments de l’adresse.'};
    const local = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1' || /^192\.168\./.test(parsed.hostname) || /^10\./.test(parsed.hostname) || /^172\.(1[6-9]|2\d|3[01])\./.test(parsed.hostname);
    if (!local && parsed.protocol !== 'https:') return {error:'Utilise HTTPS pour le QR code public.'};
    return {url:parsed.toString(),local};
  } catch {return {error:'Saisis une URL complète, par exemple https://monsite.fr/tombola.'};}
}

export default function QrGenerator(){
 const [address,setAddress]=useState('');
 const [png,setPng]=useState('');
 const [error,setError]=useState('');
 const result=checkUrl(address);
 useEffect(()=>{
   let active=true;
   if(!result.url){setPng('');setError('');return;}
   QRCode.toDataURL(result.url,{width:800,margin:3,errorCorrectionLevel:'H',color:{dark:'#082e23',light:'#ffffff'}})
    .then(data=>{if(active){setPng(data);setError('');}})
    .catch(()=>{if(active){setPng('');setError('Impossible de créer le QR code.');}});
   return ()=>{active=false;};
 },[result.url]);
 const canSave=Boolean(png && result.url && !error);
 return <div className="qr-form">
   <label htmlFor="qr-address">Adresse de la page d'inscription</label>
   <input id="qr-address" type="url" inputMode="url" autoCapitalize="none" autoCorrect="off" spellCheck={false} value={address} onChange={e=>setAddress(e.target.value)} placeholder="https://adresse-du-club.fr/tombola" />
   <p className="qr-note">Copie ici l'adresse exacte du site du club lorsqu'il sera en ligne. Le QR code ne doit pas être imprimé tant que cette adresse n'a pas été testée sur un autre téléphone.</p>
   {address && result.error && <p role="alert" className="qr-error">{result.error}</p>}
   {result.local && <p role="status" className="qr-warning">⚠️ QR de test local : fonctionne uniquement depuis un appareil qui peut joindre ce serveur. « localhost » désigne toujours l'appareil qui scanne !</p>}
   {error && <p role="alert" className="qr-error">{error}</p>}
   {canSave && <div className="qr-output"><img src={png} alt="QR code vers la page d'inscription de la tombola" width={300} height={300}/><a href={png} download={result.local?'qr-tombola-test-local.png':'qr-tombola-cs-viriat.png'} className="qr-download">Télécharger le QR code PNG</a><a href={result.url} target="_blank" rel="noopener noreferrer">Ouvrir le lien à vérifier ↗</a><p>Adresse encodée : <code>{result.url}</code></p></div>}
 </div>;
}
