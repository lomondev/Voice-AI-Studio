export type VoiceAgeGroup = 'child' | 'youth' | 'adult' | 'elderly';
export type LanguageMode = 'lao' | 'thai' | 'english';

export interface LaoVoicePersona {
  id: string;
  language: LanguageMode;
  nameLao: string; // Used as primary display name
  nameEn: string;
  gender: 'female' | 'male';
  ageGroup: VoiceAgeGroup;
  ageLabel: string;
  dialect: string;
  dialectLabel: string;
  voiceName: 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr' | 'Aoede' | 'Leda' | 'Orpheus';
  badge: string;
  description: string;
  avatarColor: string;
  defaultPacing: 'slow' | 'normal' | 'fast';
  defaultInstruction: string;
  previewIntroLao?: string;
  previewIntroSpeech?: string;
  isCloned?: boolean;
  referenceAudioBase64?: string;
  referenceMimeType?: string;
  hasReferenceAudio?: boolean;
  sampleDurationSec?: number;
  analysisMode?: 'gemini-audio' | 'profile-fallback' | 'demo';
  analysisSummary?: string;
  sampleQuality?: 'good' | 'fair' | 'noisy';
  createdAt?: string;
}

export type VoicePersona = LaoVoicePersona;

export interface TimelineCue {
  id: string;
  startSec: number;
  endSec: number;
  text: string;
  language?: LanguageMode;
  speaker?: string;
  personaId?: string;
  voiceName?: 'Kore' | 'Puck' | 'Charon' | 'Fenrir' | 'Zephyr' | 'Aoede' | 'Leda' | 'Orpheus';
  persona?: string;
  ageGroup?: VoiceAgeGroup;
  gender?: 'female' | 'male';
  emotion?: string;
  instruction?: string;
  audioBase64?: string;
  actualDuration?: number;
  isLoading?: boolean;
}

export interface PresetScript {
  id: string;
  language: LanguageMode;
  titleLao: string;
  titleEn: string;
  category: string;
  description: string;
  suggestedVoiceId: string;
  suggestedInstruction: string;
  cues: Array<{
    startSec: number;
    endSec: number;
    text: string;
    emotion: string;
    personaId?: string;
    instruction?: string;
  }>;
}

export interface DialogueLine {
  id: string;
  speaker: string;
  personaId: string;
  text: string;
  emotion: string;
  style?: string;
  mixMode?: 'sequential' | 'overlap';
  volume?: number;
}

export interface SavedSystemSettings {
  language?: LanguageMode;
  voiceId: string;
  emotion: string;
  pacing: 'slow' | 'normal' | 'fast';
  instruction: string;
  font?: 'phetsarath' | 'noto-sans' | 'noto-serif';
  fontScale?: 'normal' | 'medium' | 'large';
  savedAt: string;
}
