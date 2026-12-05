# Ganzo Video Converter

Ganzo Video Converter is a desktop media utility built with Electron, React, and Swiper. Its goal is to make everyday video and audio operations immediate and approachable for non-expert users—avoiding the friction of heavy paid suites or overly complex free tools.

## Philosophy & Action Priority

Immediate, high-frequency tasks such as trimming a video, extracting or muting audio, replacing/mixing an audio track, extracting cover art or JPG frames, and compressing a clip are prioritized ahead of more technical operations like container/codec transcoding or subtitle burning.

## Requirements

- Node.js 24 or newer
- npm 10 or newer

## Development

Install dependencies and start the application:

```bash
npm install
npm run dev
```

## Build and package

```bash
npm run build
npm run package
```

## Validation

```bash
npm run test:unit
npm run test:e2e
npm run test:smoke
```

FFmpeg is provided by `ffmpeg-static-electron`.

Watermarking and subtitle burning are not available yet.

## Documentation

All project documentation lives in [`docs/`](docs/). Only `README.md` and `AGENTS.md` remain in the repository root.

- [Application Navigation](docs/navigation.md)
- [Feature & Navigation Roadmap](docs/feature-roadmap.md)
