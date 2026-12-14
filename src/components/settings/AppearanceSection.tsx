import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTheme } from '../../context/ThemeContext';
import {
  ACCENT_PRESETS,
  DEFAULT_ACCENT_HEX,
  hexToRgb,
  hsvToRgb,
  normalizeHex,
  rgbToHex,
  rgbToHsv
} from '../../lib/accentColor';
import { cn } from '../../lib/utils';
import { Palette, RotateCcw, Sparkles, Check, Info } from 'lucide-react';

export const AppearanceSection: React.FC = () => {
  const {
    accentColor,
    setAccentColor,
    matchAlbumArt,
    setMatchAlbumArt,
    resetAccentToDefault,
    effectiveTokens,
    artworkAccentHex
  } = useTheme();

  const [hsv, setHsv] = useState(() => rgbToHsv(hexToRgb(accentColor)));
  const [hexInput, setHexInput] = useState(accentColor);
  const padRef = useRef<HTMLDivElement | null>(null);
  const isDraggingPadRef = useRef(false);

  // Sync local picker state when accentColor changes externally (e.g. Reset or Preset)
  useEffect(() => {
    setHexInput(accentColor);
    const nextHsv = rgbToHsv(hexToRgb(accentColor));
    setHsv((prev) => ({
      h: nextHsv.s === 0 && nextHsv.v === 0 ? prev.h : nextHsv.h,
      s: nextHsv.s,
      v: nextHsv.v
    }));
  }, [accentColor]);

  const updateFromHsv = useCallback(
    (nextH: number, nextS: number, nextV: number) => {
      const clampedH = Math.max(0, Math.min(360, nextH));
      const clampedS = Math.max(0, Math.min(100, nextS));
      const clampedV = Math.max(0, Math.min(100, nextV));
      setHsv({ h: clampedH, s: clampedS, v: clampedV });
      const hex = rgbToHex(hsvToRgb({ h: clampedH, s: clampedS, v: clampedV }));
      setHexInput(hex);
      setAccentColor(hex);
    },
    [setAccentColor]
  );

  const handlePadPointer = useCallback(
    (clientX: number, clientY: number) => {
      const pad = padRef.current;
      if (!pad) return;
      const rect = pad.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const xRatio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      const yRatio = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
      updateFromHsv(hsv.h, Math.round(xRatio * 100), Math.round((1 - yRatio) * 100));
    },
    [hsv.h, updateFromHsv]
  );

  const handleHexChange = (raw: string) => {
    setHexInput(raw);
    const valid = normalizeHex(raw);
    if (valid) {
      setAccentColor(valid);
    }
  };

  const pureHueHex = rgbToHex(hsvToRgb({ h: hsv.h, s: 100, v: 100 }));
  const isDefault =
    accentColor.toUpperCase() === DEFAULT_ACCENT_HEX && !matchAlbumArt;

  return (
    <section className="p-5 sm:p-6 rounded-3xl bg-[var(--surface)] border border-[var(--border-color)] shadow-sm space-y-5">
      {/* Section Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-2xl bg-[var(--accent-soft)] border border-[var(--accent)]/30 flex items-center justify-center text-[var(--accent)]">
            <Palette className="w-4 h-4" />
          </div>
          <div>
            <h2 className="font-serif text-lg font-semibold text-[var(--text-primary)] leading-tight">
              Appearance
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Customize accent color, glow, and dynamic cover matching
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={resetAccentToDefault}
          disabled={isDefault}
          className="px-3.5 py-1.5 rounded-full bg-[var(--surface-secondary)] hover:bg-[var(--surface-elevated)] border border-[var(--border-color)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-all flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset to default</span>
        </button>
      </div>

      {/* 1. Preset Swatches */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)]">
            // PRESET SWATCHES
          </span>
          <span className="text-[11px] font-mono text-[var(--accent)]">
            {effectiveTokens.accent}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {ACCENT_PRESETS.map((preset) => {
            const isSelected =
              !matchAlbumArt &&
              accentColor.toUpperCase() === preset.hex.toUpperCase();
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  if (matchAlbumArt) setMatchAlbumArt(false);
                  setAccentColor(preset.hex);
                }}
                title={`${preset.name} (${preset.hex})`}
                aria-label={`Select ${preset.name} accent`}
                className={cn(
                  'group relative flex items-center gap-2 px-3 py-1.5 rounded-full border text-xs font-medium transition-all cursor-pointer',
                  isSelected
                    ? 'bg-[var(--accent-soft)] border-[var(--accent)] text-[var(--text-primary)] shadow-sm'
                    : 'bg-[var(--surface-secondary)] border-[var(--border-color)] text-[var(--text-secondary)] hover:border-white/20 hover:text-[var(--text-primary)]'
                )}
              >
                <span
                  className="w-3.5 h-3.5 rounded-full border border-black/30 shrink-0 flex items-center justify-center"
                  style={{ backgroundColor: preset.hex }}
                >
                  {isSelected && (
                    <Check
                      className="w-2.5 h-2.5"
                      style={{
                        color:
                          preset.hex === '#F3F7F4' ||
                          preset.hex === '#FFE14D' ||
                          preset.hex === '#3DFF8F'
                            ? '#070A08'
                            : '#FFFFFF'
                      }}
                    />
                  )}
                </span>
                <span>{preset.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Full Custom Color Picker (2D Saturation/Value Pad + Hue Slider + Hex Input) */}
      <div className="space-y-3 pt-2 border-t border-[var(--border-color)]">
        <span className="text-[11px] font-mono uppercase tracking-wider text-[var(--text-muted)] block">
          // CUSTOM SPECTRUM PICKER
        </span>

        {/* 2D Saturation / Brightness Gradient Pad */}
        <div
          ref={padRef}
          onPointerDown={(e) => {
            isDraggingPadRef.current = true;
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {}
            handlePadPointer(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (!isDraggingPadRef.current) return;
            handlePadPointer(e.clientX, e.clientY);
          }}
          onPointerUp={(e) => {
            isDraggingPadRef.current = false;
            try {
              e.currentTarget.releasePointerCapture(e.pointerId);
            } catch {}
          }}
          onPointerCancel={() => {
            isDraggingPadRef.current = false;
          }}
          style={{
            backgroundColor: pureHueHex,
            touchAction: 'none'
          }}
          className="relative w-full h-36 sm:h-40 rounded-2xl overflow-hidden border border-[var(--border-color)] cursor-crosshair select-none"
        >
          {/* White-to-transparent horizontal gradient */}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{ background: 'linear-gradient(to right, #FFFFFF, rgba(255,255,255,0))' }}
          />
          {/* Transparent-to-black vertical gradient */}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{ background: 'linear-gradient(to top, #000000, rgba(0,0,0,0))' }}
          />
          {/* Thumb indicator */}
          <div
            className="absolute w-4 h-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1.5px_rgba(0,0,0,0.65)] pointer-events-none"
            style={{
              left: `${hsv.s}%`,
              top: `${100 - hsv.v}%`,
              backgroundColor: accentColor
            }}
          />
        </div>

        {/* Hue Slider + Hex Input */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <div className="flex-1 space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-mono text-[var(--text-muted)]">
              <span>Hue</span>
              <span>{hsv.h}°</span>
            </div>
            <input
              type="range"
              min={0}
              max={360}
              value={hsv.h}
              onChange={(e) => updateFromHsv(Number(e.target.value), hsv.s, hsv.v)}
              aria-label="Accent hue slider"
              className="w-full h-3 rounded-full appearance-none cursor-pointer border border-[var(--border-color)]"
              style={{
                background:
                  'linear-gradient(to right, #FF0000 0%, #FFFF00 17%, #00FF00 33%, #00FFFF 50%, #0000FF 67%, #FF00FF 83%, #FF0000 100%)'
              }}
            />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div
              className="w-9 h-9 rounded-xl border border-[var(--border-color)] shrink-0 shadow-inner"
              style={{ backgroundColor: effectiveTokens.accent }}
              title={`Active accent: ${effectiveTokens.accent}`}
            />
            <div className="relative">
              <span className="text-[10px] font-mono uppercase text-[var(--text-muted)] block mb-0.5">
                Hex
              </span>
              <input
                type="text"
                value={hexInput}
                onChange={(e) => handleHexChange(e.target.value)}
                onBlur={() => setHexInput(accentColor)}
                maxLength={7}
                spellCheck={false}
                aria-label="Accent hex color"
                className="w-28 px-2.5 py-1.5 rounded-xl bg-[var(--surface-secondary)] border border-[var(--border-color)] focus:border-[var(--accent)] focus:outline-none text-xs font-mono text-[var(--text-primary)] uppercase"
              />
            </div>
          </div>
        </div>

        {/* Too-dark auto-lighten note */}
        {effectiveTokens.wasAutoLightened && (
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[var(--accent-soft)] border border-[var(--accent)]/30 text-[11px] text-[var(--text-secondary)]">
            <Info className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
            <span>
              Your chosen color ({effectiveTokens.requestedHex}) was slightly lightened to{' '}
              <strong className="font-mono text-[var(--accent)]">{effectiveTokens.accent}</strong>{' '}
              so controls remain easy to see on dark surfaces.
            </span>
          </div>
        )}
      </div>

      {/* 3. Match Album Art Toggle */}
      <div className="pt-3 border-t border-[var(--border-color)] flex items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Sparkles className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
            <h3 className="text-xs sm:text-sm font-semibold text-[var(--text-primary)]">
              Match album art
            </h3>
          </div>
          <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
            Automatically adapt the accent color to the currently playing track&apos;s cover art
            {matchAlbumArt && artworkAccentHex ? ` (active: ${artworkAccentHex})` : ''}.
          </p>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={matchAlbumArt}
          onClick={() => setMatchAlbumArt(!matchAlbumArt)}
          className={cn(
            'relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors cursor-pointer p-0.5',
            matchAlbumArt
              ? 'bg-[var(--accent)] border-[var(--accent)] glow-accent-sm'
              : 'bg-[var(--surface-secondary)] border-[var(--border-color)]'
          )}
        >
          <span
            className={cn(
              'inline-block h-5 w-5 rounded-full transition-transform shadow-sm',
              matchAlbumArt
                ? 'translate-x-5 bg-[var(--on-accent)]'
                : 'translate-x-0 bg-[var(--text-muted)]'
            )}
          />
        </button>
      </div>

      {/* Live Preview Chip */}
      <div className="p-3 rounded-2xl bg-[var(--surface-secondary)] border border-[var(--border-color)] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="px-3 py-1 rounded-full bg-[var(--accent)] text-[var(--on-accent)] text-xs font-semibold glow-accent-sm">
            Primary Action
          </span>
          <span className="px-3 py-1 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--accent)]/30 text-xs font-medium">
            Active Chip
          </span>
        </div>
        <span className="text-[11px] font-mono text-[var(--text-muted)]">
          --on-accent: {effectiveTokens.onAccent}
        </span>
      </div>
    </section>
  );
};
