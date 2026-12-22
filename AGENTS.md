# Cykelhjälpen

Sajten cykelhjalpen.se i React, Vite och TypeScript. `README.md` beskriver flödet, priserna och skripten.

## Arbeta så här

- Läs öppna PR:er som rör samma sida. Har någon redan börjat, fortsätt där.
- Skriv vad cyklisten eller verkstaden ska kunna göra när ändringen är klar. Kör det flödet före ändringen och samma kontroll efter.
- Syns ändringen för cyklisten eller verkstaden, kontrollera den i 390 pixlars bredd och bifoga bilden i PR:en.
- Kör testerna för det du ändrat en gång och hela sviten en gång i slutet: `bun run typecheck`, `bun run lint`, `bun run test` och `bun run build`. Betalning, databas och utskick kontrollerar du så mycket som behövs. Ändrar du databasen, kör även `bun run types:v2:check`.
- Skriv PR:er och svar på svenska.

## Publicering

- Vercel bygger `main` direkt. Slå bara ihop det som tål att synas på en gång.
- Kontrollera på cykelhjalpen.se att ändringen syns. Ett grönt bygge räcker inte.
- Databasändringar och funktioner under `supabase/` följer inte med. Avsluta PR:en med det som ska köras för hand, eller skriv "inget".
