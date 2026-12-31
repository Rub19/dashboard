<!-- ░░ HEADER ░░ -->
<div align="center">
  <img src="docs/readme/wave-haut.svg" width="100%" />

  <h1>Ethone Dashboard</h1>
  <p><strong>Espace de travail multi-plateforme — Web, Worker, Desktop, Mobile, Extension &amp; Bot</strong></p>

  <img src="docs/readme/texte.svg" alt="Ethone Dashboard" />

  <br/><br/>

  <p>
    <img src="docs/readme/badge-1.svg" alt="Workspace" />
    <img src="docs/readme/badge-2.svg" alt="Next.js" />
    <img src="docs/readme/badge-3.svg" alt="Cloudflare" />
  </p>

  <p>
    <img src="docs/readme/stack.svg" alt="Stack" />
  </p>
</div>

<br/>

<div align="center">
  <img src="docs/readme/connexion.jpg" alt="Page de connexion d’ETHONE" width="860" />
</div>

<p align="center"><a href="https://ethone.dev"><b>ethone.dev</b></a></p>

<br/>

## Architecture du workspace

| Module | Technologies | Rôle |
| :--- | :--- | :--- |
| `ethone-next/` | Next.js 16, React 19, Tailwind CSS 4, Supabase, Recharts, Framer Motion | Application web principale (OpenAI / Gemini, DnD, audit a11y & responsive) |
| `worker/` | Cloudflare Workers, WebAuthn (`@simplewebauthn/server`), `postal-mime` | Services externes, authentification & endpoints edge |
| `supabase/` | PostgreSQL / PLpgSQL | Schémas, migrations et politiques RLS |
| `desktop/` | Rust / Slint / Native | Client de bureau |
| `ios/` &amp; `android/` | Swift &amp; Kotlin | Applications mobiles natives |
| `extension/` | WebExtensions (JS/HTML/CSS) | Extension navigateur |
| `discord-bot/` | Node.js | Intégration Discord |
| `godot-game/` | GDScript / Godot | Mini-jeu / module interactif |
| `docs/` &amp; `scripts/` | Markdown, Shell, PowerShell | Documentation technique, audits et outillage |

<br/>

## Commandes principales

Prérequis : **Node.js 22+**.

```powershell
# Lancer l'application web en développement
npm run dev

# Build de production (ethone-next)
npm run build

# Lint, typecheck, build et tests unitaires
npm test

# Tests unitaires du Worker Cloudflare
npm run test:worker
```

Depuis `ethone-next/` :

```powershell
# Tests end-to-end Playwright et audits d'accessibilité / responsive
npm run test:e2e
npm run audit:a11y
npm run audit:responsive
```

## Vue d’ensemble

```mermaid
flowchart LR
    W[Web<br/>ethone-next] --> E[Worker Cloudflare]
    D[Desktop] --> E
    M[iOS et Android] --> E
    X[Extension] --> E
    B[Bot Discord] --> E
    E --> S[(Supabase<br/>PostgreSQL + RLS)]
    W --> S
```

<br/>

<!-- ░░ FOOTER ░░ -->
<div align="center">
  <br/>
  <img src="docs/readme/wave-bas.svg" width="100%" />
</div>
