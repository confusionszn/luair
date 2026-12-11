import { useRef, useState, type ChangeEvent } from "react";
import { motion } from "framer-motion";
import {
  Check,
  Copy,
  Download,
  FileUp,
  Palette,
  Sparkles,
  Square,
  Upload,
} from "lucide-react";
import {
  encodeThemeCode,
  exportThemeJson,
  importThemeInput,
} from "../lib/themeCodec";
import {
  isLightColor,
  THEME_PRESETS,
  type ThemeBgImageMode,
  type ThemeBorderStyle,
  type ThemeConfig,
  type ThemeSeasonalEffect,
  type ThemeSurfaceMode,
} from "../types/themes";
import type { LuairState, UiMenuLayoutMode } from "../types/crosshair";
import { MakeWithAiBar } from "./MakeWithAiBar";
import { PanelCard, SliderRow, ToggleChip } from "./UiPrimitives";

interface ThemeTabProps {
  theme: ThemeConfig;
  customThemes: ThemeConfig[];
  menuLayout: UiMenuLayoutMode;
  onChangeTheme: (next: ThemeConfig, immediate?: boolean) => void;
  onChangeMenuLayout: (layout: UiMenuLayoutMode) => void;
  onSaveCustomTheme: (name: string) => void;
  onDeleteCustomTheme: (id: string) => void;
  onAiApplied: (nextState: LuairState) => void;
}

interface ColorFieldProps {
  label: string;
  value: string;
  onChange: (hex: string) => void;
}

function ColorField({ label, value, onChange }: ColorFieldProps) {
  return (
    <label className="space-y-1">
      <span className="block text-[10px] font-medium text-[var(--muted-text)]">
        {label}
      </span>
      <div
        style={{
          backgroundColor: "var(--surface-input)",
          borderColor: "var(--border-subtle)",
        }}
        className="flex items-center gap-2 rounded-lg border px-2 py-1"
      >
        <input
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="h-6 w-7 shrink-0 cursor-pointer rounded border-0 bg-transparent"
        />
        <input
          type="text"
          value={value}
          onChange={(e) => {
            const val = e.target.value.trim();
            if (/^#[0-9a-fA-F]{6}$/.test(val)) {
              onChange(val.toLowerCase());
            }
          }}
          aria-label={`${label} hex`}
          className="w-full min-w-0 bg-transparent font-mono text-[11px] uppercase outline-none"
        />
      </div>
    </label>
  );
}

