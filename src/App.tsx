import React, { useState, useEffect, useRef } from 'react';
import { Mic, Headphones, Settings2, Activity, Zap, Music, Globe } from 'lucide-react';
import * as Tone from 'tone';

// --- i18n Dictionary ---
const translations = {
  en: {
    title: "SynthVoice",
    subtitle: "AI Voice Changer & Melody Engine PWA",
    hardwareSettings: "Hardware Routing",
    micInput: "Microphone Input",
    systemDefault: "System Default",
    virtualOutput: "Virtual Output (To other apps)",
    monitorPlayback: "Monitor Playback (Hear yourself)",
    virtualOutputHint: "* Hint: Select 'VB-Cable' or 'Virtual Audio Cable' as output, then set it as your microphone in games/voice apps to change what others hear.",
    presets: "Character Presets",
    presetLoli: "Loli",
    presetUncle: "Uncle",
    presetAlien: "Alien",
    presetRobot: "Robot",
    presetEDM: "EDM Gamer",
    presetSinger: "Singer Mode",
    presetMelody: "Auto Melody",
    presetOriginal: "Original",
    clickToStart: "Click Start below to initialize engine",
    live: "LIVE",
    coreEngine: "Core Engine (Tone.js)",
    autotune: "Autotune",
    melodyMapping: "Melody Mapping",
    key: "Key",
    scale: "Scale",
    pitchShift: "Real Pitch Shift (Semitones)",
    bpm: "Melody Speed (BPM)",
    fxOutput: "Effects & Output",
    distortion: "Distortion",
    gain: "Output Gain (dB)",
    reverb: "Reverb Mix",
    compressor: "Compressor Ratio",
    startEngine: "Start Engine",
    stopEngine: "Stop Engine",
    micError: "Cannot access microphone. Please click the lock icon in the address bar to allow microphone permission and try again.",
  },
  zh: {
    title: "SynthVoice",
    subtitle: "AI 变声 & 旋律引擎 PWA版",
    hardwareSettings: "硬件设置 (路由到其他软件)",
    micInput: "麦克风输入",
    systemDefault: "系统默认",
    virtualOutput: "虚拟输出 (发给其他软件)",
    monitorPlayback: "监听回放 (自己听)",
    virtualOutputHint: "* 提示：选择 \"VB-Cable\" 或 \"Virtual Audio Cable\" 等虚拟声卡，然后在游戏/语音软件中将该虚拟声卡设为麦克风，即可改变对方听到的声音。",
    presets: "角色预设",
    presetLoli: "萝莉音",
    presetUncle: "大叔音",
    presetAlien: "外星人",
    presetRobot: "机器人",
    presetEDM: "电音吃鸡",
    presetSinger: "歌神模式",
    presetMelody: "自动旋律",
    presetOriginal: "原声",
    clickToStart: "点击底部开始以启动引擎",
    live: "LIVE",
    coreEngine: "核心引擎 (Tone.js)",
    autotune: "电音修正",
    melodyMapping: "旋律映射",
    key: "音调",
    scale: "音阶",
    pitchShift: "真实变声音高 (Semitones)",
    bpm: "旋律速度 (BPM)",
    fxOutput: "效果 & 输出",
    distortion: "失真 (Distortion)",
    gain: "输出增益 (Gain dB)",
    reverb: "混响 (Reverb Mix)",
    compressor: "压缩 (Compressor Ratio)",
    startEngine: "启动引擎",
    stopEngine: "停止引擎",
    micError: "无法访问麦克风，请点击地址栏左侧的锁图标，允许麦克风权限后重试。",
  }
};

type Language = 'en' | 'zh';

// --- iOS Colors ---
const COLORS = {
  blue: '#0A84FF',
  green: '#30D158',
  purple: '#BF5AF2',
  red: '#FF453A',
  orange: '#FF9F0A',
  teal: '#5AC8FA',
  dim: '#8E8E93',
};

