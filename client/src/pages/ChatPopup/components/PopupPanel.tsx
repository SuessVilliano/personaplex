import {
  FC,
  MutableRefObject,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import moshiProcessorUrl from "../../../audio-processor.ts?worker&url";
import { useSocket } from "../../Conversation/hooks/useSocket";
import { SocketContext, useSocketContext } from "../../Conversation/SocketContext";
import { MediaContext } from "../../Conversation/MediaContext";
import { useServerAudio, AudioStats } from "../../Conversation/hooks/useServerAudio";
import { useUserAudio } from "../../Conversation/hooks/useUserAudio";
import { useServerText } from "../../Conversation/hooks/useServerText";
import { MiniVisualizer } from "./MiniVisualizer";
import { useScreenCapture } from "../hooks/useScreenCapture";
import { prewarmDecoderWorker } from "../../../decoder/decoderWorker";
import {
  DEFAULT_TEXT_TEMPERATURE,
  DEFAULT_TEXT_TOPK,
  DEFAULT_AUDIO_TEMPERATURE,
  DEFAULT_AUDIO_TOPK,
  DEFAULT_PAD_MULT,
  DEFAULT_REPETITION_PENALTY,
  DEFAULT_REPETITION_PENALTY_CONTEXT,
  DEFAULT_VOICE_PROMPT,
} from "../../Conversation/hooks/useModelParams";

const VOICE_OPTIONS = [
  "NATF0.pt", "NATF1.pt", "NATF2.pt", "NATF3.pt",
  "NATM0.pt", "NATM1.pt", "NATM2.pt", "NATM3.pt",
  "VARF0.pt", "VARF1.pt", "VARF2.pt", "VARF3.pt", "VARF4.pt",
  "VARM0.pt", "VARM1.pt", "VARM2.pt", "VARM3.pt", "VARM4.pt",
];

const DEFAULT_PROMPT =
  "You are a helpful AI assistant integrated into the user's command center. You help with daily operations, answer questions, assist with projects, and provide guidance. Be concise and actionable.";

/** Inner component rendered inside SocketContext + MediaContext providers */
const PopupConversation: FC<{ onDisconnect: () => void }> = ({
  onDisconnect,
}) => {
  const { text } = useServerText();
  const { sendMessage, socketStatus } = useSocketContext();
  const textContainerRef = useRef<HTMLDivElement>(null);
  const { screenshot, captureScreen, clearScreenshot, status: screenStatus } =
    useScreenCapture();

  const getAudioStats = useRef<() => AudioStats>(() => ({
    playedAudioDuration: 0,
    missedAudioDuration: 0,
    totalAudioMessages: 0,
    delay: 0,
    minPlaybackDelay: 0,
    maxPlaybackDelay: 0,
  }));

  const { analyser: serverAnalyser } = useServerAudio({
    setGetAudioStats: (callback: () => AudioStats) => {
      getAudioStats.current = callback;
    },
  });

  const onRecordingChunk = useCallback(
    (chunk: Uint8Array) => {
      if (socketStatus !== "connected") return;
      sendMessage({ type: "audio", data: chunk });
    },
    [sendMessage, socketStatus],
  );

  const { startRecordingUser, stopRecording } = useUserAudio({
    constraints: {
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
        channelCount: 1,
      },
      video: false,
    },
    onDataChunk: onRecordingChunk,
  });

  const [userAnalyser, setUserAnalyser] = useState<AnalyserNode | null>(null);

  useEffect(() => {
    if (socketStatus === "connected") {
      startRecordingUser().then((result) => {
        if (result?.analyser) {
          setUserAnalyser(result.analyser);
        }
      });
    }
    return () => {
      stopRecording();
    };
  }, [startRecordingUser, stopRecording, socketStatus]);

  // Auto-scroll transcript
  useEffect(() => {
    if (textContainerRef.current) {
      textContainerRef.current.scrollTop =
        textContainerRef.current.scrollHeight;
    }
  }, [text]);

  return (
    <div className="flex flex-col h-full">
      {/* Visualizers */}
      <div className="flex items-center justify-center gap-6 py-2 border-b border-gray-200">
        <div className="flex flex-col items-center">
          <MiniVisualizer
            analyser={serverAnalyser.current}
            size={40}
            color="#76B900"
            isConnected={socketStatus === "connected"}
          />
          <span className="text-[10px] text-gray-500 mt-0.5">AI</span>
        </div>
        <div className="flex flex-col items-center">
          <MiniVisualizer
            analyser={userAnalyser}
            size={40}
            color="#3B82F6"
            isConnected={socketStatus === "connected"}
          />
          <span className="text-[10px] text-gray-500 mt-0.5">You</span>
        </div>
      </div>

      {/* Transcript */}
      <div
        ref={textContainerRef}
        className="flex-1 overflow-y-auto p-3 text-sm leading-relaxed text-gray-800"
      >
        {text.length === 0 ? (
          <p className="text-gray-400 italic text-center mt-8">
            Listening... start speaking to your assistant.
          </p>
        ) : (
          text.map((t, i) => (
            <span
              key={i}
              className={i === text.length - 1 ? "font-semibold" : ""}
            >
              {t}
            </span>
          ))
        )}
      </div>

      {/* Screenshot preview */}
      {screenshot && (
        <div className="px-3 pb-2">
          <div className="relative border border-gray-200 rounded-lg overflow-hidden">
            <img
              src={screenshot}
              alt="Screen capture"
              className="w-full h-20 object-cover"
            />
            <button
              onClick={clearScreenshot}
              className="absolute top-1 right-1 bg-black/60 text-white rounded-full w-5 h-5 flex items-center justify-center text-xs hover:bg-black/80"
            >
              x
            </button>
          </div>
        </div>
      )}

      {/* Toolbar */}
      <div className="flex items-center gap-2 px-3 py-2 border-t border-gray-200 bg-gray-50 rounded-b-2xl">
        <button
          onClick={captureScreen}
          disabled={screenStatus === "capturing"}
          className="p-1.5 text-gray-500 hover:text-gray-700 hover:bg-gray-200 rounded-lg transition-colors disabled:opacity-50"
          title="Capture screen"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="2" y="3" width="20" height="14" rx="2" ry="2"/>
            <line x1="8" y1="21" x2="16" y2="21"/>
            <line x1="12" y1="17" x2="12" y2="21"/>
          </svg>
        </button>
        <div className="flex-1 text-center">
          <span className="text-[10px] text-gray-400">
            {socketStatus === "connected" ? "Full-duplex voice active" : "Connecting..."}
          </span>
        </div>
        <button
          onClick={onDisconnect}
          className="px-3 py-1 text-xs text-red-600 hover:bg-red-50 rounded-lg transition-colors font-medium"
        >
          End
        </button>
      </div>
    </div>
  );
};

