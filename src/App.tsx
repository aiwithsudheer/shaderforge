import { useEffect, useRef, useState } from 'react';
import {
  Activity,
  Camera,
  Code2,
  Eye,
  EyeOff,
  Film,
  Layers,
  Mic,
  MicOff,
  PanelRightClose,
  PanelRightOpen,
  Pause,
  Play,
  RotateCcw,
  Shuffle,
  Sliders,
  Sparkles,
  Terminal,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';
import { PALETTE_PRESETS, SHADER_PRESETS } from './engine/presets';
import { CompileResult, EngineTelemetry, ShaderPreset, ShaderUniforms } from './engine/types';
import { WebGL2ShaderEngine } from './engine/webgl';
import { ExportModal } from './components/ExportModal';
import { HeroPreviewOverlay } from './components/HeroPreviewOverlay';

type StudioTab = 'presets' | 'sculpt' | 'glsl';

function randomHex(): string {
  const hue = Math.floor(Math.random() * 360);
  const sat = 70 + Math.floor(Math.random() * 25);
  const light = 50 + Math.floor(Math.random() * 18);
  const s = sat / 100;
  const l = light / 100;
  const k = (n: number) => (n + hue / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) =>
    Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))))
      .toString(16)
      .padStart(2, '0');
  return `#${f(0)}${f(8)}${f(4)}`;
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<WebGL2ShaderEngine | null>(null);

  const [activePreset, setActivePreset] = useState<ShaderPreset>(SHADER_PRESETS[0]);
  const [uniforms, setUniforms] = useState<ShaderUniforms>(SHADER_PRESETS[0].defaults);
  const [fragmentSource, setFragmentSource] = useState<string>(SHADER_PRESETS[0].fragmentSource);
  const [compileStatus, setCompileStatus] = useState<CompileResult>({
    ok: true,
    error: null,
    errorLine: null,
  });

  const [telemetry, setTelemetry] = useState<EngineTelemetry>({
    fps: 60,
    frameMs: 16.6,
    width: 0,
    height: 0,
    dpr: 1,
    audioLevel: 0,
  });

  const [tab, setTab] = useState<StudioTab>('presets');
  const [panelOpen, setPanelOpen] = useState(true);
  const [paused, setPaused] = useState(false);
  const [heroPreview, setHeroPreview] = useState(true);
  const [audioActive, setAudioActive] = useState(false);
  const [recording, setRecording] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  // Initialize WebGL2 engine once
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let engine: WebGL2ShaderEngine;
    try {
      engine = new WebGL2ShaderEngine(canvas, SHADER_PRESETS[0].defaults, (t) => {
        setTelemetry(t);
      });
    } catch (err) {
      setCompileStatus({
        ok: false,
        error: err instanceof Error ? err.message : 'WebGL2 initialization error',
        errorLine: null,
      });
      return;
    }

    engineRef.current = engine;
    const res = engine.compileFragment(SHADER_PRESETS[0].fragmentSource);
    setCompileStatus(res);
    engine.start();

    const onResize = () => engine.resize();
    window.addEventListener('resize', onResize);

    return () => {
      window.removeEventListener('resize', onResize);
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  // Push uniform updates smoothly
  useEffect(() => {
    engineRef.current?.setUniforms(uniforms);
  }, [uniforms]);

  // Recompile GLSL on source change
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    const res = engine.compileFragment(fragmentSource);
    setCompileStatus(res);
  }, [fragmentSource]);

  const handleSelectPreset = (preset: ShaderPreset) => {
    setActivePreset(preset);
    setUniforms({ ...preset.defaults });
    setFragmentSource(preset.fragmentSource);
  };

  const handleTogglePause = () => {
    const next = !paused;
    setPaused(next);
    engineRef.current?.setPaused(next);
  };

  const handleToggleAudio = async () => {
    const engine = engineRef.current;
    if (!engine) return;
    if (audioActive) {
      engine.disableAudioReactivity();
      setAudioActive(false);
      showToast('Mic reactivity disabled');
    } else {
      const ok = await engine.enableAudioReactivity();
      if (ok) {
        setAudioActive(true);
        showToast('Mic FFT audio reactivity active!');
      } else {
        showToast('Microphone permission denied or unavailable');
      }
    }
  };

  const handleMutate = () => {
    setUniforms((prev) => ({
      ...prev,
      speed: Number((0.45 + Math.random() * 0.95).toFixed(2)),
      scale: Number((0.9 + Math.random() * 1.6).toFixed(2)),
      distortion: Number((0.65 + Math.random() * 1.1).toFixed(2)),
      glow: Number((0.55 + Math.random() * 0.55).toFixed(2)),
      colorA: randomHex(),
      colorB: randomHex(),
      colorC: randomHex(),
    }));
    showToast('Mutated shader physics & palette');
  };

  const handleSnapshot = () => {
    const engine = engineRef.current;
    if (!engine) return;
    const dataUrl = engine.capturePng();
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `shaderforge-${activePreset.id}.png`;
    a.click();
    showToast('Saved high-res PNG frame');
  };

  const handleRecordWebM = async () => {
    const engine = engineRef.current;
    if (!engine || recording) return;
    setRecording(true);
    showToast('Recording 4s 60fps WebM loop...');
    try {
      const blob = await engine.recordWebM(4000);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `shaderforge-${activePreset.id}-loop.webm`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Exported WebM video loop!');
    } catch {
      showToast('WebM recording unsupported in this browser');
    } finally {
      setRecording(false);
    }
  };

  const updateUniform = <K extends keyof ShaderUniforms>(key: K, val: ShaderUniforms[K]) => {
    setUniforms((prev) => ({ ...prev, [key]: val }));
  };

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#06070a] select-none">
      {/* Full-bleed WebGL2 GPU Canvas */}
      <canvas
        ref={canvasRef}
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          engineRef.current?.setPointer(
            (e.clientX - r.left) / Math.max(r.width, 1),
            (e.clientY - r.top) / Math.max(r.height, 1)
          );
        }}
        onPointerDown={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          engineRef.current?.triggerClick(
            (e.clientX - r.left) / Math.max(r.width, 1),
            (e.clientY - r.top) / Math.max(r.height, 1)
          );
        }}
        className="fixed inset-0 h-full w-full cursor-crosshair"
      />

      {/* Optional SaaS Hero Preview Overlay */}
      <HeroPreviewOverlay visible={heroPreview} onExportClick={() => setExportOpen(true)} />

      {/* Floating Top Studio Bar */}
      <header className="fixed top-4 left-4 right-4 z-20 flex items-center justify-between gap-3 pointer-events-none">
        {/* Brand + Live GPU Telemetry */}
        <div className="pointer-events-auto flex items-center gap-3 rounded-2xl border border-white/12 bg-[#0a0c12]/75 backdrop-blur-xl px-3.5 py-2 shadow-2xl">
          <div className="flex items-center gap-2">
            <div className="h-7 w-7 rounded-lg bg-gradient-to-br from-indigo-500 via-cyan-400 to-fuchsia-500 flex items-center justify-center shadow-lg shadow-indigo-500/30">
              <Sparkles className="w-4 h-4 text-white" />
            </div>
            <div>
              <div className="text-xs font-bold tracking-tight text-white leading-none">
                ShaderForge
              </div>
              <div className="text-[10px] text-zinc-400 leading-tight mt-0.5">
                WebGL2 Studio
              </div>
            </div>
          </div>

          <div className="h-5 w-px bg-white/10" />

          <div className="hidden sm:flex items-center gap-2.5 text-[11px] font-mono text-zinc-300">
            <span className="flex items-center gap-1 text-emerald-400">
              <Activity className="w-3 h-3" />
              {telemetry.fps} FPS
            </span>
            <span className="text-zinc-500">|</span>
            <span>{telemetry.frameMs} ms</span>
            <span className="text-zinc-500">|</span>
            <span className="text-zinc-400">
              {telemetry.width}×{telemetry.height}
            </span>
          </div>
        </div>

        {/* Center/Right Quick Controls */}
        <div className="pointer-events-auto flex items-center gap-1.5 rounded-2xl border border-white/12 bg-[#0a0c12]/75 backdrop-blur-xl p-1.5 shadow-2xl">
          <button
            onClick={handleTogglePause}
            title={paused ? 'Resume GPU render loop' : 'Pause render loop'}
            className="p-2 rounded-xl text-zinc-300 hover:text-white hover:bg-white/10 transition"
          >
            {paused ? <Play className="w-4 h-4 text-emerald-400" /> : <Pause className="w-4 h-4" />}
          </button>

          <button
            onClick={handleMutate}
            title="Mutate physics & colors"
            className="p-2 rounded-xl text-zinc-300 hover:text-white hover:bg-white/10 transition"
          >
            <Shuffle className="w-4 h-4" />
          </button>

          <button
            onClick={() => setHeroPreview((v) => !v)}
            title="Toggle Live Landing Page Hero Preview"
            className={`px-2.5 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5 transition ${
              heroPreview
                ? 'bg-white/15 text-white'
                : 'text-zinc-300 hover:text-white hover:bg-white/10'
            }`}
          >
            {heroPreview ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            <span className="hidden md:inline">Hero Preview</span>
          </button>

          <button
            onClick={handleToggleAudio}
            title="Toggle real-time microphone FFT audio reactivity"
            className={`px-2.5 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5 transition ${
              audioActive
                ? 'bg-rose-500/25 text-rose-300 border border-rose-500/40'
                : 'text-zinc-300 hover:text-white hover:bg-white/10'
            }`}
          >
            {audioActive ? <Mic className="w-3.5 h-3.5 animate-pulse" /> : <MicOff className="w-3.5 h-3.5" />}
            <span className="hidden lg:inline">{audioActive ? 'Audio Live' : 'Audio'}</span>
          </button>

          <div className="h-5 w-px bg-white/10 mx-0.5" />

          <button
            onClick={handleSnapshot}
            title="Capture PNG Snapshot"
            className="p-2 rounded-xl text-zinc-300 hover:text-white hover:bg-white/10 transition"
          >
            <Camera className="w-4 h-4" />
          </button>

          <button
            onClick={handleRecordWebM}
            disabled={recording}
            title="Record 4-second 60fps WebM Video Loop"
            className={`px-2.5 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5 transition ${
              recording
                ? 'bg-rose-600 text-white animate-pulse'
                : 'text-zinc-300 hover:text-white hover:bg-white/10'
            }`}
          >
            <Film className="w-3.5 h-3.5" />
            <span className="hidden md:inline">{recording ? 'REC 4s...' : 'WebM'}</span>
          </button>

          <button
            onClick={() => setExportOpen(true)}
            className="px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-indigo-500 hover:bg-indigo-400 text-white flex items-center gap-1.5 shadow-lg shadow-indigo-500/30 transition"
          >
            <Code2 className="w-3.5 h-3.5" />
            Export Code
          </button>

          <button
            onClick={() => setPanelOpen((v) => !v)}
            title="Toggle Studio Inspector"
            className="p-2 rounded-xl text-zinc-300 hover:text-white hover:bg-white/10 transition"
          >
            {panelOpen ? <PanelRightClose className="w-4 h-4" /> : <PanelRightOpen className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Collapsible Right Studio Inspector */}
      {panelOpen && (
        <aside className="fixed top-20 right-4 bottom-4 z-20 w-[340px] max-w-[calc(100vw-2rem)] rounded-2xl border border-white/12 bg-[#0a0c12]/82 backdrop-blur-2xl shadow-2xl flex flex-col overflow-hidden">
          {/* Tabs */}
          <div className="grid grid-cols-3 gap-1 p-1.5 border-b border-white/10 bg-black/30">
            {[
              { id: 'presets', label: 'Shaders', icon: Layers },
              { id: 'sculpt', label: 'Sculpt', icon: Sliders },
              { id: 'glsl', label: 'GLSL', icon: Terminal },
            ].map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                onClick={() => setTab(id as StudioTab)}
                className={`py-2 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 transition ${
                  tab === id
                    ? 'bg-white/14 text-white shadow'
                    : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/5'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
              </button>
            ))}
          </div>

          {/* Tab Body */}
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            {tab === 'presets' && (
              <>
                <div className="space-y-2">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    Procedural WebGL2 Engines
                  </div>
                  <div className="space-y-2">
                    {SHADER_PRESETS.map((preset) => {
                      const active = preset.id === activePreset.id;
                      return (
                        <button
                          key={preset.id}
                          onClick={() => handleSelectPreset(preset)}
                          className={`w-full text-left p-3 rounded-xl border transition ${
                            active
                              ? 'border-indigo-400/60 bg-indigo-500/15 shadow-lg shadow-indigo-500/10'
                              : 'border-white/8 bg-white/[0.03] hover:bg-white/[0.07] hover:border-white/15'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-white">{preset.name}</span>
                            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/10 text-zinc-300">
                              {preset.category}
                            </span>
                          </div>
                          <p className="text-[11px] text-zinc-400 mt-1 leading-snug">
                            {preset.tagline}
                          </p>
                          <div className="flex items-center gap-1.5 mt-2">
                            {[preset.defaults.colorA, preset.defaults.colorB, preset.defaults.colorC].map(
                              (hex, idx) => (
                                <span
                                  key={idx}
                                  className="h-2.5 w-6 rounded-full border border-white/20"
                                  style={{ backgroundColor: hex }}
                                />
                              )
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2 pt-2 border-t border-white/10">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    Curated Palettes
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {PALETTE_PRESETS.map((pal) => (
                      <button
                        key={pal.name}
                        onClick={() =>
                          setUniforms((prev) => ({
                            ...prev,
                            colorA: pal.colorA,
                            colorB: pal.colorB,
                            colorC: pal.colorC,
                            bgColor: pal.bgColor,
                          }))
                        }
                        className="p-2 rounded-xl border border-white/10 bg-white/[0.03] hover:bg-white/[0.08] transition text-left"
                      >
                        <div className="flex gap-1 mb-1.5">
                          {[pal.colorA, pal.colorB, pal.colorC, pal.bgColor].map((c, i) => (
                            <span
                              key={i}
                              className="h-3 flex-1 rounded-sm border border-white/15"
                              style={{ backgroundColor: c }}
                            />
                          ))}
                        </div>
                        <div className="text-[11px] font-medium text-zinc-200">{pal.name}</div>
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            {tab === 'sculpt' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    GPU Uniforms
                  </span>
                  <button
                    onClick={() => setUniforms({ ...activePreset.defaults })}
                    className="text-[11px] text-zinc-400 hover:text-white flex items-center gap-1 transition"
                  >
                    <RotateCcw className="w-3 h-3" /> Reset
                  </button>
                </div>

                {[
                  { key: 'speed', label: 'Motion Speed', min: 0, max: 2.5, step: 0.05 },
                  { key: 'scale', label: 'Spatial Scale', min: 0.4, max: 3.5, step: 0.05 },
                  { key: 'distortion', label: 'Domain Warp', min: 0, max: 2.5, step: 0.05 },
                  { key: 'mouseStrength', label: 'Cursor Gravity', min: 0, max: 2.0, step: 0.05 },
                  { key: 'glow', label: 'Specular Glow', min: 0, max: 1.8, step: 0.05 },
                  { key: 'grain', label: 'Analog Film Grain', min: 0, max: 1.0, step: 0.02 },
                ].map(({ key, label, min, max, step }) => {
                  const val = uniforms[key as keyof ShaderUniforms] as number;
                  return (
                    <div key={key} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-zinc-300">{label}</span>
                        <span className="font-mono text-[11px] text-indigo-300">
                          {val.toFixed(2)}
                        </span>
                      </div>
                      <input
                        type="range"
                        className="w-full studio-slider"
                        min={min}
                        max={max}
                        step={step}
                        value={val}
                        onChange={(e) =>
                          updateUniform(
                            key as keyof ShaderUniforms,
                            parseFloat(e.target.value) as never
                          )
                        }
                      />
                    </div>
                  );
                })}

                <div className="pt-3 border-t border-white/10 space-y-2.5">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                    Chromatic Channels
                  </span>
                  <div className="grid grid-cols-2 gap-2.5">
                    {(
                      [
                        ['colorA', 'Primary A'],
                        ['colorB', 'Secondary B'],
                        ['colorC', 'Accent C'],
                        ['bgColor', 'Deep Void'],
                      ] as const
                    ).map(([k, label]) => (
                      <label
                        key={k}
                        className="flex items-center gap-2.5 p-2 rounded-xl border border-white/10 bg-white/[0.03] cursor-pointer hover:border-white/25 transition"
                      >
                        <input
                          type="color"
                          value={uniforms[k]}
                          onChange={(e) => updateUniform(k, e.target.value)}
                          className="h-6 w-6 rounded cursor-pointer bg-transparent border-0"
                        />
                        <div className="min-w-0">
                          <div className="text-[11px] text-zinc-300">{label}</div>
                          <div className="text-[10px] font-mono text-zinc-500 uppercase">
                            {uniforms[k]}
                          </div>
                        </div>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {tab === 'glsl' && (
              <div className="flex flex-col h-full gap-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs">
                    {compileStatus.ok ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                        <span className="text-emerald-300 font-medium">Compiled (GLSL ES 3.00)</span>
                      </>
                    ) : (
                      <>
                        <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
                        <span className="text-rose-300 font-medium">
                          Error{compileStatus.errorLine ? ` (line ${compileStatus.errorLine})` : ''}
                        </span>
                      </>
                    )}
                  </div>
                  <button
                    onClick={() => setFragmentSource(activePreset.fragmentSource)}
                    className="text-[11px] text-zinc-400 hover:text-white flex items-center gap-1"
                  >
                    <RotateCcw className="w-3 h-3" /> Restore
                  </button>
                </div>

                {!compileStatus.ok && compileStatus.error && (
                  <div className="p-2.5 rounded-xl border border-rose-500/40 bg-rose-500/15 text-[11px] font-mono text-rose-200 whitespace-pre-wrap break-all">
                    {compileStatus.error}
                  </div>
                )}

                <textarea
                  value={fragmentSource}
                  onChange={(e) => setFragmentSource(e.target.value)}
                  spellCheck={false}
                  className="flex-1 min-h-[380px] w-full rounded-xl border border-white/12 bg-black/70 p-3 font-mono text-[11px] leading-relaxed text-zinc-200 focus:outline-none focus:border-indigo-400/70 resize-none"
                />
              </div>
            )}
          </div>
        </aside>
      )}

      {/* Subtle Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full border border-white/15 bg-[#0a0c12]/90 backdrop-blur-xl text-xs font-medium text-white shadow-2xl">
          {toast}
        </div>
      )}

      {/* Production Code Exporter Modal */}
      <ExportModal
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        presetName={activePreset.name}
        fragmentSource={fragmentSource}
        uniforms={uniforms}
      />
    </div>
  );
}
