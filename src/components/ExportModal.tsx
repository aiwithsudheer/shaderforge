import React, { useMemo, useState } from 'react';
import { Check, Code2, Copy, Download, FileCode, X } from 'lucide-react';
import { estimateByteSizes, generateReactComponent, generateVanillaHtml } from '../engine/exporter';
import { ShaderUniforms } from '../engine/types';

interface ExportModalProps {
  open: boolean;
  onClose: () => void;
  presetName: string;
  fragmentSource: string;
  uniforms: ShaderUniforms;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  open,
  onClose,
  presetName,
  fragmentSource,
  uniforms,
}) => {
  const [format, setFormat] = useState<'react' | 'html'>('react');
  const [copied, setCopied] = useState(false);

  const code = useMemo(() => {
    return format === 'react'
      ? generateReactComponent(presetName, fragmentSource, uniforms)
      : generateVanillaHtml(presetName, fragmentSource, uniforms);
  }, [format, presetName, fragmentSource, uniforms]);

  const sizes = useMemo(() => estimateByteSizes(code), [code]);

  if (!open) return null;

  const handleCopy = async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownload = () => {
    const slug = presetName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const filename = format === 'react' ? `${slug}-background.tsx` : `${slug}-shader.html`;
    const blob = new Blob([code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4">
      <div className="w-full max-w-4xl rounded-2xl border border-white/15 bg-[#0a0c12]/95 shadow-2xl overflow-hidden flex flex-col max-h-[88vh]">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div>
            <h2 className="text-base font-semibold text-white flex items-center gap-2">
              <Code2 className="w-4 h-4 text-indigo-400" />
              Zero-Dependency Production Export — {presetName}
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Compiles to pure WebGL2 with zero external libraries (no Three.js, no runtime bloat).
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 border-b border-white/10 bg-white/[0.02]">
          <div className="flex items-center gap-1.5 p-1 rounded-xl bg-black/50 border border-white/10">
            <button
              onClick={() => setFormat('react')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition ${
                format === 'react'
                  ? 'bg-indigo-500 text-white shadow'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <FileCode className="w-3.5 h-3.5" />
              React / TSX Component
            </button>
            <button
              onClick={() => setFormat('html')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition ${
                format === 'html'
                  ? 'bg-indigo-500 text-white shadow'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Code2 className="w-3.5 h-3.5" />
              Standalone HTML / JS
            </button>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 text-xs font-mono">
              <span className="px-2 py-1 rounded-md bg-emerald-500/15 text-emerald-300 border border-emerald-500/25">
                ~{(sizes.estGzipBytes / 1024).toFixed(2)} KB gzipped
              </span>
              <span className="text-zinc-400">
                {(sizes.rawBytes / 1024).toFixed(2)} KB raw
              </span>
            </div>

            <button
              onClick={handleCopy}
              className="px-3 py-1.5 rounded-lg text-xs font-medium bg-white/10 hover:bg-white/15 text-white flex items-center gap-1.5 transition"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied!' : 'Copy'}
            </button>

            <button
              onClick={handleDownload}
              className="px-3.5 py-1.5 rounded-lg text-xs font-medium bg-indigo-500 hover:bg-indigo-400 text-white flex items-center gap-1.5 transition shadow-lg shadow-indigo-500/25"
            >
              <Download className="w-3.5 h-3.5" />
              Download File
            </button>
          </div>
        </div>

        <pre className="flex-1 overflow-auto p-5 text-[12px] leading-relaxed font-mono text-zinc-200 bg-[#05060a]">
          <code>{code}</code>
        </pre>
      </div>
    </div>
  );
};
