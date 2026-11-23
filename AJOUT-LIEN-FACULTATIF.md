Pour afficher un lien depuis la page d'administration réelle `src/app/espace-festivite/tombola/page.tsx`, ajoutez dans son JSX (dans `<main>`, après le lien de retour à l'espace Festivités) :

```tsx
<Link href="/espace-festivite/tombola/test" className="inline-block rounded-xl border border-amber-400 bg-amber-50 px-4 py-3 font-bold text-amber-950">🧪 Ouvrir le mode TEST</Link>
```

C'est facultatif : l'adresse directe du mode TEST fonctionne sans modifier la page existante.