type PopupPanelProps = {
  onClose: () => void;
  workerAddr: string;
};

export const PopupPanel: FC<PopupPanelProps> = ({ onClose, workerAddr }) => {
  const [isConnected, setIsConnected] = useState(false);
  const [textPrompt, setTextPrompt] = useState(DEFAULT_PROMPT);
  const [voicePrompt, setVoicePrompt] = useState(DEFAULT_VOICE_PROMPT);

  const audioContext = useRef<AudioContext | null>(null);
  const worklet = useRef<AudioWorkletNode | null>(null);
  const audioStreamDestination =
    useRef<MediaStreamAudioDestinationNode | null>(null);
  const stereoMerger = useRef<ChannelMergerNode | null>(null);
  const micDuration = useRef<number>(0);
  const actualAudioPlayed = useRef<number>(0);
  const isRecording = useRef(false);

  const textSeed = useMemo(() => Math.round(1000000 * Math.random()), []);
  const audioSeed = useMemo(() => Math.round(1000000 * Math.random()), []);

  const wsUrl = useMemo(() => {
    let addr = workerAddr;
    if (!addr || addr === "same" || addr === "") {
      addr = window.location.hostname + ":" + window.location.port;
    }
    const wsProtocol = window.location.protocol === "https:" ? "wss" : "ws";
    const url = new URL(`${wsProtocol}://${addr}/api/chat`);
    url.searchParams.append("text_temperature", DEFAULT_TEXT_TEMPERATURE.toString());
    url.searchParams.append("text_topk", DEFAULT_TEXT_TOPK.toString());
    url.searchParams.append("audio_temperature", DEFAULT_AUDIO_TEMPERATURE.toString());
    url.searchParams.append("audio_topk", DEFAULT_AUDIO_TOPK.toString());
    url.searchParams.append("pad_mult", DEFAULT_PAD_MULT.toString());
    url.searchParams.append("text_seed", textSeed.toString());
    url.searchParams.append("audio_seed", audioSeed.toString());
    url.searchParams.append("repetition_penalty_context", DEFAULT_REPETITION_PENALTY_CONTEXT.toString());
    url.searchParams.append("repetition_penalty", DEFAULT_REPETITION_PENALTY.toString());
    url.searchParams.append("text_prompt", textPrompt);
    url.searchParams.append("voice_prompt", voicePrompt);
    return url.toString();
  }, [workerAddr, textPrompt, voicePrompt, textSeed, audioSeed]);

  const onWsDisconnect = useCallback(() => {
    setIsConnected(false);
  }, []);

  const { socketStatus, sendMessage, socket, start, stop } = useSocket({
    uri: wsUrl,
    onDisconnect: onWsDisconnect,
  });

  const startRecording = useCallback(() => {
    if (isRecording.current) return;
    try {
      stereoMerger.current?.disconnect();
    } catch {}
    try {
      worklet.current?.disconnect(audioStreamDestination.current!);
    } catch {}
    worklet.current?.connect(stereoMerger.current!, 0, 0);
    stereoMerger.current?.connect(audioStreamDestination.current!);
    isRecording.current = true;
  }, []);

  const stopRecording = useCallback(() => {
    if (!isRecording.current) return;
    try {
      worklet.current?.disconnect(stereoMerger.current!);
    } catch {}
    try {
      stereoMerger.current?.disconnect(audioStreamDestination.current!);
    } catch {}
    isRecording.current = false;
  }, []);

  const connect = useCallback(async () => {
    // Initialize AudioContext
    if (!audioContext.current) {
      audioContext.current = new AudioContext();
      prewarmDecoderWorker(audioContext.current.sampleRate);
    }
    audioContext.current.resume();

    // Initialize AudioWorklet
    if (!worklet.current) {
      try {
        worklet.current = new AudioWorkletNode(
          audioContext.current,
          "moshi-processor",
        );
      } catch {
        await audioContext.current.audioWorklet.addModule(moshiProcessorUrl);
        worklet.current = new AudioWorkletNode(
          audioContext.current,
          "moshi-processor",
        );
      }
      worklet.current.connect(audioContext.current.destination);
    }

    // Initialize recording nodes
    if (!audioStreamDestination.current) {
      audioStreamDestination.current =
        audioContext.current.createMediaStreamDestination();
    }
    if (!stereoMerger.current) {
      stereoMerger.current = audioContext.current.createChannelMerger(2);
    }

    // Request microphone
    try {
      await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      return;
    }

    setIsConnected(true);
    start();
  }, [start]);

  const disconnect = useCallback(() => {
    stop();
    setIsConnected(false);
  }, [stop]);

  const socketColor = useMemo(() => {
    if (socketStatus === "connected") return "bg-green-500";
    if (socketStatus === "connecting") return "bg-orange-400";
    return "bg-red-400";
  }, [socketStatus]);

  return (
    <div className="fixed bottom-20 right-4 w-80 h-[480px] bg-white rounded-2xl shadow-2xl border border-gray-200 flex flex-col z-[9999] overflow-hidden animate-popup-in">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 bg-gradient-to-r from-[#76B900] to-[#4E8800] text-white rounded-t-2xl flex-shrink-0">
        <div className="flex items-center gap-2">
          <div className={`w-2.5 h-2.5 rounded-full ${socketColor} ring-2 ring-white/30`} />
          <span className="font-semibold text-sm">AI Assistant</span>
        </div>
        <button
          onClick={onClose}
          className="p-1 hover:bg-white/20 rounded-lg transition-colors"
          title="Minimize"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <line x1="5" y1="12" x2="19" y2="12"/>
          </svg>
        </button>
      </div>

      {/* Body */}
      {!isConnected ? (
        <div className="flex-1 flex flex-col p-4 gap-3 overflow-y-auto">
          <p className="text-xs text-gray-500 text-center">
            Configure your assistant, then start a voice conversation.
          </p>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">
              System Prompt
            </label>
            <textarea
              value={textPrompt}
              onChange={(e) => setTextPrompt(e.target.value)}
              className="w-full h-28 p-2 text-xs border border-gray-300 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-[#76B900] focus:border-transparent"
              placeholder="Describe your assistant's role..."
              maxLength={1000}
            />
            <div className="text-right text-[10px] text-gray-400 mt-0.5">
              {textPrompt.length}/1000
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">
              Voice
            </label>
            <select
              value={voicePrompt}
              onChange={(e) => setVoicePrompt(e.target.value)}
              className="w-full p-2 text-xs border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#76B900]"
            >
              {VOICE_OPTIONS.map((v) => (
                <option key={v} value={v}>
                  {v.replace(".pt", "").replace(/^NAT/, "Natural ").replace(/^VAR/, "Variety ")}
                </option>
              ))}
            </select>
          </div>
          <button
            onClick={connect}
            className="mt-auto w-full py-2.5 bg-[#76B900] hover:bg-[#4E8800] text-white font-semibold rounded-xl transition-colors text-sm shadow-sm"
          >
            Start Conversation
          </button>
        </div>
      ) : audioContext.current && worklet.current ? (
        <SocketContext.Provider value={{ socketStatus, sendMessage, socket }}>
          <MediaContext.Provider
            value={{
              startRecording,
              stopRecording,
              audioContext: audioContext as MutableRefObject<AudioContext>,
              worklet: worklet as MutableRefObject<AudioWorkletNode>,
              audioStreamDestination:
                audioStreamDestination as MutableRefObject<MediaStreamAudioDestinationNode>,
              stereoMerger:
                stereoMerger as MutableRefObject<ChannelMergerNode>,
              micDuration,
              actualAudioPlayed,
            }}
          >
            <PopupConversation onDisconnect={disconnect} />
          </MediaContext.Provider>
        </SocketContext.Provider>
      ) : (
        <div className="flex-1 flex items-center justify-center">
          <p className="text-gray-400 text-sm">Initializing audio...</p>
        </div>
      )}
    </div>
  );
};
