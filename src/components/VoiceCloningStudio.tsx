import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Tabs, TabList, Tab, TabPanel, Checkbox } from 'react-aria-components';
import {
  Microphone01,
  UploadCloud02,
  Play,
  StopSquare,
  Stars01,
  Trash01,
  Download01,
  ArrowRight,
  ShieldTick,
  VolumeMax,
  Check,
  RefreshCw01,
  XClose,
  FileCheck02,
} from '@untitledui/icons';
import { VoicePersona, LanguageMode } from '../types';
import { downloadBase64Wav } from '../utils/exportUtils';
import {
  VOICE_CLONE_LIMITS,
  isSupportedAudioMimeOrName,
  validateVoiceCloneMetadata,
  validateAudioSampleSizeAndDuration,
} from '../utils/voiceCloneValidation';
import { UntitledButton } from './untitled/Button';
import { UntitledAlert } from './untitled/Alert';
import { UntitledProgressBar } from './untitled/ProgressBar';
import { UntitledFileDropZone } from './untitled/FileDropZone';
import { UntitledBadge } from './untitled/Badge';

interface VoiceCloningStudioProps {
  currentLanguage: LanguageMode;
  onVoiceCreated: (clonedVoice: VoicePersona, alreadySavedOnServer?: boolean) => void;
  onSelectVoice: (voice: VoicePersona) => void;
  customVoices: VoicePersona[];
  onDeleteCustomVoice?: (voiceId: string) => void | Promise<void>;
  onNavigateToTab?: (tab: 'timeline' | 'single' | 'dialogue') => void;
}

const SAMPLE_READING_SCRIPTS: Record<
  LanguageMode | 'isan',
  { title: string; script: string; desc: string }
> = {
  lao: {
    title: '🇱🇦 ບົດອ່ານຕົວຢ່າງພາສາລາວ',
    script:
      'ສະບາຍດີ! ຂ້າພະເຈົ້າກຳລັງອັດສຽງຕົວຢ່າງ ເພື່ອສ້າງໂປຣໄຟລ໌ສຽງ AI ສ່ວນຕົວ. ສຽງເວົ້າຕ້ອງຊັດເຈນ ທຳມະຊາດ ມີຄວາມອົບອຸ່ນ ແລະ ອອກສຽງວັນນະຍຸດ 5 ສຽງຂອງພາສາລາວໃຫ້ຖືກຕ້ອງຕາມຈັງຫວະພື້ນເມືອງ.',
    desc: 'ອ່ານດ້ວຍນ້ຳສຽງປົກກະຕິ ໄລຍະຫ່າງຈາກໄມ 15–20 ຊມ (ແນະນຳ 15–60 ວິນາທີ)',
  },
  thai: {
    title: '🇹🇭 บทอ่านตัวอย่างภาษาไทย',
    script:
      'สวัสดีครับ/ค่ะ ข้าพเจ้ากำลังบันทึกเสียงตัวอย่างเพื่อสร้างโปรไฟล์เสียง AI ประจำตัว การออกเสียงชัดถ้อยชัดคำ วรรณยุกต์ครบทั้ง 5 เสียง จังหวะการพูดเป็นธรรมชาติ นุ่มนวล และสื่ออารมณ์ได้อย่างจริงใจครับ/ค่ะ',
    desc: 'อ่านด้วยจังหวะพูดธรรมชาติ ห่างไมค์ประมาณ 1 คืบ (แนะนำ 15–60 วินาที)',
  },
  isan: {
    title: '🌾 บทอ่านตัวอย่างภาษาอีสาน',
    script:
      'สวัสดีครับ/ค่ะ พี่น้องชาวอีสานสู่คู่สู่คน ข้อยกำลังอัดเสียงตัวอย่างเพื่อเฮ็ดโปรไฟล์เสียง AI สำเนียงบ้านเฮา เว้าจาชัดเจน จังหวะอบอุ่นเป็นกันเองเด้อครับ!',
    desc: 'เว้าด้วยสำเนียงอีสานแท้ จังหวะม่วนซื่นเป็นกันเอง (แนะนำ 15–60 วินาที)',
  },
  english: {
    title: '🇺🇸 English Calibration Passage',
    script:
      'Hello and welcome. I am recording this clear vocal sample so Gemini can analyze my pitch, cadence, warmth, and natural breathing rhythm for personalized speech synthesis.',
    desc: 'Speak steadily in a quiet room, 15–60 seconds recommended.',
  },
};

const UI_COPY: Record<
  LanguageMode,
  {
    title: string;
    subtitle: string;
    howItWorks: string;
    demoBtn: string;
    step1: string;
    step2: string;
    recordTab: string;
    uploadTab: string;
    startRec: string;
    stopRec: string;
    recHint: string;
    recActive: string;
    dropTitle: string;
    dropSub: string;
    dropHint: string;
    clearSample: string;
    nameLabel: string;
    namePlaceholder: string;
    langLabel: string;
    genderLabel: string;
    male: string;
    female: string;
    ageLabel: string;
    styleLabel: string;
    stylePlaceholder: string;
    consentTitle: string;
    consentBody: string;
    createBtn: string;
    cancelBtn: string;
    retryBtn: string;
    testTitle: string;
    testVoiceLabel: string;
    testTextLabel: string;
    testBtn: string;
    testGenerating: string;
    useInScript: string;
    useInTimeline: string;
    vaultTitle: string;
    vaultSavedBadge: string;
    vaultEmptyTitle: string;
    vaultEmptyBody: string;
    playSample: string;
    stopSample: string;
    testVoiceBtn: string;
    useVoiceBtn: string;
    deleteConfirm: string;
    shortSampleTip: string;
  }