export function ThemeTab({
  theme,
  customThemes,
  menuLayout,
  onChangeTheme,
  onChangeMenuLayout,
  onSaveCustomTheme,
  onDeleteCustomTheme,
  onAiApplied,
}: ThemeTabProps) {
  const [importText, setImportText] = useState("");
  const [customThemeName, setCustomThemeName] = useState("");
  const [bgUrlInput, setBgUrlInput] = useState("");
  const [copiedMode, setCopiedMode] = useState<"code" | "json" | null>(null);
  const [feedback, setFeedback] = useState<{
    kind: "ok" | "err";
    msg: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const bgMediaInputRef = useRef<HTMLInputElement | null>(null);

  const shareCode = encodeThemeCode(theme);

  const detectMediaType = (src: string, fileType?: string): "gif" | "image" => {
    const lowerType = (fileType ?? "").toLowerCase();
    const lowerSrc = src.toLowerCase();
    if (
      lowerType.includes("gif") ||
      lowerSrc.startsWith("data:image/gif") ||
      lowerSrc.includes(".gif")
    ) {
      return "gif";
    }
    return "image";
  };

  const handleBgMediaUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const result = ev.target?.result;
      if (typeof result === "string") {
        onChangeTheme(
          {
            ...theme,
            bgMediaSrc: result,
            bgMediaType: detectMediaType(result, file.type),
          },
          true,
        );
      }
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const updateField = <K extends keyof ThemeConfig>(
    key: K,
    value: ThemeConfig[K],
    immediate = false,
  ) => {
    onChangeTheme(
      {
        ...theme,
        id: theme.id.startsWith("custom-") ? theme.id : "custom",
        name: theme.id.startsWith("custom-") ? theme.name : "Custom",
        [key]: value,
      },
      immediate,
    );
  };

  const handleSurfaceMode = (mode: ThemeSurfaceMode) => {
    if (mode === theme.surfaceMode) return;
    onChangeTheme(
      {
        ...theme,
        surfaceMode: mode,
        blurPx: mode === "liquid-glass" && theme.blurPx === 0 ? 20 : theme.blurPx,
        glassOpacity:
          mode === "liquid-glass" && theme.glassOpacity === 1 ? 0.78 : theme.glassOpacity,
      },
      true,
    );
  };

  const handleCopy = async (kind: "code" | "json") => {
    const payload = kind === "code" ? shareCode : exportThemeJson(theme);
    try {
      await navigator.clipboard.writeText(payload);
      setCopiedMode(kind);
      window.setTimeout(() => {
        setCopiedMode((cur) => (cur === kind ? null : cur));
      }, 1800);
    } catch {
      setImportText(payload);
      setFeedback({
        kind: "ok",
        msg: "Clipboard unavailable — placed exported theme into the box below.",
      });
    }
  };

  const handleDownloadJson = () => {
    const json = exportThemeJson(theme);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${theme.id || "luair-theme"}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const handleImportSubmit = (raw = importText) => {
    const result = importThemeInput(raw);
    if (!result.ok) {
      setFeedback({ kind: "err", msg: result.error });
      return;
    }
    onChangeTheme(result.theme, true);
    setImportText("");
    setFeedback({
      kind: "ok",
      msg: `Applied "${result.theme.name}" from ${result.format === "code" ? "share code" : "JSON"}.`,
    });
  };

  const handleFileLoad = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = ev.target?.result;
      if (typeof text === "string") {
        handleImportSubmit(text);
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  return (
    <div className="space-y-4">
      <MakeWithAiBar
        mode="theme"
        examples={[
          "Make a neon purple liquid glass theme",
          "Matte obsidian crimson solid minimalist theme",
          "Arctic frost liquid glass with heavy blur",
        ]}
        onApplied={onAiApplied}
      />

      {/* Menu Layout Mode (Classic vs Minimal Upright) */}
      <PanelCard
        surfaceMode={theme.surfaceMode}
        className="flex flex-wrap items-center justify-between gap-3 p-4"
      >
        <div>
          <h2 className="text-[11px] font-bold tracking-wider text-[var(--accent)] uppercase">
            Menu Window Layout
          </h2>
          <p className="mt-0.5 text-[11px] text-[var(--muted-text)]">
            Choose full <strong>Classic</strong> desktop layout or compact <strong>Minimal</strong>{" "}
            upright overlay mode.
          </p>
        </div>

        <div
          style={{
            backgroundColor: "var(--surface-input)",
            borderColor: "var(--border-subtle)",
          }}
          className="relative grid grid-cols-2 rounded-xl border p-1"
        >
          {(
            [
              { id: "classic", label: "Classic" },
              { id: "minimal", label: "Minimal" },
            ] as const
          ).map(({ id, label }) => {
            const active = menuLayout === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onChangeMenuLayout(id)}
                style={{
                  backgroundColor: active ? "var(--accent)" : "transparent",
                  color: active ? "var(--accent-fg)" : "var(--text-color)",
                }}
                className="rounded-lg px-3.5 py-1.5 text-[11px] font-bold transition"
              >
                {label}
              </button>
            );
          })}
        </div>
      </PanelCard>

      {/* Surface Architecture Toggle */}
      <PanelCard
        surfaceMode={theme.surfaceMode}
        className="flex flex-wrap items-center justify-between gap-3 p-4"
      >
        <div>
          <h2 className="text-[11px] font-bold tracking-wider text-[var(--accent)] uppercase">
            Surface Material Engine
          </h2>
          <p className="mt-0.5 text-[11px] text-[var(--muted-text)]">
            Switch seamlessly between refractive Liquid Glass and Solid Modern Minimalist.
          </p>
        </div>

        <div
          style={{
            backgroundColor: "var(--surface-input)",
            borderColor: "var(--border-subtle)",
          }}
          className="relative grid grid-cols-2 rounded-xl border p-1"
        >
          {(
            [
              { id: "liquid-glass", label: "Liquid Glass", Icon: Sparkles },
              { id: "solid-minimal", label: "Solid Minimalist", Icon: Square },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = theme.surfaceMode === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleSurfaceMode(id)}
                style={{
                  color: active ? "var(--accent-fg)" : "var(--text-color)",
                }}
                className="relative z-10 flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-bold transition-colors"
              >
                {active && (
                  <motion.span
                    layoutId="surface-mode-pill"
                    transition={{ type: "spring", stiffness: 420, damping: 32 }}
                    className="absolute inset-0 -z-10 rounded-lg bg-[var(--accent)] shadow-[0_0_16px_var(--accent-glow)]"
                  />
                )}
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            );
          })}
        </div>
      </PanelCard>

      {/* Curated Presets Grid */}
      <PanelCard surfaceMode={theme.surfaceMode} className="space-y-3 p-4">
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-[var(--accent)] uppercase">
            <Palette className="h-3.5 w-3.5" />
            Built-in Presets ({THEME_PRESETS.length})
          </h3>
          <span className="text-[10px] text-[var(--muted-text)]">
            Active: <strong className="text-[var(--text-color)]">{theme.name}</strong>
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
          {THEME_PRESETS.map((preset) => {
            const selected = theme.id === preset.id;
            return (
              <motion.button
                key={preset.id}
                type="button"
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => onChangeTheme({ ...preset }, true)}
                style={{
                  backgroundColor: preset.background,
                  borderColor: selected ? preset.accent : "var(--border-subtle)",
                  color: preset.text,
                  boxShadow: selected ? `0 0 18px ${preset.accent}44` : undefined,
                }}
                className="group relative flex flex-col justify-between overflow-hidden rounded-xl border p-2.5 text-left transition"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    <span
                      className="h-3 w-3 rounded-full border border-white/25"
                      style={{ backgroundColor: preset.accent }}
                    />
                    <span
                      className="h-3 w-3 rounded-full border border-white/25"
                      style={{ backgroundColor: preset.highlight }}
                    />
                    <span
                      className="h-3 w-3 rounded-full border border-white/25"
                      style={{ backgroundColor: preset.surface }}
                    />
                  </div>
                  <span
                    className="rounded px-1.5 py-0.5 text-[9px] font-bold uppercase"
                    style={{
                      backgroundColor: preset.surface,
                      color: preset.mutedText,
                    }}
                  >
                    {preset.surfaceMode === "liquid-glass" ? "Glass" : "Solid"}
                  </span>
                </div>
                <div className="mt-3 flex items-center justify-between">
                  <span className="truncate text-[11px] font-bold">{preset.name}</span>
                  {selected && (
                    <Check className="h-3.5 w-3.5 shrink-0" style={{ color: preset.accent }} />
                  )}
                </div>
              </motion.button>
            );
          })}
        </div>
      </PanelCard>

      {/* Custom Saved Theme Presets */}
      <PanelCard surfaceMode={theme.surfaceMode} className="space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-[11px] font-bold tracking-wider text-[var(--accent)] uppercase">
              Custom Theme Presets ({customThemes.length})
            </h3>
            <p className="mt-0.5 text-[10px] text-[var(--muted-text)]">
              Save your current colors, GIFs, grid layout, and snow settings so they stay
              selectable right here.
            </p>
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={customThemeName}
              onChange={(e) => setCustomThemeName(e.target.value)}
              placeholder="Custom preset name..."
              style={{
                backgroundColor: "var(--surface-input)",
                borderColor: "var(--border-subtle)",
                color: "var(--text-color)",
              }}
              className="w-40 rounded-lg border px-2.5 py-1 text-[11px] outline-none focus:border-[var(--accent)]"
            />
            <button
              type="button"
              onClick={() => {
                onSaveCustomTheme(customThemeName);
                setCustomThemeName("");
              }}
              className="rounded-lg bg-[var(--accent)] px-3 py-1 text-[11px] font-bold text-[var(--accent-fg)] transition hover:opacity-90"
            >
              Save Current
            </button>
          </div>
        </div>

        {customThemes.length === 0 ? (
          <div
            style={{
              backgroundColor: "var(--surface-input)",
              borderColor: "var(--border-subtle)",
            }}
            className="rounded-xl border p-3 text-[11px] text-[var(--muted-text)]"
          >
            No custom presets saved yet. Tune your colors, background GIF/grid, or snow
            below and click <strong>Save Current</strong>!
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
            {customThemes.map((ct) => {
              const selected = theme.id === ct.id && theme.name === ct.name;
              return (
                <div
                  key={ct.id}
                  style={{
                    backgroundColor: ct.background,
                    borderColor: selected ? ct.accent : "var(--border-subtle)",
                    color: ct.text,
                  }}
                  className="flex flex-col justify-between rounded-xl border p-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onChangeTheme({ ...ct }, true)}
                      className="flex flex-1 items-center gap-1.5 text-left"
                    >
                      <span
                        className="h-3 w-3 rounded-full border border-white/25"
                        style={{ backgroundColor: ct.accent }}
                      />
                      <span className="truncate text-[11px] font-bold">{ct.name}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteCustomTheme(ct.id)}
                      className="rounded px-1.5 py-0.5 text-[10px] font-bold text-rose-400 hover:bg-rose-500/20"
                      title="Delete custom preset"
                    >
                      ×
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </PanelCard>

      {/* Background GIF, Image Grid & Seasonal Effects */}
      <PanelCard surfaceMode={theme.surfaceMode} className="space-y-3.5 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-[11px] font-bold tracking-wider text-[var(--accent)] uppercase">
              Background GIF, Image Grid & Seasonal Effects
            </h3>
            <p className="mt-0.5 text-[10px] text-[var(--muted-text)]">
              Add an animated background GIF with speed control, a tiled image grid, or
              Jolly Snow + faded Christmas trees.
            </p>
          </div>
          {theme.bgMediaSrc && (
            <button
              type="button"
              onClick={() =>
                onChangeTheme(
                  { ...theme, bgMediaType: "none", bgMediaSrc: null },
                  true,
                )
              }
              className="rounded-lg border border-rose-500/30 bg-rose-500/15 px-2.5 py-1 text-[10px] font-bold text-rose-300"
            >
              Clear Background Media
            </button>
          )}
        </div>

        <div className="grid gap-2 sm:grid-cols-2">
          <div className="flex gap-2">
            <input
              ref={bgMediaInputRef}
              type="file"
              accept=".gif,.png,.jpg,.jpeg,.webp"
              onChange={handleBgMediaUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => bgMediaInputRef.current?.click()}
              style={{
                backgroundColor: "var(--surface-input)",
                borderColor: "var(--border-subtle)",
              }}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-[11px] font-semibold transition hover:border-[var(--accent)]"
            >
              <Upload className="h-3.5 w-3.5 text-[var(--accent)]" />
              {theme.bgMediaSrc ? "Replace BG GIF / Image" : "Upload BG GIF or Image"}
            </button>
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              value={bgUrlInput}
              onChange={(e) => setBgUrlInput(e.target.value)}
              onPaste={(e) => {
                const fileItem = Array.from(e.clipboardData.items).find((item) =>
                  item.type.startsWith("image/"),
                );
                const file = fileItem?.getAsFile();
                if (file) {
                  e.preventDefault();
                  const reader = new FileReader();
                  reader.onload = (ev) => {
                    if (typeof ev.target?.result === "string") {
                      const src = ev.target.result;
                      onChangeTheme(
                        { ...theme, bgMediaSrc: src, bgMediaType: detectMediaType(src, file.type) },
                        true,
                      );
                    }
                  };
                  reader.readAsDataURL(file);
                  return;
                }
                const pastedText = e.clipboardData.getData("text");
                if (
                  pastedText.startsWith("http://") ||
                  pastedText.startsWith("https://") ||
                  pastedText.startsWith("data:image/")
                ) {
                  e.preventDefault();
                  const src = pastedText.trim();
                  onChangeTheme(
                    { ...theme, bgMediaSrc: src, bgMediaType: detectMediaType(src) },
                    true,
                  );
                }
              }}
              placeholder="Paste GIF/image from clipboard or URL..."
              style={{
                backgroundColor: "var(--surface-input)",
                borderColor: "var(--border-subtle)",
                color: "var(--text-color)",
              }}
              className="min-w-0 flex-1 rounded-lg border px-2.5 py-1.5 text-[11px] outline-none focus:border-[var(--accent)]"
            />
            <button
              type="button"
              disabled={!bgUrlInput.trim()}
              onClick={() => {
                const src = bgUrlInput.trim();
                onChangeTheme(
                  { ...theme, bgMediaSrc: src, bgMediaType: detectMediaType(src) },
                  true,
                );
                setBgUrlInput("");
              }}
              className="rounded-lg bg-[var(--accent)] px-3 py-1.5 text-[11px] font-bold text-[var(--accent-fg)] disabled:opacity-40"
            >
              Use
            </button>
          </div>
        </div>

        {theme.bgMediaSrc && (
          <div className="space-y-3 border-t pt-3" style={{ borderColor: "var(--border-subtle)" }}>
            <div className="grid gap-3 sm:grid-cols-2">
              <SliderRow
                label="Background Media Opacity"
                value={Math.round((theme.bgMediaOpacity ?? 0.35) * 100)}
                unit="%"
                min={5}
                max={100}
                step={5}
                onChange={(v) => updateField("bgMediaOpacity", Number((v / 100).toFixed(2)))}
              />
              {theme.bgMediaType === "gif" ? (
                <SliderRow
                  label="GIF Playback Speed"
                  value={Math.round((theme.bgGifSpeed ?? 1) * 100)}
                  unit="%"
                  min={25}
                  max={300}
                  step={5}
                  onChange={(v) => updateField("bgGifSpeed", Number((v / 100).toFixed(2)))}
                />
              ) : (
                <SliderRow
                  label="Media Blur"
                  value={theme.bgBlurPx ?? 0}
                  unit="px"
                  min={0}
                  max={24}
                  step={1}
                  onChange={(v) => updateField("bgBlurPx", v)}
                />
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <SliderRow
                label="Media Saturation"
                value={theme.bgSaturation ?? 100}
                unit="%"
                min={0}
                max={200}
                step={10}
                onChange={(v) => updateField("bgSaturation", v)}
              />
              <div>
                <span className="mb-1 block text-[10px] font-medium text-[var(--muted-text)]">
                  Placement Mode
                </span>
                <div className="grid grid-cols-3 gap-1">
                  {(["cover", "contain", "grid"] as ThemeBgImageMode[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => updateField("bgImageMode", mode, true)}
                      style={{
                        backgroundColor:
                          theme.bgImageMode === mode ? "var(--accent)" : "var(--surface-input)",
                        color:
                          theme.bgImageMode === mode ? "var(--accent-fg)" : "var(--text-color)",
                        borderColor: "var(--border-subtle)",
                      }}
                      className="rounded-lg border px-2 py-1 text-[10px] font-bold uppercase"
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {theme.bgImageMode === "grid" && (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <SliderRow
                  label="Grid Columns"
                  value={theme.bgGridColumns ?? 4}
                  min={2}
                  max={8}
                  step={1}
                  onChange={(v) => updateField("bgGridColumns", v)}
                />
                <SliderRow
                  label="Tile Gap"
                  value={theme.bgGridGap ?? 16}
                  unit="px"
                  min={0}
                  max={64}
                  step={2}
                  onChange={(v) => updateField("bgGridGap", v)}
                />
                <SliderRow
                  label="Tile Scale"
                  value={Math.round((theme.bgGridScale ?? 1) * 100)}
                  unit="%"
                  min={40}
                  max={200}
                  step={5}
                  onChange={(v) => updateField("bgGridScale", Number((v / 100).toFixed(2)))}
                />
                <SliderRow
                  label="Grid Angle"
                  value={theme.bgGridRotation ?? 0}
                  unit="°"
                  min={-45}
                  max={45}
                  step={5}
                  onChange={(v) => updateField("bgGridRotation", v)}
                />
              </div>
            )}
          </div>
        )}

        <div
          style={{ borderColor: "var(--border-subtle)" }}
          className="grid gap-3 border-t pt-3 sm:grid-cols-3"
        >
          <div>
            <span className="mb-1 block text-[10px] font-medium text-[var(--muted-text)]">
              Seasonal Scene
            </span>
            <div className="grid grid-cols-2 gap-1">
              {(
                [
                  { id: "none", label: "Off" },
                  { id: "jolly-christmas", label: "Snow + Trees" },
                ] as { id: ThemeSeasonalEffect; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => updateField("seasonalEffect", opt.id, true)}
                  style={{
                    backgroundColor:
                      theme.seasonalEffect === opt.id ? "var(--accent)" : "var(--surface-input)",
                    color:
                      theme.seasonalEffect === opt.id ? "var(--accent-fg)" : "var(--text-color)",
                    borderColor: "var(--border-subtle)",
                  }}
                  className="rounded-lg border px-2 py-1 text-[10px] font-bold"
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="mb-1 block text-[10px] font-medium text-[var(--muted-text)]">
              Border Style
            </span>
            <div className="grid grid-cols-3 gap-1">
              {(["subtle", "glow", "sharp"] as ThemeBorderStyle[]).map((style) => (
                <button
                  key={style}
                  type="button"
                  onClick={() => updateField("borderStyle", style, true)}
                  style={{
                    backgroundColor:
                      theme.borderStyle === style ? "var(--accent)" : "var(--surface-input)",
                    color:
                      theme.borderStyle === style ? "var(--accent-fg)" : "var(--text-color)",
                    borderColor: "var(--border-subtle)",
                  }}
                  className="rounded-lg border px-2 py-1 text-[10px] font-bold capitalize"
                >
                  {style}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-end">
            <ToggleChip
              label="Compact Panel Density"
              checked={theme.compactDensity ?? false}
              onChange={(v) => updateField("compactDensity", v, true)}
            />
          </div>
        </div>
      </PanelCard>

      {/* Color Pickers + Material & Lighting Controls */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <PanelCard surfaceMode={theme.surfaceMode} className="space-y-3 p-4">
          <div className="flex items-center justify-between">
            <h3 className="text-[11px] font-bold tracking-wider text-[var(--accent)] uppercase">
              Color Palette
            </h3>
            <button
              type="button"
              onClick={() => {
                const light = isLightColor(theme.background);
                onChangeTheme(
                  {
                    ...theme,
                    id: "custom",
                    name: "Custom",
                    text: light ? "#0b1d33" : "#eef4ff",
                    mutedText: light ? "#4a6482" : "#8a99bd",
                  },
                  true,
                );
              }}
              style={{
                backgroundColor: "var(--surface-input)",
                borderColor: "var(--border-subtle)",
              }}
              className="rounded-md border px-2 py-0.5 text-[10px] font-semibold transition hover:border-[var(--accent)]"
            >
              Auto Contrast Text
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <ColorField
              label="Accent"
              value={theme.accent}
              onChange={(v) => updateField("accent", v)}
            />
            <ColorField
              label="Highlight"
              value={theme.highlight}
              onChange={(v) => updateField("highlight", v)}
            />
            <ColorField
              label="Background"
              value={theme.background}
              onChange={(v) => updateField("background", v)}
            />
            <ColorField
              label="Panel Surface"
              value={theme.surface}
              onChange={(v) => updateField("surface", v)}
            />
            <ColorField
              label="Primary Text"
              value={theme.text}
              onChange={(v) => updateField("text", v)}
            />
            <ColorField
              label="Muted Text"
              value={theme.mutedText}
              onChange={(v) => updateField("mutedText", v)}
            />
          </div>
        </PanelCard>

        <PanelCard surfaceMode={theme.surfaceMode} className="space-y-3 p-4">
          <h3 className="text-[11px] font-bold tracking-wider text-[var(--accent)] uppercase">
            Refraction, Blur & Geometry
          </h3>

          <SliderRow
            label="Corner Radius"
            value={theme.cornerRadius}
            unit="px"
            min={0}
            max={24}
            step={1}
            onChange={(v) => updateField("cornerRadius", v)}
          />

          {theme.surfaceMode === "liquid-glass" ? (
            <>
              <SliderRow
                label="Backdrop Blur"
                value={theme.blurPx}
                unit="px"
                min={0}
                max={36}
                step={1}
                onChange={(v) => updateField("blurPx", v)}
              />
              <SliderRow
                label="Glass Opacity"
                value={Math.round(theme.glassOpacity * 100)}
                unit="%"
                min={35}
                max={100}
                step={1}
                onChange={(v) => updateField("glassOpacity", Number((v / 100).toFixed(2)))}
              />
              <SliderRow
                label="Border Refraction"
                value={theme.borderRefraction}
                unit="%"
                min={0}
                max={100}
                step={1}
                onChange={(v) => updateField("borderRefraction", v)}
              />
              <ToggleChip
                label="Cursor-Reactive Dynamic Lighting"
                checked={theme.dynamicLighting}
                onChange={(v) => updateField("dynamicLighting", v, true)}
              />
            </>
          ) : (
            <div
              style={{
                backgroundColor: "var(--surface-input)",
                borderColor: "var(--border-subtle)",
              }}
              className="rounded-xl border p-3 text-[11px] text-[var(--muted-text)]"
            >
              Solid Minimalist mode disables backdrop blur and refractive shaders for crisp,
              high-contrast matte panels. Switch to <strong>Liquid Glass</strong> above to
              tune blur, translucency, and cursor lighting.
            </div>
          )}
        </PanelCard>
      </div>

      {/* Shareable Theme Export / Import */}
      <PanelCard surfaceMode={theme.surfaceMode} className="space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-[11px] font-bold tracking-wider text-[var(--accent)] uppercase">
              Theme Export & Import
            </h3>
            <p className="mt-0.5 text-[10px] text-[var(--muted-text)]">
              Share themes as compact <code className="font-mono">LUAIR1:</code> codes or
              clean JSON files.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void handleCopy("code")}
              className="flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-[11px] font-bold text-[var(--accent-fg)] transition hover:opacity-90"
            >
              {copiedMode === "code" ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {copiedMode === "code" ? "Code Copied!" : "Copy Share Code"}
            </button>
            <button
              type="button"
              onClick={() => void handleCopy("json")}
              style={{
                backgroundColor: "var(--surface-input)",
                borderColor: "var(--border-subtle)",
              }}
              className="flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[11px] font-semibold transition hover:border-[var(--accent)]"
            >
              {copiedMode === "json" ? (
                <Check className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {copiedMode === "json" ? "JSON Copied!" : "Copy JSON"}
            </button>
            <button
              type="button"
              onClick={handleDownloadJson}
              style={{
                backgroundColor: "var(--surface-input)",
                borderColor: "var(--border-subtle)",
              }}
              className="flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[11px] font-semibold transition hover:border-[var(--accent)]"
            >
              <Download className="h-3.5 w-3.5" />
              Save .json
            </button>
          </div>
        </div>

        <div
          style={{
            backgroundColor: "var(--surface-input)",
            borderColor: "var(--border-subtle)",
          }}
          className="truncate rounded-lg border px-3 py-1.5 font-mono text-[10px] text-[var(--muted-text)]"
          title={shareCode}
        >
          {shareCode}
        </div>

        <div className="space-y-2">
          <textarea
            rows={2}
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            placeholder="Paste LUAIR1:... share code or theme JSON here..."
            style={{
              backgroundColor: "var(--surface-input)",
              borderColor: "var(--border-subtle)",
              color: "var(--text-color)",
            }}
            className="luair-scroll w-full resize-none rounded-xl border p-2.5 font-mono text-[11px] outline-none focus:border-[var(--accent)]"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => handleImportSubmit()}
                className="flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-[11px] font-bold text-[var(--accent-fg)] transition hover:opacity-90"
              >
                <Upload className="h-3.5 w-3.5" />
                Import & Apply
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,.txt"
                onChange={handleFileLoad}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                style={{
                  backgroundColor: "var(--surface-input)",
                  borderColor: "var(--border-subtle)",
                }}
                className="flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[11px] font-semibold transition hover:border-[var(--accent)]"
              >
                <FileUp className="h-3.5 w-3.5" />
                Load .json File
              </button>
            </div>

            {feedback && (
              <span
                className={`text-[11px] font-semibold ${
                  feedback.kind === "ok" ? "text-emerald-400" : "text-rose-400"
                }`}
              >
                {feedback.msg}
              </span>
            )}
          </div>
        </div>
      </PanelCard>
    </div>
  );
}
