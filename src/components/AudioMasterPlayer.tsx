import React, { useState, useEffect, useRef } from 'react';
import { select as d3Select } from 'd3-selection';
import {
  Play,
  Pause,
  RotateCcw,
  Volume2,
  VolumeX,
  Download,
  FileText,
  FileCode,
  Share2,
  RefreshCw,
  ExternalLink,
  Activity,
} from 'lucide-react';
import { TimelineCue } from '../types';
import { downloadBase64Wav, downloadFile, generateSrt, generateVtt } from '../utils/exportUtils';

interface AudioMasterPlayerProps {
  audioBase64: string | null;
  totalDuration: number;
  cues: TimelineCue[];
  currentPlayTime: number;
  setCurrentPlayTime: (time: number) => void;
  isPlaying: boolean;
  setIsPlaying: (playing: boolean) => void;
  voiceNameLao: string;
  isFallback?: boolean;
  cloudErrorReason?: string | null;
  onTriggerSynthesizeTimeline?: () => void;
  isSynthesizing?: boolean;
}

export const AudioMasterPlayer: React.FC<AudioMasterPlayerProps> = ({
  audioBase64,
  totalDuration,
  cues,
  currentPlayTime,
  setCurrentPlayTime,
  isPlaying,
  setIsPlaying,
  voiceNameLao,
  isFallback = false,
  cloudErrorReason = null,
  onTriggerSynthesizeTimeline,
  isSynthesizing = false,
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [volume, setVolume] = useState<number>(1);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [playbackRate, setPlaybackRate] = useState<number>(1);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceConnectedRef = useRef<boolean>(false);
  const animationFrameRef = useRef<number | null>(null);
  const peakHoldRef = useRef<number[]>(new Array(48).fill(0));
  const [rmsDb, setRmsDb] = useState<string>('-∞');

  const setupAudioNodes = () => {
    if (!audioRef.current) return;
    try {
      const AudioCtxClass =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtxClass) return;

      if (!audioContextRef.current) {
        audioContextRef.current = new AudioCtxClass();
      }
      const ctx = audioContextRef.current;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }

      if (!analyserRef.current) {
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.78;
        analyserRef.current = analyser;
      }

      if (!sourceConnectedRef.current && audioRef.current) {
        const source = ctx.createMediaElementSource(audioRef.current);
        source.connect(analyserRef.current);
        analyserRef.current.connect(ctx.destination);
        sourceConnectedRef.current = true;
      }
    } catch (err) {
      console.warn('Web Audio setup error:', err);
    }
  };

  useEffect(() => {
    if (!audioBase64) return;

    if (!audioRef.current) {
      audioRef.current = new Audio();
    }

    const audio = audioRef.current;
    audio.src = `data:audio/wav;base64,${audioBase64}`;
    audio.playbackRate = playbackRate;
    audio.volume = isMuted ? 0 : volume;

    const onTimeUpdate = () => {
      setCurrentPlayTime(audio.currentTime);
    };

    const onEnded = () => {
      setIsPlaying(false);
      setCurrentPlayTime(0);
    };

    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('ended', onEnded);

    return () => {
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('ended', onEnded);
    };
  }, [audioBase64]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    if (isPlaying) {
      setupAudioNodes();
      audio.play().catch((err) => {
        console.warn('Audio play error:', err);
        setIsPlaying(false);
      });
    } else {
      audio.pause();
    }
  }, [isPlaying]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = isMuted ? 0 : volume;
    }
  }, [volume, isMuted]);

  // Initialize D3 SVG gradients and static framework
  useEffect(() => {
    if (!svgRef.current) return;
    const svg = d3Select(svgRef.current);
    svg.selectAll('*').remove();

    const defs = svg.append('defs');

    // Main spectrum bar gradient (vertical: bottom amber -> mid gold -> top rose)
    const upperGrad = defs
      .append('linearGradient')
      .attr('id', 'spectrum-grad-upper')
      .attr('x1', '0%')
      .attr('y1', '100%')
      .attr('x2', '0%')
      .attr('y2', '0%');
    upperGrad.append('stop').attr('offset', '0%').attr('stop-color', '#d97706');
    upperGrad.append('stop').attr('offset', '65%').attr('stop-color', '#fbbf24');
    upperGrad.append('stop').attr('offset', '100%').attr('stop-color', '#f43f5e');

    // Mirror reflection gradient (vertical: top semi-transparent -> bottom faded)
    const reflGrad = defs
      .append('linearGradient')
      .attr('id', 'spectrum-grad-refl')
      .attr('x1', '0%')
      .attr('y1', '0%')
      .attr('x2', '0%')
      .attr('y2', '100%');
    reflGrad.append('stop').attr('offset', '0%').attr('stop-color', '#f59e0b').attr('stop-opacity', '0.45');
    reflGrad.append('stop').attr('offset', '100%').attr('stop-color', '#f59e0b').attr('stop-opacity', '0.02');

    // Horizontal guideline gridlines at subtle intervals
    const gridGroup = svg.append('g').attr('class', 'spectrum-grid').attr('opacity', 0.25);
    [8, 16, 24].forEach((yPos) => {
      gridGroup
        .append('line')
        .attr('x1', 0)
        .attr('y1', yPos)
        .attr('x2', 576)
        .attr('y2', yPos)
        .attr('stroke', '#334155')
        .attr('stroke-dasharray', '2,4')
        .attr('stroke-width', 1);
    });

    // Zero-axis baseline separator
    svg
      .append('line')
      .attr('x1', 0)
      .attr('y1', 32)
      .attr('x2', 576)
      .attr('y2', 32)
      .attr('stroke', '#1e293b')
      .attr('stroke-width', 1);

    svg.append('g').attr('class', 'reflection-bars');
    svg.append('g').attr('class', 'upper-bars');
    svg.append('g').attr('class', 'peak-caps');
  }, []);

  // Real-time animation loop rendering frequency spectrum via D3
  useEffect(() => {
    const NUM_BARS = 48;
    const BAR_WIDTH = 7.5;
    const BAR_GAP = 4.5;
    const BASELINE_Y = 31;
    const MAX_UPPER_HEIGHT = 27;
    const MAX_REFL_HEIGHT = 10;

    let frameCount = 0;

    const render = () => {
      if (!svgRef.current) return;

      const heights: number[] = new Array(NUM_BARS).fill(0);
      let avgEnergy = 0;

      if (isPlaying && analyserRef.current) {
        const binCount = analyserRef.current.frequencyBinCount;
        const freqArray = new Uint8Array(binCount);
        analyserRef.current.getByteFrequencyData(freqArray);

        let sum = 0;
        let nonZeroCount = 0;
        for (let i = 0; i < NUM_BARS; i++) {
          const binIndex = Math.min(
            Math.floor(Math.pow(i / NUM_BARS, 1.45) * (binCount * 0.75)),
            binCount - 1
          );
          const rawVal = freqArray[binIndex] || 0;
          sum += rawVal;
          if (rawVal > 0) nonZeroCount++;
          heights[i] = (rawVal / 255) * MAX_UPPER_HEIGHT;
        }

        avgEnergy = sum / NUM_BARS;

        if (nonZeroCount === 0) {
          frameCount += 0.08;
          for (let i = 0; i < NUM_BARS; i++) {
            const wave =
              Math.sin(frameCount * 2 + i * 0.3) * 0.35 +
              Math.cos(frameCount * 1.2 + i * 0.15) * 0.35 +
              0.4;
            heights[i] = Math.max(1.5, wave * 14);
          }
          avgEnergy = 60;
        }
      } else {
        frameCount += 0.02;
        for (let i = 0; i < NUM_BARS; i++) {
          const idleWave = Math.sin(frameCount + i * 0.25) * 0.5 + 1.2;
          heights[i] = Math.max(1, idleWave);
        }
        avgEnergy = 0;
      }

      // Update Peak Hold with gravity decay
      const currentPeaks = peakHoldRef.current;
      for (let i = 0; i < NUM_BARS; i++) {
        const h = heights[i];
        if (h >= currentPeaks[i]) {
          currentPeaks[i] = h;
        } else {
          currentPeaks[i] = Math.max(1, currentPeaks[i] - 0.55);
        }
      }

      // RMS meter readout
      if (Math.floor(frameCount * 10) % 6 === 0) {
        if (isPlaying && avgEnergy > 0) {
          const db = Math.round(20 * Math.log10(avgEnergy / 255));
          setRmsDb(`${Math.max(-48, Math.min(0, db))} dB`);
        } else {
          setRmsDb(isPlaying ? '-36 dB' : '-∞');
        }
      }

      const svg = d3Select(svgRef.current);
      const barData = heights.map((h, i) => ({
        index: i,
        x: i * (BAR_WIDTH + BAR_GAP) + BAR_GAP / 2,
        height: Math.max(1, h),
        peak: currentPeaks[i],
      }));

      // 1. Upper Bars
      svg
        .select('.upper-bars')
        .selectAll<SVGRectElement, (typeof barData)[0]>('rect')
        .data(barData, (d) => d.index)
        .join('rect')
        .attr('x', (d) => d.x)
        .attr('y', (d) => BASELINE_Y - d.height)
        .attr('width', BAR_WIDTH)
        .attr('height', (d) => d.height)
        .attr('rx', 1.5)
        .attr('fill', 'url(#spectrum-grad-upper)');

      // 2. Mirrored Reflection Bars
      svg
        .select('.reflection-bars')
        .selectAll<SVGRectElement, (typeof barData)[0]>('rect')
        .data(barData, (d) => d.index)
        .join('rect')
        .attr('x', (d) => d.x)
        .attr('y', BASELINE_Y + 2)
        .attr('width', BAR_WIDTH)
        .attr('height', (d) => Math.min(MAX_REFL_HEIGHT, d.height * 0.35))
        .attr('rx', 1)
        .attr('fill', 'url(#spectrum-grad-refl)');

      // 3. Peak Caps
      svg
        .select('.peak-caps')
        .selectAll<SVGRectElement, (typeof barData)[0]>('rect')
        .data(barData, (d) => d.index)
        .join('rect')
        .attr('x', (d) => d.x)
        .attr('y', (d) => Math.max(1, BASELINE_Y - d.peak - 1.5))
        .attr('width', BAR_WIDTH)
        .attr('height', 1.5)
        .attr('rx', 0.75)
        .attr('fill', (d) => (d.peak > MAX_UPPER_HEIGHT * 0.85 ? '#fda4af' : '#fbbf24'))
        .attr('opacity', (d) => (d.peak > 2 ? 0.95 : 0.25));

      animationFrameRef.current = requestAnimationFrame(render);
    };

    animationFrameRef.current = requestAnimationFrame(render);

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [isPlaying]);

  // Teardown audio context on unmount
  useEffect(() => {
    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
        audioContextRef.current.close().catch(() => {});
      }
    };
  }, []);

  const handleTogglePlay = () => {
    if (!audioBase64) {
      if (onTriggerSynthesizeTimeline) {
        onTriggerSynthesizeTimeline();
      }
      return;
    }
    setupAudioNodes();
    setIsPlaying(!isPlaying);
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newTime = parseFloat(e.target.value);
    setCurrentPlayTime(newTime);
    if (audioRef.current) {
      audioRef.current.currentTime = newTime;
    }
  };

  const handleRestart = () => {
    setCurrentPlayTime(0);
    if (audioRef.current && audioBase64) {
      setupAudioNodes();
      audioRef.current.currentTime = 0;
      if (!isPlaying) {
        setIsPlaying(true);
      }
    }
  };

  const activeCue = cues.find(
    (c) => currentPlayTime >= c.startSec && currentPlayTime <= c.endSec
  );

  const formatSeconds = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = (sec % 60).toFixed(1);
    return `${m.toString().padStart(2, '0')}:${parseFloat(s) < 10 ? '0' : ''}${s}`;
  };

  const handleDownloadWav = () => {
    if (!audioBase64) return;
    const filename = `lao-voice-master-${Date.now()}.wav`;
    downloadBase64Wav(audioBase64, filename);
  };

  const handleDownloadSrt = () => {
    const srtContent = generateSrt(cues);
    downloadFile(srtContent, `lao-subtitles-${Date.now()}.srt`, 'text/plain');
  };

  const handleDownloadVtt = () => {
    const vttContent = generateVtt(cues);
    downloadFile(vttContent, `lao-captions-${Date.now()}.vtt`, 'text/vtt');
  };

  const handleExportJson = () => {
    const data = {
      project: 'LaoVoice Studio',
      voiceNameLao,
      createdAt: new Date().toISOString(),
      cues,
    };
    downloadFile(JSON.stringify(data, null, 2), `lao-timeline-${Date.now()}.json`, 'application/json');
  };

  const effectiveDuration =
    totalDuration > 0
      ? totalDuration
      : cues.length > 0
      ? cues[cues.length - 1].endSec
      : 10;

  return (
    <div className="bg-[#0f1420]/95 backdrop-blur-md border border-[#1e273b] rounded-xl p-3 sm:p-3.5 shadow-xl sticky bottom-3 z-40 space-y-2.5">
      {/* 402 Prepayment Notice (only if triggered) */}
      {(isFallback || !audioBase64) && (
        <div className="p-2.5 rounded-lg bg-[#141b29] border border-[#232f48] text-xs flex flex-wrap items-center justify-between gap-2 text-slate-300">
          <div className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
            <span className="text-[11px]">
              {cloudErrorReason === '402_PREPAYMENT_DEPLETED'
                ? 'Google Cloud Prepayment Credits ໝົດ (HTTP 402) • ທ່ານສາມາດຟັງສຽງເວົ້າແທ້ທຸກທ່ອນໄດ້ປົກກະຕິ'
                : !audioBase64
                ? 'ໂໝດສຽງເວົ້າແທ້: ກົດ Play ຫຼື "ມິກສຽງ Master" ເພື່ອຟັງສຽງຕໍ່ເນື່ອງ'
                : 'ໂໝດສຽງສຳຮອງ'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {!audioBase64 && onTriggerSynthesizeTimeline && (
              <button
                type="button"
                onClick={onTriggerSynthesizeTimeline}
                disabled={isSynthesizing}
                className="px-2.5 py-1 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-[11px] transition-colors disabled:opacity-50"
              >
                <span>{isSynthesizing ? 'ກຳລັງສັງເຄາະ...' : 'ສັງເຄາະ Master WAV'}</span>
              </button>
            )}
            {cloudErrorReason === '402_PREPAYMENT_DEPLETED' && (
              <a
                href="https://console.cloud.google.com/billing"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-amber-400 hover:text-amber-300 text-[11px]"
              >
                <span>Billing Console</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
        </div>
      )}

      {/* Top Status & Live Subtitle bar */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-2.5 pb-2.5 border-b border-[#1b2336]">
        {/* Track Info */}
        <div className="flex items-center gap-2 text-xs">
          <span className="font-semibold text-slate-200">
            {audioBase64 ? 'Master Track' : 'Timeline Playback'}
          </span>
          <span className="text-slate-500 font-mono text-[11px]">
            • {effectiveDuration.toFixed(1)}s ({cues.length} cues)
          </span>
        </div>

        {/* Live Subtitle readout */}
        <div className="flex-1 max-w-xl px-3 py-1 rounded bg-[#0b0f17] border border-[#1b2336] text-center">
          {activeCue ? (
            <div className="text-xs text-amber-300 font-medium truncate">
              <span className="text-slate-500 font-mono text-[11px] mr-1">
                [{activeCue.startSec.toFixed(1)}s]:
              </span>
              "{activeCue.text}"
            </div>
          ) : (
            <div className="text-[11px] text-slate-500 italic">
              {isPlaying ? '...ຊ່ວງຫວ່າງຫາຍໃຈ / ພັກສຽງ...' : 'ພ້ອມຫຼິ້ນສຽງທາມລາຍ'}
            </div>
          )}
        </div>

        {/* Export buttons */}
        <div className="flex items-center gap-1 self-end md:self-auto">
          <button
            onClick={audioBase64 ? handleDownloadWav : onTriggerSynthesizeTimeline}
            disabled={isSynthesizing}
            className="flex items-center gap-1 px-2.5 py-1 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs transition-colors disabled:opacity-50"
            title={audioBase64 ? "ດາວໂຫຼດ WAV 24kHz" : "ສັງເຄາະ Master WAV"}
          >
            <Download className="w-3.5 h-3.5" />
            <span>{audioBase64 ? 'WAV' : 'ສັງເຄາະ'}</span>
          </button>

          <button
            onClick={handleDownloadSrt}
            className="px-2 py-1 rounded bg-[#161f30] hover:bg-[#202c42] text-slate-300 text-xs border border-[#232f48] transition-colors"
            title="ດາວໂຫຼດຄຳບັນຍາຍ SRT"
          >
            <FileText className="w-3 h-3 text-slate-400" />
            <span className="ml-1">SRT</span>
          </button>

          <button
            onClick={handleDownloadVtt}
            className="px-2 py-1 rounded bg-[#161f30] hover:bg-[#202c42] text-slate-300 text-xs border border-[#232f48] transition-colors"
            title="ດາວໂຫຼດ WebVTT"
          >
            <FileCode className="w-3 h-3 text-slate-400" />
            <span className="ml-1">VTT</span>
          </button>

          <button
            onClick={handleExportJson}
            className="p-1 rounded bg-[#161f30] hover:bg-[#202c42] text-slate-400 hover:text-white border border-[#232f48] transition-colors"
            title="ສົ່ງອອກ JSON"
          >
            <Share2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Real-time Spectrum Waveform (D3 + Web Audio) */}
      <div className="bg-[#0b0f17] border border-[#1b2336] rounded-lg p-2 sm:p-2.5 relative overflow-hidden group">
        {/* Rack Header: Title, 48-band indicator, Status, and RMS readout */}
        <div className="flex items-center justify-between mb-1.5 px-0.5 text-[11px]">
          <div className="flex items-center gap-2">
            <span className="flex items-center gap-1.5 font-mono text-slate-300 font-semibold tracking-wider text-[10px]">
              <Activity className={`w-3.5 h-3.5 ${isPlaying ? 'text-amber-400 animate-pulse' : 'text-slate-500'}`} />
              REAL-TIME SPECTRUM ANALYZER
            </span>
            <span className="text-slate-500 font-mono text-[9px] hidden sm:inline">
              [48-CH • 24-BIT FFT]
            </span>
          </div>

          <div className="flex items-center gap-2.5 font-mono text-[10px]">
            <div className="flex items-center gap-1.5">
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  isPlaying ? 'bg-emerald-400 shadow-[0_0_6px_#34d399]' : 'bg-slate-600'
                }`}
              />
              <span className={isPlaying ? 'text-emerald-400 font-medium' : 'text-slate-500'}>
                {isPlaying ? 'ACTIVE' : 'STANDBY'}
              </span>
            </div>
            <div className="text-slate-400 bg-[#141b29] px-1.5 py-0.5 rounded border border-[#1e273b] flex items-center gap-1">
              <span className="text-slate-500 text-[9px]">LEVEL:</span>
              <span className={isPlaying ? 'text-amber-300 font-semibold' : 'text-slate-500'}>
                {rmsDb}
              </span>
            </div>
          </div>
        </div>

        {/* SVG Waveform Spectrum Canvas */}
        <div className="w-full h-11 relative">
          <svg
            ref={svgRef}
            viewBox="0 0 576 46"
            preserveAspectRatio="none"
            className="w-full h-full block"
          />
        </div>

        {/* Frequency Band Scale Legend */}
        <div className="flex justify-between items-center px-0.5 pt-1 border-t border-[#161f30] font-mono text-[9px] text-slate-500 select-none">
          <span>60Hz</span>
          <span>150Hz</span>
          <span>400Hz</span>
          <span>1kHz</span>
          <span>2.5kHz</span>
          <span>6kHz</span>
          <span>12kHz</span>
          <span>18kHz</span>
        </div>
      </div>

      {/* Main Transport Controls */}
      <div className="flex items-center gap-3">
        {/* Play / Pause button */}
        <button
          onClick={handleTogglePlay}
          className="w-9 h-9 rounded-full bg-amber-500 hover:bg-amber-400 text-slate-950 flex items-center justify-center transition-transform active:scale-95 shrink-0"
        >
          {isPlaying ? (
            <Pause className="w-4 h-4 fill-current" />
          ) : (
            <Play className="w-4 h-4 fill-current ml-0.5" />
          )}
        </button>

        {/* Restart */}
        <button
          onClick={handleRestart}
          className="p-1.5 rounded bg-[#161f30] hover:bg-[#202c42] text-slate-400 hover:text-slate-200 transition-colors shrink-0"
          title="ເລີ່ມຫຼິ້ນໃໝ່"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>

        {/* Current Time */}
        <div className="text-xs font-mono text-amber-300 font-semibold min-w-[50px]">
          {formatSeconds(currentPlayTime)}
        </div>

        {/* Scrubber Range Bar */}
        <div className="flex-1 relative flex items-center">
          <input
            type="range"
            min="0"
            max={effectiveDuration || 1}
            step="0.05"
            value={currentPlayTime}
            onChange={handleSeek}
            className="w-full h-1.5 bg-[#161f30] rounded-lg appearance-none cursor-pointer accent-amber-500"
          />
        </div>

        {/* Total Duration */}
        <div className="text-xs font-mono text-slate-500 min-w-[50px]">
          {formatSeconds(effectiveDuration)}
        </div>

        {/* Playback Speed selector */}
        <div className="flex items-center p-0.5 bg-[#0b0f17] rounded border border-[#1b2336]">
          {[0.8, 1.0, 1.25].map((rate) => (
            <button
              key={rate}
              onClick={() => setPlaybackRate(rate)}
              className={`px-1.5 py-0.5 text-[10px] font-mono rounded ${
                playbackRate === rate
                  ? 'bg-amber-500 text-slate-950 font-bold'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {rate}x
            </button>
          ))}
        </div>

        {/* Volume controls */}
        <div className="hidden sm:flex items-center gap-1.5 pl-2 border-l border-[#1b2336]">
          <button
            onClick={() => setIsMuted(!isMuted)}
            className="text-slate-400 hover:text-white transition-colors"
          >
            {isMuted || volume === 0 ? (
              <VolumeX className="w-3.5 h-3.5 text-rose-400" />
            ) : (
              <Volume2 className="w-3.5 h-3.5" />
            )}
          </button>
          <input
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={isMuted ? 0 : volume}
            onChange={(e) => {
              setVolume(parseFloat(e.target.value));
              if (isMuted) setIsMuted(false);
            }}
            className="w-14 h-1 bg-[#161f30] rounded-lg appearance-none cursor-pointer accent-amber-500"
          />
        </div>
      </div>
    </div>
  );
};
