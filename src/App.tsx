import { useCallback, useEffect, useRef, useState } from 'react';
import { AudioEngine } from './game/audioEngine';
import { MansionEngine, type NearbyPrompt } from './game/mansionEngine';
import { GameWsClient } from './services/wsClient';
import { CircleEmblem } from './components/CircleEmblem';
import { GameHUD } from './components/GameHUD';
import {
  CaptureModal,
  EliminationOverlay,
  MatchEndScreen,
  MeetingModal,
  RecruitmentModal,
  RoleRevealOverlay,
} from './components/GameModals';
import {
  CharacterDossierModal,
  HowToPlayModal,
  LobbyScreen,
  PlayRoomModal,
  SettingsModal,
} from './components/LobbyModals';
import type {
  ChatChannel,
  ChatMessage,
  NegotiationTopic,
  PrivateKnowledgeState,
  RoomId,
  RoomPublicState,
  ServerMessage,
} from '../shared/types';

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<MansionEngine | null>(null);
  const audioRef = useRef<AudioEngine | null>(null);
  const wsRef = useRef<GameWsClient | null>(null);

  // React UI state (kept separate from 60fps Three.js loop)
  const [modal, setModal] = useState<'none' | 'play' | 'how' | 'characters' | 'settings' | 'pause'>('none');
  const [soloMode, setSoloMode] = useState(false);
  const [room, setRoom] = useState<RoomPublicState | null>(null);
  const [selfId, setSelfId] = useState<string>('');
  const [privateState, setPrivateState] = useState<PrivateKnowledgeState | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [currentRoomId, setCurrentRoomId] = useState<RoomId>('entrance');
  const [playerPose, setPlayerPose] = useState<{ x: number; z: number; yaw: number }>({ x: 0, z: 20.6, yaw: Math.PI });
  const [nearby, setNearby] = useState<NearbyPrompt | null>(null);
  const [cinematicCaption, setCinematicCaption] = useState<{ title: string; subtitle: string } | null>(null);
  const [eliminationSeq, setEliminationSeq] = useState<{ playerName: string; reason: string } | null>(null);
  const [toast, setToast] = useState<{ title: string; body: string; level: string } | null>(null);
  const [errorText, setErrorText] = useState('');
  const [wsConnected, setWsConnected] = useState(false);

  // Settings
  const [muted, setMuted] = useState(false);
  const [masterVol, setMasterVol] = useState(0.7);
  const [musicVol, setMusicVol] = useState(0.45);
  const [sfxVol, setSfxVol] = useState(0.75);
  const [sensitivity, setSensitivity] = useState(1.0);
  const [subtitles, setSubtitles] = useState(true);

  const initialInviteCode = useRef<string>('');

  const showToast = useCallback((title: string, body: string, level = 'info') => {
    setToast({ title, body, level });
    window.setTimeout(() => setToast(null), 4200);
  }, []);

  const syncEngine = useCallback(
    (nextRoom: RoomPublicState, nextSelfId: string, nextPrivate: PrivateKnowledgeState | null) => {
      const missionIds = nextPrivate
        ? nextPrivate.missions.filter((m) => m.status === 'available').map((m) => m.interactableId)
        : [];
      const known = nextPrivate ? nextPrivate.knownPlayers.map((k) => ({ playerId: k.playerId, faction: k.faction })) : [];
      engineRef.current?.syncRoomState(nextSelfId, nextRoom.players, nextRoom.doors, nextRoom.phase, known, missionIds);
    },
    []
  );

  // Initialize isolated Three.js canvas, Web Audio, and WebSocket client once
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const invite = params.get('room');
    if (invite) {
      initialInviteCode.current = invite.toUpperCase().slice(0, 6);
    }

    const audio = new AudioEngine();
    audioRef.current = audio;

    const handleServerMsg = (msg: ServerMessage) => {
      switch (msg.type) {
        case 'auth:session':
          wsRef.current?.setSession(msg.token, msg.roomCode);
          setSelfId(msg.selfId);
          setErrorText('');
          break;
        case 'snapshot': {
          setSelfId(msg.data.selfId);
          setRoom(msg.data.room);
          setPrivateState(msg.data.privateState);
          setMessages(msg.data.messages);
          setSoloMode(false);
          setModal('none');
          syncEngine(msg.data.room, msg.data.selfId, msg.data.privateState);
          break;
        }
        case 'room:updated': {
          setRoom((prev) => {
            if (prev?.phase !== 'meeting' && msg.room.phase === 'meeting') {
              audioRef.current?.playMeetingGong();
            }
            if (prev?.phase !== 'capture_event' && msg.room.phase === 'capture_event') {
              audioRef.current?.playCaptureAlert();
            }
            if (prev?.phase !== 'ended' && msg.room.phase === 'ended') {
              audioRef.current?.playVictory(true);
            }
            return msg.room;
          });
          setSelfId((sid) => {
            setPrivateState((ps) => {
              syncEngine(msg.room, sid, ps);
              return ps;
            });
            return sid;
          });
          break;
        }
        case 'private:updated': {
          setPrivateState((prev) => {
            if (!prev?.incomingRecruitment && msg.privateState.incomingRecruitment) {
              audioRef.current?.playRecruitmentInvite();
            }
            return msg.privateState;
          });
          setRoom((r) => {
            if (r) {
              setSelfId((sid) => {
                syncEngine(r, sid, msg.privateState);
                return sid;
              });
            }
            return r;
          });
          break;
        }
        case 'player:moved':
          engineRef.current?.applyRemoteMove(
            msg.playerId,
            msg.transform.x,
            msg.transform.y,
            msg.transform.z,
            msg.transform.yaw,
            msg.transform.anim
          );
          break;
        case 'door:updated':
          engineRef.current?.updateSingleDoor(msg.door);
          break;
        case 'chat:message':
          setMessages((prev) => {
            if (prev.some((m) => m.id === msg.message.id)) return prev;
            return [...prev.slice(-199), msg.message];
          });
          break;
        case 'notification':
          if (msg.title === 'Objective Complete') audioRef.current?.playMissionComplete();
          showToast(msg.title, msg.body, msg.level);
          break;
        case 'elimination:sequence':
          audioRef.current?.playMeetingGong();
          setEliminationSeq({ playerName: msg.playerName, reason: msg.reason });
          window.setTimeout(() => setEliminationSeq(null), 4600);
          break;
        case 'error':
          setErrorText(msg.error.message);
          showToast('Action Denied', msg.error.message, 'warning');
          break;
      }
    };

    const ws = new GameWsClient(handleServerMsg, setWsConnected);
    wsRef.current = ws;

    if (mountRef.current) {
      const engine = new MansionEngine(mountRef.current, audio, {
        onMoveEmit: (x, y, z, yaw, anim) => {
          ws.send({ type: 'move:update', x, y, z, yaw, anim });
        },
        onNearbyChange: setNearby,
        onRoomChange: setCurrentRoomId,
        onPlayerPose: (x, z, yaw) => setPlayerPose({ x, z, yaw }),
        onCinematicScene: (_idx, caption) => {
          const [title, subtitle] = caption.split('|');
          setCinematicCaption({ title: title ?? '', subtitle: subtitle ?? '' });
        },
        onCinematicDone: () => {
          setCinematicCaption(null);
          ws.send({ type: 'intro:skip' });
        },
      });
      engineRef.current = engine;
    }

    return () => {
      ws.disconnect();
      engineRef.current?.dispose();
      engineRef.current = null;
      audio.dispose();
    };
  }, [showToast, syncEngine]);

  // Apply volume & sensitivity updates without tearing down engine
  useEffect(() => {
    audioRef.current?.setMuted(muted);
    audioRef.current?.setVolumes(masterVol, musicVol, sfxVol);
    engineRef.current?.setLookSensitivity(sensitivity);
  }, [muted, masterVol, musicVol, sfxVol, sensitivity]);

  const handleInteract = useCallback(() => {
    if (!nearby) return;
    audioRef.current?.ensureStarted();
    if (nearby.kind === 'door') {
      if (soloMode) {
        engineRef.current?.toggleLocalDoorInSolo(nearby.id);
      } else {
        wsRef.current?.send({ type: 'door:toggle', doorId: nearby.id });
      }
      return;
    }
    if (nearby.kind === 'interactable') {
      if (soloMode) {
        audioRef.current?.playInteract();
        showToast(nearby.label, nearby.hint, 'info');
        return;
      }
      if (nearby.id === 'council_bell') {
        wsRef.current?.send({ type: 'meeting:call', reason: 'Council Gavel struck inside the Council Room.' });
        return;
      }
      const matchMission = privateState?.missions.find(
        (m) => m.interactableId === nearby.id && m.status === 'available' && m.type !== 'recruit'
      );
      if (matchMission) {
        wsRef.current?.send({ type: 'mission:complete', missionId: matchMission.id });
      } else {
        audioRef.current?.playInteract();
        showToast(nearby.label, nearby.hint, 'info');
      }
    }
  }, [nearby, privateState, showToast, soloMode]);

  // Keyboard shortcuts (`E` interact, `Esc` pause/close)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'KeyE') {
        handleInteract();
      } else if (e.code === 'Escape') {
        if (modal !== 'none') setModal('none');
        else if (soloMode || room?.phase === 'playing') setModal('pause');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleInteract, modal, room?.phase, soloMode]);

  const handleJoinRoom = (code: string, name: string, characterId?: string) => {
    audioRef.current?.ensureStarted();
    setErrorText('');
    wsRef.current?.connect();
    wsRef.current?.send({ type: 'room:join', roomCode: code, name, characterId });
  };

  const handleLeaveRoom = () => {
    wsRef.current?.send({ type: 'room:leave' });
    wsRef.current?.clearSession();
    setRoom(null);
    setPrivateState(null);
    setMessages([]);
    setSoloMode(false);
    engineRef.current?.exitSoloWalkthrough();
    setModal('none');
  };

  const handleExploreSolo = (name: string, characterId: string) => {
    audioRef.current?.ensureStarted();
    setModal('none');
    setSoloMode(true);
    engineRef.current?.enterSoloWalkthrough(characterId, name);
    showToast('Solo Walkthrough', 'Full unrestricted access to all 12 mansion rooms, the Archive Vault, and secret passages.', 'info');
  };

  const handleMobileMove = useCallback((x: number, y: number, sprint: boolean) => {
    engineRef.current?.setMobileInput(x, y, sprint);
  }, []);

  const onTitleScreen = !room && !soloMode;

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0c0c0f]">
      {/* Isolated WebGL Viewport */}
      <div ref={mountRef} className="fixed inset-0 w-full h-full touch-none" />

      {/* TITLE SCREEN OVERLAY */}
      {onTitleScreen && (
        <div className="fixed inset-0 z-20 flex flex-col justify-between p-6 sm:p-10 bg-gradient-to-r from-[#0c0c0f]/86 via-[#0c0c0f]/45 to-transparent pointer-events-none">
          <div className="flex items-center justify-between">
            <div className="text-xs tracking-[0.26em] text-[#c9a255]">BLACKWOOD · OPEN EXPLORATION</div>
            <div className="text-xs text-[#a6a29a]">{wsConnected ? 'Multiplayer Ready' : 'Server Standby'}</div>
          </div>

          <div className="max-w-xl space-y-6 pointer-events-auto my-auto">
            <div className="flex items-center gap-4">
              <CircleEmblem size={68} />
              <div>
                <h1 className="font-display text-4xl sm:text-6xl font-semibold tracking-[0.08em] text-[#f3efe6] leading-none">
                  MAFIA NIGHTS
                </h1>
                <div className="font-display text-xl sm:text-2xl tracking-[0.34em] text-[#c9a255] mt-1.5">
                  THE CIRCLE
                </div>
              </div>
            </div>

            <p className="text-base sm:text-lg text-[#d4cfc4] font-light tracking-wide">
              “Trust is a currency. Loyalty is a choice.”
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                onClick={() => {
                  audioRef.current?.ensureStarted();
                  setModal('play');
                }}
                className="px-7 py-3 bg-[#c9a255] hover:bg-[#e0be76] text-[#0c0c0f] font-semibold text-sm tracking-wider rounded transition-colors whitespace-nowrap"
              >
                Play Now
              </button>
              <button
                onClick={() => setModal('how')}
                className="px-5 py-3 border border-[#c9a255]/50 text-[#f3efe6] hover:border-[#c9a255] hover:bg-[#c9a255]/10 text-sm rounded transition-colors whitespace-nowrap"
              >
                How to Play
              </button>
              <button
                onClick={() => setModal('characters')}
                className="px-5 py-3 border border-white/20 text-[#d4cfc4] hover:border-[#c9a255]/60 text-sm rounded transition-colors whitespace-nowrap"
              >
                Characters
              </button>
              <button
                onClick={() => setModal('settings')}
                className="px-5 py-3 border border-white/20 text-[#d4cfc4] hover:border-[#c9a255]/60 text-sm rounded transition-colors whitespace-nowrap"
              >
                Settings
              </button>
            </div>
          </div>

          <div className="text-xs text-[#9c978d] tracking-wide">
            Touch Joystick Move · Drag Right Side to Look · Tap Buttons to Interact & Use
          </div>
        </div>
      )}

      {/* MULTIPLAYER LOBBY */}
      {room && room.phase === 'lobby' && (
        <LobbyScreen
          room={room}
          selfId={selfId}
          onSelectCharacter={(characterId) => wsRef.current?.send({ type: 'room:select_character', characterId })}
          onToggleReady={(ready) => wsRef.current?.send({ type: 'room:set_ready', ready })}
          onStartMatch={() => wsRef.current?.send({ type: 'room:start_match' })}
          onLeave={handleLeaveRoom}
          errorText={errorText}
        />
      )}

      {/* CINEMATIC OPENING SUBTITLES */}
      {room?.phase === 'cinematic_intro' && (
        <div className="fixed inset-0 z-30 flex flex-col justify-between p-8 pointer-events-none">
          <div className="flex justify-end pointer-events-auto">
            <button
              onClick={() => wsRef.current?.send({ type: 'intro:skip' })}
              className="px-4 py-2 text-xs bg-[#0c0c0f]/80 border border-[#c9a255]/45 text-[#e0be76] hover:bg-[#c9a255]/15 rounded"
            >
              Skip Intro
            </button>
          </div>
          {subtitles && cinematicCaption && (
            <div className="text-center max-w-2xl mx-auto pb-8">
              <h2 className="font-display text-3xl sm:text-4xl tracking-[0.22em] text-[#e0be76]">{cinematicCaption.title}</h2>
              <p className="text-sm sm:text-base text-[#f3efe6] mt-2">{cinematicCaption.subtitle}</p>
            </div>
          )}
        </div>
      )}

      {/* SECRET ROLE REVEAL */}
      {room?.phase === 'role_reveal' && privateState && (
        <RoleRevealOverlay
          privateState={privateState}
          players={room.players}
          onContinue={() => wsRef.current?.send({ type: 'intro:skip' })}
        />
      )}

      {/* MAIN GAMEPLAY HUD (Multiplayer OR Solo Walkthrough) */}
      {(soloMode || (room && (room.phase === 'playing' || room.phase === 'capture_event'))) && (
        <GameHUD
          room={room}
          selfId={selfId}
          currentRoomId={currentRoomId}
          playerPose={playerPose}
          privateState={privateState}
          messages={messages}
          nearby={nearby}
          soloMode={soloMode}
          muted={muted}
          onToggleMute={() => setMuted((m) => !m)}
          onOpenSettings={() => setModal('settings')}
          onPause={() => setModal('pause')}
          onInteract={handleInteract}
          onCallMeeting={(reason) => wsRef.current?.send({ type: 'meeting:call', reason })}
          onSendChat={(channel: ChatChannel, text: string, recipientId?: string, topic?: NegotiationTopic) =>
            wsRef.current?.send({ type: 'chat:send', channel, text, recipientId, topic })
          }
          onCompleteMission={(missionId) => wsRef.current?.send({ type: 'mission:complete', missionId })}
          onInviteRecruit={(targetPlayerId, message) =>
            wsRef.current?.send({ type: 'recruitment:invite', targetPlayerId, message })
          }
          onEliminateRefuser={(targetPlayerId) =>
            wsRef.current?.send({ type: 'recruitment:eliminate_refuser', targetPlayerId })
          }
          onInitiateCapture={(targetPlayerId) => wsRef.current?.send({ type: 'capture:initiate', targetPlayerId })}
          onConfess={(recipientId) => wsRef.current?.send({ type: 'player:confess_faction', recipientId })}
          onMobileMove={handleMobileMove}
        />
      )}

      {/* PRIVATE RECRUITMENT INVITATION */}
      {room?.phase === 'playing' && privateState?.incomingRecruitment && (
        <RecruitmentModal
          offer={privateState.incomingRecruitment}
          onRespond={(offerId, accept) => wsRef.current?.send({ type: 'recruitment:respond', offerId, accept })}
        />
      )}

      {/* CAPTURE & BETRAYAL */}
      {room?.phase === 'capture_event' && privateState && (
        <CaptureModal
          room={room}
          privateState={privateState}
          selfId={selfId}
          onCaptiveChoice={(eventId, choice) => wsRef.current?.send({ type: 'capture:respond', eventId, choice })}
          onCircleVote={(eventId, decision) => wsRef.current?.send({ type: 'capture:circle_vote', eventId, decision })}
        />
      )}

      {/* COUNCIL MEETING & VOTING */}
      {room?.phase === 'meeting' && room.meeting && (
        <MeetingModal
          room={room}
          meeting={room.meeting}
          selfId={selfId}
          messages={messages.filter((m) => m.channel === 'meeting')}
          onSendMeetingChat={(text) => wsRef.current?.send({ type: 'chat:send', channel: 'meeting', text })}
          onAccuse={(targetPlayerId, note) => wsRef.current?.send({ type: 'meeting:accuse', targetPlayerId, note })}
          onVote={(targetPlayerId) => wsRef.current?.send({ type: 'meeting:vote', targetPlayerId })}
        />
      )}

      {/* NON-GRAPHIC ELIMINATION SEQUENCE */}
      {eliminationSeq && (
        <EliminationOverlay playerName={eliminationSeq.playerName} reason={eliminationSeq.reason} />
      )}

      {/* MATCH END */}
      {room?.phase === 'ended' && room.result && (
        <MatchEndScreen
          result={room.result}
          selfId={selfId}
          isHost={room.hostId === selfId}
          onReturnLobby={() => wsRef.current?.send({ type: 'room:return_lobby' })}
          onLeave={handleLeaveRoom}
        />
      )}

      {/* MODALS */}
      {modal === 'play' && (
        <PlayRoomModal
          initialCode={initialInviteCode.current}
          onClose={() => setModal('none')}
          onJoin={handleJoinRoom}
          onExploreSolo={handleExploreSolo}
        />
      )}
      {modal === 'how' && <HowToPlayModal onClose={() => setModal('none')} />}
      {modal === 'characters' && <CharacterDossierModal onClose={() => setModal('none')} />}
      {modal === 'settings' && (
        <SettingsModal
          muted={muted}
          masterVol={masterVol}
          musicVol={musicVol}
          sfxVol={sfxVol}
          sensitivity={sensitivity}
          subtitles={subtitles}
          onChange={(p) => {
            if (p.muted !== undefined) setMuted(p.muted);
            if (p.masterVol !== undefined) setMasterVol(p.masterVol);
            if (p.musicVol !== undefined) setMusicVol(p.musicVol);
            if (p.sfxVol !== undefined) setSfxVol(p.sfxVol);
            if (p.sensitivity !== undefined) setSensitivity(p.sensitivity);
            if (p.subtitles !== undefined) setSubtitles(p.subtitles);
          }}
          onClose={() => setModal('none')}
        />
      )}
      {modal === 'pause' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/78 p-4">
          <div className="w-full max-w-xs bg-[#121318] border border-[#c9a255]/45 rounded-lg p-6 space-y-3 text-center">
            <h2 className="font-display text-2xl text-[#e0be76]">Paused</h2>
            <button onClick={() => setModal('none')} className="w-full py-2.5 bg-[#c9a255] text-[#0c0c0f] font-semibold text-sm rounded">
              Resume
            </button>
            <button onClick={() => setModal('settings')} className="w-full py-2.5 border border-white/20 text-[#f3efe6] text-sm rounded">
              Settings
            </button>
            <button onClick={handleLeaveRoom} className="w-full py-2.5 border border-[#a8394c]/60 text-[#d96c7e] text-sm rounded">
              {soloMode ? 'Exit Walkthrough' : 'Leave Gathering'}
            </button>
          </div>
        </div>
      )}

      {/* Subtle Toast Notifications */}
      {toast && (
        <div className="fixed top-20 right-4 z-50 max-w-xs bg-[#121318]/94 border border-[#c9a255]/50 rounded-lg px-4 py-3 shadow-2xl pointer-events-none">
          <div className="text-xs font-semibold text-[#e0be76]">{toast.title}</div>
          <div className="text-xs text-[#d4cfc4] mt-0.5">{toast.body}</div>
        </div>
      )}
    </div>
  );
}
