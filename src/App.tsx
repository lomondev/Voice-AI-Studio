/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import { Header } from './components/Header';
import { VoiceSelector } from './components/VoiceSelector';
import { InstructionDirector } from './components/InstructionDirector';
import { TimelineCueSheet } from './components/TimelineCueSheet';
import { AudioMasterPlayer } from './components/AudioMasterPlayer';
import { QuickScriptStudio } from './components/QuickScriptStudio';
import { DialogueStudio } from './components/DialogueStudio';
import { VoiceCloningStudio } from './components/VoiceCloningStudio';
import { LaoPhoneticsGuideModal } from './components/LaoPhoneticsGuideModal';
import { TextFilterModal } from './components/TextFilterModal';
import { PreflightVerificationModal, PreflightIssue } from './components/PreflightVerificationModal';
import { BudgetModal } from './components/BudgetModal';
import { SystemSettingsBar } from './components/SystemSettingsBar';
import {
  ALL_VOICE_PERSONAS,
  LAO_VOICE_PERSONAS,
  LANGUAGE_PRESET_SCRIPTS,
  LANGUAGE_INSTRUCTION_TEMPLATES,
} from './data/voices';
import { TimelineCue, VoicePersona, PresetScript, SavedSystemSettings, LanguageMode } from './types';
import { AlertCircle, CheckCircle2, ShieldCheck } from 'lucide-react';

const SETTINGS_STORAGE_KEY = 'lao_tts_system_settings_v1';
const CLONED_VOICES_STORAGE_KEY = 'lao_tts_cloned_voices_v1';

const getStoredSettings = (): SavedSystemSettings | null => {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (raw) {
      return JSON.parse(raw);
    }
  } catch (err) {
    console.warn('Error reading system settings from localStorage:', err);
  }
  return null;
};

const DEFAULT_CUES_BY_LANG: Record<LanguageMode, TimelineCue[]> = {
  lao: [
    {
      id: 'cue-1',
      startSec: 0,
      endSec: 3.2,
      text: 'ສະບາຍດີ! ຍິນດີຕ້ອນຮັບສູ່ເມືອງມໍລະດົກໂລກ ຫຼວງພະບາງເດີ.',
      voiceName: 'Kore',
      persona: 'ນາງ ຄຳຫຼ້າ (Khamla)',
      emotion: 'cheerful',
      instruction: 'ຍິ້ມແຍ້ມແຈ່ມໃສ ທັກທາຍດ້ວຍຄວາມອົບອຸ່ນ',
    },
    {
      id: 'cue-2',
      startSec: 3.2,
      endSec: 7.0,
      text: 'ມື້ນີ້ເຮົາຊິພາທຸກຄົນ ໄປຍ່າງເລາະຕະຫຼາດເຊົ້າ ແລະ ຊິມກາເຟລາວແທ້ໆ.',
      voiceName: 'Kore',
      persona: 'ນາງ ຄຳຫຼ້າ (Khamla)',
      emotion: 'enthusiastic',
      instruction: 'ຈັງຫວະຕື່ນເຕັ້ນ ດຶງດູດໃຫ້ຢາກຕິດຕາມ',
    },
    {
      id: 'cue-3',
      startSec: 7.0,
      endSec: 10.5,
      text: 'ຢ່າລືມກົດໄລຄ໌ ແລະ ແຊຣ໌ໃຫ້ໝູ່ໆ ມາທ່ຽວລາວນຳກັນເດີ້!',
      voiceName: 'Kore',
      persona: 'ນາງ ຄຳຫຼ້າ (Khamla)',
      emotion: 'friendly',
      instruction: 'ເຊີນຊວນແບບເປັນກັນເອງ ລົງທ້າຍສຽງຫວານ',
    },
  ],
  thai: [
    {
      id: 'cue-th-1',
      startSec: 0,
      endSec: 3.2,
      text: 'สวัสดีค่ะ ยินดีต้อนรับสู่สตูดิโอเสียงภาษาไทย AI ระดับมืออาชีพ',
      voiceName: 'Kore',
      persona: 'ฟ้า (Fah) - สาวใสทันสมัย',
      emotion: 'cheerful',
      instruction: 'น้ำเสียงสดใส เป็นมิตร น่าฟัง ชัดถ้อยชัดคำ',
    },
    {
      id: 'cue-th-2',
      startSec: 3.2,
      endSec: 7.0,
      text: 'วันนี้เราจะพาทุกคนมาสัมผัสเทคโนโลยีเสียงพากย์ที่เป็นธรรมชาติที่สุด',
      voiceName: 'Kore',
      persona: 'ฟ้า (Fah) - สาวใสทันสมัย',
      emotion: 'enthusiastic',
      instruction: 'จังหวะกระตือรือร้น ชวนติดตาม',
    },
    {
      id: 'cue-th-3',
      startSec: 7.0,
      endSec: 10.5,
      text: 'อย่าลืมกดแชร์และติดตามผลงานใหม่ๆ ของพวกเราด้วยนะคะ ขอบคุณค่ะ!',
      voiceName: 'Kore',
      persona: 'ฟ้า (Fah) - สาวใสทันสมัย',
      emotion: 'friendly',
      instruction: 'ลงท้ายด้วยความสุภาพอ่อนหวาน',
    },
  ],
  english: [
    {
      id: 'cue-en-1',
      startSec: 0,
      endSec: 3.2,
      text: 'Hello and welcome to the Multilingual AI Voice Studio.',
      voiceName: 'Aoede',
      persona: 'Emma (US - Warm & Articulate)',
      emotion: 'cheerful',
      instruction: 'Engaging, warm, professional broadcast cadence',
    },
    {
      id: 'cue-en-2',
      startSec: 3.2,
      endSec: 7.0,
      text: 'Generate lifelike speech across English, Thai, and Lao with instant timeline control.',
      voiceName: 'Aoede',
      persona: 'Emma (US - Warm & Articulate)',
      emotion: 'enthusiastic',
      instruction: 'Confident, modern tech product presentation tone',
    },
    {
      id: 'cue-en-3',
      startSec: 7.0,
      endSec: 10.5,
      text: 'Export broadcast-ready studio masters in seconds. Let us create something amazing!',
      voiceName: 'Aoede',
      persona: 'Emma (US - Warm & Articulate)',
      emotion: 'friendly',
      instruction: 'Inspiring call-to-action with clear enunciation',
    },
  ],
};