> = {
  lao: {
    title: 'ສະຕູດິໂອໂຄລນໂປຣໄຟລ໌ສຽງ AI',
    subtitle: 'ອັດສຽງ ຫຼື ອັບໂຫຼດຕົວຢ່າງ (15–60 ວິນາທີ) ເພື່ອໃຫ້ Gemini ວິເຄາະໂທນສຽງ ຈັງຫວະ ແລະ ສ້າງໂປຣໄຟລ໌ສຽງສ່ວນຕົວ',
    howItWorks: 'ວິທີເຮັດວຽກ: Gemini ວິເຄາະໄຟລ໌ສຽງຕົວຈິງຂອງເຈົ້າ (ລະດັບສຽງ, ຄວາມອົບອຸ່ນ, ຈັງຫວະ) ແລ້ວຈັບຄູ່ & ປັບຈູນສຽງ TTS ໃຫ້ໃກ້ຄຽງທີ່ສຸດ (ໄຟລ໌ຕົວຢ່າງຖືກເກັບສ່ວນຕົວຕາມເຊສຊັນ).',
    demoBtn: 'ໂຫຼດສຽງຕົວຢ່າງ (Demo)',
    step1: '1. ຕົວຢ່າງສຽງເວົ້າ (Sample Audio)',
    step2: '2. ລາຍລະອຽດໂປຣໄຟລ໌ສຽງ (Voice Profile)',
    recordTab: 'ອັດສຽງຜ່ານໄມ',
    uploadTab: 'ອັບໂຫຼດໄຟລ໌',
    startRec: 'ເລີ່ມອັດສຽງ',
    stopRec: 'ຢຸດອັດສຽງ',
    recHint: 'ແນະນຳ 15–60 ວິນາທີ (ຂັ້ນຕ່ຳ 3 ວິນາທີ)',
    recActive: 'ກຳລັງອັດສຽງ... ອ່ານບົດຕົວຢ່າງຂ້າງເທິງໃຫ້ຊັດເຈນ',
    dropTitle: 'ຄລິກເລືອກໄຟລ໌ ຫຼື ລາກໄຟລ໌ສຽງມາວາງທີ່ນີ້',
    dropSub: 'ຮອງຮັບ WAV, MP3, M4A, OGG, WebM, FLAC',
    dropHint: 'ຂະໜາດສູງສຸດ 10 MB • ຄວາມຍາວ 3 ວິນາທີ – 3 ນາທີ',
    clearSample: 'ລຶບຕົວຢ່າງ',
    nameLabel: 'ຊື່ໂປຣໄຟລ໌ສຽງ',
    namePlaceholder: 'ຕົວຢ່າງ: ສຽງເລົ່າເລື່ອງຂອງຂ້ອຍ',
    langLabel: 'ພາສາ & ສຳນຽງ',
    genderLabel: 'ເພດສຽງ',
    male: 'ຜູ້ຊາຍ (Male)',
    female: 'ຜູ້ຍິງ (Female)',
    ageLabel: 'ຊ່ວງໄວ',
    styleLabel: 'ລັກສະນະການເວົ້າເພີ່ມເຕີມ (Optional)',
    stylePlaceholder: 'ຕົວຢ່າງ: ອົບອຸ່ນ, ຊັດເຈນ, ເລົ່າເລື່ອງສະບາຍໆ',
    consentTitle: 'ຢືນຢັນສິດທິສຽງ (Voice Consent)',
    consentBody: 'ຂ້າພະເຈົ້າຢືນຢັນວ່າເປັນເຈົ້າຂອງສຽງນີ້ ຫຼື ໄດ້ຮັບອະນຸຍາດຢ່າງຖືກຕ້ອງໃນການສ້າງໂປຣໄຟລ໌ສຽງ AI.',
    createBtn: 'ວິເຄາະສຽງ & ສ້າງໂປຣໄຟລ໌',
    cancelBtn: 'ຍົກເລີກ',
    retryBtn: 'ລອງໃໝ່',
    testTitle: 'ທົດສອບສຽງໂຄລນ (Preview)',
    testVoiceLabel: 'ເລືອກສຽງທີ່ຈະທົດສອບ',
    testTextLabel: 'ຂໍ້ຄວາມທົດສອບ',
    testBtn: 'ສ້າງສຽງທົດສອບ',
    testGenerating: 'ກຳລັງສັງເຄາະ...',
    useInScript: 'ໃຊ້ໃນບົດເວົ້າ',
    useInTimeline: 'ໃຊ້ໃນທາມລາຍ',
    vaultTitle: 'ຄັງສຽງຂອງຂ້ອຍ',
    vaultSavedBadge: 'ບັນທຶກສ່ວນຕົວ',
    vaultEmptyTitle: 'ຍັງບໍ່ມີສຽງໂຄລນ',
    vaultEmptyBody: 'ອັດສຽງ ຫຼື ອັບໂຫຼດໄຟລ໌ດ້ານຊ້າຍ ເພື່ອສ້າງໂປຣໄຟລ໌ສຽງທຳອິດຂອງເຈົ້າ.',
    playSample: 'ຟັງຕົ້ນສະບັບ',
    stopSample: 'ຢຸດ',
    testVoiceBtn: 'ທົດສອບ',
    useVoiceBtn: 'ໃຊ້ສຽງນີ້',
    deleteConfirm: 'ຢືນຢັນລຶບ?',
    shortSampleTip: 'ຕົວຢ່າງສັ້ນກວ່າ 15 ວິນາທີ — ໃຊ້ງານໄດ້ແຕ່ແນະນຳ 15–60 ວິນາທີເພື່ອການວິເຄາະທີ່ແມ່ນຍຳຂຶ້ນ.',
  },
  thai: {
    title: 'สตูดิโอโคลนโปรไฟล์เสียง AI',
    subtitle: 'อัดเสียงหรืออัปโหลดตัวอย่าง (15–60 วินาที) ให้ Gemini วิเคราะห์โทนเสียง จังหวะ และสร้างโปรไฟล์เสียงส่วนตัว',
    howItWorks: 'วิธีการทำงาน: Gemini วิเคราะห์ไฟล์เสียงจริงของคุณ (ระดับเสียง ความอบอุ่น จังหวะการพูด) แล้วจับคู่และปรับจูนเสียง TTS ให้ใกล้เคียงที่สุด โดยไฟล์ต้นฉบับถูกแยกเก็บส่วนตัวตามเซสชันของคุณ',
    demoBtn: 'โหลดเสียงตัวอย่าง (Demo)',
    step1: '1. ตัวอย่างเสียงพูด (Sample Audio)',
    step2: '2. ตั้งค่าโปรไฟล์เสียง (Voice Profile)',
    recordTab: 'อัดเสียงจากไมค์',
    uploadTab: 'อัปโหลดไฟล์',
    startRec: 'เริ่มอัดเสียง',
    stopRec: 'หยุดอัดเสียง',
    recHint: 'แนะนำ 15–60 วินาที (ขั้นต่ำ 3 วินาที)',
    recActive: 'กำลังอัดเสียง... กรุณาอ่านบทตัวอย่างด้านบนให้ชัดเจน',
    dropTitle: 'คลิกเลือกไฟล์ หรือลากไฟล์เสียงมาวางที่นี่',
    dropSub: 'รองรับ WAV, MP3, M4A, OGG, WebM, FLAC',
    dropHint: 'ขนาดสูงสุด 10 MB • ความยาว 3 วินาที – 3 นาที',
    clearSample: 'ลบตัวอย่าง',
    nameLabel: 'ชื่อโปรไฟล์เสียง',
    namePlaceholder: 'เช่น เสียงเล่าเรื่องของฉัน',
    langLabel: 'ภาษา & สำเนียง',
    genderLabel: 'เพศเสียง',
    male: 'ผู้ชาย (Male)',
    female: 'ผู้หญิง (Female)',
    ageLabel: 'ช่วงวัย',
    styleLabel: 'ลักษณะการพูดเพิ่มเติม (ไม่บังคับ)',
    stylePlaceholder: 'เช่น น้ำเสียงอบอุ่น ชัดถ้อยชัดคำ เล่าเรื่องเป็นธรรมชาติ',
    consentTitle: 'ยืนยันสิทธิ์เจ้าของเสียง (Voice Consent)',
    consentBody: 'ข้าพเจ้ายืนยันว่าเป็นเจ้าของเสียงนี้หรือได้รับอนุญาตอย่างถูกต้องในการสร้างโปรไฟล์เสียง AI',
    createBtn: 'วิเคราะห์เสียง & สร้างโปรไฟล์',
    cancelBtn: 'ยกเลิก',
    retryBtn: 'ลองใหม่',
    testTitle: 'ทดสอบพูดด้วยเสียงโคลน (Preview)',
    testVoiceLabel: 'เลือกเสียงสำหรับทดสอบ',
    testTextLabel: 'ข้อความทดสอบ',
    testBtn: 'สร้างเสียงทดสอบ',
    testGenerating: 'กำลังสร้างเสียง...',
    useInScript: 'ใช้ในบทพูด',
    useInTimeline: 'ใช้ในไทม์ไลน์',
    vaultTitle: 'คลังเสียงส่วนตัวของฉัน',
    vaultSavedBadge: 'บันทึกส่วนตัว',
    vaultEmptyTitle: 'ยังไม่มีโปรไฟล์เสียงที่บันทึกไว้',
    vaultEmptyBody: 'อัดเสียงหรืออัปโหลดไฟล์ทางด้านซ้าย เพื่อสร้างโปรไฟล์เสียงแรกของคุณ',
    playSample: 'ฟังต้นฉบับ',
    stopSample: 'หยุด',
    testVoiceBtn: 'ทดสอบ',
    useVoiceBtn: 'ใช้เสียงนี้',
    deleteConfirm: 'ยืนยันลบ?',
    shortSampleTip: 'ตัวอย่างสั้นกว่า 15 วินาที — ใช้งานได้แต่แนะนำ 15–60 วินาทีเพื่อให้ Gemini วิเคราะห์ได้แม่นยำขึ้น',
  },
  english: {
    title: 'AI Voice Profile Cloning',
    subtitle: 'Record or upload a 15–60s vocal sample so Gemini analyzes your pitch, warmth, and cadence to build a reusable voice profile.',
    howItWorks: 'How it works: Gemini multimodal audio analysis inspects your recording and steers the closest Gemini TTS base voice with custom acoustic directives. Reference audio is kept private to your browser session.',
    demoBtn: 'Load Demo Voice',
    step1: '1. Reference Voice Sample',
    step2: '2. Voice Profile Settings',
    recordTab: 'Record Mic',
    uploadTab: 'Upload File',
    startRec: 'Start Recording',
    stopRec: 'Stop Recording',
    recHint: '15–60 seconds recommended (3s minimum)',
    recActive: 'Recording in progress… read the sample passage clearly.',
    dropTitle: 'Click to upload or drag and drop audio',
    dropSub: 'WAV, MP3, M4A, OGG, WebM, or FLAC',
    dropHint: 'Max 10 MB • Duration 3s – 3 min',
    clearSample: 'Remove',
    nameLabel: 'Voice display name',
    namePlaceholder: 'e.g., My Narrator Voice',
    langLabel: 'Language & accent',
    genderLabel: 'Speaker gender',
    male: 'Male',
    female: 'Female',
    ageLabel: 'Age group',
    styleLabel: 'Additional style notes (optional)',
    stylePlaceholder: 'e.g., Warm conversational storyteller with steady pacing',
    consentTitle: 'Voice rights & consent',
    consentBody: 'I confirm this is my own voice or I have explicit permission from the speaker to create a personalized AI voice profile.',
    createBtn: 'Analyze Sample & Create Voice',
    cancelBtn: 'Cancel',
    retryBtn: 'Retry',
    testTitle: 'Test Cloned Voice',
    testVoiceLabel: 'Active voice to preview',
    testTextLabel: 'Preview text',
    testBtn: 'Generate Preview',
    testGenerating: 'Synthesizing…',
    useInScript: 'Use in Script Studio',
    useInTimeline: 'Use in Timeline',
    vaultTitle: 'Saved Voice Profiles',
    vaultSavedBadge: 'Session Private',
    vaultEmptyTitle: 'No saved voice profiles yet',
    vaultEmptyBody: 'Record or upload a voice sample on the left, or load a demo profile to test the workflow.',
    playSample: 'Sample',
    stopSample: 'Stop',
    testVoiceBtn: 'Preview',
    useVoiceBtn: 'Use',
    deleteConfirm: 'Confirm?',
    shortSampleTip: 'Clip is under 15s. It meets the 3s minimum, though 15–60s yields richer acoustic analysis.',
  },
};

