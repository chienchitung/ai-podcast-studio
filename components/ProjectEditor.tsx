import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useAppContext } from '../contexts/AppContext';
import { Project, Speaker, ScriptLine } from '../types';
import { I18N, TTS_VOICES, SPEAKER_COLORS } from '../constants';
import { generateScript, generateAudio, SingleSpeakerConfig, MultiSpeakerConfig } from '../services/geminiService';

const createWavFile = (base64Audio: string): Blob => {
    // Decode the base64 string into a byte array
    const byteCharacters = atob(base64Audio);
    const byteNumbers = new Array(byteCharacters.length);
    for (let i = 0; i < byteCharacters.length; i++) {
        byteNumbers[i] = byteCharacters.charCodeAt(i);
    }
    const audioData = new Uint8Array(byteNumbers);

    // Audio parameters from Gemini TTS
    const sampleRate = 24000;
    const numChannels = 1;
    const bitsPerSample = 16;
    
    // Create WAV header
    const dataSize = audioData.length;
    const blockAlign = (numChannels * bitsPerSample) / 8;
    const byteRate = sampleRate * blockAlign;
    const buffer = new ArrayBuffer(44 + dataSize);
    const view = new DataView(buffer);

    // RIFF chunk descriptor
    writeString(view, 0, 'RIFF');
    view.setUint32(4, 36 + dataSize, true);
    writeString(view, 8, 'WAVE');
    // "fmt " sub-chunk
    writeString(view, 12, 'fmt ');
    view.setUint32(16, 16, true); // 16 for PCM
    view.setUint16(20, 1, true); // PCM
    view.setUint16(22, numChannels, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, byteRate, true);
    view.setUint16(32, blockAlign, true);
    view.setUint16(34, bitsPerSample, true);
    // "data" sub-chunk
    writeString(view, 36, 'data');
    view.setUint32(40, dataSize, true);

    // Write audio data
    for (let i = 0; i < dataSize; i++) {
        view.setUint8(44 + i, audioData[i]);
    }

    return new Blob([view], { type: 'audio/wav' });
};

function writeString(view: DataView, offset: number, string: string) {
    for (let i = 0; i < string.length; i++) {
        view.setUint8(offset + i, string.charCodeAt(i));
    }
}


const AutoSaveStatus: React.FC<{ saving: boolean }> = ({ saving }) => {
    const { language } = useAppContext();
    const T = I18N[language];
    return (
        <div className="text-sm text-gray-500 dark:text-slate-400 h-5 flex items-center">
            {saving ? (
                <>
                    <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-slate-400" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Saving...
                </>
            ) : (
                <span className="flex items-center">
                    <span className="material-symbols-outlined text-base mr-1 text-green-500">check_circle</span>
                    {T.saved}
                </span>
            )}
        </div>
    );
};

