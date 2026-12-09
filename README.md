# PromptSpace 3D — Client

Frontend repository for **PromptSpace 3D**, an AI-powered, browser-based 3D creation studio built with React, TypeScript, Vite, Tailwind CSS, and Three.js / React Three Fiber.

> **Current Status:** Step 0 — Project Setup & Skeleton Only.

## Prerequisites

- **Node.js** `>= 20.0.0` (verified on `v26.14.0`)
- **pnpm** `>= 9.0.0` (verified on `12.26.0`)

## Setup

1. Install dependencies:

   ```bash
   pnpm install
   ```

2. Optionally copy `.env.example` to `.env` (defaults to `http://localhost:4000` for the local backend API):

   ```bash
   cp .env.example .env
   ```

## Available Scripts

| Command             | Description                                                     |
| ------------------- | --------------------------------------------------------------- |
| `pnpm dev`          | Start the Vite development server (`http://localhost:5173`)     |
| `pnpm build`        | Typecheck (`tsc -b`) and build production assets (`vite build`) |
| `pnpm preview`      | Preview the production build locally                            |
| `pnpm typecheck`    | Run TypeScript typechecking without emitting files              |
| `pnpm lint`         | Run ESLint                                                      |
| `pnpm format`       | Format files with Prettier                                      |
| `pnpm format:check` | Verify formatting without modifying files                       |
