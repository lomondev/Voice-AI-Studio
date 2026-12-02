import React, { useState, useRef, useEffect } from 'react';
import {
  Mic,
  MicOff,
  Upload,
  Play,
  Square,
  Sparkles,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Volume2,
  Trash2,
  Download,
  ArrowRight,
  ShieldCheck,
  Radio,
  FileAudio,
  UserCheck,
  Check,
} from 'lucide-react';
import { VoicePersona, LanguageMode } from '../types';
import { downloadBase64Wav } from '../utils/exportUtils';

interface VoiceCloningStudioProps {
  currentLanguage: LanguageMode;
  onVoiceCreated: (clonedVoice: VoicePersona) => void;
  onSelectVoice: (voice: VoicePersona) => void;
  customVoices: VoicePersona[];
  onDeleteCustomVoice?: (voiceId: string) => void;
  onNavigateToTab?: (tab: 'timeline' | 'single' | 'dialogue') => void;
}

const SAMPLE_READING_SCRIPTS: Record<LanguageMode | 'isan', { title: string; script: string; desc: string }> = {
  lao: {
    title: '🇱🇦 ບົດອ່ານຕົວຢ່າງພາສາລາວ (Lao Phonetic Sample)',
    script:
      'ສະບາຍດີ! ຂ້າພະເຈົ້າກຳລັງອັດສຽງຕົວຢ່າງ ເພື່ອສ້າງໂມເດລສຽງ AI ສ່ວນຕົວ. ສຽງເວົ້າຕ້ອງຊັດເຈນ ທຳມະຊາດ ມີຄວາມອົບອຸ່ນ ແລະ ອອກສຽງວັນນະຍຸດ 5 ສຽງຂອງພາສາລາວໃຫ້ຖືກຕ້ອງຕາມຈັງຫວະພື້ນເມືອງ.',
    desc: 'ອ່ານດ້ວຍນ້ຳສຽງປົກກະຕິ ໄລຍະຫ່າງຈາກໄມໂຄຣໂຟນ 15–20 ຊັງຕີແມັດ',
  },
  thai: {
    title: '🇹🇭 บทอ่านตัวอย่างภาษาไทย (Thai Phonetic Sample)',
    script:
      'สวัสดีครับ/ค่ะ ข้าพเจ้ากำลังบันทึกเสียงตัวอย่างเพื่อสร้างโมเดลเสียง AI ประจำตัว การออกเสียงมีความชัดถ้อยชัดคำ วรรณยุกต์ครบทั้ง 5 เสียง จังหวะการพูดเป็นธรรมชาติ นุ่มนวล และสื่ออารมณ์ได้อย่างจริงใจครับ/ค่ะ.',
    desc: 'อ่านด้วยระดับเสียงและจังหวะพูดธรรมชาติ ห่างไมค์ประมาณ 1 คืบ',
  },
  isan: {
    title: '🌾 บทอ่านตัวอย่างภาษาอีสาน (Isan Dialect Sample)',
    script:
      'สวัสดีครับ/ค่ะ พี่น้องชาวอีสานสู่คู่สู่คน ข้อยกำลังอัดเสียงตัวอย่างเพื่อเฮ็ดเสียงโคลน AI ม่วนซื่นโฮแซว สำเนียงบ้านเฮา เว้าจาชัดเจน จังหวะอบอุ่นเป็นกันเองเด้อครับ!',
    desc: 'เว้าด้วยสำเนียงอีสานแท้ จังหวะม่วนซื่นเป็นกันเอง',
  },
  english: {
    title: '🇺🇸 English Phonetic Sample',
    script:
      'Hello and welcome. I am recording this clear vocal sample to build my personalized AI speech model. Ensuring smooth cadence, natural breathing intervals, and consistent articulate delivery across every sentence.',
    desc: 'Speak at a steady conversational pace in a quiet room.',
  },
};

