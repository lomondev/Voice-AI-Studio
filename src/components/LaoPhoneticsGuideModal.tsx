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
} from 'lucide-react';
import { AI_SKILL_MARKDOWN } from '../data/aiSkillMarkdown';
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
  const [activeTab, setActiveTab] = useState<'skill' | 'solo3min' | 'dialogue'>('skill');
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const handleCopySkill = async () => {
    try {
      await navigator.clipboard.writeText(AI_SKILL_MARKDOWN);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback copy via textarea
      const textarea = document.createElement('textarea');
      textarea.value = AI_SKILL_MARKDOWN;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  const handleDownloadSkill = () => {
    downloadFile(AI_SKILL_MARKDOWN, 'SKILL.md', 'text/markdown');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn">
      <div className="bg-[#0f1420] border border-[#1e273b] rounded-2xl max-w-3xl w-full max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#1b2336] bg-[#0b0f17]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-500/15 text-amber-400 flex items-center justify-center border border-amber-500/30">
              <BookOpen className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-semibold text-slate-100 text-sm sm:text-base flex items-center gap-2">
                <span>
                  {currentLanguage === 'lao'
                    ? 'AI Skill & ຄູ່ມືຜະລິດສຽງມືອາຊີບ'
                    : currentLanguage === 'english'
                    ? 'AI Skill & Pro Production Guide'
                    : 'AI Skill & คู่มือการใช้งานระดับมืออาชีพ'}
                </span>
                <span className="text-[10px] font-mono text-amber-400 bg-amber-500/10 px-1.5 py-0.5 rounded border border-amber-500/20">
                  SKILL.md
                </span>
              </h3>
              <p className="text-[11px] text-slate-400">
                {currentLanguage === 'lao'
                  ? 'ຄູ່ມືສຳລັບ AI Agent & ຜູ້ສ້າງບົດເວົ້າດ່ຽວ 3 ນາທີ ແລະ ບົດສົນທະນາຊາຍ-ຍິງ'
                  : currentLanguage === 'english'
                  ? 'Skill spec for Claude/AI Agents, 3-minute solo narration, and male/female dialogues'
                  : 'สกิลสำหรับ Claude / AI Agent และสูตรทำบทพูดเดี่ยว 3 นาที + บทสนทนาชาย-หญิงเป็นท่อนๆ'}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#182133] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="px-5 py-2.5 border-b border-[#1b2336] bg-[#0d121c] flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setActiveTab('skill')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              activeTab === 'skill'
                ? 'bg-amber-500 text-slate-950 font-bold'
                : 'bg-[#141b29] text-slate-300 hover:bg-[#1b2436] border border-[#222d44]'
            }`}
          >
            <FileCode2 className="w-3.5 h-3.5" />
            <span>AI Skill (SKILL.md)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('solo3min')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              activeTab === 'solo3min'
                ? 'bg-amber-500 text-slate-950 font-bold'
                : 'bg-[#141b29] text-slate-300 hover:bg-[#1b2436] border border-[#222d44]'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>สูตรบทพูดเดี่ยว 3 นาที</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('dialogue')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              activeTab === 'dialogue'
                ? 'bg-amber-500 text-slate-950 font-bold'
                : 'bg-[#141b29] text-slate-300 hover:bg-[#1b2436] border border-[#222d44]'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>บทสนทนาชาย-หญิง & สัทศาสตร์</span>
          </button>
        </div>

        {/* Body Content */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1 text-xs text-slate-300">
          {activeTab === 'skill' && (
            <div className="space-y-3">
              <div className="p-3 rounded-xl bg-[#141b29] border border-[#232f48] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="font-semibold text-slate-100 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                    <span>วิธีนำ AI Skill นี้ไปใช้งานกับ Claude / AI Assistant</span>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    คัดลอกหรือดาวน์โหลดไฟล์ <code className="text-amber-300 font-mono">SKILL.md</code> ด้านล่างไปวางใน Claude Project,{' '}
                    <code className="text-amber-300 font-mono">.claude/skills/laovoice-studio-pro/SKILL.md</code> หรือแนบให้ AI
                    เพื่อให้เข้าใจการเขียนสคริปต์ 3 นาที, การจัดบทสนทนาชาย-หญิง และ API ของสตูดิโอนี้ได้ทันที
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleCopySkill}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1d283d] hover:bg-[#25334e] text-slate-100 border border-[#2e3e5e] font-medium transition-colors"
                  >
                    {copied ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span className="text-emerald-300">คัดลอกแล้ว</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-amber-400" />
                        <span>คัดลอก Skill</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleDownloadSkill}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>ดาวน์โหลด SKILL.md</span>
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
              {/* Target Length Formula */}
              <div className="space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  <span>1. สูตรคำนวณความยาวสคริปต์สำหรับบทพูดเดี่ยว ~3 นาที (180 วินาที)</span>
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="p-3 rounded-xl bg-[#0b0f17] border border-[#1d263b] space-y-1">
                    <div className="font-semibold text-slate-100">🇹🇭 ภาษาไทย / อีสาน</div>
                    <div className="font-mono text-amber-300 text-xs">570 – 630 พยางค์</div>
                    <div className="text-[11px] text-slate-400">~1,500–1,900 ตัวอักษร • แบ่ง 20–26 ท่อน (7–9 วินาที/ท่อน)</div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#0b0f17] border border-[#1d263b] space-y-1">
                    <div className="font-semibold text-slate-100">🇱🇦 ພາສາລາວ</div>
                    <div className="font-mono text-amber-300 text-xs">540 – 610 ພະຍາງ</div>
                    <div className="text-[11px] text-slate-400">~1,400–1,800 ຕົວອັກສອນ • ແບ່ງ 20–26 ທ່ອນ (7–9 ວິນາທີ/ທ່ອນ)</div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#0b0f17] border border-[#1d263b] space-y-1">
                    <div className="font-semibold text-slate-100">🇺🇸 English</div>
                    <div className="font-mono text-amber-300 text-xs">450 – 520 Words</div>
                    <div className="text-[11px] text-slate-400">~2.5–3.0 words/sec • Split into 20–26 cues (7–9s/cue)</div>
                  </div>
                </div>
              </div>

              {/* Step-by-Step Pro Workflow */}
              <div className="space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>2. ขั้นตอนทำสคริปต์ยาว 3 นาทีแบบมืออาชีพ (ห้ามวางรวดเดียวในโหมดบทพูดเดี่ยว)</span>
                </h4>
                <div className="p-3.5 rounded-xl bg-[#0b0f17] border border-[#1d263b] space-y-2 leading-relaxed">
                  <p>
                    <strong className="text-amber-300">ขั้นที่ 1 — เลือกเสียงพากย์หรือเสียงโคลนของคุณ:</strong> ไปที่แท็บ{' '}
                    <span className="text-slate-100 font-medium">ไทม์ไลน์ตามวินาที (Timeline Cues)</span> แล้วเลือกผู้เล่าเรื่อง หรือเลือกเสียงโคลนส่วนตัวของคุณจากตัวกรอง <code className="text-amber-300">★ เสียงโคลน</code>
                  </p>
                  <p>
                    <strong className="text-amber-300">ขั้นที่ 2 — ใช้เครื่องมือ "กรอง & แบ่งท่อนข้อความ" (Filter & Split):</strong> วางสคริปต์ 3 นาทีทั้งหมดลงไป เลือกโหมด{' '}
                    <code className="text-amber-300">medium (7–10 วินาที/ท่อน)</code> ระบบจะแปลงคำย่อ/คำภาษาอังกฤษเป็นคำอ่าน ตัด Emoji/ลิงก์ออก และแบ่งเป็น 20–26 ท่อนพร้อมเวลาเริ่มต้น-สิ้นสุดให้อัตโนมัติ
                  </p>
                  <p>
                    <strong className="text-amber-300">ขั้นที่ 3 — คุมอารมณ์ 4 ช่วง (Emotional Arc):</strong> ช่วงเปิด 0–20 วิ ใช้ <code className="text-slate-200">cheerful</code> • ช่วงเล่าเรื่อง 20–105 วิ ใช้ <code className="text-slate-200">storyteller / natural</code> • ช่วงไคลแม็กซ์ 105–155 วิ ใช้ <code className="text-slate-200">excited / formal</code> • ช่วงปิด 155–180 วิ ใช้ <code className="text-slate-200">friendly</code>
                  </p>
                  <p>
                    <strong className="text-amber-300">ขั้นที่ 4 — มิกซ์ Master WAV + ส่งออกซับไตเติล:</strong> กด{' '}
                    <span className="text-slate-100 font-medium">สังเคราะห์ Master WAV</span> ระบบจะต่อเสียงทุกท่อนพร้อมช่องพักหายใจ 0.18 วินาที และ S-Curve Fade ที่ไร้เสียงรบกวน ดาวน์โหลดได้ทั้งไฟล์ <code className="text-emerald-300">WAV 24kHz</code> และ <code className="text-emerald-300">SRT / VTT</code>
                  </p>
                </div>
              </div>

              {/* Hygiene rules */}
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 text-amber-200 text-[11px] space-y-1">
                <div className="font-bold">กฎเหล็กเพื่อเสียงใส 100% ไม่มีเสียงแทรก:</div>
                <div>• ห้ามพิมพ์แท็กคำสั่งอย่าง <code className="font-mono">&lt;breath&gt;</code> หรือ <code className="font-mono">[pause]</code> ลงในช่องบทพูด ให้ใช้เครื่องหมายจุลภาค (<code className="font-mono">,</code>) หรือเว้นเป็นท่อนใหม่แทน</div>
              </div>
            </div>
          )}

          {activeTab === 'dialogue' && (
            <div className="space-y-4">
              {/* Dialogue Studio Guide */}
              <div className="space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5" />
                  <span>1. การสร้างบทสนทนา ชาย-หญิง และหลายวัยเป็นท่อนๆ (Dialogue Studio)</span>
                </h4>
                <div className="p-3.5 rounded-xl bg-[#0b0f17] border border-[#1d263b] space-y-2 leading-relaxed">
                  <p>
                    • เปิดแท็บ <strong className="text-slate-100">บทสนทนาหลายวัย (Dialogue Studio)</strong> แล้วกดปุ่มเพิ่มตัวละครที่ด้านบน (เช่น{' '}
                    <code className="text-amber-300">ชายไทยกลาง (นนท์)</code> + <code className="text-amber-300">หญิงไทยกลาง (ฟ้า)</code>, หรือ{' '}
                    <code className="text-amber-300">หนุ่มอีสาน (ท้าวคำ)</code> + <code className="text-amber-300">สาวอีสาน (ดอกคูณ)</code> หรือเลือกใช้ <code className="text-amber-300">เสียงโคลน</code> ร่วมด้วยได้)
                  </p>
                  <p>
                    • <strong className="text-emerald-300">โหมดพูดสลับคิว (Sequential):</strong> ค่าเริ่มต้น ระบบจะเว้นจังหวะสลับไมค์ระหว่างผู้ชายและผู้หญิงให้เนียน 0.18 วินาทีโดยอัตโนมัติ (ตั้งความดัง 100%)
                  </p>
                  <p>
                    • <strong className="text-rose-300">โหมดพูดแทรก/ตอบรับพร้อมกัน (Overlap):</strong> เลือกโหมด <code className="font-mono">overlap</code> สำหรับท่อนที่อีกคนอุทาน หัวเราะ หรือพูดแทรก (เช่น <em>"จริงเลยครับ!"</em>) โดยระบบจะเหลื่อมเวลาเริ่มพูด 0.12 วินาที แนะนำให้ลดความดังท่อนแทรกเหลือ <code className="font-mono">70–85%</code> เพื่อไม่ให้กลบเสียงหลัก
                  </p>
                </div>
              </div>

              {/* Voice Cloning quick note */}
              <div className="p-3 rounded-xl bg-[#141b29] border border-[#232f48] flex items-start gap-2.5">
                <Mic className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div className="text-[11px] text-slate-300 leading-relaxed">
                  <strong className="text-slate-100">เคล็ดลับระดับโปร:</strong> คุณสามารถโคลนเสียงตัวเองในแท็บ <strong>โคลนเสียง</strong> (บันทึกถาวรในระบบ) แล้วนำมาใส่เป็นตัวละครคู่กับเสียง AI หญิงหรือชาย เพื่อทำรายการพอดแคสต์หรือคลิปเล่าเรื่องสองคนได้ทันที
                </div>
              </div>

              {/* Lao/Thai Tones Reference */}
              <div className="space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>2. ລະບົບສຽງວັນນະຍຸດ & ຄຳລົງທ້າຍພາສາລາວ-ອີສານ (Tones & Particles)</span>
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px]">
                  <div className="p-2.5 rounded-xl bg-[#0b0f17] border border-[#1d263b]">
                    <div className="font-semibold text-white">ສຽງສາມັນ / เอก / โท</div>
                    <div className="text-slate-400">ໄປ, ມາ, ໄຂ່, ບ້ານ, ນໍ້າ</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#0b0f17] border border-[#1d263b]">
                    <div className="font-semibold text-white">ສຽງຕີ / จัตวา</div>
                    <div className="text-slate-400">ໂຕະ, ສາວ, ຫົວ, ຂາວ</div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#0b0f17] border border-[#1d263b]">
                    <div className="font-semibold text-white">ຄຳລົງທ້າຍ (Particles)</div>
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
            .claude/skills/laovoice-studio-pro/SKILL.md
          </span>
          <button
            onClick={onClose}
            className="px-5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition-colors"
          >
            ປິດໜ້າຕ່າງ (Close)
          </button>
        </div>
      </div>
    </div>
  );
};
