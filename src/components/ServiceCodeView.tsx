import { useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import { SERVICE_FILES } from './presets';

export function ServiceCodeView() {
  const [selectedPath, setSelectedPath] = useState<string>(SERVICE_FILES[0].path);
  const [copied, setCopied] = useState(false);

  const activeFile = SERVICE_FILES.find((f) => f.path === selectedPath) ?? SERVICE_FILES[0];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Ignore clipboard unavailability.
    }
  };

  const handleDownload = () => {
    const blob = new Blob([activeFile.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = activeFile.path.split('/').pop() ?? 'file.txt';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Architecture & Licensing notes */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <h3 className="text-sm font-semibold text-slate-900">Ephemeris Files (.se1) Placement</h3>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
            Drop <span className="font-mono text-slate-800">sepl_18.se1</span> and{' '}
            <span className="font-mono text-slate-800">semo_18.se1</span> (plus optional{' '}
            <span className="font-mono text-slate-800">seas_18.se1</span>) into{' '}
            <span className="font-mono text-slate-800">./ephe</span> or set{' '}
            <span className="font-mono text-slate-800">SWE_EPHE_PATH</span>. The service switches to{' '}
            <span className="font-mono text-emerald-800">swieph</span> automatically and falls back cleanly to{' '}
            <span className="font-mono text-slate-800">moseph</span> when absent.
          </p>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <h3 className="text-sm font-semibold text-slate-900">AGPL-3.0 vs Commercial Licensing</h3>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
            <span className="font-mono text-slate-800">pyswisseph</span> and Swiss Ephemeris are dual-licensed:
            free under <strong>AGPL-3.0</strong> when complete source is disclosed, or via a paid{' '}
            <strong>Astrodienst Professional License</strong> for closed-source commercial APIs and SaaS deployments.
          </p>
        </div>
      </div>

      {/* File explorer */}
      <section className="flex flex-col overflow-hidden rounded-lg border border-slate-200 bg-white lg:flex-row">
        <nav
          aria-label="Python microservice files"
          className="flex shrink-0 flex-row gap-1 overflow-x-auto border-b border-slate-200 bg-slate-50 p-3 lg:w-[270px] lg:flex-col lg:border-r lg:border-b-0"
        >
          {SERVICE_FILES.map((file) => {
            const active = file.path === activeFile.path;
            return (
              <button
                key={file.path}
                type="button"
                onClick={() => {
                  setSelectedPath(file.path);
                  setCopied(false);
                }}
                className={`flex flex-col items-start rounded-md px-2.5 py-1.5 text-left transition-colors whitespace-nowrap shrink-0 lg:whitespace-normal ${
                  active
                    ? 'bg-white text-blue-900 ring-1 ring-slate-200'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <span className="font-mono text-xs font-medium">{file.path}</span>
                <span className="hidden text-[10.5px] leading-snug text-slate-500 lg:block">
                  {file.role}
                </span>
              </button>
            );
          })}
        </nav>

        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
            <div className="min-w-0">
              <h3 className="truncate font-mono text-xs font-semibold text-slate-900">
                {activeFile.path}
              </h3>
              <p className="text-[11px] text-slate-500">{activeFile.role}</p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-700" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Download
              </button>
            </div>
          </div>

          <pre className="max-h-[580px] overflow-auto bg-[#0f172a] p-4 font-mono text-[11.5px] leading-relaxed text-slate-100">
            {activeFile.content}
          </pre>
        </div>
      </section>
    </div>
  );
}