export default function App() {
  const initialSettings = getStoredSettings();

  const [currentLanguage, setCurrentLanguage] = useState<LanguageMode>(
    () => initialSettings?.language || 'lao'
  );
  const [activeTab, setActiveTab] = useState<'timeline' | 'single' | 'dialogue' | 'clone'>('single');
  const [selectedFont, setSelectedFont] = useState<'phetsarath' | 'noto-sans' | 'noto-serif'>(
    () => initialSettings?.font || 'noto-sans'
  );
  const [fontScale, setFontScale] = useState<'normal' | 'medium' | 'large'>(
    () => initialSettings?.fontScale || 'normal'
  );

  const sanitizeVoiceForStorage = (voice: VoicePersona): VoicePersona => {
    const { referenceAudioBase64, ...rest } = voice;
    return {
      ...rest,
      isCloned: true,
      hasReferenceAudio: Boolean(voice.hasReferenceAudio || referenceAudioBase64),
    };
  };

  const persistClonedVoicesLocally = (voices: VoicePersona[]) => {
    if (typeof window === 'undefined') return;
    try {
      const compact = voices.map(sanitizeVoiceForStorage);
      localStorage.setItem(CLONED_VOICES_STORAGE_KEY, JSON.stringify(compact));
    } catch (err) {
      console.warn('Error saving cloned voices to localStorage:', err);
    }
  };

  const [customVoices, setCustomVoices] = useState<VoicePersona[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = localStorage.getItem(CLONED_VOICES_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) {
      console.warn('Error reading custom voices:', e);
    }
    return [];
  });

  const combinedVoices = [...customVoices, ...ALL_VOICE_PERSONAS];
  const availableVoices = combinedVoices.filter(
    (v) => v.language === currentLanguage || v.id.startsWith('clone_') || v.isCloned
  );
  const availablePresets = LANGUAGE_PRESET_SCRIPTS[currentLanguage] || LANGUAGE_PRESET_SCRIPTS.lao;

  const [selectedVoice, setSelectedVoice] = useState<VoicePersona>(() => {
    if (initialSettings?.voiceId) {
      const match = combinedVoices.find((v) => v.id === initialSettings.voiceId);
      if (match) return match;
    }
    const initialLang = initialSettings?.language || 'lao';
    const langVoice = combinedVoices.find((v) => v.language === initialLang);
    return langVoice || ALL_VOICE_PERSONAS[0];
  });

  // Load persisted cloned voices from server on mount & sync any local-only demo voices
  useEffect(() => {
    let cancelled = false;

    const loadPersistedClonedVoices = async () => {
      try {
        const res = await fetch('/api/tts/cloned-voices', {
          credentials: 'same-origin',
        });
        if (!res.ok) return;
        const data = await res.json();
        const serverVoices: VoicePersona[] = Array.isArray(data.voices) ? data.voices : [];

        if (cancelled) return;

        setCustomVoices((localPrev) => {
          const mergedMap = new Map<string, VoicePersona>();
          for (const v of serverVoices) {
            mergedMap.set(v.id, sanitizeVoiceForStorage(v));
          }
          const missingOnServer: VoicePersona[] = [];
          for (const v of localPrev) {
            if (!mergedMap.has(v.id)) {
              // Local-only profile does not have server-side private audio in this session
              const clean: VoicePersona = {
                ...sanitizeVoiceForStorage(v),
                hasReferenceAudio: false,
              };
              mergedMap.set(v.id, clean);
              missingOnServer.push(clean);
            }
          }

          // Sync any local-only voices up to the backend under the current session
          missingOnServer.forEach((v) => {
            fetch('/api/tts/cloned-voices', {
              method: 'POST',
              credentials: 'same-origin',
              headers: {
                'Content-Type': 'application/json',
                'X-Requested-With': 'LaoVoiceStudio',
              },
              body: JSON.stringify({ voice: v }),
            }).catch(() => {});
          });

          const merged = Array.from(mergedMap.values());
          persistClonedVoicesLocally(merged);

          if (initialSettings?.voiceId) {
            const savedMatch = merged.find((v) => v.id === initialSettings.voiceId);
            if (savedMatch) {
              setSelectedVoice(savedMatch);
            }
          }

          return merged;
        });
      } catch (err) {
        console.warn('Could not fetch cloned voices from server:', err);
      }
    };

    loadPersistedClonedVoices();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleVoiceCreated = (newVoice: VoicePersona, alreadySavedOnServer = false) => {
    const compactVoice = sanitizeVoiceForStorage(newVoice);

    setCustomVoices((prev) => {
      const updated = [compactVoice, ...prev.filter((v) => v.id !== compactVoice.id)];
      persistClonedVoicesLocally(updated);
      return updated;
    });

    if (!alreadySavedOnServer) {
      fetch('/api/tts/cloned-voices', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'LaoVoiceStudio',
        },
        body: JSON.stringify({ voice: compactVoice }),
      }).catch((err) => {
        console.warn('Error persisting cloned voice to backend:', err);
      });
    }

    setSelectedVoice(compactVoice);
    setPacing(compactVoice.defaultPacing || 'normal');
    if (compactVoice.defaultInstruction) {
      setInstruction(compactVoice.defaultInstruction);
    }
    showToast(`Saved voice profile "${compactVoice.nameLao}"`);
  };

  const handleDeleteCustomVoice = async (voiceId: string) => {
    try {
      const res = await fetch(`/api/tts/cloned-voices/${encodeURIComponent(voiceId)}`, {
        method: 'DELETE',
        credentials: 'same-origin',
        headers: {
          'X-Requested-With': 'LaoVoiceStudio',
        },
      });
      if (!res.ok && res.status !== 404) {
        const errData = await res.json().catch(() => ({}));
        showToast(errData.error || 'Could not delete cloned voice', 'error');
        return;
      }
    } catch {
      showToast('Network error while deleting voice profile', 'error');
      return;
    }

    setCustomVoices((prev) => {
      const updated = prev.filter((v) => v.id !== voiceId);
      persistClonedVoicesLocally(updated);
      return updated;
    });

    if (selectedVoice.id === voiceId) {
      setSelectedVoice(availableVoices.find((v) => v.id !== voiceId) || ALL_VOICE_PERSONAS[0]);
    }
    showToast('Deleted cloned voice profile');
  };

  const [instruction, setInstruction] = useState<string>(() => {
    if (initialSettings?.instruction) return initialSettings.instruction;
    const initialLang = initialSettings?.language || 'lao';
    return LANGUAGE_INSTRUCTION_TEMPLATES[initialLang]?.[0]?.instruction || ALL_VOICE_PERSONAS[0].defaultInstruction;
  });

  const [emotion, setEmotion] = useState<string>(
    () => initialSettings?.emotion ?? 'natural'
  );
  const [pacing, setPacing] = useState<'slow' | 'normal' | 'fast'>(
    () => initialSettings?.pacing ?? 'normal'
  );
  const [savedSettingsState, setSavedSettingsState] = useState<SavedSystemSettings | null>(
    initialSettings
  );

  // Timeline Cues initialized based on initial language
  const [cues, setCues] = useState<TimelineCue[]>(
    () => DEFAULT_CUES_BY_LANG[initialSettings?.language || 'lao'] || DEFAULT_CUES_BY_LANG.lao
  );

  // Master Audio playback states
  const [masterAudioBase64, setMasterAudioBase64] = useState<string | null>(null);
  const [masterDuration, setMasterDuration] = useState<number>(10.5);
  const [currentPlayTime, setCurrentPlayTime] = useState<number>(0);
  const [isPlayingMaster, setIsPlayingMaster] = useState<boolean>(false);
  const [masterIsFallback, setMasterIsFallback] = useState<boolean>(false);
  const [masterCloudErrorReason, setMasterCloudErrorReason] = useState<string | null>(null);
  const [isSynthesizing, setIsSynthesizing] = useState<boolean>(false);
  const [isOptimizing, setIsOptimizing] = useState<boolean>(false);
  const [previewingCueId, setPreviewingCueId] = useState<string | null>(null);
  const [isGuideOpen, setIsGuideOpen] = useState<boolean>(false);
  const [isFilterModalOpen, setIsFilterModalOpen] = useState<boolean>(false);
  const [isBudgetModalOpen, setIsBudgetModalOpen] = useState<boolean>(false);
  const [preflightIssues, setPreflightIssues] = useState<PreflightIssue[]>([]);
  const [preflightConvertedCues, setPreflightConvertedCues] = useState<TimelineCue[]>([]);
  const [isPreflightModalOpen, setIsPreflightModalOpen] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  // Single cue preview audio element ref
  const cueAudioRef = useRef<HTMLAudioElement | null>(null);

  const showToast = (text: string, type: 'success' | 'error' = 'success') => {
    setToastMessage({ text, type });
    setTimeout(() => setToastMessage(null), 4000);
  };

  // Apply filtered & partitioned cues from TextFilterModal
  const handleApplyFilteredCues = (newCues: TimelineCue[], mode: 'replace' | 'append') => {
    if (mode === 'replace') {
      setCues(newCues);
      setMasterAudioBase64(null);
      setCurrentPlayTime(0);
      setIsPlayingMaster(false);
      showToast(`ກັ່ນຕອງ ແລະ ສ້າງທາມລາຍໃໝ່ ${newCues.length} ທ່ອນ ຮຽບຮ້ອຍແລ້ວ!`);
    } else {
      const lastCue = cues[cues.length - 1];
      const timeOffset = lastCue ? Math.round((lastCue.endSec + 0.4) * 10) / 10 : 0;
      const shiftedCues = newCues.map((c) => ({
        ...c,
        startSec: Math.round((c.startSec + timeOffset) * 10) / 10,
        endSec: Math.round((c.endSec + timeOffset) * 10) / 10,
      }));
      setCues([...cues, ...shiftedCues]);
      setMasterAudioBase64(null);
      showToast(`ເພີ່ມ ${shiftedCues.length} ທ່ອນ ຕໍ່ທ້າຍທາມລາຍຮຽບຮ້ອຍແລ້ວ!`);
    }
  };

  // Select a preset script
  const handleSelectPreset = (preset: PresetScript) => {
    const matchedVoice =
      ALL_VOICE_PERSONAS.find((v) => v.id === preset.suggestedVoiceId) ||
      availableVoices[0] ||
      ALL_VOICE_PERSONAS[0];
    setSelectedVoice(matchedVoice);
    setInstruction(preset.suggestedInstruction);

    const newCues: TimelineCue[] = preset.cues.map((c, i) => {
      const cueVoice = c.personaId
        ? ALL_VOICE_PERSONAS.find((v) => v.id === c.personaId) || matchedVoice
        : matchedVoice;
      return {
        id: `cue-${Date.now()}-${i}`,
        startSec: c.startSec,
        endSec: c.endSec,
        text: c.text,
        personaId: cueVoice.id,
        voiceName: cueVoice.voiceName,
        persona: cueVoice.nameLao,
        ageGroup: cueVoice.ageGroup,
        gender: cueVoice.gender,
        emotion: c.emotion,
        instruction: c.instruction || cueVoice.defaultInstruction,
      };
    });

    setCues(newCues);
    setMasterAudioBase64(null);
    setCurrentPlayTime(0);
    setIsPlayingMaster(false);
    showToast(`ໂຫຼດບົດເວົ້າຕົວຢ່າງ: "${preset.titleLao}" ສຳເລັດແລ້ວ!`);
  };

  // Language Mode switcher
  const handleSelectLanguage = (newLang: LanguageMode) => {
    if (newLang === currentLanguage) return;
    setCurrentLanguage(newLang);
    const newVoices = ALL_VOICE_PERSONAS.filter((v) => v.language === newLang);
    const defaultVoice = newVoices[0] || ALL_VOICE_PERSONAS[0];
    setSelectedVoice(defaultVoice);
    setPacing(defaultVoice.defaultPacing || 'normal');

    const defaultInstruction =
      LANGUAGE_INSTRUCTION_TEMPLATES[newLang]?.[0]?.instruction || defaultVoice.defaultInstruction;
    setInstruction(defaultInstruction);

    if (newLang === 'lao') {
      setSelectedFont('phetsarath');
    } else {
      setSelectedFont('noto-sans');
    }

    const newDefaultCues = DEFAULT_CUES_BY_LANG[newLang] || DEFAULT_CUES_BY_LANG.lao;
    setCues(newDefaultCues);
    setMasterAudioBase64(null);
    setCurrentPlayTime(0);
    setIsPlayingMaster(false);

    const langNames = {
      lao: 'ໂໝດພາສາລາວ (Lao Mode) • 12 ສຽງ',
      thai: 'โหมดภาษาไทย (Thai Mode) • 12 เสียง',
      english: 'English Voice Mode • 10 Personas',
    };
    showToast(`ປ່ຽນເປັນ ${langNames[newLang]} ສຳເລັດແລ້ວ!`);
  };

  // Select voice persona
  const handleSelectVoice = (voice: VoicePersona) => {
    const prevVoice = selectedVoice;
    setSelectedVoice(voice);
    setPacing(voice.defaultPacing || 'normal');
    const isClonedTarget = Boolean(voice.isCloned || voice.id.startsWith('clone_'));
    const isUsingDefaultTemplate = (LANGUAGE_INSTRUCTION_TEMPLATES[currentLanguage] || []).some(
      (tpl) => tpl.instruction === instruction
    );
    if (
      isClonedTarget ||
      !instruction ||
      instruction === prevVoice.defaultInstruction ||
      isUsingDefaultTemplate
    ) {
      setInstruction(voice.defaultInstruction);
    }
  };

  // Check if current settings differ from saved settings
  const isSettingsDirty = Boolean(
    !savedSettingsState ||
      savedSettingsState.language !== currentLanguage ||
      savedSettingsState.voiceId !== selectedVoice.id ||
      savedSettingsState.emotion !== emotion ||
      savedSettingsState.pacing !== pacing ||
      savedSettingsState.instruction !== instruction ||
      (savedSettingsState.font && savedSettingsState.font !== selectedFont) ||
      (savedSettingsState.fontScale && savedSettingsState.fontScale !== fontScale)
  );

  // Save current system settings (language, voice, emotion, pacing, instruction, font) to localStorage
  const handleSaveSettings = () => {
    const now = new Date();
    const timeFormatted = `${now.toLocaleTimeString('lo-LA', {
      hour: '2-digit',
      minute: '2-digit',
    })} (${now.toLocaleDateString('lo-LA')})`;

    const toSave: SavedSystemSettings = {
      language: currentLanguage,
      voiceId: selectedVoice.id,
      emotion,
      pacing,
      instruction,
      font: selectedFont,
      fontScale,
      savedAt: timeFormatted,
    };

    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(toSave));
      setSavedSettingsState(toSave);
      showToast(
        `ບັນທຶກການຕັ້ງຄ່າລະບົບຮຽບຮ້ອຍແລ້ວ! (ພາສາ: ${currentLanguage}, ສຽງ: ${selectedVoice.nameLao}, ຄວາມໄວ: ${pacing}, ນ້ຳສຽງ: ${emotion}) ລະບົບຈະຈື່ຄ່າເຫຼົ່ານີ້ໄວ້ຮອບໜ້າອັດຕະໂນມັດ.`
      );
    } catch (err: any) {
      console.error('Error saving settings to localStorage:', err);
      showToast('ບໍ່ສາມາດບັນທຶກການຕັ້ງຄ່າລົງບຣາວເຊີໄດ້', 'error');
    }
  };

  // Restore saved system settings
  const handleRestoreSettings = () => {
    const saved = getStoredSettings();
    if (!saved) {
      showToast('ຍັງບໍ່ມີການຕັ້ງຄ່າທີ່ບັນທຶກໄວ້ກ່ອນໜ້ານີ້', 'error');
      return;
    }

    if (saved.language) {
      setCurrentLanguage(saved.language);
    }
    const matchedVoice = combinedVoices.find((v) => v.id === saved.voiceId);
    if (matchedVoice) setSelectedVoice(matchedVoice);
    if (saved.emotion) setEmotion(saved.emotion);
    if (saved.pacing) setPacing(saved.pacing);
    if (saved.instruction !== undefined) setInstruction(saved.instruction);
    if (saved.font) setSelectedFont(saved.font);
    if (saved.fontScale) setFontScale(saved.fontScale);

    setSavedSettingsState(saved);
    showToast(`ໂຫຼດການຕັ້ງຄ່າທີ່ບັນທຶກໄວ້ສຳເລັດແລ້ວ! (ສຽງ: ${matchedVoice?.nameLao || saved.voiceId})`);
  };

  // Reset to factory defaults
  const handleResetDefaults = () => {
    const defaultVoice = availableVoices[0] || ALL_VOICE_PERSONAS[0];
    setSelectedVoice(defaultVoice);
    setEmotion('natural');
    setPacing(defaultVoice.defaultPacing);
    setInstruction(
      LANGUAGE_INSTRUCTION_TEMPLATES[currentLanguage]?.[0]?.instruction || defaultVoice.defaultInstruction
    );
    setSelectedFont(currentLanguage === 'lao' ? 'phetsarath' : 'noto-sans');
    setFontScale('normal');
    showToast('ຣີເຊັດເປັນຄ່າເລີ່ມຕົ້ນໂຮງງານແລ້ວ (ກົດ "ບັນທຶກການຕັ້ງຄ່າລະບົບ" ຖ້າຕ້ອງການໃຫ້ຈື່ຄ່ານີ້)');
  };

  // Synthesize Entire Timeline (Master Mix) with automatic Pre-flight verification
  const handleSynthesizeTimeline = async (bypassPreflight = false, verifiedCues?: TimelineCue[]) => {
    const targetCues = verifiedCues || cues;
    if (targetCues.length === 0) return;

    if (!bypassPreflight) {
      setIsSynthesizing(true);
      try {
        const verifyRes = await fetch('/api/tts/preflight-verify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ cues: targetCues }),
        });
        const verifyData = await verifyRes.json();

        if (!verifyData.isClean && Array.isArray(verifyData.issues) && verifyData.issues.length > 0) {
          setIsSynthesizing(false);
          setPreflightIssues(verifyData.issues);
          setPreflightConvertedCues(verifyData.convertedCues || targetCues);
          setIsPreflightModalOpen(true);
          return;
        }
      } catch (err: any) {
        console.warn('Preflight verify warning, continuing with current cues:', err);
      }
    }

    await executeMasterSynthesis(targetCues);
  };

  const executeMasterSynthesis = async (cuesToSynthesize: TimelineCue[]) => {
    setIsSynthesizing(true);
    try {
      const response = await fetch('/api/tts/generate-timeline', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cues: cuesToSynthesize,
          masterVoice: selectedVoice.voiceName,
          globalInstruction: instruction,
          language: currentLanguage,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'ບໍ່ສາມາດສ້າງທາມລາຍສຽງໄດ້');
      }

      setMasterAudioBase64(data.masterAudioBase64);
      setMasterDuration(data.totalDuration || 10);
      setMasterIsFallback(Boolean(data.isFallback));
      setMasterCloudErrorReason(data.cloudErrorReason || null);
      setCurrentPlayTime(0);

      // Cache individual cue audios and sync aligned startSec/endSec if returned
      if (Array.isArray(data.cues)) {
        setCues((prev) =>
          prev.map((cue) => {
            const found = data.cues.find((c: any) => c.id === cue.id);
            if (found && found.audioBase64) {
              return {
                ...cue,
                startSec: typeof found.startSec === 'number' ? found.startSec : cue.startSec,
                endSec: typeof found.endSec === 'number' ? found.endSec : cue.endSec,
                audioBase64: found.audioBase64,
                actualDuration: found.actualDuration,
              };
            }
            return cue;
          })
        );
      }

      setIsPlayingMaster(true);
      showToast('ສັງເຄາະສຽງທາມລາຍ Master 100% ສຳເລັດແລ້ວ!');
    } catch (error: any) {
      console.error(error);
      showToast(error.message || 'ເກີດຂໍ້ຜິດພາດໃນການສ້າງສຽງ ທ່ານສາມາດກົດ "ຟັງສຽງເວົ້າແທ້" ໄດ້ທັນທີ', 'error');
      setMasterIsFallback(true);
      setMasterCloudErrorReason('API_QUOTA_OR_TIMEOUT');
    } finally {
      setIsSynthesizing(false);
    }
  };

  const handleConfirmPreflightAndGenerate = (updatedCues?: TimelineCue[]) => {
    setIsPreflightModalOpen(false);
    const finalCues = updatedCues || preflightConvertedCues || cues;
    setCues(finalCues);
    executeMasterSynthesis(finalCues);
  };

  // Preview a single cue solo with articulate speech synthesis support
  const handlePreviewCue = async (cue: TimelineCue) => {
    // If already playing this cue, stop it
    if (previewingCueId === cue.id) {
      if (cueAudioRef.current) {
        cueAudioRef.current.pause();
      }
      setPreviewingCueId(null);
      return;
    }

    if (!cue.text.trim()) {
      showToast('ກະລຸນາປ້ອນຂໍ້ຄວາມສຳລັບທ່ອນນີ້ກ່ອນ', 'error');
      return;
    }

    setPreviewingCueId(cue.id);

    try {
      let audioData = cue.audioBase64;
      let isFallbackCue = false;

      if (!audioData) {
        // Request single cue audio from backend
        const res = await fetch('/api/tts/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: cue.text,
            voiceName: cue.voiceName || selectedVoice.voiceName,
            persona: cue.persona || selectedVoice.nameLao,
            ageGroup: cue.ageGroup || selectedVoice.ageGroup,
            gender: cue.gender || selectedVoice.gender,
            emotion: cue.emotion || emotion,
            pacing,
            instruction: cue.instruction ? `${instruction}. ${cue.instruction}` : instruction,
            language: currentLanguage,
          }),
        });

        const data = await res.json();
        if (!res.ok) throw new Error(data.error);

        audioData = data.audioBase64;
        isFallbackCue = Boolean(data.isFallback);

        // Save to cue state
        setCues((prev) =>
          prev.map((c) =>
            c.id === cue.id ? { ...c, audioBase64: audioData, actualDuration: data.duration } : c
          )
        );
      }

      if (audioData) {
        if (!cueAudioRef.current) {
          cueAudioRef.current = new Audio();
        }
        const audio = cueAudioRef.current;
        audio.src = `data:audio/wav;base64,${audioData}`;
        audio.onended = () => setPreviewingCueId(null);
        audio.onerror = () => setPreviewingCueId(null);
        await audio.play();
      } else {
        setPreviewingCueId(null);
      }
    } catch (err: any) {
      console.error('Error previewing cue:', err);
      showToast(err.message || 'ເກີດຂໍ້ຜິດພາດໃນການຫຼິ້ນສຽງ', 'error');
      setPreviewingCueId(null);
    }
  };

  // AI Script Optimizer: Takes all current cue texts and polishes them into native cues
  const handleOptimizeScript = async () => {
    const fullText = cues.map((c) => c.text).filter(Boolean).join(' ');
    if (!fullText.trim()) {
      showToast('ກະລຸນາປ້ອນບົດເວົ້າໃນທາມລາຍກ່ອນ', 'error');
      return;
    }

    setIsOptimizing(true);
    try {
      const res = await fetch('/api/tts/optimize-script', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rawScript: fullText,
          targetStyle: emotion,
          language: currentLanguage,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      if (data.recommendedAiInstruction) {
        setInstruction(data.recommendedAiInstruction);
      }

      if (Array.isArray(data.timelineCues) && data.timelineCues.length > 0) {
        const newCues: TimelineCue[] = data.timelineCues.map((tc: any, i: number) => ({
          id: `cue-${Date.now()}-${i}`,
          startSec: tc.startSec ?? i * 3.5,
          endSec: tc.endSec ?? (i + 1) * 3.5,
          text: tc.text || '',
          voiceName: selectedVoice.voiceName,
          persona: selectedVoice.nameLao,
          emotion: tc.emotion || emotion,
          instruction: tc.pacingNote || '',
        }));
        setCues(newCues);
        setMasterAudioBase64(null);
        showToast('AI ໄດ້ເກົາບົດເວົ້າ ແລະ ແບ່ງທາມລາຍຕາມວິນາທີໃຫ້ຮຽບຮ້ອຍແລ້ວ!');
      }
    } catch (err: any) {
      console.error(err);
      showToast(err.message || 'ເກີດຂໍ້ຜິດພາດໃນການວິເຄາະບົດເວົ້າ', 'error');
    } finally {
      setIsOptimizing(false);
    }
  };

  // Insert particle/breath tag into instruction or active cue
  const handleInsertParticle = (particle: string) => {
    setInstruction((prev) => (prev ? `${prev} ${particle}` : particle));
    showToast(`ເພີ່ມແທັກ "${particle}" ໃສ່ຄຳສັ່ງ AI ແລ້ວ`);
  };

  const fontClass =
    selectedFont === 'phetsarath'
      ? 'font-phetsarath'
      : selectedFont === 'noto-sans'
      ? 'font-noto-sans'
      : 'font-noto-serif';

  const scaleClass =
    fontScale === 'large'
      ? 'text-scale-large'
      : fontScale === 'medium'
      ? 'text-scale-medium'
      : 'text-scale-normal';

  return (
    <div className={`min-h-screen bg-[#0d1117] text-gray-100 flex flex-col selection:bg-amber-500 selection:text-gray-950 pb-28 ${fontClass} ${scaleClass}`}>
      {/* Header */}
      <Header
        currentLanguage={currentLanguage}
        onSelectLanguage={handleSelectLanguage}
        availablePresets={availablePresets}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onSelectPreset={handleSelectPreset}
        onOpenGuide={() => setIsGuideOpen(true)}
        onOpenFilterModal={() => setIsFilterModalOpen(true)}
        onOpenBudgetModal={() => setIsBudgetModalOpen(true)}
        selectedFont={selectedFont}
        setSelectedFont={setSelectedFont}
        fontScale={fontScale}
        setFontScale={setFontScale}
      />

      {/* Toast Alert */}
      {toastMessage && (
        <div className="fixed top-18 right-4 z-50 animate-fadeIn">
          <div
            className={`flex items-center gap-2 px-4 py-3 rounded-xl shadow-2xl border text-xs font-medium ${
              toastMessage.type === 'success'
                ? 'bg-emerald-950/90 border-emerald-500/50 text-emerald-200'
                : 'bg-rose-950/90 border-rose-500/50 text-rose-200'
            }`}
          >
            {toastMessage.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-400" />
            )}
            <span>{toastMessage.text}</span>
          </div>
        </div>
      )}

      {/* Main Studio Container */}
      <main className="max-w-7xl mx-auto px-3 sm:px-4 lg:px-8 py-3.5 w-full space-y-3.5 flex-1">
        {activeTab !== 'clone' && (
          <>
            {/* Unified Language & Settings Bar */}
            <SystemSettingsBar
              currentLanguage={currentLanguage}
              onSelectLanguage={handleSelectLanguage}
              selectedVoice={selectedVoice}
              emotion={emotion}
              pacing={pacing}
              instruction={instruction}
              onSaveSettings={handleSaveSettings}
              onRestoreSettings={handleRestoreSettings}
              onResetDefaults={handleResetDefaults}
              lastSavedAt={savedSettingsState?.savedAt || null}
              isDirty={isSettingsDirty}
              hasSavedSettings={Boolean(savedSettingsState)}
            />

            {/* Compact Voice Persona Selector (Expandable Grid) */}
            <VoiceSelector
              currentLanguage={currentLanguage}
              availableVoices={availableVoices}
              selectedVoice={selectedVoice}
              onSelectVoice={handleSelectVoice}
              pacing={pacing}
              setPacing={setPacing}
              emotion={emotion}
              setEmotion={setEmotion}
              onSaveSettings={handleSaveSettings}
            />

            {/* Collapsible AI Prompt Instruction Director */}
            <InstructionDirector
              currentLanguage={currentLanguage}
              instruction={instruction}
              setInstruction={setInstruction}
              onInsertParticle={handleInsertParticle}
              onOptimizeScript={activeTab === 'timeline' ? handleOptimizeScript : undefined}
              isOptimizing={isOptimizing}
              onSaveSettings={handleSaveSettings}
              isSaved={!isSettingsDirty}
            />
          </>
        )}

        {/* Mode Switch Content */}
        {activeTab === 'timeline' && (
          <TimelineCueSheet
            currentLanguage={currentLanguage}
            availableVoices={availableVoices}
            cues={cues}
            setCues={setCues}
            masterVoice={selectedVoice}
            currentPlayTime={currentPlayTime}
            isPlayingMaster={isPlayingMaster}
            onSynthesizeTimeline={handleSynthesizeTimeline}
            isSynthesizing={isSynthesizing}
            onPreviewCue={handlePreviewCue}
            previewingCueId={previewingCueId}
            onOpenFilterModal={() => setIsFilterModalOpen(true)}
          />
        )}

        {activeTab === 'single' && (
          <QuickScriptStudio
            language={currentLanguage}
            selectedVoice={selectedVoice}
            instruction={instruction}
            emotion={emotion}
            pacing={pacing}
            onInsertParticle={handleInsertParticle}
            onSendChunksToTimeline={(newCues) => {
              setCues(newCues);
              setMasterAudioBase64(null);
              setCurrentPlayTime(0);
              setIsPlayingMaster(false);
              setActiveTab('timeline');
              showToast(`Sent ${newCues.length} Google AI safe chunks to Timeline!`);
            }}
          />
        )}

        {activeTab === 'dialogue' && (
          <DialogueStudio
            currentLanguage={currentLanguage}
            customVoices={customVoices}
          />
        )}

        {activeTab === 'clone' && (
          <VoiceCloningStudio
            currentLanguage={currentLanguage}
            onVoiceCreated={handleVoiceCreated}
            onSelectVoice={handleSelectVoice}
            customVoices={customVoices}
            onDeleteCustomVoice={handleDeleteCustomVoice}
            onNavigateToTab={(tab) => setActiveTab(tab)}
          />
        )}
      </main>

      {/* Sticky Bottom Master Audio Player (Always available when cues exist in timeline mode) */}
      {(masterAudioBase64 || cues.length > 0) && activeTab === 'timeline' && (
        <div className="max-w-7xl mx-auto px-4 lg:px-8 w-full">
          <AudioMasterPlayer
            audioBase64={masterAudioBase64}
            totalDuration={masterDuration || (cues.length > 0 ? cues[cues.length - 1].endSec : 10)}
            cues={cues}
            currentPlayTime={currentPlayTime}
            setCurrentPlayTime={setCurrentPlayTime}
            isPlaying={isPlayingMaster}
            setIsPlaying={setIsPlayingMaster}
            voiceNameLao={selectedVoice.nameLao}
            isFallback={masterIsFallback || !masterAudioBase64}
            cloudErrorReason={masterCloudErrorReason}
            onTriggerSynthesizeTimeline={() => executeMasterSynthesis(cues)}
            isSynthesizing={isSynthesizing}
          />
        </div>
      )}

      {/* AI Skill & Pro Production Guide Modal */}
      <LaoPhoneticsGuideModal
        isOpen={isGuideOpen}
        onClose={() => setIsGuideOpen(false)}
        currentLanguage={currentLanguage}
      />

      {/* Smart Text Filter & Splitter Modal */}
      <TextFilterModal
        isOpen={isFilterModalOpen}
        onClose={() => setIsFilterModalOpen(false)}
        onApplyCues={handleApplyFilteredCues}
        masterVoice={selectedVoice}
      />

      {/* 100% Pre-Flight Verification Modal */}
      <PreflightVerificationModal
        isOpen={isPreflightModalOpen}
        onClose={() => setIsPreflightModalOpen(false)}
        issues={preflightIssues}
        convertedCues={preflightConvertedCues}
        onConfirmAndGenerate={handleConfirmPreflightAndGenerate}
        isSynthesizing={isSynthesizing}
      />

      {/* Monthly $20.00 API Budget Guard Modal */}
      <BudgetModal
        isOpen={isBudgetModalOpen}
        onClose={() => setIsBudgetModalOpen(false)}
        onBudgetUpdated={(newLimit) =>
          showToast(`ອັບເດດງົບປະມານ API ເປັນ $${newLimit.toFixed(2)}/ເດືອນ ສຳເລັດແລ້ວ!`)
        }
      />
    </div>
  );
}