function formatClock(sec: number): string {
  const safe = Math.max(0, Math.round(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function measureAudioBlobDuration(url: string): Promise<number | null> {
  return new Promise((resolve) => {
    const audio = new Audio();
    audio.preload = 'metadata';
    let settled = false;
    const finish = (val: number | null) => {
      if (settled) return;
      settled = true;
      audio.onloadedmetadata = null;
      audio.onerror = null;
      audio.src = '';
      resolve(val);
    };
    const timer = setTimeout(() => finish(null), 4000);
    audio.onloadedmetadata = () => {
      clearTimeout(timer);
      const dur = audio.duration;
      if (Number.isFinite(dur) && dur > 0) {
        finish(Math.round(dur * 10) / 10);
      } else {
        finish(null);
      }
    };
    audio.onerror = () => {
      clearTimeout(timer);
      finish(null);
    };
    audio.src = url;
  });
}

export const VoiceCloningStudio: React.FC<VoiceCloningStudioProps> = ({
  currentLanguage,
  onVoiceCreated,
  onSelectVoice,
  customVoices,
  onDeleteCustomVoice,
  onNavigateToTab,
}) => {
  const copy = UI_COPY[currentLanguage] || UI_COPY.english;

  const [inputMode, setInputMode] = useState<'record' | 'upload'>('record');

  // Form state
  const [cloneName, setCloneName] = useState<string>(
    currentLanguage === 'english' ? 'My Voice' : currentLanguage === 'lao' ? 'ສຽງຂອງຂ້ອຍ' : 'เสียงของฉัน'
  );
  const [cloneLanguage, setCloneLanguage] = useState<LanguageMode>(currentLanguage || 'thai');
  const [cloneGender, setCloneGender] = useState<'male' | 'female'>('male');
  const [cloneAgeGroup, setCloneAgeGroup] = useState<'adult' | 'youth' | 'elderly' | 'child'>('adult');
  const [cloneAccent, setCloneAccent] = useState<string>('standard');
  const [cloneStyleNote, setCloneStyleNote] = useState<string>('');
  const [consentConfirmed, setConsentConfirmed] = useState<boolean>(false);

  // Reference sample state
  const [audioBase64, setAudioBase64] = useState<string | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audioFileName, setAudioFileName] = useState<string | null>(null);
  const [audioByteSize, setAudioByteSize] = useState<number>(0);
  const [audioDurationSec, setAudioDurationSec] = useState<number>(0);
  const [sampleError, setSampleError] = useState<string | null>(null);

  // Recording state
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [recSeconds, setRecSeconds] = useState<number>(0);
  const [micError, setMicError] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recSecondsRef = useRef<number>(0);

  // Audio playback refs (mutually exclusive so clips never collide)
  const [isPlayingSource, setIsPlayingSource] = useState<boolean>(false);
  const sourceAudioRef = useRef<HTMLAudioElement | null>(null);
  const sourceAudioUrlRef = useRef<string | null>(null);

  const [isPlayingTest, setIsPlayingTest] = useState<boolean>(false);
  const testAudioRef = useRef<HTMLAudioElement | null>(null);
  const testAudioSrcRef = useRef<string | null>(null);

  const [playingVaultSampleId, setPlayingVaultSampleId] = useState<string | null>(null);
  const [loadingVaultSampleId, setLoadingVaultSampleId] = useState<string | null>(null);
  const vaultSampleAudioRef = useRef<HTMLAudioElement | null>(null);

  // Cloning request state (with AbortController for cancellation)
  const [isCloning, setIsCloning] = useState<boolean>(false);
  const [cloneProgressPct, setCloneProgressPct] = useState<number>(0);
  const [cloneProgressLabel, setCloneProgressLabel] = useState<string>('');
  const [cloneSuccess, setCloneSuccess] = useState<{
    title: string;
    detail: string;
    mode?: string;
  } | null>(null);
  const [cloneError, setCloneError] = useState<string | null>(null);
  const cloneAbortRef = useRef<AbortController | null>(null);

  // Selected cloned voice for test playground
  const [activePreviewVoiceId, setActivePreviewVoiceId] = useState<string>(
    () => customVoices[0]?.id || ''
  );
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Test speech synthesis state
  const [testText, setTestText] = useState<string>(() =>
    currentLanguage === 'lao'
      ? 'ສະບາຍດີ! ນີ້ແມ່ນສຽງໂປຣໄຟລ໌ AI ຂອງຂ້ອຍເອງ ພ້ອມໃຊ້ງານໃນທຸກບົດເວົ້າແລ້ວ.'
      : currentLanguage === 'english'
      ? 'Hello! This is my personalized AI voice profile, ready for storytelling and narration.'
      : 'สวัสดีครับ/ค่ะ นี่คือโปรไฟล์เสียง AI ของผมเอง พร้อมใช้เล่าเรื่องและทำคลิปได้ทันที!'
  );
  const [isSynthesizingTest, setIsSynthesizingTest] = useState<boolean>(false);
  const [testError, setTestError] = useState<string | null>(null);
  const [testAudioBase64, setTestAudioBase64] = useState<string | null>(null);
  const testAbortRef = useRef<AbortController | null>(null);

  const activePreviewVoice =
    customVoices.find((v) => v.id === activePreviewVoiceId) || customVoices[0] || null;

  // Keep language synced when user switches global app language
  useEffect(() => {
    setCloneLanguage(currentLanguage);
    setCloneAccent('standard');
  }, [currentLanguage]);

  // Keep activePreviewVoiceId valid if voices change (e.g., deleted or newly loaded)
  useEffect(() => {
    if (customVoices.length === 0) {
      setActivePreviewVoiceId('');
    } else if (!customVoices.some((v) => v.id === activePreviewVoiceId)) {
      setActivePreviewVoiceId(customVoices[0].id);
    }
  }, [customVoices, activePreviewVoiceId]);

  // Update sample test text when cloneLanguage changes
  useEffect(() => {
    if (cloneLanguage === 'lao') {
      setTestText('ສະບາຍດີ! ນີ້ແມ່ນສຽງໂປຣໄຟລ໌ AI ຂອງຂ້ອຍເອງ ພ້ອມໃຊ້ງານໃນທຸກບົດເວົ້າແລ້ວ.');
    } else if (cloneLanguage === 'english') {
      setTestText('Hello! This is my personalized AI voice profile, ready for storytelling and narration.');
    } else {
      setTestText('สวัสดีครับ/ค่ะ นี่คือโปรไฟล์เสียง AI ของผมเอง พร้อมใช้เล่าเรื่องและทำคลิปได้ทันที!');
    }
  }, [cloneLanguage]);

  const stopAllAudio = useCallback(() => {
    if (sourceAudioRef.current) {
      sourceAudioRef.current.pause();
      setIsPlayingSource(false);
    }
    if (testAudioRef.current) {
      testAudioRef.current.pause();
      setIsPlayingTest(false);
    }
    if (vaultSampleAudioRef.current) {
      vaultSampleAudioRef.current.pause();
      setPlayingVaultSampleId(null);
    }
  }, []);

  const clearSourceAudio = useCallback(() => {
    if (sourceAudioRef.current) {
      sourceAudioRef.current.pause();
      sourceAudioRef.current.src = '';
      sourceAudioUrlRef.current = null;
      setIsPlayingSource(false);
    }
    if (audioUrl) {
      URL.revokeObjectURL(audioUrl);
    }
    setAudioBase64(null);
    setAudioUrl(null);
    setAudioFileName(null);
    setAudioByteSize(0);
    setAudioDurationSec(0);
    setSampleError(null);
  }, [audioUrl]);

  // Cleanup everything on unmount (mic tracks, object URLs, timers, AbortControllers)
  useEffect(() => {
    return () => {
      if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // ignore
        }
      }
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      }
      if (cloneAbortRef.current) cloneAbortRef.current.abort();
      if (testAbortRef.current) testAbortRef.current.abort();
      if (sourceAudioRef.current) sourceAudioRef.current.pause();
      if (testAudioRef.current) testAudioRef.current.pause();
      if (vaultSampleAudioRef.current) vaultSampleAudioRef.current.pause();
    };
  }, []);

  // Revoke object URL whenever replaced
  useEffect(() => {
    return () => {
      if (audioUrl) {
        URL.revokeObjectURL(audioUrl);
      }
    };
  }, [audioUrl]);

  // Load & validate a Blob or File cleanly (used by both recording and drag-and-drop/file upload)
  const ingestAudioBlob = async (blob: Blob, fileName: string, fallbackDurationSec?: number) => {
    setSampleError(null);
    setCloneError(null);

    if (!isSupportedAudioMimeOrName(blob.type, fileName)) {
      setSampleError('Unsupported audio format. Please upload WAV, MP3, M4A, OGG, WebM, or FLAC.');
      return;
    }

    const sizeCheck = validateAudioSampleSizeAndDuration({ byteLength: blob.size });
    if (sizeCheck) {
      setSampleError(sizeCheck.message);
      return;
    }

    const nextUrl = URL.createObjectURL(blob);
    const measuredDuration = await measureAudioBlobDuration(nextUrl);
    const finalDuration = measuredDuration ?? fallbackDurationSec ?? 0;

    const durationCheck = validateAudioSampleSizeAndDuration({
      byteLength: blob.size,
      durationSec: finalDuration > 0 ? finalDuration : undefined,
    });
    if (durationCheck) {
      URL.revokeObjectURL(nextUrl);
      setSampleError(durationCheck.message);
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => {
      URL.revokeObjectURL(nextUrl);
      setSampleError('Unable to read the selected audio file. Please try another file.');
    };
    reader.onloadend = () => {
      const resultStr = typeof reader.result === 'string' ? reader.result : '';
      const base64 = resultStr.includes(',') ? resultStr.split(',')[1] : '';
      if (!base64) {
        URL.revokeObjectURL(nextUrl);
        setSampleError('Audio file could not be encoded. Please try another clip.');
        return;
      }

      if (sourceAudioRef.current) {
        sourceAudioRef.current.pause();
        setIsPlayingSource(false);
      }
      sourceAudioUrlRef.current = null;
      setAudioBase64(base64);
      setAudioUrl(nextUrl);
      setAudioFileName(fileName);
      setAudioByteSize(blob.size);
      setAudioDurationSec(finalDuration);
    };
    reader.readAsDataURL(blob);
  };

  // Start Microphone Recording
  const startRecording = async () => {
    stopAllAudio();
    setMicError(null);
    setSampleError(null);
    setCloneError(null);
    clearSourceAudio();
    audioChunksRef.current = [];
    recSecondsRef.current = 0;

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setMicError('This browser environment does not support microphone capture. Switch to Upload File instead.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      const preferredMime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : MediaRecorder.isTypeSupported('audio/ogg;codecs=opus')
        ? 'audio/ogg;codecs=opus'
        : '';

      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const elapsed = recSecondsRef.current;
        const mime = recorder.mimeType || 'audio/webm';
        const ext = mime.includes('ogg') ? 'ogg' : 'webm';
        const blob = new Blob(audioChunksRef.current, { type: mime });
        stream.getTracks().forEach((track) => track.stop());
        mediaStreamRef.current = null;

        if (audioChunksRef.current.length > 0 && blob.size > 0) {
          void ingestAudioBlob(blob, `voice-sample-${Date.now()}.${ext}`, elapsed);
        }
      };

      recorder.start(200);
      setIsRecording(true);
      setRecSeconds(0);

      timerIntervalRef.current = setInterval(() => {
        recSecondsRef.current += 1;
        setRecSeconds(recSecondsRef.current);
        // Auto-stop at max 180s limit
        if (recSecondsRef.current >= VOICE_CLONE_LIMITS.MAX_DURATION_SEC) {
          stopRecording();
        }
      }, 1000);
    } catch (err: any) {
      const errName = err?.name || '';
      const errMsg = String(err?.message || '').toLowerCase();
      if (errName === 'NotFoundError' || errMsg.includes('not found') || errMsg.includes('requested device')) {
        setMicError('No microphone device detected. Upload a pre-recorded audio file or test with the Demo profile.');
      } else {
        setMicError(
          'Microphone permission was denied. Allow microphone access in your browser bar, or switch to Upload File.'
        );
      }
    }
  };

  const stopRecording = () => {
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const cancelRecording = () => {
    audioChunksRef.current = [];
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.onstop = () => {
        mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
        mediaStreamRef.current = null;
      };
      mediaRecorderRef.current.stop();
    } else if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    setIsRecording(false);
    setRecSeconds(0);
    recSecondsRef.current = 0;
  };

  // Play / Pause Source Audio (properly preserves position instead of resetting src)
  const togglePlaySource = async () => {
    if (!audioUrl) return;

    if (isPlayingSource && sourceAudioRef.current) {
      sourceAudioRef.current.pause();
      setIsPlayingSource(false);
      return;
    }

    stopAllAudio();

    if (!sourceAudioRef.current) {
      sourceAudioRef.current = new Audio();
      sourceAudioRef.current.onended = () => setIsPlayingSource(false);
      sourceAudioRef.current.onerror = () => {
        setIsPlayingSource(false);
        setSampleError('Could not play back this audio sample in your browser.');
      };
    }

    if (sourceAudioUrlRef.current !== audioUrl) {
      sourceAudioRef.current.src = audioUrl;
      sourceAudioUrlRef.current = audioUrl;
    }

    try {
      await sourceAudioRef.current.play();
      setIsPlayingSource(true);
    } catch {
      setIsPlayingSource(false);
    }
  };

  // Create Cloned Voice via Server (with real Gemini audio analysis + AbortController)
  const handleStartClone = async () => {
    setCloneError(null);
    setCloneSuccess(null);

    const metaErr = validateVoiceCloneMetadata({
      name: cloneName,
      language: cloneLanguage,
      gender: cloneGender,
      ageGroup: cloneAgeGroup,
      stylePrompt: cloneStyleNote,
      consentConfirmed,
    });
    if (metaErr) {
      setCloneError(metaErr.message);
      return;
    }

    if (!audioBase64) {
      setCloneError('Please record or upload a voice sample (3–180 seconds) first.');
      return;
    }

    const audioCheck = validateAudioSampleSizeAndDuration({
      byteLength: audioByteSize || Math.floor((audioBase64.length * 3) / 4),
      durationSec: audioDurationSec || undefined,
    });
    if (audioCheck) {
      setCloneError(audioCheck.message);
      return;
    }

    if (cloneAbortRef.current) cloneAbortRef.current.abort();
    const controller = new AbortController();
    cloneAbortRef.current = controller;

    setIsCloning(true);
    setCloneProgressPct(25);
    setCloneProgressLabel('Uploading validated audio sample…');

    const phaseTimer = setTimeout(() => {
      setCloneProgressPct(65);
      setCloneProgressLabel('Analyzing vocal acoustics & cadence with Gemini…');
    }, 650);

    try {
      const res = await fetch('/api/tts/clone-voice', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'LaoVoiceStudio',
        },
        signal: controller.signal,
        body: JSON.stringify({
          name: cloneName.trim(),
          language: cloneLanguage,
          gender: cloneGender,
          ageGroup: cloneAgeGroup,
          accent: cloneAccent,
          stylePrompt: cloneStyleNote.trim(),
          audioBase64,
          sampleDurationSec: audioDurationSec || undefined,
          consentConfirmed: true,
        }),
      });

      clearTimeout(phaseTimer);
      setCloneProgressPct(90);
      setCloneProgressLabel('Saving voice profile…');

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || `Voice cloning failed (HTTP ${res.status})`);
      }

      setCloneProgressPct(100);
      const created: VoicePersona = data.clonedVoice;
      setActivePreviewVoiceId(created.id);
      setCloneSuccess({
        title: `Created "${created.nameLao}" (Base voice: ${created.voiceName})`,
        detail: created.analysisSummary || data.message || 'Voice profile saved and ready to preview.',
        mode: created.analysisMode,
      });

      // Notify parent — alreadySavedOnServer=true avoids redundant second POST
      onVoiceCreated(created, true);
    } catch (err: any) {
      clearTimeout(phaseTimer);
      if (err?.name === 'AbortError') {
        setCloneError('Voice analysis was cancelled.');
      } else {
        setCloneError(err?.message || 'Unable to create cloned voice. Please try again.');
      }
    } finally {
      setIsCloning(false);
      cloneAbortRef.current = null;
    }
  };

  const handleCancelClone = () => {
    if (cloneAbortRef.current) {
      cloneAbortRef.current.abort();
      cloneAbortRef.current = null;
    }
  };

  // Synthesize preview speech with active cloned voice
  const handleSynthesizeTestSpeech = async () => {
    if (!activePreviewVoice) {
      setTestError('Create or load a voice profile first to preview speech.');
      return;
    }
    if (!testText.trim()) return;

    stopAllAudio();
    if (testAbortRef.current) testAbortRef.current.abort();
    const controller = new AbortController();
    testAbortRef.current = controller;

    setIsSynthesizingTest(true);
    setTestError(null);
    setTestAudioBase64(null);

    try {
      const res = await fetch('/api/tts/generate', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          text: testText.trim(),
          language: activePreviewVoice.language || cloneLanguage,
          voiceName: activePreviewVoice.voiceName,
          persona: activePreviewVoice.nameLao,
          ageGroup: activePreviewVoice.ageGroup,
          gender: activePreviewVoice.gender,
          emotion: 'natural',
          pacing: activePreviewVoice.defaultPacing || 'normal',
          instruction: activePreviewVoice.defaultInstruction,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.audioBase64) {
        throw new Error(data.error || 'Failed to synthesize preview audio');
      }

      setTestAudioBase64(data.audioBase64);
      const dataUrl = `data:audio/wav;base64,${data.audioBase64}`;

      if (!testAudioRef.current) {
        testAudioRef.current = new Audio();
        testAudioRef.current.onended = () => setIsPlayingTest(false);
        testAudioRef.current.onerror = () => setIsPlayingTest(false);
      }
      testAudioRef.current.src = dataUrl;
      testAudioSrcRef.current = dataUrl;
      try {
        await testAudioRef.current.play();
        setIsPlayingTest(true);
      } catch {
        setIsPlayingTest(false);
      }
    } catch (err: any) {
      if (err?.name !== 'AbortError') {
        setTestError(err?.message || 'Could not generate preview speech.');
      }
    } finally {
      setIsSynthesizingTest(false);
      testAbortRef.current = null;
    }
  };

  const togglePlayTestAudio = async () => {
    if (!testAudioBase64) return;
    if (isPlayingTest && testAudioRef.current) {
      testAudioRef.current.pause();
      setIsPlayingTest(false);
      return;
    }

    stopAllAudio();
    const dataUrl = `data:audio/wav;base64,${testAudioBase64}`;
    if (!testAudioRef.current) {
      testAudioRef.current = new Audio();
      testAudioRef.current.onended = () => setIsPlayingTest(false);
      testAudioRef.current.onerror = () => setIsPlayingTest(false);
    }
    if (testAudioSrcRef.current !== dataUrl) {
      testAudioRef.current.src = dataUrl;
      testAudioSrcRef.current = dataUrl;
    }
    try {
      await testAudioRef.current.play();
      setIsPlayingTest(true);
    } catch {
      setIsPlayingTest(false);
    }
  };

  // Play stored private reference audio sample for a saved voice from backend
  const handlePlayVaultReferenceSample = async (voice: VoicePersona) => {
    if (playingVaultSampleId === voice.id && vaultSampleAudioRef.current) {
      vaultSampleAudioRef.current.pause();
      setPlayingVaultSampleId(null);
      return;
    }

    stopAllAudio();
    setLoadingVaultSampleId(voice.id);
    setTestError(null);

    try {
      const res = await fetch(`/api/tts/cloned-voices/${encodeURIComponent(voice.id)}/audio`, {
        credentials: 'same-origin',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.audioBase64) {
        throw new Error(data.error || 'Reference audio is not available for this profile.');
      }

      const mime = data.mimeType || voice.referenceMimeType || 'audio/webm';
      if (!vaultSampleAudioRef.current) {
        vaultSampleAudioRef.current = new Audio();
        vaultSampleAudioRef.current.onended = () => setPlayingVaultSampleId(null);
        vaultSampleAudioRef.current.onerror = () => setPlayingVaultSampleId(null);
      }
      vaultSampleAudioRef.current.src = `data:${mime};base64,${data.audioBase64}`;
      await vaultSampleAudioRef.current.play();
      setPlayingVaultSampleId(voice.id);
    } catch (err: any) {
      setTestError(err?.message || 'Unable to play stored reference audio.');
      setPlayingVaultSampleId(null);
    } finally {
      setLoadingVaultSampleId(null);
    }
  };

  // Load demo profile (clearly labeled as Demo)
  const handleLoadDemoClone = () => {
    const demoVoice: VoicePersona = {
      id: `clone_demo_${Date.now()}`,
      language: currentLanguage || 'thai',
      nameLao:
        currentLanguage === 'english'
          ? 'Creator Demo Voice'
          : currentLanguage === 'lao'
          ? 'ສຽງຕົວຢ່າງ Demo'
          : 'เสียงตัวอย่าง Demo',
      nameEn: 'Creator Demo Voice',
      gender: 'male',
      ageGroup: 'adult',
      ageLabel: 'Demo · Adult Male',
      dialect: 'standard',
      dialectLabel: 'Demo Profile',
      voiceName: 'Fenrir',
      badge: 'CLONED',
      description: 'Demo narrator profile for testing voice selection and synthesis without a microphone.',
      avatarColor: 'from-amber-400 via-rose-500 to-indigo-600',
      defaultPacing: 'normal',
      defaultInstruction:
        'Voice Style Profile: Warm, articulate conversational narrator with natural breathing intervals and steady pacing.',
      previewIntroLao:
        currentLanguage === 'lao'
          ? 'ສະບາຍດີ! ນີ້ແມ່ນສຽງຕົວຢ່າງ Demo ພ້ອມໃຊ້ງານແລ້ວ.'
          : currentLanguage === 'english'
          ? 'Hello! This is a demo voice profile ready for storytelling and narration.'
          : 'สวัสดีครับ นี่คือโปรไฟล์เสียงตัวอย่าง Demo พร้อมใช้งานสำหรับเล่าเรื่องครับ',
      isCloned: true,
      hasReferenceAudio: false,
      analysisMode: 'demo',
      analysisSummary: 'Pre-configured demo profile (no personal audio uploaded).',
      createdAt: new Date().toISOString(),
    };

    onVoiceCreated(demoVoice, false);
    setActivePreviewVoiceId(demoVoice.id);
    setCloneSuccess({
      title: `Loaded "${demoVoice.nameLao}"`,
      detail: 'Test it in the Preview panel on the right or switch to Script Studio / Timeline.',
      mode: 'demo',
    });
  };

  const sampleReading =
    cloneAccent === 'isan'
      ? SAMPLE_READING_SCRIPTS.isan
      : SAMPLE_READING_SCRIPTS[cloneLanguage] || SAMPLE_READING_SCRIPTS.thai;

  const isShortSampleWarning =
    audioBase64 !== null &&
    audioDurationSec > 0 &&
    audioDurationSec < VOICE_CLONE_LIMITS.RECOMMENDED_MIN_SEC;

  const canSubmitClone =
    !isCloning &&
    !isRecording &&
    Boolean(audioBase64) &&
    Boolean(cloneName.trim()) &&
    consentConfirmed;

  return (
    <div className="space-y-5">
      {/* Page Header — Untitled UI Pattern */}
      <div className="bg-[#111622] border border-[#1d263b] rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1.5 max-w-2xl">
          <div className="flex items-center gap-2.5">
            <div className="size-9 rounded-lg bg-amber-500/12 ring-1 ring-inset ring-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
              <Microphone01 className="size-4" aria-hidden="true" />
            </div>
            <h2 className="text-base font-semibold text-slate-100 tracking-tight">{copy.title}</h2>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">{copy.subtitle}</p>
          <p className="text-[11px] text-slate-400 leading-relaxed">{copy.howItWorks}</p>
        </div>

        <UntitledButton
          color="secondary"
          size="md"
          iconLeading={<Stars01 className="size-4 text-amber-400" />}
          onPress={handleLoadDemoClone}
          data-agent-action="load-demo-voice"
        >
          {copy.demoBtn}
        </UntitledButton>
      </div>

      {/* Two-Column Workstation */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Column (7 cols): Capture Sample + Profile Form */}
        <div className="lg:col-span-7 space-y-5">
          {/* Step 1 Card: Sample Capture */}
          <section
            aria-labelledby="clone-step-1-heading"
            className="bg-[#111622] border border-[#1d263b] rounded-xl p-4 sm:p-5 space-y-4"
          >
            <Tabs
              selectedKey={inputMode}
              onSelectionChange={(key) => {
                if (isRecording) return;
                setInputMode(key as 'record' | 'upload');
                setMicError(null);
              }}
              className="space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#1b2336]">
                <h3
                  id="clone-step-1-heading"
                  className="text-sm font-semibold text-slate-100"
                >
                  {copy.step1}
                </h3>

                <TabList
                  aria-label="Audio sample input method"
                  className="inline-flex items-center p-0.5 rounded-lg bg-[#0b0f17] ring-1 ring-inset ring-[#1f2940] self-start sm:self-auto"
                >
                  <Tab
                    id="record"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium text-slate-400 cursor-pointer outline-none transition-colors data-[selected]:bg-amber-500 data-[selected]:text-slate-950 data-[selected]:font-semibold data-[hovered]:text-slate-200 data-[focus-visible]:ring-2 data-[focus-visible]:ring-amber-400"
                  >
                    <Microphone01 className="size-3.5" aria-hidden="true" />
                    <span>{copy.recordTab}</span>
                  </Tab>
                  <Tab
                    id="upload"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium text-slate-400 cursor-pointer outline-none transition-colors data-[selected]:bg-amber-500 data-[selected]:text-slate-950 data-[selected]:font-semibold data-[hovered]:text-slate-200 data-[focus-visible]:ring-2 data-[focus-visible]:ring-amber-400"
                  >
                    <UploadCloud02 className="size-3.5" aria-hidden="true" />
                    <span>{copy.uploadTab}</span>
                  </Tab>
                </TabList>
              </div>

              {/* Guided Reading Script */}
              <div className="rounded-lg bg-[#0b0f17] border border-[#1d263b] p-3.5 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-amber-300">{sampleReading.title}</span>
                  <span className="text-[11px] text-slate-400">{sampleReading.desc}</span>
                </div>
                <p className="text-xs text-slate-200 leading-relaxed select-all pt-0.5">
                  “{sampleReading.script}”
                </p>
              </div>

              {/* Tab 1: Microphone Recorder */}
              <TabPanel id="record" className="outline-none space-y-3">
                <div className="rounded-xl bg-[#0b0f17] border border-[#1d263b] p-6 flex flex-col items-center justify-center text-center space-y-4">
                  {isRecording ? (
                    <>
                      <div className="size-14 rounded-full bg-rose-500/15 ring-2 ring-rose-500 flex items-center justify-center text-rose-400">
                        <Microphone01 className="size-6" aria-hidden="true" />
                      </div>
                      <div className="space-y-1">
                        <div className="text-2xl font-mono tabular-nums font-semibold text-rose-400">
                          {formatClock(recSeconds)}
                        </div>
                        <p className="text-xs text-slate-400">{copy.recActive}</p>
                      </div>
                      <div className="w-full max-w-xs">
                        <UntitledProgressBar
                          label="Target window (15–60s)"
                          value={Math.min(100, (recSeconds / 60) * 100)}
                        />
                      </div>
                      <div className="flex items-center gap-2">
                        <UntitledButton
                          color="destructive"
                          size="md"
                          iconLeading={<StopSquare className="size-4" />}
                          onPress={stopRecording}
                        >
                          {copy.stopRec}
                        </UntitledButton>
                        <UntitledButton
                          color="tertiary"
                          size="md"
                          iconLeading={<XClose className="size-4" />}
                          onPress={cancelRecording}
                        >
                          {copy.cancelBtn}
                        </UntitledButton>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="size-12 rounded-full bg-[#141c2d] ring-1 ring-inset ring-[#263450] flex items-center justify-center text-amber-400">
                        <Microphone01 className="size-5" aria-hidden="true" />
                      </div>
                      <div className="space-y-1">
                        <div className="text-xs font-semibold text-slate-100">{copy.startRec}</div>
                        <p className="text-xs text-slate-400">{copy.recHint}</p>
                      </div>
                      <UntitledButton
                        color="primary"
                        size="md"
                        iconLeading={<Microphone01 className="size-4" />}
                        onPress={startRecording}
                      >
                        {copy.startRec}
                      </UntitledButton>
                    </>
                  )}
                </div>

                {micError && (
                  <UntitledAlert
                    tone="error"
                    title="Microphone unavailable"
                    description={micError}
                    onDismiss={() => setMicError(null)}
                    actions={
                      <>
                        <UntitledButton
                          color="secondary"
                          size="sm"
                          iconLeading={<UploadCloud02 className="size-3.5 text-amber-400" />}
                          onPress={() => {
                            setMicError(null);
                            setInputMode('upload');
                          }}
                        >
                          {copy.uploadTab}
                        </UntitledButton>
                        <UntitledButton
                          color="tertiary"
                          size="sm"
                          iconLeading={<Stars01 className="size-3.5 text-amber-400" />}
                          onPress={() => {
                            setMicError(null);
                            handleLoadDemoClone();
                          }}
                        >
                          {copy.demoBtn}
                        </UntitledButton>
                      </>
                    }
                  />
                )}
              </TabPanel>

              {/* Tab 2: Drag & Drop Audio Upload */}
              <TabPanel id="upload" className="outline-none">
                <UntitledFileDropZone
                  id="voice-clone-file-input"
                  accept="audio/*,.wav,.mp3,.m4a,.ogg,.webm,.flac,.aac"
                  title={copy.dropTitle}
                  subtitle={copy.dropSub}
                  hint={copy.dropHint}
                  disabled={isCloning}
                  onFileSelected={(file) => {
                    void ingestAudioBlob(file, file.name);
                  }}
                />
              </TabPanel>
            </Tabs>

            {/* Sample validation error */}
            {sampleError && (
              <UntitledAlert
                tone="error"
                description={sampleError}
                onDismiss={() => setSampleError(null)}
              />
            )}

            {/* Loaded Sample Preview Bar */}
            {audioBase64 && (
              <div className="space-y-2.5">
                <div className="rounded-lg bg-[#0b0f17] border border-[#222f49] p-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <UntitledButton
                      color="primary"
                      size="sm"
                      aria-label={isPlayingSource ? 'Pause reference sample' : 'Play reference sample'}
                      onPress={togglePlaySource}
                      className="size-8 p-0 rounded-full"
                    >
                      {isPlayingSource ? (
                        <StopSquare className="size-3.5" aria-hidden="true" />
                      ) : (
                        <Play className="size-3.5 ml-0.5" aria-hidden="true" />
                      )}
                    </UntitledButton>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-100 truncate flex items-center gap-1.5">
                        <FileCheck02 className="size-3.5 text-emerald-400 shrink-0" aria-hidden="true" />
                        <span className="truncate">{audioFileName || 'Recorded sample'}</span>
                      </div>
                      <div className="text-[11px] text-slate-400 font-mono tabular-nums flex items-center gap-2">
                        <span>{audioDurationSec > 0 ? `${audioDurationSec.toFixed(1)}s` : 'Ready'}</span>
                        <span>·</span>
                        <span>{formatBytes(audioByteSize)}</span>
                      </div>
                    </div>
                  </div>

                  <UntitledButton
                    color="tertiary"
                    size="sm"
                    iconLeading={<Trash01 className="size-3.5 text-rose-400" />}
                    onPress={clearSourceAudio}
                    isDisabled={isCloning}
                  >
                    {copy.clearSample}
                  </UntitledButton>
                </div>

                {isShortSampleWarning && (
                  <UntitledAlert tone="warning" description={copy.shortSampleTip} />
                )}
              </div>
            )}
          </section>

          {/* Step 2 Card: Voice Profile Settings & Consent */}
          <section
            aria-labelledby="clone-step-2-heading"
            className="bg-[#111622] border border-[#1d263b] rounded-xl p-4 sm:p-5 space-y-4"
          >
            <h3
              id="clone-step-2-heading"
              className="text-sm font-semibold text-slate-100 pb-3 border-b border-[#1b2336]"
            >
              {copy.step2}
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {/* Voice Name */}
              <div className="space-y-1.5">
                <label htmlFor="clone-voice-name" className="block text-xs font-medium text-slate-300">
                  {copy.nameLabel} <span className="text-rose-400">*</span>
                </label>
                <input
                  id="clone-voice-name"
                  type="text"
                  maxLength={VOICE_CLONE_LIMITS.MAX_NAME_LENGTH}
                  value={cloneName}
                  onChange={(e) => setCloneName(e.target.value)}
                  placeholder={copy.namePlaceholder}
                  disabled={isCloning}
                  className="w-full h-9 rounded-lg bg-[#0b0f17] border border-[#232f48] px-3 text-xs text-slate-100 placeholder-slate-500 outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-400/25 disabled:opacity-50"
                />
              </div>

              {/* Language / Accent */}
              <div className="space-y-1.5">
                <label htmlFor="clone-voice-lang" className="block text-xs font-medium text-slate-300">
                  {copy.langLabel}
                </label>
                <select
                  id="clone-voice-lang"
                  value={cloneAccent === 'isan' ? 'isan' : cloneLanguage}
                  disabled={isCloning}
                  onChange={(e) => {
                    if (e.target.value === 'isan') {
                      setCloneLanguage('thai');
                      setCloneAccent('isan');
                    } else {
                      setCloneLanguage(e.target.value as LanguageMode);
                      setCloneAccent('standard');
                    }
                  }}
                  className="w-full h-9 rounded-lg bg-[#0b0f17] border border-[#232f48] px-3 text-xs text-slate-100 outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-400/25 disabled:opacity-50"
                >
                  <option value="lao">🇱🇦 ພາສາລາວ (Lao)</option>
                  <option value="thai">🇹🇭 ภาษาไทย (Standard Thai)</option>
                  <option value="isan">🌾 ภาษาอีสาน (Isan Dialect)</option>
                  <option value="english">🇺🇸 English (US/UK)</option>
                </select>
              </div>

              {/* Gender */}
              <div className="space-y-1.5">
                <span className="block text-xs font-medium text-slate-300">{copy.genderLabel}</span>
                <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label={copy.genderLabel}>
                  {(
                    [
                      { id: 'male', label: copy.male },
                      { id: 'female', label: copy.female },
                    ] as const
                  ).map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      role="radio"
                      aria-checked={cloneGender === g.id}
                      disabled={isCloning}
                      onClick={() => setCloneGender(g.id)}
                      className={`h-9 rounded-lg text-xs font-medium border transition-colors outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                        cloneGender === g.id
                          ? 'bg-amber-500/15 text-amber-300 border-amber-500/50 font-semibold'
                          : 'bg-[#0b0f17] text-slate-400 border-[#232f48] hover:text-slate-200'
                      }`}
                    >
                      {g.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Age Group */}
              <div className="space-y-1.5">
                <label htmlFor="clone-voice-age" className="block text-xs font-medium text-slate-300">
                  {copy.ageLabel}
                </label>
                <select
                  id="clone-voice-age"
                  value={cloneAgeGroup}
                  disabled={isCloning}
                  onChange={(e) => setCloneAgeGroup(e.target.value as any)}
                  className="w-full h-9 rounded-lg bg-[#0b0f17] border border-[#232f48] px-3 text-xs text-slate-100 outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-400/25 disabled:opacity-50"
                >
                  <option value="youth">Youth (20s)</option>
                  <option value="adult">Adult (30–40s)</option>
                  <option value="elderly">Senior / Elderly (50s+)</option>
                  <option value="child">Child</option>
                </select>
              </div>
            </div>

            {/* Style Directive */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="clone-style-note" className="text-xs font-medium text-slate-300">
                  {copy.styleLabel}
                </label>
                <span className="text-[11px] font-mono tabular-nums text-slate-500">
                  {cloneStyleNote.length}/{VOICE_CLONE_LIMITS.MAX_STYLE_NOTE_LENGTH}
                </span>
              </div>
              <input
                id="clone-style-note"
                type="text"
                maxLength={VOICE_CLONE_LIMITS.MAX_STYLE_NOTE_LENGTH}
                value={cloneStyleNote}
                disabled={isCloning}
                onChange={(e) => setCloneStyleNote(e.target.value)}
                placeholder={copy.stylePlaceholder}
                className="w-full h-9 rounded-lg bg-[#0b0f17] border border-[#232f48] px-3 text-xs text-slate-100 placeholder-slate-500 outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-400/25 disabled:opacity-50"
              />
            </div>

            {/* Accessible React Aria Consent Checkbox (unchecked by default so consent is explicit) */}
            <div className="rounded-lg bg-[#0b0f17] border border-[#1d263b] p-3">
              <Checkbox
                isSelected={consentConfirmed}
                onChange={setConsentConfirmed}
                isDisabled={isCloning}
                className="group flex items-start gap-2.5 cursor-pointer outline-none"
              >
                <div className="mt-0.5 size-4 rounded border border-[#344668] bg-[#131b2c] flex items-center justify-center shrink-0 transition-colors group-data-[selected]:bg-amber-500 group-data-[selected]:border-amber-500 group-data-[focus-visible]:ring-2 group-data-[focus-visible]:ring-amber-400 group-data-[focus-visible]:ring-offset-2 group-data-[focus-visible]:ring-offset-[#0b0f17]">
                  <Check
                    className="size-3 text-slate-950 stroke-[3] opacity-0 group-data-[selected]:opacity-100"
                    aria-hidden="true"
                  />
                </div>
                <span className="text-xs text-slate-400 leading-relaxed">
                  <strong className="text-slate-200">{copy.consentTitle}: </strong>
                  {copy.consentBody}
                </span>
              </Checkbox>
            </div>

            {/* Progress Bar while processing */}
            {isCloning && (
              <div className="rounded-lg bg-[#0b0f17] border border-[#1f2a42] p-3.5 space-y-3">
                <UntitledProgressBar
                  label={cloneProgressLabel || 'Processing voice sample…'}
                  value={cloneProgressPct}
                />
                <div className="flex justify-end">
                  <UntitledButton
                    color="tertiary"
                    size="sm"
                    iconLeading={<XClose className="size-3.5" />}
                    onPress={handleCancelClone}
                  >
                    {copy.cancelBtn}
                  </UntitledButton>
                </div>
              </div>
            )}

            {/* Error Alert with Retry */}
            {cloneError && (
              <UntitledAlert
                tone="error"
                title="Could not create voice profile"
                description={cloneError}
                onDismiss={() => setCloneError(null)}
                actions={
                  audioBase64 && consentConfirmed ? (
                    <UntitledButton
                      color="secondary"
                      size="sm"
                      iconLeading={<RefreshCw01 className="size-3.5" />}
                      onPress={handleStartClone}
                    >
                      {copy.retryBtn}
                    </UntitledButton>
                  ) : undefined
                }
              />
            )}

            {/* Success Alert showing real Gemini analysis outcome */}
            {cloneSuccess && (
              <UntitledAlert
                tone="success"
                title={cloneSuccess.title}
                description={cloneSuccess.detail}
                onDismiss={() => setCloneSuccess(null)}
              />
            )}

            {/* Submit Action */}
            <UntitledButton
              color="primary"
              size="lg"
              className="w-full"
              isLoading={isCloning}
              isDisabled={!canSubmitClone}
              iconLeading={<Stars01 className="size-4" />}
              onPress={handleStartClone}
              data-agent-action="create-cloned-voice"
            >
              {copy.createBtn}
            </UntitledButton>
          </section>
        </div>

        {/* Right Column (5 cols): Preview Playground + Saved Vault */}
        <div className="lg:col-span-5 space-y-5">
          {/* Voice Preview Card */}
          <section
            aria-labelledby="clone-preview-heading"
            className="bg-[#111622] border border-[#1d263b] rounded-xl p-4 sm:p-5 space-y-4"
          >
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#1b2336]">
              <h3
                id="clone-preview-heading"
                className="text-sm font-semibold text-slate-100 flex items-center gap-2"
              >
                <VolumeMax className="size-4 text-amber-400" aria-hidden="true" />
                <span>{copy.testTitle}</span>
              </h3>
              {activePreviewVoice?.analysisMode === 'gemini-audio' && (
                <UntitledBadge color="success">Gemini Analyzed</UntitledBadge>
              )}
              {activePreviewVoice?.analysisMode === 'demo' && (
                <UntitledBadge color="gray">Demo</UntitledBadge>
              )}
            </div>

            {customVoices.length > 0 ? (
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <label htmlFor="preview-voice-select" className="block text-xs font-medium text-slate-300">
                    {copy.testVoiceLabel}
                  </label>
                  <select
                    id="preview-voice-select"
                    value={activePreviewVoice?.id || ''}
                    onChange={(e) => {
                      setActivePreviewVoiceId(e.target.value);
                      setTestAudioBase64(null);
                      const found = customVoices.find((v) => v.id === e.target.value);
                      if (found) onSelectVoice(found);
                    }}
                    className="w-full h-9 rounded-lg bg-[#0b0f17] border border-[#232f48] px-3 text-xs text-slate-100 outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-400/25"
                  >
                    {customVoices.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.nameLao} ({v.voiceName})
                      </option>
                    ))}
                  </select>
                </div>

                {activePreviewVoice?.analysisSummary && (
                  <p className="text-[11px] text-slate-400 leading-relaxed bg-[#0b0f17] border border-[#1d263b] rounded-lg px-3 py-2">
                    {activePreviewVoice.analysisSummary}
                  </p>
                )}

                <div className="space-y-1.5">
                  <label htmlFor="preview-voice-text" className="block text-xs font-medium text-slate-300">
                    {copy.testTextLabel}
                  </label>
                  <textarea
                    id="preview-voice-text"
                    rows={3}
                    value={testText}
                    onChange={(e) => setTestText(e.target.value)}
                    className="w-full rounded-lg bg-[#0b0f17] border border-[#232f48] p-2.5 text-xs text-slate-100 placeholder-slate-500 outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-400/25 leading-relaxed"
                  />
                </div>

                {testError && (
                  <UntitledAlert
                    tone="error"
                    description={testError}
                    onDismiss={() => setTestError(null)}
                    actions={
                      <UntitledButton
                        color="secondary"
                        size="sm"
                        iconLeading={<RefreshCw01 className="size-3.5" />}
                        onPress={handleSynthesizeTestSpeech}
                      >
                        {copy.retryBtn}
                      </UntitledButton>
                    }
                  />
                )}

                <UntitledButton
                  color="secondary"
                  size="md"
                  className="w-full"
                  isLoading={isSynthesizingTest}
                  isDisabled={!testText.trim() || !activePreviewVoice}
                  iconLeading={<Play className="size-3.5 text-amber-400" />}
                  onPress={handleSynthesizeTestSpeech}
                >
                  {isSynthesizingTest ? copy.testGenerating : copy.testBtn}
                </UntitledButton>

                {testAudioBase64 && (
                  <div className="rounded-lg bg-[#0b0f17] border border-[#222f49] p-3 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <UntitledButton
                          color="primary"
                          size="sm"
                          aria-label={isPlayingTest ? 'Pause synthesized preview' : 'Play synthesized preview'}
                          onPress={togglePlayTestAudio}
                          className="size-8 p-0 rounded-full"
                        >
                          {isPlayingTest ? (
                            <StopSquare className="size-3.5" aria-hidden="true" />
                          ) : (
                            <Play className="size-3.5 ml-0.5" aria-hidden="true" />
                          )}
                        </UntitledButton>
                        <div>
                          <div className="text-xs font-semibold text-slate-100">
                            {activePreviewVoice?.nameLao}
                          </div>
                          <div className="text-[11px] font-mono text-slate-400">24kHz WAV</div>
                        </div>
                      </div>

                      <UntitledButton
                        color="secondary"
                        size="sm"
                        iconLeading={<Download01 className="size-3.5" />}
                        onPress={() =>
                          downloadBase64Wav(testAudioBase64, `cloned-preview-${Date.now()}.wav`)
                        }
                      >
                        WAV
                      </UntitledButton>
                    </div>

                    {onNavigateToTab && activePreviewVoice && (
                      <div className="grid grid-cols-2 gap-2 pt-1 border-t border-[#1c2538]">
                        <UntitledButton
                          color="secondary"
                          size="sm"
                          iconTrailing={<ArrowRight className="size-3.5" />}
                          onPress={() => {
                            onSelectVoice(activePreviewVoice);
                            onNavigateToTab('single');
                          }}
                        >
                          {copy.useInScript}
                        </UntitledButton>
                        <UntitledButton
                          color="secondary"
                          size="sm"
                          iconTrailing={<ArrowRight className="size-3.5" />}
                          onPress={() => {
                            onSelectVoice(activePreviewVoice);
                            onNavigateToTab('timeline');
                          }}
                        >
                          {copy.useInTimeline}
                        </UntitledButton>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="py-6 text-center space-y-2">
                <p className="text-xs text-slate-400">{copy.vaultEmptyBody}</p>
              </div>
            )}
          </section>

          {/* Saved Voice Profiles Vault */}
          <section
            aria-labelledby="clone-vault-heading"
            className="bg-[#111622] border border-[#1d263b] rounded-xl p-4 sm:p-5 space-y-3.5"
          >
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#1b2336]">
              <h3
                id="clone-vault-heading"
                className="text-sm font-semibold text-slate-100 flex items-center gap-2"
              >
                <ShieldTick className="size-4 text-amber-400" aria-hidden="true" />
                <span>
                  {copy.vaultTitle}{' '}
                  <span className="font-mono tabular-nums text-slate-400">({customVoices.length})</span>
                </span>
              </h3>
              <UntitledBadge color="success">{copy.vaultSavedBadge}</UntitledBadge>
            </div>

            {customVoices.length === 0 ? (
              <div className="py-8 text-center space-y-3">
                <div className="size-10 rounded-lg bg-[#161f32] ring-1 ring-inset ring-[#24324e] flex items-center justify-center text-slate-400 mx-auto">
                  <Microphone01 className="size-5" aria-hidden="true" />
                </div>
                <div className="space-y-1">
                  <div className="text-xs font-semibold text-slate-200">{copy.vaultEmptyTitle}</div>
                  <p className="text-xs text-slate-400 max-w-xs mx-auto leading-relaxed">
                    {copy.vaultEmptyBody}
                  </p>
                </div>
              </div>
            ) : (
              <ul className="space-y-2.5">
                {customVoices.map((voice) => {
                  const isPlayingThisRef = playingVaultSampleId === voice.id;
                  const isLoadingThisRef = loadingVaultSampleId === voice.id;
                  const isConfirmingDelete = confirmDeleteId === voice.id;

                  return (
                    <li
                      key={voice.id}
                      className="rounded-lg bg-[#0b0f17] border border-[#1d263b] p-3 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-100 truncate">
                            {voice.nameLao}
                          </div>
                          <div className="text-[11px] text-slate-400 font-mono tabular-nums flex items-center gap-1.5 flex-wrap mt-0.5">
                            <span>{voice.voiceName}</span>
                            <span>·</span>
                            <span>{voice.language.toUpperCase()}</span>
                            {voice.sampleDurationSec ? (
                              <>
                                <span>·</span>
                                <span>{voice.sampleDurationSec}s</span>
                              </>
                            ) : null}
                          </div>
                        </div>

                        {voice.sampleQuality && (
                          <UntitledBadge
                            color={
                              voice.sampleQuality === 'good'
                                ? 'success'
                                : voice.sampleQuality === 'noisy'
                                ? 'warning'
                                : 'gray'
                            }
                          >
                            {voice.sampleQuality}
                          </UntitledBadge>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-1.5 pt-2 border-t border-[#172033] flex-wrap">
                        <div className="flex items-center gap-1.5">
                          {voice.hasReferenceAudio && (
                            <UntitledButton
                              color="tertiary"
                              size="sm"
                              isLoading={isLoadingThisRef}
                              iconLeading={
                                isPlayingThisRef ? (
                                  <StopSquare className="size-3 text-rose-400" />
                                ) : (
                                  <Play className="size-3 text-amber-400" />
                                )
                              }
                              onPress={() => handlePlayVaultReferenceSample(voice)}
                            >
                              {isPlayingThisRef ? copy.stopSample : copy.playSample}
                            </UntitledButton>
                          )}

                          <UntitledButton
                            color="secondary"
                            size="sm"
                            onPress={() => {
                              setActivePreviewVoiceId(voice.id);
                              onSelectVoice(voice);
                            }}
                          >
                            {copy.testVoiceBtn}
                          </UntitledButton>

                          <UntitledButton
                            color="secondary"
                            size="sm"
                            onPress={() => {
                              onSelectVoice(voice);
                              setActivePreviewVoiceId(voice.id);
                              if (onNavigateToTab) onNavigateToTab('single');
                            }}
                          >
                            {copy.useVoiceBtn}
                          </UntitledButton>
                        </div>

                        {onDeleteCustomVoice &&
                          (isConfirmingDelete ? (
                            <div className="flex items-center gap-1">
                              <UntitledButton
                                color="secondary-destructive"
                                size="sm"
                                onPress={() => {
                                  setConfirmDeleteId(null);
                                  void onDeleteCustomVoice(voice.id);
                                }}
                              >
                                {copy.deleteConfirm}
                              </UntitledButton>
                              <UntitledButton
                                color="tertiary"
                                size="sm"
                                aria-label="Cancel delete"
                                onPress={() => setConfirmDeleteId(null)}
                                className="px-2"
                              >
                                <XClose className="size-3.5" />
                              </UntitledButton>
                            </div>
                          ) : (
                            <UntitledButton
                              color="tertiary"
                              size="sm"
                              aria-label={`Delete ${voice.nameLao}`}
                              onPress={() => setConfirmDeleteId(voice.id)}
                              className="px-2 text-slate-400 data-[hovered]:text-rose-400"
                            >
                              <Trash01 className="size-3.5" />
                            </UntitledButton>
                          ))}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
