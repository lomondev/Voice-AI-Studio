import React, { useState, useRef } from 'react';
import {
  Users,
  Plus,
  Trash2,
  Volume2,
  Download,
  RefreshCw,
  MessageSquare,
  Sparkles,
  Layers,
  Play,
  Square,
  ExternalLink,
} from 'lucide-react';
import { DialogueLine, VoicePersona, LanguageMode } from '../types';
import { ALL_VOICE_PERSONAS } from '../data/voices';
import { downloadBase64Wav } from '../utils/exportUtils';

interface DialogueStudioProps {
  currentLanguage?: LanguageMode;
  customVoices?: VoicePersona[];
}

const MULTI_VOICE_TEMPLATES_BY_LANG: Record<
  LanguageMode,
  Array<{ id: string; label: string; lines: DialogueLine[] }>
> = {
  lao: [
    {
      id: 'family-4gen',
      label: 'ຄອບຄົວລາວ 4 ໄວ (ຜູ້ເຖົ້າ + ຊາຍຍິງ + ເດັກນ້ອຍ)',
      lines: [
        {
          id: 'd-1',
          speaker: 'ນ້ອງ ນ້ອຍ (8 ປີ)',
          personaId: 'nong_noy',
          text: 'ພໍ່ຕູ້ເຈົ້າຂາ! ມື້ນີ້ເລົ່ານິທານພື້ນບ້ານລາວ ໃຫ້ຫຼານຟັງແດ່ເດີ້!',
          emotion: 'excited',
          mixMode: 'sequential',
          volume: 100,
        },
        {
          id: 'd-2',
          speaker: 'ພໍ່ຕູ້ ຄຳພັນ (72 ປີ)',
          personaId: 'photou_khamphan',
          text: 'ໂອ້... ມາໆ ຫຼານຮັກ, ມານັ່ງໃກ້ໆພໍ່ຕູ້ພີ້ເດີ ດຽວພໍ່ຕູ້ຊິເລົ່າເລື່ອງພະຍານາກແມ່ນ້ຳຂອງໃຫ້ຟັງ.',
          emotion: 'warm',
          mixMode: 'sequential',
          volume: 100,
        },
        {
          id: 'd-3',
          speaker: 'ບັກຫຳ ຕົ້ນ (9 ປີ)',
          personaId: 'nong_ton',
          text: 'ເຢ້! ຫຼານກໍຢາກຟັງຄືກັນເດີ້ພໍ່ຕູ້ ພະຍານາກໂຕໃຫຍ່ແທ້ບໍ່?',
          emotion: 'cheerful',
          mixMode: 'sequential',
          volume: 100,
        },
        {
          id: 'd-4',
          speaker: 'ທ້າວ ສົມພອນ (ຜູ້ຊາຍ)',
          personaId: 'somphone',
          text: 'ອີ່ພໍ່ກັບອີ່ແມ່ ກໍເອົາໝາກໄມ້ສົດໆ ມາໃຫ້ກິນນຳກັນແລ້ວເດີ ທຸກຄົນ!',
          emotion: 'cheerful',
          mixMode: 'sequential',
          volume: 100,
        },
        {
          id: 'd-5',
          speaker: 'ນາງ ຄຳຫຼ້າ (ຜູ້ຍິງ)',
          personaId: 'khamla',
          text: 'ແມ່ນແລ້ວເຈົ້າ! |ໂດຍ| ຟັງນິທານພໍ່ຕູ້ໄປນຳ ກິນໝາກມ່ວງຫວານໆໄປນຳ ມ່ວນແທ້ໆເນາະ!',
          emotion: 'friendly',
          mixMode: 'sequential',
          volume: 100,
        },
        {
          id: 'd-6',
          speaker: 'ແມ່ຕູ້ ບຸນມີ (68 ປີ)',
          personaId: 'maetou_bounmi',
          text: 'ເອີ... ຢູ່ດີມີແຮງ ຮັກແພງກັນແບບນີ້ ແມ່ຕູ້ເຫັນແລ້ວກໍຊື່ນໃຈຫຼາຍເດີ້ ລູກຫຼານເອີຍ.',
          emotion: 'polite',
          mixMode: 'sequential',
          volume: 100,
        },
      ],
    },
    {
      id: 'couple-chat',
      label: 'ຄູ່ບ່າວສາວໂອ້ລົມກັນ (ຜູ້ຊາຍ + ຜູ້ຍິງ)',
      lines: [
        {
          id: 'cc-1',
          speaker: 'ທ້າວ ສົມພອນ',
          personaId: 'somphone',
          text: 'ສະບາຍດີ ຄຳຫຼ້າ! ມື້ນີ້ສະພາບອາກາດຢູ່ວຽງຈັນ ເປັນແນວໃດແດ່?',
          emotion: 'cheerful',
          mixMode: 'sequential',
          volume: 100,
        },
        {
          id: 'cc-2',
          speaker: 'ນາງ ຄຳຫຼ້າ',
          personaId: 'khamla',
          text: 'ສະບາຍດີ ອ້າຍສົມພອນ! |ໂດຍ| ມື້ນີ້ແດດອອກດີຫຼາຍ ບໍ່ຮ້ອນປານໃດດອກເດີ.',
          emotion: 'friendly',
          mixMode: 'sequential',
          volume: 100,
        },
        {
          id: 'cc-3',
          speaker: 'ທ້າວ ສົມພອນ',
          personaId: 'somphone',
          text: 'ແມ່ນຫວາ? ຊັ້ນຕອນແລງ ໄປດື່ມກາເຟຢູ່ແຄມຂອງນຳກັນບໍ່?',
          emotion: 'curious',
          mixMode: 'sequential',
          volume: 100,
        },
        {
          id: 'cc-4',
          speaker: 'ນາງ ຄຳຫຼ້າ',
          personaId: 'khamla',
          text: 'ດີເລີຍ! |ແມ່ນແລ້ວ| ດຽວຂ້ອຍຊິຖ້າຢູ່ຮ້ານເດີ. ແລ້ວພົບກັນເດີ້!',
          emotion: 'cheerful',
          mixMode: 'sequential',
          volume: 100,
        },
      ],
    },
  ],
  thai: [
    {
      id: 'family-4gen-th',
      label: 'ครอบครัวไทย 4 วัย (คุณตา + ชายหญิง + เด็ก)',
      lines: [
        {
          id: 'th-1',
          speaker: 'น้องมะลิ (7 ขวบ)',
          personaId: 'nong_mali',
          text: 'คุณตาก๋าขา วันนี้เล่านิทานพื้นบ้านสนุกๆ ให้หนูฟังหน่อยได้ไหมคะ',
          emotion: 'excited',
          mixMode: 'sequential',
          volume: 100,
        },
        {
          id: 'th-2',
          speaker: 'ตาทอง (70 ปี)',
          personaId: 'ta_thong',
          text: 'ฮ่าๆๆ ได้สิจ๊ะหลานรัก มะลิมานั่งใกล้ๆ ตา เดี๋ยวตาจะเล่าตำนานแม่น้ำให้ฟัง',
          emotion: 'warm',
          mixMode: 'sequential',
          volume: 100,
        },
        {
          id: 'th-3',
          speaker: 'นนท์ (ผู้ชาย)',
          personaId: 'non',
          text: 'คุณพ่อครับ ผมกับฟ้าเตรียมผลไม้หวานๆ ชื่นใจมาให้ทานกันด้วยนะครับ',
          emotion: 'cheerful',
          mixMode: 'sequential',
          volume: 100,
        },
        {
          id: 'th-4',
          speaker: 'ฟ้า (ผู้หญิง)',
          personaId: 'fah',
          text: 'ใช่ค่ะคุณพ่อ ทานผลไม้ไปด้วย ฟังคุณตาเล่านิทานไปด้วย อบอุ่นหัวใจจังเลยนะคะ',
          emotion: 'friendly',
          mixMode: 'sequential',
          volume: 100,
        },
        {
          id: 'th-5',
          speaker: 'ยายบัว (67 ปี)',
          personaId: 'yai_bua',
          text: 'เห็นลูกๆ หลานๆ อยู่พร้อมหน้าพร้อมตากันแบบนี้ ยายก็ชื่นใจเหลือเกินจ้ะ',
          emotion: 'polite',
          mixMode: 'sequential',
          volume: 100,
        },
      ],
    },
    {
      id: 'chat-th',
      label: 'เพื่อนร่วมงานคุยโปรเจกต์ (นนท์ + ฟ้า)',
      lines: [
        {
          id: 'cth-1',
          speaker: 'นนท์ (ผู้ชาย)',
          personaId: 'non',
          text: 'สวัสดีครับคุณฟ้า โปรเจกต์เสียงพากย์ AI ตัวใหม่คืบหน้าถึงไหนแล้วครับ?',
          emotion: 'cheerful',
          mixMode: 'sequential',
          volume: 100,
        },
        {
          id: 'cth-2',
          speaker: 'ฟ้า (ผู้หญิง)',
          personaId: 'fah',
          text: 'เรียบร้อยดีมากเลยค่ะคุณนนท์ รองรับทั้งภาษาไทย ลาว และอังกฤษในระบบเดียวเลยค่ะ',
          emotion: 'friendly',
          mixMode: 'sequential',
          volume: 100,
        },
        {
          id: 'cth-3',
          speaker: 'นนท์ (ผู้ชาย)',
          personaId: 'non',
          text: 'ยอดเยี่ยมมากครับ! แบบนี้ช่วยตอบโจทย์ผู้สร้างสรรค์คอนเทนต์ได้ครบถ้วนเลย',
          emotion: 'excited',
          mixMode: 'sequential',
          volume: 100,
        },
      ],
    },
    {
      id: 'isan-chat',
      label: 'เว้าอีสานม่วนซื่น (พ่อใหญ่ + ท้าวคำ + ดอกคูณ + บักหล่า)',
      lines: [
        {
          id: 'is-1',
          speaker: 'บักหล่าคำผา (8 ขวบ)',
          personaId: 'nong_kham_pha',
          text: 'พ่อใหญ่เอ๊ย! มื้อนี้แลงนี้สิพาไปหากินต้มไก่บ้านหรือก้อยกุ้งเด้อครับ!',
          emotion: 'excited',
          mixMode: 'sequential',
          volume: 100,
        },
        {
          id: 'is-2',
          speaker: 'พ่อใหญ่คำพันธ์ (72 ปี)',
          personaId: 'pho_yai_khampan',
          text: 'ฮ่าๆๆ คักหลายบักหล่าคำผา พ่อใหญ่หว่านแหได้ปลาค่อโตใหญ่มาพอดี เดี๋ยวให้เอื้อยดอกคูณเพิ่นเฮ็ดสู่กินน้อ',
          emotion: 'warm',
          mixMode: 'sequential',
          volume: 100,
        },
        {
          id: 'is-3',
          speaker: 'ท้าวคำ (หนุ่มอีสาน)',
          personaId: 'thao_kham',
          text: 'แม่นแล้วครับพ่อใหญ่! เดี๋ยวผมสิไปเก็บผักติ้วกับผักขะแยงอยู่ริมห้วยมาใส่ต้มปลาให้แซ่บๆ เด้อครับ',
          emotion: 'cheerful',
          mixMode: 'sequential',
          volume: 100,
        },
        {
          id: 'is-4',
          speaker: 'ดอกคูณ (สาวอีสาน)',
          personaId: 'dok_khoon',
          text: 'ดีคักเลยจ้าอ้ายท้าวคำ ข้าวเหนียวฮ้อนๆ กะนึ่งสุกพอดี ล้อมวงกินข้าวนำกันม่วนซื่นแท้ๆ เด้อค่ะ!',
          emotion: 'friendly',
          mixMode: 'sequential',
          volume: 100,
        },
      ],
    },
  ],
  english: [
    {
      id: 'family-en',
      label: 'Multi-Gen Story (Arthur + Lily + Emma + Oliver)',
      lines: [
        {
          id: 'en-1',
          speaker: 'Lily (Child)',
          personaId: 'lily',
          text: 'Grandpa Arthur, could you tell us the story of your great sailing journey again?',
          emotion: 'excited',
          mixMode: 'sequential',
          volume: 100,
        },
        {
          id: 'en-2',
          speaker: 'Arthur (Elderly)',
          personaId: 'arthur',
          text: 'Ah, with pleasure, my dear Lily! It all began on a brisk autumn morning across the rolling sea.',
          emotion: 'warm',
          mixMode: 'sequential',
          volume: 100,
        },
        {
          id: 'en-3',
          speaker: 'Oliver (Male)',
          personaId: 'oliver',
          text: 'I always loved that story growing up! It is wonderful to hear you share it with Lily.',
          emotion: 'cheerful',
          mixMode: 'sequential',
          volume: 100,
        },
        {
          id: 'en-4',
          speaker: 'Emma (Female)',
          personaId: 'emma',
          text: 'And I have brought warm cider and homemade pie for everyone while we listen.',
          emotion: 'friendly',
          mixMode: 'sequential',
          volume: 100,
        },
      ],
    },
    {
      id: 'podcast-en',
      label: 'Podcast Co-hosts (Oliver + Emma)',
      lines: [
        {
          id: 'pod-1',
          speaker: 'Oliver (Host)',
          personaId: 'oliver',
          text: 'Welcome back listeners! Today we are discussing the next frontier in multilingual audio AI.',
          emotion: 'cheerful',
          mixMode: 'sequential',
          volume: 100,
        },
        {
          id: 'pod-2',
          speaker: 'Emma (Co-host)',
          personaId: 'emma',
          text: 'That is right Oliver! The ability to seamlessly switch between Lao, Thai, and English is truly game changing.',
          emotion: 'friendly',
          mixMode: 'sequential',
          volume: 100,
        },
        {
          id: 'pod-3',
          speaker: 'Oliver (Host)',
          personaId: 'oliver',
          text: 'Absolutely. The natural cadence and tone inflection in each language sound remarkably authentic.',
          emotion: 'enthusiastic',
          mixMode: 'sequential',
          volume: 100,
        },
      ],
    },
  ],
};

