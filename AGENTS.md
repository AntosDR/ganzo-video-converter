# Agent Instructions

## Project

Ganzo Video Converter is an Electron desktop app built with React and TypeScript. The application source is under `src/`.

Its core goal is to make everyday media operations immediate for users who would otherwise be discouraged by heavy paid suites or overly complex free tools. In the horizontal action carousel and UX design, prioritize immediate everyday tasks (such as trimming clips, extracting/muting/replacing audio, extracting cover art or frames, and compressing video) ahead of more complex technical operations (such as container/codec transcoding or subtitle burning).

## Code and architecture

- Document exported types, functions, classes, React components, and non-obvious behavior with concise TSDoc. Prefer TSDoc to inline comments.
- Keep media processing and filesystem access in the Electron main process. The renderer must use the narrow API exposed by `src/main/preload.ts`; preserve context isolation, sandboxing, and IPC sender validation.
- Keep the main project dependencies in sync with `package-lock.json`. `.erb/tooling` is intentionally isolated from the root TypeScript 7 install because some tooling still requires the TypeScript 6 compiler API.
- Do not add credentials or enable release publishing without explicit configuration.
- Place all future documentation in `docs/`. Only `README.md` and `AGENTS.md` should remain in the repository root.

## Validation

- `npm run lint`
- `npm exec tsc -- --noEmit`
- `npm run test:unit`
- `npm run test:e2e`
- `npm run test:smoke`
- `npm run build`