export const VoiceCloningStudio: React.FC<VoiceCloningStudioProps> = ({
  currentLanguage,
  onVoiceCreated,
  onSelectVoice,
  customVoices,
  onDeleteCustomVoice,
  onNavigateToTab,
}) => {
  // Mode: Record or Upload
  const [inputMode, setInputMode] = useState<'record' | 'upload'>('record');

  // Form Fields
  const [cloneName, setCloneName] = useState<string>('เสียงของฉัน (My Voice)');
  const [cloneLanguage, setCloneLanguage] = useState<LanguageMode>(currentLanguage || 'thai');
  const [cloneGender, setCloneGender] = useState<'male' | 'female'>('male');
  const [cloneAgeGroup, setCloneAgeGroup] = useState<'adult' | 'youth' | 'elderly' | 'child'>('adult');
  const [cloneAccent, setCloneAccent] = useState<string>('standard');
  const [cloneStyleNote, setCloneStyleNote] = useState<string>('น้ำเสียงอบอุ่น ชัดถ้อยชัดคำ จังหวะการเล่าเรื่องเป็นธรรมชาติ');
  const [consentConfirmed, setConsentConfirmed] = useState<boolean>(true);

  // Audio Data
  const [audioBase64, setAudioBase64] = useState<string | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audioFileName, setAudioFileName] = useState<string | null>(null);
  const [audioDurationSec, setAudioDurationSec] = useState<number>(0);

  // Recording State
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [recSeconds, setRecSeconds] = useState<number>(0);
  const [micError, setMicError] = useState<string | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerIntervalRef = useRef<any>(null);

  // Playback of source audio
  const [isPlayingSource, setIsPlayingSource] = useState<boolean>(false);
  const sourceAudioRef = useRef<HTMLAudioElement | null>(null);

  // Cloning process status
  const [isCloning, setIsCloning] = useState<boolean>(false);
  const [cloneProgressStep, setCloneProgressStep] = useState<number>(0);
  const [cloneSuccessMsg, setCloneSuccessMsg] = useState<string | null>(null);
  const [cloneError, setCloneError] = useState<string | null>(null);
  const [recentlyClonedVoice, setRecentlyClonedVoice] = useState<VoicePersona | null>(null);

  // Test Speech Playground
  const [testText, setTestText] = useState<string>(
    cloneLanguage === 'lao'
      ? 'ສະບາຍດີ! ນີ້ແມ່ນສຽງໂຄລນ AI ຂອງຂ້ອຍເອງ ພ້ອມໃຊ້ງານໃນທຸກບົດເວົ້າແລ້ວເດີ້.'
      : cloneLanguage === 'english'
      ? 'Hello there! This is my personalized AI cloned voice, ready for storytelling and video narration.'
      : 'สวัสดีครับ/ค่ะ นี่คือเสียงโคลน AI ของผมเอง นำไปใช้เล่าเรื่องและทำคลิปได้ทันทีเลยครับ!'
  );
  const [isSynthesizingTest, setIsSynthesizingTest] = useState<boolean>(false);
  const [testAudioBase64, setTestAudioBase64] = useState<string | null>(null);
  const [isPlayingTest, setIsPlayingTest] = useState<boolean>(false);
  const testAudioRef = useRef<HTMLAudioElement | null>(null);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
      if (sourceAudioRef.current) sourceAudioRef.current.pause();
      if (testAudioRef.current) testAudioRef.current.pause();
    };
  }, []);

  // Update default test text when language changes
  useEffect(() => {
    if (cloneLanguage === 'lao') {
      setTestText('ສະບາຍດີ! ນີ້ແມ່ນສຽງໂຄລນ AI ຂອງຂ້ອຍເອງ ພ້ອມໃຊ້ງານໃນທຸກບົດເວົ້າແລ້ວເດີ້.');
    } else if (cloneLanguage === 'english') {
      setTestText('Hello there! This is my personalized AI cloned voice, ready for storytelling and video narration.');
    } else {
      setTestText('สวัสดีครับ/ค่ะ นี่คือเสียงโคลน AI ของผมเอง นำไปใช้เล่าเรื่องและทำคลิปได้ทันทีเลยครับ!');
    }
  }, [cloneLanguage]);

  // Handle Recording
  const startRecording = async () => {
    setMicError(null);
    setAudioBase64(null);
    setAudioUrl(null);
    setAudioFileName(null);
    audioChunksRef.current = [];

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setMicError('เบราว์เซอร์หรือหน้าต่างนี้ไม่รองรับการอัดเสียงจากไมโครโฟน กรุณาใช้วิธี "อัปโหลดไฟล์เสียง" แทน');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : MediaRecorder.isTypeSupported('audio/ogg')
        ? 'audio/ogg'
        : '';

      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        const reader = new FileReader();
        reader.onloadend = () => {
          const base64Data = (reader.result as string).split(',')[1];
          setAudioBase64(base64Data);
          const url = URL.createObjectURL(audioBlob);
          setAudioUrl(url);
          setAudioFileName(`my-voice-recording-${Date.now()}.webm`);
        };
        reader.readAsDataURL(audioBlob);

        // Stop all tracks to release mic
        stream.getTracks().forEach((track) => track.stop());
      };

      recorder.start(100);
      setIsRecording(true);
      setRecSeconds(0);

      timerIntervalRef.current = setInterval(() => {
        setRecSeconds((prev) => prev + 1);
      }, 1000);
    } catch (err: any) {
      console.warn('Microphone access unavailable:', err?.name || err?.message || err);
      const errName = err?.name || '';
      const errMsg = String(err?.message || '').toLowerCase();
      if (errName === 'NotFoundError' || errMsg.includes('not found') || errMsg.includes('requested device')) {
        setMicError('ບໍ່ພົບອຸປະກອນໄມໂຄຣໂຟນ • ທ່ານສາມາດກົດ "ອັບໂຫຼດໄຟລ໌" ຫຼື "ໂຫຼດສຽງໂຄລນຕົວຢ່າງ" ແທນໄດ້');
      } else {
        setMicError(
          'ບໍ່ໄດ້ຮັບອະນຸຍາດໃຫ້ໃຊ້ໄມໂຄຣໂຟນ (Permission denied) • ກະລຸນາກົດອະນຸຍາດໄມທີ່ແຖບ URL ຂອງບຣາວເຊີ ຫຼື ໃຊ້ວິທີອັບໂຫຼດໄຟລ໌ສຽງແທນ'
        );
      }
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      if (timerIntervalRef.current) {
        clearInterval(timerIntervalRef.current);
      }
      setAudioDurationSec(recSeconds);
    }
  };

  // Handle File Upload
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('audio/') && !file.name.match(/\.(mp3|wav|m4a|ogg|webm)$/i)) {
      setCloneError('ກະລຸນາເລືອກໄຟລ໌ສຽງ (WAV, MP3, M4A, OGG) ເທົ່ານັ້ນ');
      return;
    }

    setAudioFileName(file.name);
    setAudioUrl(URL.createObjectURL(file));

    const reader = new FileReader();
    reader.onloadend = () => {
      const base64 = (reader.result as string).split(',')[1];
      setAudioBase64(base64);
      setAudioDurationSec(Math.round(file.size / 32000));
    };
    reader.readAsDataURL(file);
  };

  // Play / Pause Source Audio
  const togglePlaySource = () => {
    if (!audioUrl) return;

    if (!sourceAudioRef.current) {
      sourceAudioRef.current = new Audio(audioUrl);
      sourceAudioRef.current.onended = () => setIsPlayingSource(false);
    } else {
      sourceAudioRef.current.src = audioUrl;
    }

    if (isPlayingSource) {
      sourceAudioRef.current.pause();
      setIsPlayingSource(false);
    } else {
      sourceAudioRef.current.play();
      setIsPlayingSource(true);
    }
  };

  // Trigger Voice Cloning API
  const handleStartClone = async () => {
    if (!audioBase64) {
      setCloneError('ກະລຸນາອັດສຽງ ຫຼື ອັບໂຫຼດໄຟລ໌ສຽງກ່ອນດຳເນີນການ');
      return;
    }
    if (!consentConfirmed) {
      setCloneError('ກະລຸນາຕິກຢືນຢັນຄວາມຍິນຍອມສິດທິສຽງ (Voice consent required)');
      return;
    }

    setIsCloning(true);
    setCloneError(null);
    setCloneSuccessMsg(null);
    setCloneProgressStep(1);

    const stepTimer = setInterval(() => {
      setCloneProgressStep((prev) => (prev < 4 ? prev + 1 : prev));
    }, 700);

    try {
      const res = await fetch('/api/tts/clone-voice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: cloneName.trim() || 'My Voice',
          language: cloneLanguage,
          gender: cloneGender,
          ageGroup: cloneAgeGroup,
          accent: cloneAccent,
          stylePrompt: cloneStyleNote,
          audioBase64,
          consentConfirmed: true,
        }),
      });

      clearInterval(stepTimer);
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to clone voice');
      }

      setCloneProgressStep(4);
      setRecentlyClonedVoice(data.clonedVoice);
      setCloneSuccessMsg(`ໂຄລນສຽງ "${data.clonedVoice.nameLao}" ສຳເລັດແລ້ວ! ສາມາດທົດສອບເວົ້າດ້ານລຸ່ມໄດ້ທັນທີ.`);

      // Notify parent to save into app state & local storage
      onVoiceCreated(data.clonedVoice);
    } catch (err: any) {
      clearInterval(stepTimer);
      setCloneError(err.message || 'ເກີດຂໍ້ຜິດພາດໃນການໂຄລນສຽງ');
    } finally {
      setIsCloning(false);
    }
  };

  // Test Speech with Cloned Voice
  const handleSynthesizeTestSpeech = async () => {
    const activeClone = recentlyClonedVoice || customVoices[0];
    if (!activeClone) {
      setCloneError('ຍັງບໍ່ມີໂມເດລສຽງໂຄລນ ກະລຸນາກົດສ້າງໂມເດລສຽງກ່ອນ');
      return;
    }
    if (!testText.trim()) return;

    setIsSynthesizingTest(true);
    setTestAudioBase64(null);

    try {
      const res = await fetch('/api/tts/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: testText.trim(),
          language: activeClone.language || cloneLanguage,
          voiceName: activeClone.voiceName,
          persona: activeClone.nameLao,
          ageGroup: activeClone.ageGroup,
          gender: activeClone.gender,
          emotion: 'natural',
          pacing: 'normal',
          instruction: activeClone.defaultInstruction,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to synthesize test speech');
      }

      setTestAudioBase64(data.audioBase64);

      // Auto play test audio
      if (!testAudioRef.current) {
        testAudioRef.current = new Audio();
      }
      testAudioRef.current.src = `data:audio/wav;base64,${data.audioBase64}`;
      testAudioRef.current.onended = () => setIsPlayingTest(false);
      await testAudioRef.current.play();
      setIsPlayingTest(true);
    } catch (err: any) {
      console.error('Test speech error:', err);
      setCloneError(err.message || 'ເກີດຂໍ້ຜິດພາດໃນການທົດສອບສຽງ');
    } finally {
      setIsSynthesizingTest(false);
    }
  };

  // Toggle Test Audio Play
  const togglePlayTestAudio = () => {
    if (!testAudioBase64) return;
    if (!testAudioRef.current) {
      testAudioRef.current = new Audio(`data:audio/wav;base64,${testAudioBase64}`);
      testAudioRef.current.onended = () => setIsPlayingTest(false);
    }

    if (isPlayingTest) {
      testAudioRef.current.pause();
      setIsPlayingTest(false);
    } else {
      testAudioRef.current.play();
      setIsPlayingTest(true);
    }
  };

  // Pre-load demo clone for testing if user has no microphone
  const handleLoadDemoClone = () => {
    const demoVoice: VoicePersona = {
      id: `clone_demo_${Date.now()}`,
      language: currentLanguage || 'thai',
      nameLao: 'เสียงโคลนสาธิต (Creator Demo)',
      nameEn: 'Creator Demo Clone',
      gender: 'male',
      ageGroup: 'adult',
      ageLabel: 'เสียงโคลนนักเล่าเรื่อง (Storyteller)',
      dialect: 'vientiane',
      dialectLabel: 'เสียงส่วนตัว (Custom Cloned)',
      voiceName: 'Puck',
      badge: 'CLONED',
      description: 'โมเดลโคลนเสียงตัวอย่างสำหรับทดสอบการเล่าเรื่องและทำคลิปวิดีโอ',
      avatarColor: 'from-amber-400 via-rose-500 to-indigo-600',
      defaultPacing: 'normal',
      defaultInstruction:
        'Voice Replication: Speak with natural warmth, authentic human cadence, expressive pitch inflection, and conversational breathing pauses.',
      previewIntroLao:
        currentLanguage === 'lao'
          ? 'ສະບາຍດີ! ນີ້ແມ່ນສຽງໂຄລນສາທິດ ພ້ອມໃຊ້ງານໃນທຸກບົດເວົ້າແລ້ວ.'
          : currentLanguage === 'english'
          ? 'Hello! This is my demo cloned voice, ready for storytelling and narration.'
          : 'สวัสดีครับ นี่คือเสียงโคลนสาธิต พร้อมใช้งานสำหรับเล่าเรื่องและทำคลิปครับ',
      isCloned: true,
      createdAt: new Date().toISOString(),
    };

    onVoiceCreated(demoVoice);
    setRecentlyClonedVoice(demoVoice);
    setCloneSuccessMsg('ໂຫຼດໂມເດລສຽງໂຄລນສາທິດສຳເລັດແລ້ວ! ສາມາດເລືອກໃຊ້ງານໃນໄທມ໌ລາຍໄດ້ເລີຍ.');
  };

  const sampleReading =
    cloneAccent === 'isan'
      ? SAMPLE_READING_SCRIPTS.isan
      : SAMPLE_READING_SCRIPTS[cloneLanguage] || SAMPLE_READING_SCRIPTS.thai;

  return (
    <div className="space-y-4">
      {/* Hero Header Card */}
      <div className="bg-[#111622] border border-[#1d263b] rounded-xl p-4 sm:p-5 relative overflow-hidden">
        <div className="absolute -top-12 -right-12 w-48 h-48 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 relative z-10">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400">
                <Mic className="w-4 h-4" />
              </div>
              <h2 className="text-base font-semibold text-slate-100 flex items-center gap-2">
                <span>ສະຕູດິໂອໂຄລນສຽງ AI (AI Voice Cloning Studio)</span>
                <span className="text-[10px] font-mono tracking-wider text-amber-400 uppercase bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">
                  NEURAL CLONING
                </span>
              </h2>
            </div>
            <p className="text-xs text-slate-400 max-w-2xl leading-relaxed">
              ອັດສຽງເວົ້າຕົວຈິງຂອງເຈົ້າ ຫຼື ອັບໂຫຼດໄຟລ໌ສຽງ (15–60 ວິນາທີ) ເພື່ອໃຫ້ AI ຮຽນຮູ້ເນື້ອສຽງ ຈັງຫວະເວົ້າ ແລະ
              ສຳນຽງສະເພາະຕົວ ສຳລັບນຳໄປໃຊ້ພາກສຽງເລົ່ານິທານ, ເຮັດຄລິບ ແລະ ບົດສົນທະນາໄດ້ທັນທີ
            </p>
          </div>

          <button
            type="button"
            onClick={handleLoadDemoClone}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#182336] hover:bg-[#202f48] text-amber-300 border border-[#2a3a5a] text-xs font-medium transition-colors shrink-0"
            title="ໂຫຼດໂມເດລສຽງໂຄລນຕົວຢ່າງເພື່ອທົດສອບດ່ວນ"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span>ໂຫຼດສຽງໂຄລນຕົວຢ່າງ (Demo)</span>
          </button>
        </div>
      </div>

      {/* Main 2-Column Workstation Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left Column (7 Cols): Audio Input & Recording */}
        <div className="lg:col-span-7 space-y-4">
          {/* Input Mode Selector */}
          <div className="bg-[#111622] border border-[#1d263b] rounded-xl p-3 sm:p-4 space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-[#1b2336]">
              <span className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                <Radio className="w-3.5 h-3.5 text-amber-400" />
                <span>ຂັ້ນຕອນທີ 1: ເກັບຕົວຢ່າງສຽງເວົ້າ (Voice Sample Input)</span>
              </span>

              {/* Segmented control for input method */}
              <div className="flex items-center p-0.5 bg-[#0c1017] rounded-lg border border-[#1e273b] text-xs">
                <button
                  type="button"
                  onClick={() => setInputMode('record')}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md transition-colors ${
                    inputMode === 'record'
                      ? 'bg-amber-500 text-slate-950 font-bold'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Mic className="w-3.5 h-3.5" />
                  <span>ອັດສຽງສົດ (Mic)</span>
                </button>

                <button
                  type="button"
                  onClick={() => setInputMode('upload')}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md transition-colors ${
                    inputMode === 'upload'
                      ? 'bg-amber-500 text-slate-950 font-bold'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>ອັບໂຫຼດໄຟລ໌ (Upload)</span>
                </button>
              </div>
            </div>

            {/* Recommended Sample Reading Passage */}
            <div className="bg-[#0b0f17] border border-[#1d263b] rounded-lg p-3 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-amber-300">{sampleReading.title}</span>
                <span className="text-[10px] text-slate-500">{sampleReading.desc}</span>
              </div>
              <p className="text-xs text-slate-200 leading-relaxed font-sans bg-[#111724] p-2.5 rounded border border-[#1d263b] select-all">
                "{sampleReading.script}"
              </p>
            </div>

            {/* Mode 1: Microphone Live Recording */}
            {inputMode === 'record' && (
              <div className="p-4 rounded-xl bg-[#0b0f17] border border-[#1c263c] flex flex-col items-center justify-center text-center space-y-3">
                {isRecording ? (
                  <div className="flex flex-col items-center space-y-3">
                    {/* Animated Pulsing Recording Indicator */}
                    <div className="relative">
                      <div className="w-16 h-16 rounded-full bg-rose-500/20 border-2 border-rose-500 flex items-center justify-center text-rose-400 animate-pulse">
                        <Mic className="w-7 h-7" />
                      </div>
                      <span className="absolute top-0 right-0 w-3.5 h-3.5 rounded-full bg-rose-500 animate-ping" />
                    </div>

                    <div className="space-y-1">
                      <div className="text-xl font-mono font-bold text-rose-400">
                        {String(Math.floor(recSeconds / 60)).padStart(2, '0')}:
                        {String(recSeconds % 60).padStart(2, '0')}
                      </div>
                      <p className="text-[11px] text-slate-400">ກຳລັງອັດສຽງ... ກະລຸນາອ່ານບົດຕົວຢ່າງຂ້າງເທິງໃຫ້ຊັດເຈນ</p>
                    </div>

                    <button
                      type="button"
                      onClick={stopRecording}
                      className="flex items-center gap-2 px-5 py-2 rounded-lg bg-rose-500 hover:bg-rose-600 text-white font-semibold text-xs transition-colors shadow-lg shadow-rose-950/40"
                    >
                      <Square className="w-4 h-4 fill-current" />
                      <span>ຢຸດອັດສຽງ (Stop Recording)</span>
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-col items-center space-y-3 py-2">
                    <button
                      type="button"
                      onClick={startRecording}
                      className="w-16 h-16 rounded-full bg-amber-500/15 hover:bg-amber-500/25 border-2 border-amber-500/50 hover:border-amber-400 flex items-center justify-center text-amber-400 transition-all hover:scale-105 active:scale-95 shadow-lg shadow-amber-950/20"
                    >
                      <Mic className="w-7 h-7" />
                    </button>

                    <div>
                      <div className="text-xs font-semibold text-slate-200">ກົດເພື່ອເລີ່ມອັດສຽງຜ່ານໄມ</div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        ແນະນຳຄວາມຍາວ 15–30 ວິນາທີ ເພື່ອຄວາມສົມບູນຂອງເນື້ອສຽງ
                      </p>
                    </div>
                  </div>
                )}

                {micError && (
                  <div className="w-full p-2.5 rounded-lg bg-rose-950/40 border border-rose-800/40 text-rose-200 text-xs space-y-2 text-left">
                    <div className="flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                      <span className="leading-relaxed">{micError}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 pl-6">
                      <button
                        type="button"
                        onClick={() => {
                          setMicError(null);
                          setInputMode('upload');
                        }}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#182336] hover:bg-[#202f48] text-slate-200 border border-[#2a3a5a] text-[11px] font-medium transition-colors"
                      >
                        <Upload className="w-3 h-3 text-amber-400" />
                        <span>ສະຫຼັບໄປອັບໂຫຼດໄຟລ໌ (Upload)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMicError(null);
                          handleLoadDemoClone();
                        }}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 text-[11px] font-medium transition-colors"
                      >
                        <Sparkles className="w-3 h-3 text-amber-400" />
                        <span>ທົດສອບດ້ວຍສຽງ Demo</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Mode 2: Audio File Upload */}
            {inputMode === 'upload' && (
              <div className="p-4 rounded-xl bg-[#0b0f17] border border-[#1c263c] flex flex-col items-center justify-center text-center space-y-2">
                <input
                  type="file"
                  id="voice-file-upload"
                  accept="audio/*,.mp3,.wav,.m4a,.ogg,.webm"
                  onChange={handleFileUpload}
                  className="hidden"
                />
                <label
                  htmlFor="voice-file-upload"
                  className="w-full border-2 border-dashed border-[#24314c] hover:border-amber-500/60 rounded-xl p-5 flex flex-col items-center justify-center cursor-pointer transition-colors hover:bg-[#131b2c]"
                >
                  <FileAudio className="w-8 h-8 text-amber-400/80 mb-2" />
                  <span className="text-xs font-semibold text-slate-200">ຄລິກເພື່ອເລືອກໄຟລ໌ສຽງ ຫຼື ລາກໄຟລ໌ມາວາງ</span>
                  <span className="text-[10px] text-slate-500 mt-1">
                    ຮອງຮັບ WAV, MP3, M4A, OGG, WEBM (ແນະນຳ 15 ວິນາທີ - 2 ນາທີ)
                  </span>
                </label>
              </div>
            )}

            {/* Audio Preview Bar (If recorded or uploaded) */}
            {audioBase64 && (
              <div className="p-3 rounded-lg bg-[#0e1422] border border-[#222d44] flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <button
                    type="button"
                    onClick={togglePlaySource}
                    className="w-8 h-8 rounded-full bg-amber-500 hover:bg-amber-400 text-slate-950 flex items-center justify-center shrink-0 transition-transform active:scale-95"
                  >
                    {isPlayingSource ? (
                      <Square className="w-3.5 h-3.5 fill-current" />
                    ) : (
                      <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                    )}
                  </button>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-200 truncate">
                      {audioFileName || 'Voice Sample Preview'}
                    </div>
                    <div className="text-[10px] text-emerald-400 flex items-center gap-1 font-mono">
                      <CheckCircle2 className="w-3 h-3" />
                      <span>ພ້ອມໂຄລນສຽງ (~{audioDurationSec || recSeconds || 15}s)</span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setAudioBase64(null);
                    setAudioUrl(null);
                    setAudioFileName(null);
                  }}
                  className="text-slate-500 hover:text-rose-400 p-1.5 rounded transition-colors text-xs"
                  title="ລຶບໄຟລ໌ນີ້"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {/* Step 2: Voice Persona Profile Settings */}
          <div className="bg-[#111622] border border-[#1d263b] rounded-xl p-3 sm:p-4 space-y-3">
            <span className="text-xs font-semibold text-slate-200 flex items-center gap-1.5 pb-2 border-b border-[#1b2336]">
              <UserCheck className="w-3.5 h-3.5 text-amber-400" />
              <span>ຂັ້ນຕອນທີ 2: ຕັ້ງຄ່າໂປຣໄຟລ໌ສຽງໂຄລນ (Persona Customization)</span>
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Voice Name */}
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-slate-400">ຊື່ສຽງໂຄລນ (Voice Display Name):</label>
                <input
                  type="text"
                  value={cloneName}
                  onChange={(e) => setCloneName(e.target.value)}
                  placeholder="ຕົວຢ່າງ: ສຽງຂອງຂ້ອຍ (My Voice)"
                  className="w-full bg-[#0c1017] border border-[#1e273b] focus:border-amber-500/80 rounded-md px-2.5 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none"
                />
              </div>

              {/* Language / Dialect */}
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-slate-400">ພາສາຫຼັກ / ສຳນຽງ:</label>
                <select
                  value={cloneAccent === 'isan' ? 'isan' : cloneLanguage}
                  onChange={(e) => {
                    if (e.target.value === 'isan') {
                      setCloneLanguage('thai');
                      setCloneAccent('isan');
                    } else {
                      setCloneLanguage(e.target.value as LanguageMode);
                      setCloneAccent('standard');
                    }
                  }}
                  className="w-full bg-[#0c1017] border border-[#1e273b] focus:border-amber-500/80 rounded-md px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none"
                >
                  <option value="lao">🇱🇦 ພາສາລາວ (Lao - ວຽງຈັນ)</option>
                  <option value="thai">🇹🇭 ภาษาไทย (Standard Thai)</option>
                  <option value="isan">🌾 ภาษาอีสาน (Northeastern Thai / Isan)</option>
                  <option value="english">🇺🇸 English (US/UK)</option>
                </select>
              </div>

              {/* Gender */}
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-slate-400">ເພດສຽງ (Perceived Gender):</label>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setCloneGender('male')}
                    className={`py-1.5 text-xs font-medium rounded-md border transition-colors ${
                      cloneGender === 'male'
                        ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                        : 'bg-[#0c1017] text-slate-400 border-[#1e273b]'
                    }`}
                  >
                    ຜູ້ຊາຍ (Male)
                  </button>
                  <button
                    type="button"
                    onClick={() => setCloneGender('female')}
                    className={`py-1.5 text-xs font-medium rounded-md border transition-colors ${
                      cloneGender === 'female'
                        ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                        : 'bg-[#0c1017] text-slate-400 border-[#1e273b]'
                    }`}
                  >
                    ຜູ້ຍິງ (Female)
                  </button>
                </div>
              </div>

              {/* Age Archetype */}
              <div className="space-y-1">
                <label className="text-[11px] font-medium text-slate-400">ຊ່ວງໄວ (Age Group):</label>
                <select
                  value={cloneAgeGroup}
                  onChange={(e) => setCloneAgeGroup(e.target.value as any)}
                  className="w-full bg-[#0c1017] border border-[#1e273b] focus:border-amber-500/80 rounded-md px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none"
                >
                  <option value="youth">ໄວໜຸ່ມສາວ (Youth / 20s)</option>
                  <option value="adult">ໄວເຮັດວຽກ (Adult / 30-40s)</option>
                  <option value="elderly">ຜູ້ສູງອາຍຸ / ຜູ້ເຖົ້າ (Elderly / 50s+)</option>
                  <option value="child">ເດັກນ້ອຍ (Child)</option>
                </select>
              </div>
            </div>

            {/* AI Prompt Cadence Directives */}
            <div className="space-y-1">
              <label className="text-[11px] font-medium text-slate-400">
                ຄຳອະທິບາຍໂທນສຽງ & ຈັງຫວະ (Tone & Cadence Directives):
              </label>
              <input
                type="text"
                value={cloneStyleNote}
                onChange={(e) => setCloneStyleNote(e.target.value)}
                placeholder="ຕົວຢ່າງ: ສຽງອົບອຸ່ນ ຈັງຫວະເລົ່ານິທານ ຊັດຖ້ອຍຊັດຄຳ ມີຈັງຫວະຫາຍໃຈເປັນທຳມະຊາດ"
                className="w-full bg-[#0c1017] border border-[#1e273b] focus:border-amber-500/80 rounded-md px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none"
              />
            </div>

            {/* Consent Verification Box */}
            <div className="p-2.5 rounded-lg bg-[#0b0f17] border border-[#1c263c] flex items-start gap-2.5">
              <input
                type="checkbox"
                id="clone-consent-check"
                checked={consentConfirmed}
                onChange={(e) => setConsentConfirmed(e.target.checked)}
                className="mt-0.5 rounded border-[#24314c] bg-[#161f30] text-amber-500 focus:ring-0 focus:ring-offset-0 cursor-pointer"
              />
              <label htmlFor="clone-consent-check" className="text-[11px] text-slate-400 leading-snug cursor-pointer">
                <span className="font-semibold text-slate-200">ການຢືນຢັນສິດທິສຽງ (Voice Rights & Consent):</span>{' '}
                ຂ້າພະເຈົ້າຂໍຢືນຢັນວ່າເປັນເຈົ້າຂອງສຽງນີ້ ຫຼື ໄດ້ຮັບຄວາມຍິນຍອມຢ່າງຖືກຕ້ອງ
                ແລະອະນຸຍາດໃຫ້ນຳໃຊ້ເພື່ອສ້າງໂມເດລສຽງສັງເຄາະ AI ໃນສະຕູດິໂອນີ້
              </label>
            </div>

            {/* Error Message */}
            {cloneError && (
              <div className="p-2.5 rounded-lg bg-rose-950/40 border border-rose-800/40 text-rose-300 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{cloneError}</span>
              </div>
            )}

            {/* Success Message */}
            {cloneSuccessMsg && (
              <div className="p-2.5 rounded-lg bg-emerald-950/40 border border-emerald-800/40 text-emerald-300 text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
                <span>{cloneSuccessMsg}</span>
              </div>
            )}

            {/* Action Button */}
            <button
              type="button"
              onClick={handleStartClone}
              disabled={isCloning || !audioBase64 || !consentConfirmed}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition-all shadow-md shadow-amber-950/30 disabled:opacity-50"
            >
              {isCloning ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>
                    {cloneProgressStep === 1 && 'ກຳລັງວິເຄາະຄວາມຖີ່ສຽງ (Analyzing Formants)...'}
                    {cloneProgressStep === 2 && 'ກຳລັງສະກັດ Timbre Embedding...'}
                    {cloneProgressStep === 3 && 'ກຳລັງປັບຈູນໂທນສຽງ (Calibrating Nuance)...'}
                    {cloneProgressStep === 4 && 'ກຳລັງບັນທຶກໂມເດລສຽງ...'}
                  </span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>ສ້າງໂມເດລໂຄລນສຽງ AI (Create Cloned Voice Model)</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Right Column (5 Cols): Test Speech & My Cloned Voices Vault */}
        <div className="lg:col-span-5 space-y-4">
          {/* Test Speech Playground */}
          <div className="bg-[#111622] border border-[#1d263b] rounded-xl p-3 sm:p-4 space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-[#1b2336]">
              <span className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                <Volume2 className="w-3.5 h-3.5 text-amber-400" />
                <span>ທົດສອບເວົ້າດ້ວຍສຽງທີ່ໂຄລນ (Test Cloned Speech)</span>
              </span>

              {recentlyClonedVoice && (
                <span className="text-[10px] text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20 font-mono">
                  {recentlyClonedVoice.nameLao.split(' ')[0]}
                </span>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] text-slate-400">ຂໍ້ຄວາມທີ່ຕ້ອງການໃຫ້ສຽງໂຄລນເວົ້າ:</label>
              <textarea
                value={testText}
                onChange={(e) => setTestText(e.target.value)}
                rows={3}
                placeholder="ປ້ອນຂໍ້ຄວາມເພື່ອທົດສອບສຽງ..."
                className="w-full bg-[#0c1017] border border-[#1e273b] focus:border-amber-500/80 rounded-md p-2 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-amber-500/30 leading-relaxed"
              />
            </div>

            {/* Test Synthesize Button */}
            <button
              type="button"
              onClick={handleSynthesizeTestSpeech}
              disabled={isSynthesizingTest || !testText.trim() || (!recentlyClonedVoice && customVoices.length === 0)}
              className="w-full flex items-center justify-center gap-1.5 py-2 rounded-lg bg-[#182338] hover:bg-[#202f48] text-amber-300 hover:text-amber-200 font-semibold text-xs border border-[#2a3a5a] transition-colors disabled:opacity-50"
            >
              {isSynthesizingTest ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>ກຳລັງສັງເຄາະສຽງເວົ້າ...</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>ສັງເຄາະສຽງທົດສອບ (Generate Test Speech)</span>
                </>
              )}
            </button>

            {/* Test Audio Result Player */}
            {testAudioBase64 && (
              <div className="p-3 rounded-lg bg-[#0b0f17] border border-[#232f48] space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={togglePlayTestAudio}
                      className="w-7 h-7 rounded-full bg-amber-500 hover:bg-amber-400 text-slate-950 flex items-center justify-center transition-transform active:scale-95"
                    >
                      {isPlayingTest ? (
                        <Square className="w-3 h-3 fill-current" />
                      ) : (
                        <Play className="w-3 h-3 fill-current ml-0.5" />
                      )}
                    </button>
                    <div>
                      <div className="text-xs font-semibold text-slate-200">ສຽງເວົ້າໂຄລນສຳເລັດ</div>
                      <div className="text-[10px] text-slate-500 font-mono">24kHz Studio WAV</div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => downloadBase64Wav(testAudioBase64, `cloned-voice-${Date.now()}.wav`)}
                    className="flex items-center gap-1 px-2 py-1 rounded bg-[#161f30] hover:bg-[#202c42] text-slate-300 text-[11px] border border-[#232f48] transition-colors"
                  >
                    <Download className="w-3 h-3" />
                    <span>WAV</span>
                  </button>
                </div>

                {/* Direct Shortcut to Timeline */}
                {onNavigateToTab && recentlyClonedVoice && (
                  <button
                    type="button"
                    onClick={() => {
                      onSelectVoice(recentlyClonedVoice);
                      onNavigateToTab('timeline');
                    }}
                    className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40 text-xs font-semibold transition-colors mt-1"
                  >
                    <span>ໃຊ້ສຽງນີ້ໃນໄທມ໌ລາຍ (Use in Timeline Cue Sheet)</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Cloned Voices Library / Vault */}
          <div className="bg-[#111622] border border-[#1d263b] rounded-xl p-3 sm:p-4 space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-[#1b2336]">
              <span className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
                <span>ຄັງສຽງໂຄລນຂອງຂ້ອຍ ({customVoices.length})</span>
              </span>
              <span className="text-[10px] font-mono text-emerald-400/90 bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/20 flex items-center gap-1">
                <Check className="w-2.5 h-2.5" />
                <span>ບັນທຶກໃນລະບົບ</span>
              </span>
            </div>

            {customVoices.length === 0 ? (
              <div className="py-6 text-center text-slate-500 text-xs space-y-2">
                <Mic className="w-8 h-8 text-slate-600 mx-auto" />
                <div>ຍັງບໍ່ມີສຽງໂຄລນທີ່ບັນທຶກໄວ້</div>
                <p className="text-[11px] text-slate-600 max-w-xs mx-auto">
                  ອັດສຽງເວົ້າຂອງທ່ານດ້ານຊ້າຍ ຫຼື ກົດ "ໂຫຼດສຽງໂຄລນຕົວຢ່າງ" ເພື່ອທົດລອງລະບົບໄດ້ທັນທີ
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {customVoices.map((voice) => (
                  <div
                    key={voice.id}
                    className="p-2.5 rounded-lg bg-[#0b0f17] border border-[#1d263b] hover:border-[#27344d] transition-all flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-7 h-7 rounded bg-amber-500/20 text-amber-400 flex items-center justify-center text-xs font-bold shrink-0">
                        {voice.nameLao.charAt(0)}
                      </div>
                      <div className="min-w-0">
                        <div className="font-semibold text-xs text-slate-200 truncate flex items-center gap-1.5">
                          <span>{voice.nameLao}</span>
                          <span className="text-[9px] bg-amber-500/10 text-amber-300 px-1 rounded font-mono">
                            CLONED
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-400 font-mono">
                          {voice.gender === 'female' ? 'Female' : 'Male'} • {voice.ageLabel}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setRecentlyClonedVoice(voice);
                          onSelectVoice(voice);
                        }}
                        className="px-2 py-1 rounded bg-[#141c2c] hover:bg-[#1c263c] text-slate-300 text-[11px] font-medium border border-[#232f48] transition-colors"
                        title="ເລືອກມາທົດສອບເວົ້າ"
                      >
                        ທົດສອບ
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          onSelectVoice(voice);
                          setRecentlyClonedVoice(voice);
                          if (onNavigateToTab) onNavigateToTab('timeline');
                        }}
                        className="px-2 py-1 rounded bg-[#182133] hover:bg-[#202b42] text-amber-300 text-[11px] font-medium border border-[#26334d] transition-colors"
                        title="ເລືອກໃຊ້ສຽງນີ້ໃນສະຕູດິໂອ"
                      >
                        ເລືອກໃຊ້
                      </button>

                      {onDeleteCustomVoice && (
                        <button
                          type="button"
                          onClick={() => onDeleteCustomVoice(voice.id)}
                          className="p-1 rounded text-slate-500 hover:text-rose-400 hover:bg-[#182133] transition-colors"
                          title="ລຶບສຽງໂຄລນນີ້"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