export const DialogueStudio: React.FC<DialogueStudioProps> = ({
  currentLanguage = 'lao',
  customVoices = [],
}) => {
  const currentTemplates =
    MULTI_VOICE_TEMPLATES_BY_LANG[currentLanguage] || MULTI_VOICE_TEMPLATES_BY_LANG.lao;

  const [lines, setLines] = useState<DialogueLine[]>(() => currentTemplates[0].lines);
  const [isGenerating, setIsGenerating] = useState(false);
  const [audioBase64, setAudioBase64] = useState<string | null>(null);
  const [duration, setDuration] = useState<number | null>(null);
  const [isFallback, setIsFallback] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [cloudErrorReason, setCloudErrorReason] = useState<string | null>(null);
  const [previewingLineId, setPreviewingLineId] = useState<string | null>(null);
  const [currentSpeakingLineId, setCurrentSpeakingLineId] = useState<string | null>(null);
  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const lineAudioCacheRef = useRef<Record<string, string>>({});

  // Reset lines when currentLanguage changes
  React.useEffect(() => {
    const tpls = MULTI_VOICE_TEMPLATES_BY_LANG[currentLanguage] || MULTI_VOICE_TEMPLATES_BY_LANG.lao;
    setLines(tpls[0].lines);
    setAudioBase64(null);
  }, [currentLanguage]);

  React.useEffect(() => {
    return () => {
      if (previewAudioRef.current) {
        previewAudioRef.current.pause();
        previewAudioRef.current = null;
      }
    };
  }, []);

  const resolvePersona = (personaId: string): VoicePersona => {
    return (
      customVoices.find((v) => v.id === personaId) ||
      ALL_VOICE_PERSONAS.find((v) => v.id === personaId) ||
      ALL_VOICE_PERSONAS[0]
    );
  };

  const handleAddLineWithPersona = (personaId: string) => {
    const p = resolvePersona(personaId);
    setLines((prev) => [
      ...prev,
      {
        id: `d-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        speaker: p.nameLao,
        personaId: p.id,
        text: '',
        emotion: 'natural',
        mixMode: 'sequential',
        volume: 100,
      },
    ]);
  };

  const handleDeleteLine = (id: string) => {
    if (lines.length <= 1) return;
    setLines(lines.filter((l) => l.id !== id));
  };

  const handleUpdateLine = (id: string, updates: Partial<DialogueLine>) => {
    setLines((prev) => prev.map((l) => (l.id === id ? { ...l, ...updates } : l)));
  };

  const insertTagToLine = (lineId: string, tag: string) => {
    setLines((prev) =>
      prev.map((l) => (l.id === lineId ? { ...l, text: `${l.text} ${tag}`.trim() } : l))
    );
  };

  // Preview a single line using Gemini's real persona voice
  const handlePreviewSingleLine = async (line: DialogueLine) => {
    if (previewingLineId === line.id) {
      if (previewAudioRef.current) {
        previewAudioRef.current.pause();
      }
      setPreviewingLineId(null);
      return;
    }
    if (!line.text.trim()) return;

    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
    }

    const p = resolvePersona(line.personaId);
    setPreviewingLineId(line.id);

    try {
      const cacheKey = `${line.id}:${p.id}:${line.emotion || 'natural'}:${line.text.trim()}`;
      let audioBase64 = lineAudioCacheRef.current[cacheKey];
      if (!audioBase64) {
        const res = await fetch('/api/tts/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: line.text.trim(),
            voiceName: p.voiceName,
            persona: p.nameLao,
            ageGroup: p.ageGroup,
            gender: p.gender,
            emotion: line.emotion || 'natural',
            pacing: p.defaultPacing || 'normal',
            instruction: line.style || p.defaultInstruction,
            language: currentLanguage,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.audioBase64) {
          audioBase64 = data.audioBase64;
          lineAudioCacheRef.current[cacheKey] = audioBase64;
        }
      }

      if (audioBase64) {
        if (!previewAudioRef.current) {
          previewAudioRef.current = new Audio();
        }
        const audio = previewAudioRef.current;
        audio.src = `data:audio/wav;base64,${audioBase64}`;
        audio.onended = () => setPreviewingLineId(null);
        audio.onerror = () => setPreviewingLineId(null);
        await audio.play();
      } else {
        setPreviewingLineId(null);
      }
    } catch (err) {
      console.error('Error previewing line:', err);
      setPreviewingLineId(null);
    }
  };

  const handleGenerateDialogue = async () => {
    const validLines = lines.filter((l) => l.text && l.text.trim());
    if (validLines.length === 0) {
      setError(
        currentLanguage === 'thai'
          ? 'กรุณากรอกข้อความบทสนทนาอย่างน้อย 1 ท่อน'
          : currentLanguage === 'english'
          ? 'Please enter dialogue text for at least 1 line'
          : 'ກະລຸນາປ້ອນຂໍ້ຄວາມບົດສົນທະນາຢ່າງໜ້ອຍ 1 ທ່ອນ'
      );
      return;
    }

    setIsGenerating(true);
    setError(null);
    setIsFallback(false);

    try {
      const payloadLines = validLines.map((l) => {
        const p = resolvePersona(l.personaId);
        return {
          id: l.id,
          speaker: p.nameLao,
          personaId: p.id,
          voiceName: p.voiceName,
          ageGroup: p.ageGroup,
          gender: p.gender,
          text: l.text.trim(),
          emotion: l.emotion || 'natural',
          mixMode: l.mixMode || 'sequential',
          volume: l.volume ?? 100,
          style: `${p.defaultInstruction}. Tone: ${l.emotion || 'natural'}`,
        };
      });

      const res = await fetch('/api/tts/dialogue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          context: `Multi-generational ${currentLanguage} conversation mixing male, female, child, and elderly voices`,
          lines: payloadLines,
          language: currentLanguage,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'ບໍ່ສາມາດສ້າງບົດສົນທະນາໄດ້');
      }

      setAudioBase64(data.audioBase64);
      setDuration(data.duration);
      setIsFallback(Boolean(data.isFallback));
      setCloudErrorReason(data.cloudErrorReason || null);
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'ເກີດຂໍ້ຜິດພາດໃນການມິກສຽງສົນທະນາ');
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="bg-[#111622] border border-[#1d263b] rounded-xl p-4 sm:p-5 space-y-3">
      {/* Header */}
      <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-amber-400" />
            <h2 className="text-sm font-semibold text-slate-100">
              ສະຕູດິໂອມິກສຽງຫຼາຍຕົວລະຄອນ (Dialogue Studio)
            </h2>
          </div>
          <p className="text-xs text-slate-400 mt-0.5">
            ມິກສຽງຜູ້ຊາຍ, ຜູ້ຍິງ, ເດັກນ້ອຍ ແລະ ຜູ້ເຖົ້າ (ພໍ່ຕູ້/ແມ່ຕູ້) ຮອງຮັບທັງການເວົ້າຕໍ່ກັນ ແລະ ການມິກຊ້ອນກັນ
          </p>
        </div>

        {/* Quick Add Character Voice Buttons */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-xs text-slate-500 mr-1">
            {currentLanguage === 'thai' ? 'เพิ่มเสียง:' : currentLanguage === 'english' ? 'Add Voice:' : 'ເພີ່ມສຽງ:'}
          </span>
          {(currentLanguage === 'thai'
            ? [
                { id: 'thao_kham', label: 'หนุ่มอีสาน (ท้าวคำ)' },
                { id: 'dok_khoon', label: 'สาวอีสาน (ดอกคูณ)' },
                { id: 'pho_yai_khampan', label: 'ผู้เฒ่าอีสาน (พ่อใหญ่)' },
                { id: 'nong_kham_pha', label: 'เด็กน้อยอีสาน (บักหล่า)' },
                { id: 'non', label: 'ชายไทยกลาง (นนท์)' },
                { id: 'fah', label: 'หญิงไทยกลาง (ฟ้า)' },
              ]
            : currentLanguage === 'english'
            ? [
                { id: 'oliver', label: 'Male (Oliver)' },
                { id: 'emma', label: 'Female (Emma)' },
                { id: 'lily', label: 'Child (Lily)' },
                { id: 'arthur', label: 'Senior (Arthur)' },
              ]
            : [
                { id: 'somphone', label: 'ຜູ້ຊາຍ' },
                { id: 'khamla', label: 'ຜູ້ຍິງ' },
                { id: 'nong_noy', label: 'ເດັກນ້ອຍ' },
                { id: 'photou_khamphan', label: 'ຜູ້ເຖົ້າ' },
              ]
          ).map((qc) => (
            <button
              key={qc.id}
              type="button"
              onClick={() => handleAddLineWithPersona(qc.id)}
              className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#161f30] hover:bg-[#202c42] text-slate-300 hover:text-white border border-[#232f48] text-xs transition-colors"
            >
              <Plus className="w-3 h-3" />
              <span>{qc.label}</span>
            </button>
          ))}
          {customVoices.slice(0, 3).map((cv) => (
            <button
              key={cv.id}
              type="button"
              onClick={() => handleAddLineWithPersona(cv.id)}
              className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-amber-500/12 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 text-xs transition-colors"
            >
              <Plus className="w-3 h-3" />
              <span>★ {cv.nameLao}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Preset Multi-Voice Templates Bar */}
      <div className="p-3 rounded-lg bg-[#0c1017] border border-[#1e273b] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-1.5 text-xs text-slate-300 font-medium">
          <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span>
            {currentLanguage === 'thai'
              ? 'แม่แบบสนทนา:'
              : currentLanguage === 'english'
              ? 'Dialogue Presets:'
              : 'ແມ່ແບບມິກສຽງ:'}
          </span>
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          {currentTemplates.map((tpl) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => {
                setLines(tpl.lines);
                setAudioBase64(null);
              }}
              className="px-2.5 py-1 rounded-md bg-[#161f30] hover:bg-[#202c42] text-slate-300 hover:text-amber-300 border border-[#232f48] text-xs transition-colors"
            >
              {tpl.label}
            </button>
          ))}
        </div>
      </div>

      {/* Lines List */}
      <div className="space-y-2.5">
        {lines.map((line, idx) => {
          const persona = resolvePersona(line.personaId);
          const isChild = persona.ageGroup === 'child';
          const isElderly = persona.ageGroup === 'elderly';
          const isMale = persona.gender === 'male';
          const isSpeakingThis = currentSpeakingLineId === line.id || previewingLineId === line.id;

          const cardStyle = isSpeakingThis
            ? 'bg-[#182133] border-amber-500 shadow-sm'
            : 'bg-[#0f1420] border-[#1d263b] hover:border-[#27334d]';

          const badgeStyle = isChild
            ? 'bg-pink-500/20 text-pink-300 border-pink-500/30'
            : isElderly
            ? 'bg-amber-600/20 text-amber-300 border-amber-500/40'
            : isMale
            ? 'bg-blue-500/20 text-blue-300 border-blue-500/30'
            : 'bg-rose-500/20 text-rose-300 border-rose-500/30';

          return (
            <div key={line.id} className={`p-4 rounded-xl border transition-all ${cardStyle}`}>
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5 mb-2.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-mono text-gray-400 font-bold">#{idx + 1}</span>
                  {isSpeakingThis && (
                    <span className="px-2 py-0.5 rounded-full bg-amber-500 text-gray-950 text-[10px] font-bold animate-pulse">
                      🔊 ກຳລັງເວົ້າ...
                    </span>
                  )}

                  {/* Character Persona Selector */}
                  <select
                    value={persona.id}
                    onChange={(e) => {
                      const chosen = resolvePersona(e.target.value);
                      handleUpdateLine(line.id, {
                        personaId: chosen.id,
                        speaker: chosen.nameLao,
                      });
                    }}
                    className={`text-xs font-bold px-2.5 py-1 rounded-lg border focus:outline-none ${badgeStyle} bg-gray-900`}
                  >
                    {customVoices.length > 0 && (
                      <optgroup
                        label={
                          currentLanguage === 'thai'
                            ? '★ เสียงโคลนของคุณ (Cloned)'
                            : currentLanguage === 'english'
                            ? '★ Your Cloned Voices'
                            : '★ ສຽງໂຄລນຂອງເຈົ້າ (Cloned)'
                        }
                      >
                        {customVoices.map((vp) => (
                          <option key={vp.id} value={vp.id}>
                            ★ {vp.nameLao}
                          </option>
                        ))}
                      </optgroup>
                    )}
                    <optgroup
                      label={
                        currentLanguage === 'thai'
                          ? 'เสียงเด็ก (Child)'
                          : currentLanguage === 'english'
                          ? 'Child Voices'
                          : 'ສຽງເດັກນ້ອຍ (Children)'
                      }
                    >
                      {ALL_VOICE_PERSONAS.filter(
                        (vp) => vp.language === currentLanguage && vp.ageGroup === 'child'
                      ).map((vp) => (
                        <option key={vp.id} value={vp.id}>
                          {vp.nameLao} ({vp.badge})
                        </option>
                      ))}
                    </optgroup>
                    <optgroup
                      label={
                        currentLanguage === 'thai'
                          ? 'เสียงผู้สูงอายุ (Elderly)'
                          : currentLanguage === 'english'
                          ? 'Elderly / Senior Voices'
                          : 'ສຽງຜູ້ເຖົ້າ / ພໍ່ຕູ້ແມ່ຕູ້ (Elderly)'
                      }
                    >
                      {ALL_VOICE_PERSONAS.filter(
                        (vp) => vp.language === currentLanguage && vp.ageGroup === 'elderly'
                      ).map((vp) => (
                        <option key={vp.id} value={vp.id}>
                          {vp.nameLao} ({vp.badge})
                        </option>
                      ))}
                    </optgroup>
                    <optgroup
                      label={
                        currentLanguage === 'thai'
                          ? 'เสียงผู้ชาย (Adult Male)'
                          : currentLanguage === 'english'
                          ? 'Adult Male Voices'
                          : 'ສຽງຜູ້ຊາຍ (Adult Male)'
                      }
                    >
                      {ALL_VOICE_PERSONAS.filter(
                        (vp) =>
                          vp.language === currentLanguage &&
                          vp.gender === 'male' &&
                          vp.ageGroup !== 'child' &&
                          vp.ageGroup !== 'elderly'
                      ).map((vp) => (
                        <option key={vp.id} value={vp.id}>
                          {vp.nameLao} ({vp.badge})
                        </option>
                      ))}
                    </optgroup>
                    <optgroup
                      label={
                        currentLanguage === 'thai'
                          ? 'เสียงผู้หญิง (Adult Female)'
                          : currentLanguage === 'english'
                          ? 'Adult Female Voices'
                          : 'ສຽງຜູ້ຍິງ & ໄວລຸ້ນ (Adult/Youth Female)'
                      }
                    >
                      {ALL_VOICE_PERSONAS.filter(
                        (vp) =>
                          vp.language === currentLanguage &&
                          vp.gender === 'female' &&
                          vp.ageGroup !== 'child' &&
                          vp.ageGroup !== 'elderly'
                      ).map((vp) => (
                        <option key={vp.id} value={vp.id}>
                          {vp.nameLao} ({vp.badge})
                        </option>
                      ))}
                    </optgroup>
                  </select>

                  {/* Mix Mode Selector (Sequential vs Simultaneous Overlap) */}
                  {idx > 0 && (
                    <select
                      value={line.mixMode || 'sequential'}
                      onChange={(e) =>
                        handleUpdateLine(line.id, {
                          mixMode: e.target.value as 'sequential' | 'overlap',
                        })
                      }
                      className={`text-[11px] px-2 py-1 rounded-lg border font-medium ${
                        line.mixMode === 'overlap'
                          ? 'bg-purple-500/20 text-purple-300 border-purple-500/40'
                          : 'bg-gray-900 text-gray-300 border-gray-800'
                      }`}
                      title="ເລືອກວ່າຈະໃຫ້ເວົ້າຕໍ່ຈາກທ່ອນກ່ອນ ຫຼື ມິກສຽງເວົ້າຊ້ອນພ້ອມກັນ"
                    >
                      <option value="sequential">ເວົ້າຕໍ່ກັນ (Sequential)</option>
                      <option value="overlap">ມິກເວົ້າຊ້ອນພ້ອມກັນ (Overlap Mix)</option>
                    </select>
                  )}

                  {/* Volume Control */}
                  <div className="flex items-center gap-1 bg-gray-900/90 px-2 py-1 rounded-lg border border-gray-800 text-[11px] text-gray-300">
                    <Volume2 className="w-3 h-3 text-amber-400" />
                    <span>ຄວາມດັງ:</span>
                    <select
                      value={line.volume ?? 100}
                      onChange={(e) => handleUpdateLine(line.id, { volume: Number(e.target.value) })}
                      className="bg-transparent text-amber-300 font-mono focus:outline-none"
                    >
                      <option value={70}>70%</option>
                      <option value={85}>85%</option>
                      <option value={100}>100%</option>
                      <option value={115}>115%</option>
                    </select>
                  </div>
                </div>

                {/* Right Controls: Tags, Preview, Delete */}
                <div className="flex items-center gap-1.5 flex-wrap">
                  {['|ໂດຍ|', '|ແມ່ນແລ້ວ|', '<breath>'].map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => insertTagToLine(line.id, tag)}
                      className="text-[10px] px-1.5 py-0.5 rounded bg-gray-800 hover:bg-gray-700 text-amber-300 font-mono"
                    >
                      +{tag}
                    </button>
                  ))}

                  <button
                    type="button"
                    onClick={() => handlePreviewSingleLine(line)}
                    className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] transition-colors ${
                      previewingLineId === line.id
                        ? 'bg-rose-500 text-white'
                        : 'bg-gray-800 hover:bg-gray-700 text-gray-300'
                    }`}
                    title="ຟັງທົດສອບທ່ອນນີ້"
                  >
                    {previewingLineId === line.id ? (
                      <>
                        <Square className="w-2.5 h-2.5 fill-current" />
                        <span>ຢຸດ</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-2.5 h-2.5 fill-current text-amber-400" />
                        <span>ຟັງ</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDeleteLine(line.id)}
                    disabled={lines.length <= 1}
                    className="p-1 rounded text-gray-500 hover:text-rose-400 transition-colors ml-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <textarea
                value={line.text}
                onChange={(e) => handleUpdateLine(line.id, { text: e.target.value })}
                rows={2}
                placeholder={`ປ້ອນບົດເວົ້າຂອງ ${persona.nameLao}...`}
                className="w-full bg-gray-950/80 border border-gray-800 rounded-lg p-2.5 text-xs text-gray-200 focus:outline-none focus:border-amber-500 leading-relaxed"
              />
            </div>
          );
        })}
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
          {error}
        </div>
      )}

      {isFallback && (
        <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs space-y-2">
          <div className="flex items-start gap-2">
            <Sparkles className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-amber-300">
                {cloudErrorReason === '402_PREPAYMENT_DEPLETED'
                  ? 'ແຈ້ງເຕືອນ: Google Cloud Prepayment Credits ໝົດ (HTTP 402)'
                  : 'ໂໝດມິກສຽງສຳຮອງອັດຕະໂນມັດ (Local Fallback Synth)'}
              </p>
              <p className="text-gray-300 mt-1 leading-relaxed">
                ໄຟລ໌ WAV ດ້ານລຸ່ມຖືກສັງເຄາະດ້ວຍລະບົບ Harmonic Synth (ຄວາມຖີ່ສຽງ). ທ່ານສາມາດກົດປຸ່ມ{' '}
                <strong className="text-amber-300">"ຟັງສຽງສົນທະນາແທ້ 100%"</strong>{' '}
                ເພື່ອຟັງການອອກສຽງເວົ້າຈິງທີ່ຊັດເຈນຂອງທຸກຕົວລະຄອນ (ຊາຍ, ຍິງ, ເດັກນ້ອຍ, ຜູ້ເຖົ້າ) ໂດຍບໍ່ມີສຽງສັງເຄາະຮົບກວນ.
              </p>
            </div>
          </div>
          {cloudErrorReason === '402_PREPAYMENT_DEPLETED' && (
            <div className="pt-1 flex flex-wrap items-center gap-2 text-[11px]">
              <span className="text-gray-400">ວິທີເປີດໃຊ້ສຽງ Neural AI ຂອງ Google:</span>
              <a
                href="https://console.cloud.google.com/billing"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-amber-400 hover:text-amber-300 underline font-medium"
              >
                <span>ເຕີມເຄຣດິດ Google Cloud Billing ($10-$20)</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          )}
        </div>
      )}

      {/* Action Buttons: Play Spoken Dialogue vs Mix WAV */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2">
        <div className="text-xs text-gray-400">
          ລວມທັງໝົດ <strong className="text-amber-400">{lines.length} ທ່ອນສຽງ</strong> • ມິກສຽງ 4 ໄວເຂົ້າກັນ
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Synthesize to WAV File */}
          <button
            onClick={handleGenerateDialogue}
            disabled={isGenerating}
            className="flex items-center justify-center gap-1.5 px-4 py-2 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs shadow-sm transition-all disabled:opacity-50"
          >
            {isGenerating ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>ກຳລັງມິກສຽງ...</span>
              </>
            ) : (
              <>
                <Layers className="w-3.5 h-3.5" />
                <span>ມິກສຽງສົນທະນາເປັນ WAV</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Audio Result */}
      {audioBase64 && (
        <div className="mt-4 p-3 rounded-lg bg-[#0c1017] border border-[#1e273b] flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-3 w-full sm:w-auto">
            <audio
              controls
              src={`data:audio/wav;base64,${audioBase64}`}
              className="w-full sm:w-80 accent-amber-500"
            />
            {duration && (
              <span className="text-xs font-mono text-slate-400">
                {duration.toFixed(1)}s
              </span>
            )}
          </div>

          <button
            onClick={() => downloadBase64Wav(audioBase64, `lao-multivoice-mix-${Date.now()}.wav`)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs transition-colors shadow-sm self-end sm:self-auto"
          >
            <Download className="w-3.5 h-3.5" />
            <span>ດາວໂຫຼດ WAV</span>
          </button>
        </div>
      )}
    </div>
  );
};
