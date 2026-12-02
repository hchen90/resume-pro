/**
 * Self-hosted resume fonts (SIL OFL via @fontsource/*).
 *
 * Coverage (bundled subsets):
 * - Latin + Latin Extended: en, es, fr, de (accents, ñ, ß, etc.)
 * - Cyrillic: ru
 * - Chinese Simplified (SC), Traditional (TC), Japanese, Korean: local faces in
 *   cjk-font-faces.css. The published subset CSS points at files the package
 *   does not ship.
 * - LXGW WenKai: Latin only (lxgw-wenkai.css). CJK 楷体 falls back to Noto Serif
 *   SC/TC in CSS.
 */
import "@fontsource/noto-sans/latin-400.css";
import "@fontsource/noto-sans/latin-700.css";
import "@fontsource/noto-sans/latin-ext-400.css";
import "@fontsource/noto-sans/latin-ext-700.css";
import "@fontsource/noto-sans/cyrillic-400.css";
import "@fontsource/noto-sans/cyrillic-700.css";

import "@fontsource/noto-serif/latin-400.css";
import "@fontsource/noto-serif/latin-700.css";
import "@fontsource/noto-serif/latin-ext-400.css";
import "@fontsource/noto-serif/latin-ext-700.css";
import "@fontsource/noto-serif/cyrillic-400.css";
import "@fontsource/noto-serif/cyrillic-700.css";

import "@fontsource/noto-sans-mono/latin-400.css";
import "@fontsource/noto-sans-mono/latin-700.css";
import "@fontsource/noto-sans-mono/latin-ext-400.css";
import "@fontsource/noto-sans-mono/latin-ext-700.css";
import "@fontsource/noto-sans-mono/cyrillic-400.css";
import "@fontsource/noto-sans-mono/cyrillic-700.css";

import "./cjk-font-faces.css";
import "./lxgw-wenkai.css";