// --- Custom Components ---
const IOSSwitch = ({ checked, onChange, color = COLORS.green }: { checked: boolean, onChange: () => void, color?: string }) => (
  <button
    onClick={onChange}
    className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors duration-300 ease-in-out ${checked ? '' : 'bg-white/10'}`}
    style={{ backgroundColor: checked ? color : undefined }}
  >
    <span
      className={`inline-block h-6 w-6 transform rounded-full bg-white shadow-md transition duration-300 ease-in-out ${checked ? 'translate-x-5' : 'translate-x-0.5'}`}
    />
  </button>
);

const IOSSlider = ({ label, value, min, max, step = 1, onChange, color = COLORS.blue }: any) => {
  const percentage = ((value - min) / (max - min)) * 100;
  return (
    <div className="flex flex-col gap-2 my-3">
      <div className="flex justify-between text-sm font-light">
        <span className="text-white/90">{label}</span>
        <span className="text-white/50 w-12 text-right">{Number(value).toFixed(1)}</span>
      </div>
      <div className="relative w-full h-1.5 bg-white/10 rounded-full">
        <div 
          className="absolute top-0 left-0 h-full rounded-full pointer-events-none" 
          style={{ width: `${percentage}%`, backgroundColor: color }} 
        />
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(parseFloat(e.target.value))}
          className="ios-slider absolute top-0 left-0 w-full h-full opacity-0 z-10"
        />
        <div 
          className="absolute top-1/2 -mt-3 w-6 h-6 bg-white rounded-full shadow-[0_2px_8px_rgba(0,0,0,0.5)] pointer-events-none transition-transform"
          style={{ left: `calc(${percentage}% - 12px)` }}
        />
      </div>
    </div>
  );
};

// --- Pitch Detection (Autocorrelation) ---
function getPitch(buf: Float32Array, sampleRate: number) {
  let SIZE = buf.length;
  let rms = 0;
  for (let i = 0; i < SIZE; i++) {
    rms += buf[i] * buf[i];
  }
  rms = Math.sqrt(rms / SIZE);
  if (rms < 0.02) return -1; // Not enough signal

  let c = new Float32Array(SIZE).fill(0);
  for (let i = 0; i < SIZE; i++) {
    for (let j = 0; j < SIZE - i; j++) {
      c[i] += buf[j] * buf[j + i];
    }
  }

  let d = 0;
  while (c[d] > c[d + 1]) d++;
  let maxval = -1, maxpos = -1;
  for (let i = d; i < SIZE; i++) {
    if (c[i] > maxval) {
      maxval = c[i];
      maxpos = i;
    }
  }
  let T0 = maxpos;
  
  if (T0 === 0) return -1;

  let x1 = c[T0 - 1], x2 = c[T0], x3 = c[T0 + 1];
  let a = (x1 + x3 - 2 * x2) / 2;
  let b = (x3 - x1) / 2;
  if (a) T0 = T0 - b / (2 * a);

  return sampleRate / T0;
}

const getScaleNotes = (root: string, scale: string) => {
  const noteNames = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const rootIdx = noteNames.indexOf(root) !== -1 ? noteNames.indexOf(root) : 0;
  const intervals = scale.includes('Major') ? [0, 2, 4, 5, 7, 9, 11] : 
                    scale.includes('Minor') ? [0, 2, 3, 5, 7, 8, 10] : 
                    [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
  return intervals.map(i => (rootIdx + i) % 12);
};

export default function App() {
  // --- Language State ---
  const [lang, setLang] = useState<Language>('zh');
  const t = translations[lang];

  // --- State ---
  const [isRunning, setIsRunning] = useState(false);
  const isRunningRef = useRef(false);
  
  const [monitorEnabled, setMonitorEnabled] = useState(true);
  const [autotuneEnabled, setAutotuneEnabled] = useState(true);
  const [melodyModeEnabled, setMelodyModeEnabled] = useState(false);
  
  const autotuneEnabledRef = useRef(autotuneEnabled);
  const melodyModeEnabledRef = useRef(melodyModeEnabled);
  
  useEffect(() => { autotuneEnabledRef.current = autotuneEnabled; }, [autotuneEnabled]);
  useEffect(() => { melodyModeEnabledRef.current = melodyModeEnabled; }, [melodyModeEnabled]);
  
  const [selectedKey, setSelectedKey] = useState('C');
  const [selectedScale, setSelectedScale] = useState('Major');
  const selectedKeyRef = useRef(selectedKey);
  const selectedScaleRef = useRef(selectedScale);
  useEffect(() => { selectedKeyRef.current = selectedKey; }, [selectedKey]);
  useEffect(() => { selectedScaleRef.current = selectedScale; }, [selectedScale]);
  
  const [pitchShift, setPitchShift] = useState(0.0);
  const pitchShiftValRef = useRef(pitchShift);
  useEffect(() => { pitchShiftValRef.current = pitchShift; }, [pitchShift]);
  
  const [bpm, setBpm] = useState(120.0);
  const bpmRef = useRef(bpm);
  useEffect(() => { bpmRef.current = bpm; }, [bpm]);
  
  const [distortion, setDistortion] = useState(0.0);
  const [gain, setGain] = useState(0.0);
  const [reverb, setReverb] = useState(0.0);
  const [compressor, setCompressor] = useState(1.0);

  // --- Device State ---
  const [inputDevices, setInputDevices] = useState<MediaDeviceInfo[]>([]);
  const [outputDevices, setOutputDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedInputId, setSelectedInputId] = useState<string>('default');
  const [selectedOutputId, setSelectedOutputId] = useState<string>('default');

  // --- Tone.js Refs ---
  const micRef = useRef<Tone.UserMedia | null>(null);
  const pitchShiftRef = useRef<Tone.PitchShift | null>(null);
  const distRef = useRef<Tone.Distortion | null>(null);
  const compRef = useRef<Tone.Compressor | null>(null);
  const reverbRef = useRef<Tone.Reverb | null>(null);
  const volRef = useRef<Tone.Volume | null>(null);
  const meterRef = useRef<Tone.Meter | null>(null);
  const analyserRef = useRef<Tone.Analyser | null>(null);
  
  // Audio element for output routing
  const outputAudioRef = useRef<HTMLAudioElement | null>(null);
  const destNodeRef = useRef<MediaStreamAudioDestinationNode | null>(null);
  
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const requestRef = useRef<number>(0);
  
  // --- Melody State ---
  const prevShiftRef = useRef(0.0);
  const lastStepTimeRef = useRef(0.0);
  const currentStepRef = useRef(0);
  const melodySequence = [60, 64, 67, 65]; // C E G F

  // --- Device Enumeration ---
  const getDevices = async () => {
    try {
      // Request permissions first to get device labels
      await navigator.mediaDevices.getUserMedia({ audio: true });
      const devices = await navigator.mediaDevices.enumerateDevices();
      
      const inputs = devices.filter(d => d.kind === 'audioinput');
      const outputs = devices.filter(d => d.kind === 'audiooutput');
      
      setInputDevices(inputs);
      setOutputDevices(outputs);
      
      if (inputs.length > 0 && selectedInputId === 'default') {
        setSelectedInputId(inputs[0].deviceId);
      }
      if (outputs.length > 0 && selectedOutputId === 'default') {
        setSelectedOutputId(outputs[0].deviceId);
      }
    } catch (err) {
      console.error("Error enumerating devices:", err);
    }
  };

  useEffect(() => {
    getDevices();
    navigator.mediaDevices.addEventListener('devicechange', getDevices);
    
    // Create hidden audio element for output routing
    const audioEl = new Audio();
    audioEl.autoplay = true;
    outputAudioRef.current = audioEl;
    
    return () => {
      navigator.mediaDevices.removeEventListener('devicechange', getDevices);
      if (outputAudioRef.current) {
        outputAudioRef.current.pause();
        outputAudioRef.current.srcObject = null;
      }
    };
  }, []);

  // --- Presets ---
  const resetAll = () => {
    setAutotuneEnabled(false);
    setMelodyModeEnabled(false);
    setPitchShift(0);
    setReverb(0);
    setDistortion(0);
    setCompressor(1.0);
    setGain(0);
  };

  const presets = [
    { icon: '👧', name: t.presetLoli, color: COLORS.teal, action: () => { resetAll(); setPitchShift(8.0); setReverb(0.1); } },
    { icon: '👨', name: t.presetUncle, color: COLORS.blue, action: () => { resetAll(); setPitchShift(-8.0); setReverb(0.2); setDistortion(0.1); } },
    { icon: '👽', name: t.presetAlien, color: COLORS.purple, action: () => { resetAll(); setPitchShift(-2.0); setReverb(0.4); setDistortion(0.5); } },
    { icon: '🤖', name: t.presetRobot, color: COLORS.dim, action: () => { resetAll(); setAutotuneEnabled(true); setDistortion(0.8); } },
    { icon: '🍗', name: t.presetEDM, color: COLORS.green, action: () => { resetAll(); setAutotuneEnabled(true); setPitchShift(2.0); setDistortion(0.6); setCompressor(8.0); setReverb(0.1); } },
    { icon: '🎤', name: t.presetSinger, color: COLORS.purple, action: () => { resetAll(); setAutotuneEnabled(true); setReverb(0.3); setCompressor(4.0); } },
    { icon: '🎵', name: t.presetMelody, color: COLORS.orange, action: () => { resetAll(); setAutotuneEnabled(true); setMelodyModeEnabled(true); setReverb(0.2); setDistortion(0.2); } },
    { icon: '🧼', name: t.presetOriginal, color: COLORS.dim, action: () => { resetAll(); setCompressor(2.0); setGain(0.0); } },
  ];

  // --- Audio Engine ---
  const toggleEngine = async () => {
    if (isRunningRef.current) {
      // Stop Engine
      if (micRef.current) {
        micRef.current.close();
      }
      if (outputAudioRef.current) {
        outputAudioRef.current.pause();
        outputAudioRef.current.srcObject = null;
      }
      Tone.Transport.stop();
      cancelAnimationFrame(requestRef.current);
      setIsRunning(false);
      isRunningRef.current = false;
      return;
    }

    // Start Engine
    try {
      await Tone.start();
      
      const mic = new Tone.UserMedia();
      micRef.current = mic;
      
      // Real Pitch Shifting via Tone.js (windowSize 0.04 for lower latency voice)
      const pShift = new Tone.PitchShift({ pitch: pitchShift, windowSize: 0.04, delayTime: 0, feedback: 0 });
      pitchShiftRef.current = pShift;
      
      const dist = new Tone.Distortion({ distortion: distortion, oversample: '4x' });
      distRef.current = dist;
      
      const comp = new Tone.Compressor({ threshold: -30, ratio: compressor });
      compRef.current = comp;
      
      const rev = new Tone.Reverb({ decay: 2, wet: reverb });
      await rev.generate(); // Pre-calculate impulse
      reverbRef.current = rev;
      
      const vol = new Tone.Volume(gain);
      volRef.current = vol;
      
      const meter = new Tone.Meter();
      meterRef.current = meter;
      
      const analyser = new Tone.Analyser('waveform', 2048);
      analyserRef.current = analyser;
      
      // Create a MediaStreamDestination to route audio to the selected output device
      const destNode = Tone.context.createMediaStreamDestination();
      destNodeRef.current = destNode;
      
      // Routing
      mic.connect(pShift);
      pShift.chain(dist, comp, rev, vol, meter, analyser);
      
      // Connect to the custom destination for routing
      vol.connect(destNode);
      
      // Connect to default speakers if monitor is enabled
      if (monitorEnabled) {
        vol.toDestination();
      }
      
      // Open mic with specific device ID
      await mic.open(selectedInputId !== 'default' ? selectedInputId : undefined);
      
      // Route output to specific device if supported (Chrome/Edge desktop)
      if (outputAudioRef.current && destNode.stream) {
        outputAudioRef.current.srcObject = destNode.stream;
        
        // Use setSinkId if available (Chrome/Edge desktop)
        if (typeof (outputAudioRef.current as any).setSinkId === 'function' && selectedOutputId !== 'default') {
          try {
            await (outputAudioRef.current as any).setSinkId(selectedOutputId);
          } catch (e) {
            console.warn("setSinkId not supported or failed:", e);
          }
        }
        
        await outputAudioRef.current.play();
      }
      
      setIsRunning(true);
      isRunningRef.current = true;
      drawVisualizer();
    } catch (err) {
      console.error("Microphone access denied or error:", err);
      alert(t.micError);
    }
  };

  // Update Audio Nodes when state changes
  useEffect(() => {
    if (!isRunningRef.current) return;
    
    if (distRef.current) {
      distRef.current.distortion = distortion;
    }
    if (compRef.current) {
      compRef.current.ratio.value = compressor;
    }
    if (volRef.current) {
      volRef.current.volume.value = gain;
    }
    if (reverbRef.current) {
      reverbRef.current.wet.value = reverb;
    }
    
    // Handle monitor toggle dynamically
    if (volRef.current) {
      if (monitorEnabled) {
        volRef.current.toDestination();
      } else {
        volRef.current.disconnect(Tone.getDestination());
        // Ensure it stays connected to our custom destination
        if (destNodeRef.current) {
           volRef.current.connect(destNodeRef.current);
        }
      }
    }
  }, [distortion, compressor, gain, reverb, monitorEnabled]);

  // Handle Input Device Change dynamically
  useEffect(() => {
    if (isRunningRef.current && micRef.current) {
      micRef.current.close().then(() => {
        micRef.current?.open(selectedInputId !== 'default' ? selectedInputId : undefined);
      });
    }
  }, [selectedInputId]);

  // Handle Output Device Change dynamically
  useEffect(() => {
    if (isRunningRef.current && outputAudioRef.current) {
      if (typeof (outputAudioRef.current as any).setSinkId === 'function' && selectedOutputId !== 'default') {
        (outputAudioRef.current as any).setSinkId(selectedOutputId).catch((e: any) => {
          console.warn("Failed to change output device:", e);
        });
      }
    }
  }, [selectedOutputId]);

  // --- Visualizer & Pitch Detection Loop ---
  const drawVisualizer = () => {
    if (!canvasRef.current || !analyserRef.current) return;
    
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    const width = canvas.width;
    const height = canvas.height;
    const analyser = analyserRef.current;
    
    const draw = () => {
      if (!isRunningRef.current) return;
      requestRef.current = requestAnimationFrame(draw);
      
      const dataArray = analyser.getValue() as Float32Array;
      
      // --- Autotune & Melody Logic ---
      if (autotuneEnabledRef.current) {
        const sampleRate = Tone.context.sampleRate;
        const freq = getPitch(dataArray, sampleRate);
        
        if (freq > 0) {
          const currentMidi = 12 * Math.log2(freq / 440) + 69;
          let targetMidi = currentMidi;
          
          if (melodyModeEnabledRef.current) {
            // Melody mode
            const now = Tone.now();
            const interval = 60.0 / Math.max(1, bpmRef.current);
            if (now - lastStepTimeRef.current >= interval) {
              currentStepRef.current = (currentStepRef.current + 1) % melodySequence.length;
              lastStepTimeRef.current = now;
            }
            const targetMidiBase = melodySequence[currentStepRef.current];
            
            // Find closest octave
            let minDist = 100;
            for (let off of [-12, 0, 12]) {
              const cand = targetMidiBase + off;
              const dist = Math.abs(cand - currentMidi);
              if (dist < minDist) {
                minDist = dist;
                targetMidi = cand;
              }
            }
          } else {
            // Autotune mode (snap to scale)
            const allowed = getScaleNotes(selectedKeyRef.current, selectedScaleRef.current);
            const targetNote = Math.round(currentMidi);
            let finalTarget = targetNote;
            let minDist = 100;
            for (let off = -12; off <= 12; off++) {
              const cand = targetNote + off;
              if (allowed.includes(cand % 12)) {
                const dist = Math.abs(cand - currentMidi);
                if (dist < minDist) {
                  minDist = dist;
                  finalTarget = cand;
                }
              }
            }
            targetMidi = finalTarget;
          }
          
          let shift = targetMidi - currentMidi;
          if (Math.abs(shift) > 24) shift = 0;
          
          // Smooth the shift to avoid zipper noise
          prevShiftRef.current = prevShiftRef.current * 0.8 + shift * 0.2;
          
          if (pitchShiftRef.current) {
            pitchShiftRef.current.pitch = prevShiftRef.current + pitchShiftValRef.current;
          }
        }
      } else {
        if (pitchShiftRef.current) {
          pitchShiftRef.current.pitch = pitchShiftValRef.current;
        }
      }
      
      // --- Draw Waveform ---
      ctx.clearRect(0, 0, width, height);
      
      // Draw center line
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
      ctx.beginPath();
      ctx.moveTo(0, height / 2);
      ctx.lineTo(width, height / 2);
      ctx.stroke();
      
      // Draw waveform (Siri style glow)
      ctx.lineWidth = 2;
      ctx.strokeStyle = COLORS.blue;
      ctx.shadowBlur = 10;
      ctx.shadowColor = COLORS.blue;
      
      ctx.beginPath();
      const sliceWidth = width * 1.0 / dataArray.length;
      let x = 0;
      
      for (let i = 0; i < dataArray.length; i++) {
        const v = dataArray[i]; // -1 to 1
        const y = (v * height / 2) + (height / 2);
        
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
        
        x += sliceWidth;
      }
      
      ctx.lineTo(width, height / 2);
      ctx.stroke();
      ctx.shadowBlur = 0; // Reset
    };
    
    draw();
  };

  return (
    <div className="min-h-screen font-sans selection:bg-white/20 pb-24">
      <div className="bg-mesh" />
      
      {/* iOS 7 Header */}
      <header className="pt-12 pb-4 px-6 border-b border-white/10 bg-[#1c1c1e]/60 backdrop-blur-3xl sticky top-0 z-50">
        <div className="max-w-5xl mx-auto flex justify-between items-center">
          <div>
            <h1 className="text-3xl font-light tracking-tight text-white">{t.title}</h1>
            <p className="text-sm text-white/50 mt-1 font-light">{t.subtitle}</p>
          </div>
          <div className="flex items-center gap-4">
            <button 
              onClick={() => setLang(lang === 'zh' ? 'en' : 'zh')}
              className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/5 border border-white/10 text-white/80 hover:bg-white/10 transition-colors text-xs font-medium"
            >
              <Globe size={14} />
              {lang === 'zh' ? 'EN' : '中文'}
            </button>
            <div className="px-3 py-1 rounded-full bg-[#0A84FF]/20 border border-[#0A84FF]/30 text-[#0A84FF] text-xs font-medium tracking-widest">
              ULTRA
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
        
        {/* LEFT COLUMN */}
        <div className="space-y-6">
          
          {/* Hardware Settings */}
          <section className="glass-panel rounded-3xl p-6">
            <h2 className="text-xs font-semibold text-white/50 tracking-widest uppercase mb-6 flex items-center gap-2">
              <Settings2 size={14} /> {t.hardwareSettings}
            </h2>
            
            <div className="space-y-4">
              <div className="flex flex-col py-2 border-b border-white/5 gap-2">
                <span className="text-white/90 font-light flex items-center gap-3"><Mic size={18} className="text-white/50"/> {t.micInput}</span>
                <select 
                  value={selectedInputId} 
                  onChange={(e) => setSelectedInputId(e.target.value)}
                  className="bg-white/5 border border-white/10 rounded-xl p-2 text-sm text-white/90 outline-none"
                >
                  {inputDevices.length === 0 && <option value="default">{t.systemDefault}</option>}
                  {inputDevices.map(d => (
                    <option key={d.deviceId} value={d.deviceId} className="bg-[#1c1c1e]">
                      {d.label || `Mic ${d.deviceId.slice(0, 5)}...`}
                    </option>
                  ))}
                </select>
              </div>
              
              <div className="flex flex-col py-2 border-b border-white/5 gap-2">
                <div className="flex justify-between items-center">
                  <span className="text-white/90 font-light flex items-center gap-3"><Headphones size={18} className="text-white/50"/> {t.virtualOutput}</span>
                </div>
                <select 
                  value={selectedOutputId} 
                  onChange={(e) => setSelectedOutputId(e.target.value)}
                  className="bg-white/5 border border-white/10 rounded-xl p-2 text-sm text-white/90 outline-none"
                >
                  {outputDevices.length === 0 && <option value="default">{t.systemDefault}</option>}
                  {outputDevices.map(d => (
                    <option key={d.deviceId} value={d.deviceId} className="bg-[#1c1c1e]">
                      {d.label || `Speaker ${d.deviceId.slice(0, 5)}...`}
                    </option>
                  ))}
                </select>
                <p className="text-xs text-white/40 mt-1">
                  {t.virtualOutputHint}
                </p>
              </div>
              
              <div className="flex justify-between items-center py-2">
                <span className="text-white/90 font-light">{t.monitorPlayback}</span>
                <IOSSwitch checked={monitorEnabled} onChange={() => setMonitorEnabled(!monitorEnabled)} color={COLORS.blue} />
              </div>
            </div>
          </section>

          {/* Presets */}
          <section className="glass-panel rounded-3xl p-6">
            <h2 className="text-xs font-semibold text-white/50 tracking-widest uppercase mb-6 flex items-center gap-2">
              <Zap size={14} /> {t.presets}
            </h2>
            <div className="grid grid-cols-2 gap-3">
              {presets.map((p, i) => (
                <button
                  key={i}
                  onClick={p.action}
                  className="bg-white/5 hover:bg-white/10 active:bg-white/20 active:scale-95 transition-all duration-200 rounded-2xl py-4 px-4 flex items-center gap-3 border border-white/5"
                >
                  <span className="text-2xl drop-shadow-md">{p.icon}</span>
                  <span className="text-white/90 font-light text-sm">{p.name}</span>
                </button>
              ))}
            </div>
          </section>
        </div>

        {/* RIGHT COLUMN */}
        <div className="space-y-6">
          
          {/* Visualizer */}
          <section className="glass-panel rounded-3xl p-6 relative overflow-hidden h-40 flex flex-col justify-center">
            <canvas 
              ref={canvasRef} 
              width={800} 
              height={200} 
              className="absolute inset-0 w-full h-full opacity-80 mix-blend-screen"
            />
            {!isRunning && (
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="text-white/40 font-light tracking-wide">{t.clickToStart}</span>
              </div>
            )}
            {isRunning && (
              <div className="absolute top-4 right-4 flex items-center gap-2">
                <span className="relative flex h-3 w-3">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-3 w-3 bg-red-500"></span>
                </span>
                <span className="text-xs font-medium text-red-400 tracking-widest">{t.live}</span>
              </div>
            )}
          </section>

          {/* Engine Controls */}
          <section className="glass-panel rounded-3xl p-6">
            <h2 className="text-xs font-semibold text-white/50 tracking-widest uppercase mb-6 flex items-center gap-2">
              <Activity size={14} /> {t.coreEngine}
            </h2>
            
            <div className="flex gap-6 mb-6">
              <div className="flex-1 flex justify-between items-center bg-white/5 rounded-2xl p-4 border border-white/5">
                <span className="text-white/90 font-light">{t.autotune}</span>
                <IOSSwitch checked={autotuneEnabled} onChange={() => setAutotuneEnabled(!autotuneEnabled)} color={COLORS.green} />
              </div>
              <div className="flex-1 flex justify-between items-center bg-white/5 rounded-2xl p-4 border border-white/5">
                <span className="text-white/90 font-light">{t.melodyMapping}</span>
                <IOSSwitch checked={melodyModeEnabled} onChange={() => setMelodyModeEnabled(!melodyModeEnabled)} color={COLORS.orange} />
              </div>
            </div>

            {/* Key & Scale Selection */}
            <div className="flex gap-4 mb-6">
              <div className="flex-1 bg-white/5 rounded-2xl p-3 border border-white/5 flex items-center gap-3">
                <Music size={16} className="text-white/50" />
                <select 
                  value={selectedKey} 
                  onChange={(e) => setSelectedKey(e.target.value)}
                  className="bg-transparent text-white/90 font-light outline-none w-full appearance-none cursor-pointer"
                >
                  {['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'].map(k => (
                    <option key={k} value={k} className="bg-[#1c1c1e]">{k} ({t.key})</option>
                  ))}
                </select>
              </div>
              <div className="flex-1 bg-white/5 rounded-2xl p-3 border border-white/5 flex items-center gap-3">
                <select 
                  value={selectedScale} 
                  onChange={(e) => setSelectedScale(e.target.value)}
                  className="bg-transparent text-white/90 font-light outline-none w-full appearance-none cursor-pointer"
                >
                  {['Major', 'Minor', 'Chromatic'].map(s => (
                    <option key={s} value={s} className="bg-[#1c1c1e]">{s} ({t.scale})</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-2">
              <IOSSlider label={t.pitchShift} value={pitchShift} min={-12} max={12} step={0.1} onChange={setPitchShift} color={COLORS.blue} />
              <IOSSlider label={t.bpm} value={bpm} min={60} max={240} step={1} onChange={setBpm} color={COLORS.purple} />
            </div>
          </section>

          {/* FX & Output */}
          <section className="glass-panel rounded-3xl p-6">
            <h2 className="text-xs font-semibold text-white/50 tracking-widest uppercase mb-6">{t.fxOutput}</h2>
            <div className="space-y-2">
              <IOSSlider label={t.distortion} value={distortion} min={0} max={1} step={0.01} onChange={setDistortion} color={COLORS.red} />
              <IOSSlider label={t.gain} value={gain} min={-20} max={20} step={0.1} onChange={setGain} color={COLORS.green} />
              <IOSSlider label={t.reverb} value={reverb} min={0} max={1} step={0.01} onChange={setReverb} color={COLORS.teal} />
              <IOSSlider label={t.compressor} value={compressor} min={1} max={20} step={0.1} onChange={setCompressor} color={COLORS.orange} />
            </div>
          </section>

        </div>
      </main>

      {/* Footer Controls */}
      <div className="fixed bottom-0 left-0 w-full p-6 bg-gradient-to-t from-[#000] via-[#000]/80 to-transparent z-50">
        <div className="max-w-5xl mx-auto flex gap-4">
          <button
            onClick={toggleEngine}
            className={`flex-1 py-4 rounded-2xl font-medium text-lg tracking-wide transition-all duration-300 active:scale-[0.98] shadow-lg flex items-center justify-center gap-2 ${
              isRunning 
                ? 'bg-[#FF453A] text-white hover:bg-[#FF453A]/90' 
                : 'bg-[#0A84FF] text-white hover:bg-[#0A84FF]/90'
            }`}
          >
            {isRunning ? t.stopEngine : t.startEngine}
          </button>
        </div>
      </div>
    </div>
  );
}
