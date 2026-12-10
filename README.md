# Elencus - Logic Protocol Simulation

Elencus is a complex, cyberpunk-themed logic puzzle game built with Svelte, TypeScript, and Tailwind CSS. The game challenges players to solve truth tables by connecting basic logic gates (AND, OR, NOT, XOR, etc.) within a grid-based hardware simulation environment.

## Features

- **Cyberpunk / Claymorphism UI**: A visually stunning, adaptive interface with neon glows, chamfered edges, and 3D grid backgrounds.
- **Adaptive Responsive Design**: The UI automatically shifts from a desktop-optimized sidebar layout to a mobile-friendly bottom-bar layout, allowing for optimal gameplay on any device.
- **Circuit Simulation Engine**: Build and validate complex logic circuits in real-time.
- **Interactive Grid System**: Place nodes, route wires, and manage your hardware resources.
- **Progress Tracking**: Tracks your optimal configurations (par components) across all stages.

## Catalog

78 levels in three groups, defined in `src/data/levels.ts` (the single source of truth):

| Group | Levels |
|---|---|
| Tutorial | 8 |
| Gerbang Dasar | 50 |
| Kombinasi Logika | 20 |

A circuit is graded as `passed` (truth table matches), `incorrect` (structure is
sound, logic is not) or `invalid` (dangling wire, wrong gate arity, feedback
loop). Structural problems are never silently repaired.

## Development

```bash
npm run dev      # dev server
npm test         # unit tests (Vitest)
npm run check    # svelte-check + tsc
npm run build    # production build
```

CI runs `check`, `test` and `build` on every push and pull request
(`.github/workflows/ci.yml`).

## Recommended IDE Setup

[VS Code](https://code.visualstudio.com/) + [Svelte](https://marketplace.visualstudio.com/items?itemName=svelte.svelte-vscode).

## Getting Started

1. Clone the repository:
   ```bash
   git clone https://github.com/FerrDxD/elenchus.git
   ```
2. Navigate to the project directory:
   ```bash
   cd elenchus
   ```
3. Install dependencies:
   ```bash
   npm install
   ```
4. Run the development server:
   ```bash
   npm run dev
   ```

## Documentation

- [Contributing Guidelines](CONTRIBUTING.md)
- [Code of Conduct](CODE_OF_CONDUCT.md)
- [Security Policy](SECURITY.md)
- [Privacy Notice & Data Inventory](PRIVACY.md)

## Contact

For any questions, reach out to the project maintainer:
- GitHub: [@FerrDxD](https://github.com/FerrDxD)
- Email: ferdi@nawasena.site