const VoiceSelector: React.FC<{
    selectedValue: string;
    onSelect: (voiceId: string) => void;
    onPreview: (voiceId: string) => void;
    previewingId: string | null;
    disabled?: boolean;
}> = ({ selectedValue, onSelect, onPreview, previewingId, disabled }) => {
    const [isOpen, setIsOpen] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);
    const selectedVoice = TTS_VOICES.find(v => v.id === selectedValue);
    const { language } = useAppContext();
    const T = I18N[language];

    const handleSelect = (voiceId: string) => {
        onSelect(voiceId);
        setIsOpen(false);
    };

    const handlePreviewClick = (e: React.MouseEvent, voiceId: string) => {
        e.stopPropagation();
        onPreview(voiceId);
    };

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    return (
        <div className="relative" ref={dropdownRef}>
            <button
                type="button"
                onClick={() => setIsOpen(!isOpen)}
                disabled={disabled}
                className="mt-1 block w-full bg-slate-100 dark:bg-slate-700 text-sm border-slate-300 dark:border-slate-600 border rounded-md shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-500 py-2 px-3 text-left flex items-center justify-between disabled:opacity-50"
            >
                <span className="flex items-center gap-2 text-slate-900 dark:text-slate-200">
                    <span className="material-symbols-outlined text-xl text-slate-500 dark:text-slate-400">volume_up</span>
                    {selectedVoice?.name || T.selectVoice}
                </span>
                <span className={`material-symbols-outlined text-slate-400 transform transition-transform ${isOpen ? 'rotate-180' : ''}`}>expand_more</span>
            </button>

            {isOpen && (
                <div className="absolute z-20 mt-1 w-full bg-white dark:bg-slate-700 shadow-lg rounded-md border border-slate-200 dark:border-slate-600 max-h-60 overflow-auto">
                    <ul className="p-1 space-y-1">
                        {TTS_VOICES.map(voice => (
                            <li key={voice.id} onClick={() => handleSelect(voice.id)} className={`p-2 rounded-md cursor-pointer flex items-center gap-3 hover:bg-slate-100 dark:hover:bg-slate-600 ${selectedValue === voice.id ? 'bg-blue-500 text-white' : 'text-slate-900 dark:text-slate-200'}`}>
                                <button onClick={(e) => handlePreviewClick(e, voice.id)} className={`p-1.5 rounded-full transition-colors ${selectedValue === voice.id ? 'hover:bg-blue-400' : 'hover:bg-slate-200 dark:hover:bg-slate-500'}`}>
                                    {previewingId === voice.id ? (
                                        <svg className="animate-spin h-5 w-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                                    ) : (
                                        <span className="material-symbols-outlined">play_circle</span>
                                    )}
                                </button>
                                <div>
                                    <p className="font-semibold text-sm">{voice.name}</p>
                                    <p className={`text-xs ${selectedValue === voice.id ? 'text-blue-100' : 'text-slate-500 dark:text-slate-400'}`}>{voice.description}</p>
                                </div>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </div>
    );
};

interface ProjectEditorProps {
  projectId: string;
  onBack: () => void;
}

export const ProjectEditor: React.FC<ProjectEditorProps> = ({ projectId, onBack }) => {
  const { getProject, updateProject, language } = useAppContext();
  const T = I18N[language];

  const [project, setProject] = useState<Project | null>(null);
  const [isGeneratingScript, setIsGeneratingScript] = useState(false);
  const [isGeneratingAudio, setIsGeneratingAudio] = useState(false);
  const [previewingVoiceId, setPreviewingVoiceId] = useState<string | null>(null);
  const [error, setError] = useState<string>('');
  const [saving, setSaving] = useState(false);

  const saveTimeoutRef = useRef<number | null>(null);
  const projectRef = useRef<Project | null>(null);
  const audioPreviewRef = useRef<HTMLAudioElement | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  projectRef.current = project;
  
  const getAudioContext = () => {
    if (!audioContextRef.current) {
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    return audioContextRef.current;
  };

  useEffect(() => {
    const proj = getProject(projectId);
    if (proj) setProject(proj);

    return () => {
        if(audioContextRef.current && audioContextRef.current.state !== 'closed') {
            audioContextRef.current.close();
        }
    }
  }, [projectId, getProject]);

  useEffect(() => {
    const currentAudioUrl = project?.audioUrl;
    return () => {
        if (currentAudioUrl?.startsWith('blob:')) URL.revokeObjectURL(currentAudioUrl);
        if (audioPreviewRef.current) {
            audioPreviewRef.current.pause();
            audioPreviewRef.current = null;
        }
    };
  }, [project?.audioUrl]);

  const triggerSave = useCallback(() => {
    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    setSaving(true);
    saveTimeoutRef.current = window.setTimeout(() => {
        if(projectRef.current) updateProject(projectRef.current);
        setSaving(false);
    }, 1000);
  }, [updateProject]);

  const handleFieldChange = useCallback((field: keyof Project, value: any) => {
    setProject(p => p ? { ...p, [field]: value } : null);
    triggerSave();
  }, [triggerSave]);

  const handleGenerateScript = async () => {
    if (!project || !project.topic) return;
    setIsGeneratingScript(true);
    setError('');
    try {
      const newScript = await generateScript(project.topic, project.keywords, project.style, language);
      if (project.mode === 'single') {
        handleFieldChange('script', newScript);
      } else {
        if (project.scriptLines.length > 0) {
            const updatedLines = [...project.scriptLines];
            updatedLines[0].text = newScript;
            handleFieldChange('scriptLines', updatedLines);
        } else {
            const speakerId = project.speakers[0]?.id || '';
            const newLine = { id: crypto.randomUUID(), speakerId, text: newScript };
            handleFieldChange('scriptLines', [newLine]);
        }
      }
    } catch (err) {
      setError(T.errorGeneratingScript);
    } finally {
      setIsGeneratingScript(false);
    }
  };
  
  const audioBufferToWavBlob = (buffer: AudioBuffer): Blob => {
    const numOfChan = buffer.numberOfChannels;
    const length = buffer.length * numOfChan * 2 + 44;
    const bufferArray = new ArrayBuffer(length);
    const view = new DataView(bufferArray);
    const channels = [];
    let i, sample;
    let offset = 0;
    let pos = 0;

    // write WAVE header
    setUint32(0x46464952); // "RIFF"
    setUint32(length - 8); // file length - 8
    setUint32(0x45564157); // "WAVE"

    setUint32(0x20746d66); // "fmt " chunk
    setUint32(16); // length = 16
    setUint16(1); // PCM (uncompressed)
    setUint16(numOfChan);
    setUint32(buffer.sampleRate);
    setUint32(buffer.sampleRate * 2 * numOfChan); // avg. bytes/sec
    setUint16(numOfChan * 2); // block-align
    setUint16(16); // 16-bit
    
    setUint32(0x61746164); // "data" - chunk
    setUint32(length - pos - 4); // chunk length

    for (i = 0; i < buffer.numberOfChannels; i++)
        channels.push(buffer.getChannelData(i));

    while (pos < length) {
        for (i = 0; i < numOfChan; i++) {
            sample = Math.max(-1, Math.min(1, channels[i][offset]));
            sample = (0.5 + sample < 0 ? sample * 32768 : sample * 32767) | 0;
            view.setInt16(pos, sample, true);
            pos += 2;
        }
        offset++
    }
    
    function setUint16(data: number) {
        view.setUint16(pos, data, true);
        pos += 2;
    }
    function setUint32(data: number) {
        view.setUint32(pos, data, true);
        pos += 4;
    }

    return new Blob([bufferArray], { type: "audio/wav" });
  }

  const internalHandleAudioGeneration = async (text: string, config: SingleSpeakerConfig | MultiSpeakerConfig): Promise<Blob | null> => {
      setError('');
      try {
        const base64Audio = await generateAudio(text, config);
        return createWavFile(base64Audio);
      } catch (err) {
        setError(T.errorGeneratingAudio);
        console.error(err);
        return null;
      }
  }

  const handlePreviewVoice = async (voiceId: string) => {
    if (!voiceId || previewingVoiceId) return;
    if (audioPreviewRef.current) audioPreviewRef.current.pause();
    
    setPreviewingVoiceId(voiceId);
    const audioBlob = await internalHandleAudioGeneration(T.previewSentence, { mode: 'single', voiceName: voiceId });
    setPreviewingVoiceId(null);

    if(audioBlob) {
        const audioUrl = URL.createObjectURL(audioBlob);
        const audio = new Audio(audioUrl);
        audioPreviewRef.current = audio;
        audio.play().catch(e => console.error("Error playing voice preview:", e));
        audio.onended = () => {
            URL.revokeObjectURL(audioUrl);
            if (audioPreviewRef.current === audio) audioPreviewRef.current = null;
        };
    }
  };

  const handleGenerateAudio = async () => {
    if (!project) return;
    
    setIsGeneratingAudio(true);
    setError('');

    let speechBlob: Blob | null = null;
    
    if (project.mode === 'multi') {
        if (project.scriptLines.length === 0 || project.speakers.length === 0) {
            setError("Please add speakers and script lines.");
            setIsGeneratingAudio(false);
            return;
        }
        const textToSpeak = project.scriptLines.map(line => {
            const speaker = project.speakers.find(s => s.id === line.speakerId);
            return `${speaker ? speaker.name : 'Unknown Speaker'}: ${line.text}`;
        }).join('\n');
        speechBlob = await internalHandleAudioGeneration(textToSpeak, { mode: 'multi', speakers: project.speakers });
    } else { // single mode
        if (!project.script || !project.voiceId) {
            setError(T.errorNoVoice);
            setIsGeneratingAudio(false);
            return;
        }
        speechBlob = await internalHandleAudioGeneration(project.script, { mode: 'single', voiceName: project.voiceId });
    }
    
    if (!speechBlob) {
        setIsGeneratingAudio(false);
        return;
    }
    
    // If no music, just use the speech blob
    if (!project.introMusicUrl && !project.outroMusicUrl) {
        const finalAudioUrl = URL.createObjectURL(speechBlob);
        handleFieldChange('audioUrl', finalAudioUrl);
        setIsGeneratingAudio(false);
        return;
    }
    
    // --- Audio Merging Logic ---
    try {
        const audioContext = getAudioContext();
        const buffersToMerge: AudioBuffer[] = [];
        
        // 1. Decode Intro Music
        if (project.introMusicUrl) {
            const response = await fetch(project.introMusicUrl);
            const arrayBuffer = await response.arrayBuffer();
            const decodedBuffer = await audioContext.decodeAudioData(arrayBuffer);
            buffersToMerge.push(decodedBuffer);
        }

        // 2. Decode Speech
        const speechArrayBuffer = await speechBlob.arrayBuffer();
        const decodedSpeechBuffer = await audioContext.decodeAudioData(speechArrayBuffer);
        buffersToMerge.push(decodedSpeechBuffer);

        // 3. Decode Outro Music
        if (project.outroMusicUrl) {
            const response = await fetch(project.outroMusicUrl);
            const arrayBuffer = await response.arrayBuffer();
            const decodedBuffer = await audioContext.decodeAudioData(arrayBuffer);
            buffersToMerge.push(decodedBuffer);
        }

        // 4. Concatenate Buffers
        const totalLength = buffersToMerge.reduce((acc, buffer) => acc + buffer.length, 0);
        const outputBuffer = audioContext.createBuffer(
            Math.max(...buffersToMerge.map(b => b.numberOfChannels)), // Use max channels
            totalLength,
            audioContext.sampleRate
        );

        let offset = 0;
        for (const buffer of buffersToMerge) {
            for (let channel = 0; channel < outputBuffer.numberOfChannels; channel++) {
                const outputData = outputBuffer.getChannelData(channel);
                const inputData = buffer.getChannelData(channel < buffer.numberOfChannels ? channel : buffer.numberOfChannels - 1);
                outputData.set(inputData, offset);
            }
            offset += buffer.length;
        }
        
        // 5. Encode to WAV and set URL
        const finalWavBlob = audioBufferToWavBlob(outputBuffer);
        const finalAudioUrl = URL.createObjectURL(finalWavBlob);
        handleFieldChange('audioUrl', finalAudioUrl);

    } catch (e) {
        console.error("Failed to merge audio:", e);
        setError("Failed to process and merge audio files.");
    } finally {
        setIsGeneratingAudio(false);
    }
  };
  
  const handleModeChange = (newMode: 'single' | 'multi') => {
    if (project && newMode !== project.mode) {
        if (newMode === 'multi') {
            const defaultSpeaker: Speaker = { id: crypto.randomUUID(), name: 'Speaker 1', voiceId: TTS_VOICES[0].id };
            const initialLine: ScriptLine = { id: crypto.randomUUID(), speakerId: defaultSpeaker.id, text: project.script || 'Welcome to the show!' };
            handleFieldChange('mode', 'multi');
            handleFieldChange('speakers', [defaultSpeaker]);
            handleFieldChange('scriptLines', [initialLine]);
        } else { // switching to single
            const newScript = project.scriptLines.map(line => line.text).join('\n\n');
            handleFieldChange('mode', 'single');
            handleFieldChange('script', newScript);
        }
    }
  };

  const handleAddSpeaker = () => {
    if (!project || project.speakers.length >= SPEAKER_COLORS.length) return;
    const newSpeaker: Speaker = {
        id: crypto.randomUUID(),
        name: `Speaker ${project.speakers.length + 1}`,
        voiceId: TTS_VOICES[0].id
    };
    handleFieldChange('speakers', [...project.speakers, newSpeaker]);
  };

  const handleUpdateSpeaker = (speakerId: string, field: 'name' | 'voiceId', value: string) => {
    if (!project) return;
    const updatedSpeakers = project.speakers.map(s => s.id === speakerId ? {...s, [field]: value} : s);
    handleFieldChange('speakers', updatedSpeakers);
  }

  const handleRemoveSpeaker = (speakerId: string) => {
      if (!project || project.speakers.length <= 1) return; // Don't allow removing the last speaker
      const updatedSpeakers = project.speakers.filter(s => s.id !== speakerId);
      const remainingSpeakerId = updatedSpeakers[0].id;
      const updatedLines = project.scriptLines.map(line => 
          line.speakerId === speakerId ? {...line, speakerId: remainingSpeakerId} : line
      );
      handleFieldChange('speakers', updatedSpeakers);
      handleFieldChange('scriptLines', updatedLines);
  }

  const handleAddLine = () => {
      if (!project || project.speakers.length === 0) return;
      const lastLine = project.scriptLines[project.scriptLines.length - 1];
      const newSpeakerId = lastLine?.speakerId || project.speakers[0].id;
      const newLine: ScriptLine = { id: crypto.randomUUID(), speakerId: newSpeakerId, text: '' };
      handleFieldChange('scriptLines', [...project.scriptLines, newLine]);
  }

  const handleUpdateLine = (lineId: string, field: 'speakerId' | 'text', value: string) => {
      if (!project) return;
      const updatedLines = project.scriptLines.map(l => l.id === lineId ? {...l, [field]: value} : l);
      handleFieldChange('scriptLines', updatedLines);
  }

  const handleRemoveLine = (lineId: string) => {
      if (!project || project.scriptLines.length <= 1) return;
      const updatedLines = project.scriptLines.filter(l => l.id !== lineId);
      handleFieldChange('scriptLines', updatedLines);
  }
  
  const handleMusicUpload = (e: React.ChangeEvent<HTMLInputElement>, type: 'intro' | 'outro') => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('audio/')) {
        setError('Please upload a valid audio file.');
        return;
    }

    const reader = new FileReader();
    reader.onload = () => {
        const dataUrl = reader.result as string;
        const field = type === 'intro' ? 'introMusicUrl' : 'outroMusicUrl';
        handleFieldChange(field, dataUrl);
    };
    reader.onerror = () => {
        setError('Failed to read the audio file.');
    };
    reader.readAsDataURL(file);
  };


  if (!project) return <div>Loading...</div>;

  const speakerColorMap = new Map(project.speakers.map((speaker, index) => [speaker.id, SPEAKER_COLORS[index % SPEAKER_COLORS.length]]));

  return (
    <div className="p-4 sm:p-6 md:p-8 h-full flex flex-col">
      <div className="flex justify-between items-center mb-6 flex-wrap gap-4">
        <div className="flex items-center gap-4">
            <button onClick={onBack} className="p-2 rounded-full text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors">
                <span className="material-symbols-outlined">arrow_back</span>
            </button>
            <input type="text" value={project.title} onChange={(e) => handleFieldChange('title', e.target.value)} className="text-2xl font-bold bg-transparent text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 rounded-md -ml-2 px-2" placeholder={T.projectTitle}/>
        </div>
        <AutoSaveStatus saving={saving} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 flex-grow min-h-0">
        {/* Left Panel: Script and Audio */}
        <div className="lg:col-span-2 flex flex-col gap-6 min-h-0">
            {/* Script Editor */}
            <div className="bg-white dark:bg-slate-800 p-6 rounded-lg shadow-md flex-grow flex flex-col min-h-0 border dark:border-slate-700">
                <h3 className="text-xl font-semibold mb-4 text-gray-900 dark:text-white">{T.scriptEditor}</h3>
                {project.mode === 'single' ? (
                    <textarea
                        value={project.script}
                        onChange={e => handleFieldChange('script', e.target.value)}
                        className="w-full h-full flex-grow bg-slate-100 dark:bg-slate-900 text-gray-800 dark:text-slate-200 p-4 rounded-md resize-none border border-slate-200 dark:border-slate-700 focus:border-blue-500 focus:ring-2 focus:ring-blue-500"
                        placeholder="Your script will appear here..."
                    />
                ) : (
                    <div className="flex-grow overflow-y-auto pr-2 space-y-4">
                        {project.scriptLines.map((line) => (
                            <div key={line.id} className="flex gap-3 items-start">
                                <div className="flex-shrink-0 w-32">
                                    <div className="relative">
                                        <select
                                            value={line.speakerId}
                                            onChange={e => handleUpdateLine(line.id, 'speakerId', e.target.value)}
                                            className="w-full bg-slate-100 dark:bg-slate-700 border-slate-200 dark:border-slate-600 border rounded-md shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-500 py-2 pl-8 pr-2 appearance-none text-slate-900 dark:text-slate-200"
                                        >
                                            {project.speakers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                                        </select>
                                        <div className="absolute inset-y-0 left-0 flex items-center pl-2 pointer-events-none">
                                            <span className="h-3 w-3 rounded-full" style={{ backgroundColor: speakerColorMap.get(line.speakerId) }}></span>
                                        </div>
                                    </div>
                                </div>
                                <textarea
                                    value={line.text}
                                    onChange={e => handleUpdateLine(line.id, 'text', e.target.value)}
                                    className="w-full flex-grow bg-slate-100 dark:bg-slate-900 text-gray-800 dark:text-slate-200 p-2 rounded-md resize-y border border-slate-200 dark:border-slate-700 focus:border-blue-500 focus:ring-2 focus:ring-blue-500 min-h-[40px]"
                                    rows={1}
                                    onInput={e => {
                                        const target = e.target as HTMLTextAreaElement;
                                        target.style.height = 'auto';
                                        target.style.height = `${target.scrollHeight}px`;
                                    }}
                                />
                                <button onClick={() => handleRemoveLine(line.id)} disabled={project.scriptLines.length <= 1} className="p-2 text-slate-400 hover:text-red-500 disabled:opacity-30 disabled:cursor-not-allowed">
                                   <span className="material-symbols-outlined">delete</span>
                                </button>
                            </div>
                        ))}
                        <button onClick={handleAddLine} className="mt-4 w-full border-2 border-dashed border-slate-300 dark:border-slate-600 text-slate-500 dark:text-slate-400 font-semibold py-2 px-4 rounded-md hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors">
                            {T.addLine}
                        </button>
                    </div>
                )}
            </div>

            {/* Project Audio */}
            <div className="bg-white dark:bg-slate-800 p-6 rounded-lg shadow-md border dark:border-slate-700">
                <h3 className="text-xl font-semibold mb-4 text-gray-900 dark:text-white">{T.projectAudio}</h3>
                {error && <p className="text-red-500 text-sm mb-2">{error}</p>}
                {project.audioUrl ? (
                    <div className="space-y-4">
                        <audio controls src={project.audioUrl} className="w-full dark:[color-scheme:dark]">Your browser does not support the audio element.</audio>
                        <a href={project.audioUrl} download={`${project.title.replace(/\s+/g, '_') || 'podcast'}.wav`} className="w-full block text-center bg-blue-600 text-white font-bold py-2 px-4 rounded-md hover:bg-blue-700 transition-colors">
                            {T.downloadMP3}
                        </a>
                    </div>
                ) : (
                    <p className="text-sm text-slate-500 dark:text-slate-400">{isGeneratingAudio ? 'Synthesizing and mixing audio, this may take a moment...' : 'Generate the full audio to listen and download.'}</p>
                )}
            </div>
        </div>

        {/* Right Panel: Settings and Tools */}
        <div className="flex flex-col gap-6">
            {/* Script Assistant */}
            <div className="bg-white dark:bg-slate-800 p-6 rounded-lg shadow-md border dark:border-slate-700">
                <h3 className="text-xl font-semibold mb-4 text-gray-900 dark:text-white">{T.scriptAssistant}</h3>
                <div className="grid grid-cols-1 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-slate-300">{T.topic}</label>
                    <input type="text" value={project.topic} onChange={e => handleFieldChange('topic', e.target.value)} placeholder={T.topicPlaceholder} className="mt-1 block w-full bg-slate-100 dark:bg-slate-700 border-slate-200 dark:border-slate-600 border rounded-md shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-500 text-slate-900 dark:text-slate-200" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-slate-300">{T.keywords}</label>
                    <input type="text" value={project.keywords} onChange={e => handleFieldChange('keywords', e.target.value)} placeholder={T.keywordsPlaceholder} className="mt-1 block w-full bg-slate-100 dark:bg-slate-700 border-slate-200 dark:border-slate-600 border rounded-md shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-500 text-slate-900 dark:text-slate-200" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-slate-300">{T.style}</label>
                    <input type="text" value={project.style} onChange={e => handleFieldChange('style', e.target.value)} placeholder={T.stylePlaceholder} className="mt-1 block w-full bg-slate-100 dark:bg-slate-700 border-slate-200 dark:border-slate-600 border rounded-md shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-500 text-slate-900 dark:text-slate-200" />
                  </div>
                </div>
                <button onClick={handleGenerateScript} disabled={isGeneratingScript} className="mt-4 w-full bg-blue-600 text-white font-bold py-2 px-4 rounded-md hover:bg-blue-700 disabled:bg-blue-400 disabled:cursor-not-allowed transition-colors flex items-center justify-center">
                  {isGeneratingScript && <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>}
                  {isGeneratingScript ? T.generating : T.generateScript}
                </button>
            </div>
            
            {/* Voice Synthesis */}
            <div className="bg-white dark:bg-slate-800 p-6 rounded-lg shadow-md border dark:border-slate-700">
                <h3 className="text-xl font-semibold mb-4 text-gray-900 dark:text-white">{T.voiceSynthesis}</h3>
                <div className="mb-4">
                  <label className="block text-sm font-medium text-gray-700 dark:text-slate-300 mb-2">{T.mode}</label>
                  <div className="flex bg-slate-200 dark:bg-slate-700 rounded-lg p-1">
                      <button onClick={() => handleModeChange('single')} className={`w-full py-1.5 text-sm font-semibold rounded-md transition-colors ${project.mode === 'single' ? 'bg-white dark:bg-slate-900/50 text-blue-600 dark:text-white shadow' : 'text-slate-600 dark:text-slate-300'}`}>{T.singleSpeaker}</button>
                      <button onClick={() => handleModeChange('multi')} className={`w-full py-1.5 text-sm font-semibold rounded-md transition-colors ${project.mode === 'multi' ? 'bg-white dark:bg-slate-900/50 text-blue-600 dark:text-white shadow' : 'text-slate-600 dark:text-slate-300'}`}>{T.multiSpeaker}</button>
                  </div>
                </div>

                <div className="space-y-4">
                  {project.mode === 'single' ? (
                     <div>
                         <label className="block text-sm font-medium text-gray-700 dark:text-slate-300">{T.voice}</label>
                         <VoiceSelector
                            selectedValue={project.voiceId || ''}
                            onSelect={(voiceId) => handleFieldChange('voiceId', voiceId)}
                            onPreview={handlePreviewVoice}
                            previewingId={previewingVoiceId}
                            disabled={isGeneratingAudio || !!previewingVoiceId}
                         />
                     </div>
                  ) : (
                    <div>
                        <h4 className="text-md font-semibold text-gray-800 dark:text-gray-200 mb-2">{T.voiceSettings}</h4>
                        <div className="space-y-4 max-h-60 overflow-y-auto pr-2">
                            {project.speakers.map((speaker, index) => (
                                <div key={speaker.id} className="bg-slate-100 dark:bg-slate-700/50 p-3 rounded-lg">
                                    <div className="flex justify-between items-center mb-2">
                                        <div className="flex items-center gap-2">
                                            <span className="h-4 w-4 rounded-full flex-shrink-0" style={{ backgroundColor: speakerColorMap.get(speaker.id)}}></span>
                                            <p className="font-semibold text-sm text-gray-900 dark:text-white">{T.speaker} {index + 1}</p>
                                        </div>
                                        <button onClick={() => handleRemoveSpeaker(speaker.id)} disabled={project.speakers.length <= 1} className="p-1 text-slate-400 hover:text-red-500 disabled:opacity-30">
                                           <span className="material-symbols-outlined text-base">delete</span>
                                        </button>
                                    </div>
                                    <div className="space-y-2">
                                        <div>
                                            <label className="text-xs text-gray-600 dark:text-slate-400">{T.speakerName}</label>
                                            <input type="text" value={speaker.name} onChange={e => handleUpdateSpeaker(speaker.id, 'name', e.target.value)} className="mt-1 block w-full bg-white dark:bg-slate-700 text-sm border-slate-200 dark:border-slate-600 border rounded-md shadow-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-500 text-slate-900 dark:text-slate-200" />
                                        </div>
                                        <div>
                                            <label className="text-xs text-gray-600 dark:text-slate-400">{T.voice}</label>
                                             <VoiceSelector
                                                selectedValue={speaker.voiceId}
                                                onSelect={(voiceId) => handleUpdateSpeaker(speaker.id, 'voiceId', voiceId)}
                                                onPreview={handlePreviewVoice}
                                                previewingId={previewingVoiceId}
                                                disabled={isGeneratingAudio || !!previewingVoiceId}
                                             />
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                        <button onClick={handleAddSpeaker} className="mt-3 w-full border-2 border-dashed border-slate-300 dark:border-slate-600 text-slate-500 dark:text-slate-400 font-semibold py-2 px-4 rounded-md hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors text-sm">
                           {T.addSpeaker}
                        </button>
                    </div>
                  )}
                </div>

                <button onClick={handleGenerateAudio} disabled={isGeneratingAudio || !!previewingVoiceId} className="mt-4 w-full bg-blue-600 text-white font-bold py-2.5 px-4 rounded-md hover:bg-blue-700 disabled:bg-blue-400 disabled:cursor-not-allowed transition-colors flex justify-center items-center">
                  {isGeneratingAudio ? <svg className="animate-spin -ml-1 mr-3 h-5 w-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg> : null}
                  {isGeneratingAudio ? T.generatingAudio : T.generateAudio}
                </button>
            </div>

            {/* Project Music */}
            <div className="bg-white dark:bg-slate-800 p-6 rounded-lg shadow-md border dark:border-slate-700">
                <h3 className="text-xl font-semibold mb-4 text-gray-900 dark:text-white">{T.projectMusic}</h3>
                <div className="space-y-4">
                    <div>
                        <h4 className="text-md font-medium text-gray-800 dark:text-gray-200 mb-2">{T.introMusic}</h4>
                        {project.introMusicUrl ? (
                            <div className="space-y-2">
                                <audio controls src={project.introMusicUrl} className="w-full h-10 dark:[color-scheme:dark]"></audio>
                                <button onClick={() => handleFieldChange('introMusicUrl', undefined)} className="text-sm text-red-500 hover:text-red-700 transition-colors">{T.remove}</button>
                            </div>
                        ) : (
                            <>
                                <p className="text-sm text-slate-500 dark:text-slate-400 mb-2">{T.noIntroMusic}</p>
                                <label className="cursor-pointer bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-200 text-sm font-medium py-2 px-4 rounded-md transition-colors inline-block">
                                    <span>{T.uploadAudio}</span>
                                    <input type="file" accept="audio/*" className="hidden" onChange={(e) => handleMusicUpload(e, 'intro')} />
                                </label>
                            </>
                        )}
                    </div>
                     <div>
                        <h4 className="text-md font-medium text-gray-800 dark:text-gray-200 mb-2">{T.outroMusic}</h4>
                        {project.outroMusicUrl ? (
                            <div className="space-y-2">
                                <audio controls src={project.outroMusicUrl} className="w-full h-10 dark:[color-scheme:dark]"></audio>
                                <button onClick={() => handleFieldChange('outroMusicUrl', undefined)} className="text-sm text-red-500 hover:text-red-700 transition-colors">{T.remove}</button>
                            </div>
                        ) : (
                            <>
                                <p className="text-sm text-slate-500 dark:text-slate-400 mb-2">{T.noOutroMusic}</p>
                                <label className="cursor-pointer bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-200 text-sm font-medium py-2 px-4 rounded-md transition-colors inline-block">
                                    <span>{T.uploadAudio}</span>
                                    <input type="file" accept="audio/*" className="hidden" onChange={(e) => handleMusicUpload(e, 'outro')} />
                                </label>
                            </>
                        )}
                    </div>
                </div>
            </div>
        </div>
      </div>
    </div>
  );
};