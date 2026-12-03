import React, { useState } from 'react';
import {
  X,
  BookOpen,
  Volume2,
  Sparkles,
  CheckCircle2,
  Copy,
  Check,
  Download,
  FileCode2,
  Clock,
  Users,
  Mic,
  Bot,
  Globe,
} from 'lucide-react';
import { AI_SKILL_MARKDOWN } from '../data/aiSkillMarkdown';
import { AGENTS_MD_CONTENT, LLMS_TXT_CONTENT } from '../data/agentGuide';
import { downloadFile } from '../utils/exportUtils';
import { LanguageMode } from '../types';

interface LaoPhoneticsGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentLanguage?: LanguageMode;
}

export const LaoPhoneticsGuideModal: React.FC<LaoPhoneticsGuideModalProps> = ({
  isOpen,
  onClose,
  currentLanguage = 'thai',
}) => {
  const [activeTab, setActiveTab] = useState<'agents' | 'skill' | 'solo3min' | 'dialogue'>('agents');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  if (!isOpen) return null;

  const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';

  const copyText = async (key: string, content: string) => {
    try {
      await navigator.clipboard.writeText(content);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = content;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2200);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      <div className="bg-[#0f1420] border border-[#1e273b] rounded-2xl max-w-3xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#1b2336] bg-[#0b0f17]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-500/15 text-amber-400 flex items-center justify-center border border-amber-500/30">
              <BookOpen className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-semibold text-slate-100 text-sm sm:text-base">
                {currentLanguage === 'lao'
                  ? 'ຄູ່ມື AI Agents ທຸກຕົວ & ການຜະລິດສຽງ'
                  : currentLanguage === 'english'
                  ? 'Universal AI Agent Guide & Production Manual'
                  : 'คู่มือสำหรับ AI Agent ทุกตัว & สูตรผลิตเสียงมืออาชีพ'}
              </h3>
              <p className="text-[11px] text-slate-400">
                {currentLanguage === 'lao'
                  ? 'ຮອງຮັບ Claude, ChatGPT, Gemini, Cursor, Codex & MCP • ຕັດຂໍ້ຄວາມຍາວປອດໄພອັດຕະໂນມັດ'
                  : currentLanguage === 'english'
                  ? 'Works with Claude, ChatGPT, Gemini, Cursor, Codex & MCP • Auto safe-chunking for Google AI'
                  : 'รองรับ Claude, ChatGPT, Gemini, Cursor, Codex และ MCP พร้อมระบบตัดคำยาวปลอดภัยสำหรับ Google AI'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close guide"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#182133] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="px-5 py-2.5 border-b border-[#1b2336] bg-[#0d121c] flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setActiveTab('agents')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              activeTab === 'agents'
                ? 'bg-amber-500 text-slate-950 font-semibold'
                : 'bg-[#141b29] text-slate-300 hover:bg-[#1b2436] border border-[#222d44]'
            }`}
          >
            <Bot className="w-3.5 h-3.5" />
            <span>All AI Agents (AGENTS.md / llms.txt)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('skill')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              activeTab === 'skill'
                ? 'bg-amber-500 text-slate-950 font-semibold'
                : 'bg-[#141b29] text-slate-300 hover:bg-[#1b2436] border border-[#222d44]'
            }`}
          >
            <FileCode2 className="w-3.5 h-3.5" />
            <span>Claude SKILL.md</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('solo3min')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              activeTab === 'solo3min'
                ? 'bg-amber-500 text-slate-950 font-semibold'
                : 'bg-[#141b29] text-slate-300 hover:bg-[#1b2436] border border-[#222d44]'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>Long Script (3–10 min)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('dialogue')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              activeTab === 'dialogue'
                ? 'bg-amber-500 text-slate-950 font-semibold'
                : 'bg-[#141b29] text-slate-300 hover:bg-[#1b2436] border border-[#222d44]'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Dialogue & Tones</span>
          </button>
        </div>

        {/* Body Content */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1 text-xs text-slate-300">
          {activeTab === 'agents' && (
            <div className="space-y-4">
              {/* Live Machine-Readable Discovery URLs */}
              <div className="p-3.5 rounded-xl bg-[#141b29] border border-[#232f48] space-y-2.5">
                <div className="font-semibold text-slate-100 flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5 text-amber-400" />
                  <span>Live AI Agent Discovery Endpoints (Point any AI Agent here)</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {[
                    {
                      key: 'llms-url',
                      label: 'Plain-Text Manual (llms.txt)',
                      url: `${origin}/llms.txt`,
                    },
                    {
                      key: 'json-url',
                      label: 'Structured Tool Spec (JSON)',
                      url: `${origin}/api/agent-guide`,
                    },
                  ].map((item) => (
                    <div
                      key={item.key}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#0b0f17] border border-[#1d263b]"
                    >
                      <div className="min-w-0">
                        <div className="text-[11px] text-slate-400">{item.label}</div>
                        <code className="text-[11px] font-mono text-amber-300 block truncate">
                          {item.url}
                        </code>
                      </div>
                      <button
                        type="button"
                        onClick={() => copyText(item.key, item.url)}
                        className="px-2 py-1 rounded bg-[#182235] hover:bg-[#22304b] text-slate-200 text-[11px] shrink-0 transition-colors"
                      >
                        {copiedKey === item.key ? 'Copied' : 'Copy URL'}
                      </button>
                    </div>
                  ))}
                </div>

                {/* One-click Copy / Download buttons */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => copyText('agents-md', AGENTS_MD_CONTENT)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1d283d] hover:bg-[#25334e] text-slate-100 border border-[#2e3e5e] font-medium transition-colors"
                  >
                    {copiedKey === 'agents-md' ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5 text-amber-400" />
                    )}
                    <span>{copiedKey === 'agents-md' ? 'Copied AGENTS.md' : 'Copy AGENTS.md'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => downloadFile(AGENTS_MD_CONTENT, 'AGENTS.md', 'text/markdown')}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download AGENTS.md</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => downloadFile(LLMS_TXT_CONTENT, 'llms.txt', 'text/plain')}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1d283d] hover:bg-[#25334e] text-slate-100 border border-[#2e3e5e] font-medium transition-colors"
                  >
                    <Download className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Download llms.txt</span>
                  </button>
                </div>
              </div>

              <pre className="p-3.5 rounded-xl bg-[#090d14] border border-[#1b2336] text-[11px] font-mono text-slate-300 overflow-x-auto whitespace-pre-wrap leading-relaxed max-h-[44vh] overflow-y-auto">
                {AGENTS_MD_CONTENT}
              </pre>
            </div>
          )}

          {activeTab === 'skill' && (
            <div className="space-y-3">
              <div className="p-3 rounded-xl bg-[#141b29] border border-[#232f48] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="font-semibold text-slate-100 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                    <span>Claude Code & Claude Projects Skill (SKILL.md)</span>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Place <code className="text-amber-300 font-mono">SKILL.md</code> in{' '}
                    <code className="text-amber-300 font-mono">.claude/skills/laovoice-studio-pro/SKILL.md</code> or upload it to Claude Projects.
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => copyText('skill-md', AI_SKILL_MARKDOWN)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1d283d] hover:bg-[#25334e] text-slate-100 border border-[#2e3e5e] font-medium transition-colors"
                  >
                    {copiedKey === 'skill-md' ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span className="text-emerald-300">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-amber-400" />
                        <span>Copy Skill</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => downloadFile(AI_SKILL_MARKDOWN, 'SKILL.md', 'text/markdown')}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download SKILL.md</span>
                  </button>
                </div>
              </div>

              <pre className="p-3.5 rounded-xl bg-[#090d14] border border-[#1b2336] text-[11px] font-mono text-slate-300 overflow-x-auto whitespace-pre-wrap leading-relaxed max-h-[48vh] overflow-y-auto">
                {AI_SKILL_MARKDOWN}
              </pre>
            </div>
          )}

          {activeTab === 'solo3min' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  <span>1. Automatic Google AI Safe-Chunk Limits (Built-In)</span>
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="p-3 rounded-xl bg-[#0b0f17] border border-[#1d263b] space-y-1">
                    <div className="font-semibold text-slate-100">🇹🇭 ภาษาไทย / อีสาน</div>
                    <div className="font-mono tabular-nums text-amber-300 text-xs">≤ 240 chars / chunk</div>
                    <div className="text-[11px] text-slate-400">3 min ≈ 1,500–1,900 chars · Auto-cut into 8–10 safe chunks</div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#0b0f17] border border-[#1d263b] space-y-1">
                    <div className="font-semibold text-slate-100">🇱🇦 ພາສາລາວ</div>
                    <div className="font-mono tabular-nums text-amber-300 text-xs">≤ 240 chars / chunk</div>
                    <div className="text-[11px] text-slate-400">3 min ≈ 1,400–1,800 chars · Word-safe cutting via Intl.Segmenter</div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#0b0f17] border border-[#1d263b] space-y-1">
                    <div className="font-semibold text-slate-100">🇺🇸 English</div>
                    <div className="font-mono tabular-nums text-amber-300 text-xs">≤ 380 chars / chunk</div>
                    <div className="text-[11px] text-slate-400">3 min ≈ 450–520 words · Natural 180ms breath gaps</div>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>2. Fast 3-Step Workflow for Long Scripts (3–10+ Minutes)</span>
                </h4>
                <div className="p-3.5 rounded-xl bg-[#0b0f17] border border-[#1d263b] space-y-2 leading-relaxed">
                  <p>
                    <strong className="text-amber-300">Step 1 — Pick Language & Voice:</strong> Choose Lao, Thai/Isan, or English and pick any built-in or saved <code className="text-amber-300">★ Cloned Voice</code>.
                  </p>
                  <p>
                    <strong className="text-amber-300">Step 2 — Paste Full Long Script:</strong> Paste your entire 3-minute (or longer) script into <strong>Script Studio</strong>. Check the live <strong>Preview Cuts</strong> drawer to inspect exact Google AI safe chunks.
                  </p>
                  <p>
                    <strong className="text-amber-300">Step 3 — Generate or Send to Timeline:</strong> Click <strong>Generate Speech</strong> to auto-stitch one seamless 24kHz WAV + SRT file, or click <strong>Open in Timeline</strong> to change emotion/voice per chunk.
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'dialogue' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5" />
                  <span>1. Multi-Speaker Male, Female & Cloned Voice Dialogues</span>
                </h4>
                <div className="p-3.5 rounded-xl bg-[#0b0f17] border border-[#1d263b] space-y-2 leading-relaxed">
                  <p>
                    • Open <strong>Dialogue</strong> tab to mix adult male, adult female, child, elderly, and your saved <strong>Cloned Voices</strong> line by line.
                  </p>
                  <p>
                    • <strong className="text-emerald-300">Sequential Mode:</strong> Natural 180ms turn gap between speakers (100% volume).
                  </p>
                  <p>
                    • <strong className="text-rose-300">Overlap Mode:</strong> 120ms human reaction offset for interjections or laughter (set 70–85% volume).
                  </p>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-[#141b29] border border-[#232f48] flex items-start gap-2.5">
                <Mic className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div className="text-[11px] text-slate-300 leading-relaxed">
                  <strong className="text-slate-100">Pro Tip:</strong> Clone your own voice once in the <strong>Voice Clone</strong> tab (saved permanently on disk), then select it inside Script Studio, Timeline, or Dialogue Studio.
                </div>
              </div>

              <div className="space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>2. Lao & Thai Tones / Natural Particles</span>
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px]">
                  <div className="p-2.5 rounded-xl bg-[#0b0f17] border border-[#1d263b]">
                    <div className="font-semibold text-white">Mid / Low / Falling</div>
                    <div className="text-slate-400">ໄປ, ມາ, ໄຂ່, ບ້ານ, ນໍ້າ</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#0b0f17] border border-[#1d263b]">
                    <div className="font-semibold text-white">High / Rising</div>
                    <div className="text-slate-400">ໂຕະ, ສາວ, ຫົວ, ຂາວ</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#0b0f17] border border-[#1d263b]">
                    <div className="font-semibold text-white">Particles</div>
                    <div className="text-slate-400">ເດີ້, ນໍ, ໂດຍ, ເຈົ້າ, เด้อครับ, นะคะ</div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-[#1b2336] bg-[#0b0f17] flex items-center justify-between">
          <span className="text-[11px] text-slate-500 font-mono">
            AGENTS.md · /llms.txt · /api/agent-guide
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
