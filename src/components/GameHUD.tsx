import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ClipboardList,
  DoorOpen,
  Gavel,
  Hand,
  MessageSquare,
  Pause,
  Send,
  Settings,
  Users,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { ROOM_BY_ID } from '../../shared/mansionLayout';
import type {
  ChatChannel,
  ChatMessage,
  NegotiationTopic,
  PrivateKnowledgeState,
  RoomId,
  RoomPublicState,
} from '../../shared/types';
import type { NearbyPrompt } from '../game/mansionEngine';
import { CharacterAvatar } from './LobbyModals';
import { MobileJoystick } from './MobileJoystick';
import { SectorMinimap } from './SectorMinimap';

const TOPIC_LABELS: Record<NegotiationTopic, string> = {
  join_resistance: 'Join Proposal',
  protect_player: 'Protection Offer',
  share_info: 'Share Intel',
  temporary_alliance: 'Temporary Alliance',
  future_advantage: 'Future Favor',
  request_protection: 'Request Protection',
  secret_deal: 'Secret Deal',
};

export function GameHUD({
  room,
  selfId,
  currentRoomId,
  playerPose,
  privateState,
  messages,
  nearby,
  soloMode,
  muted,
  onToggleMute,
  onOpenSettings,
  onPause,
  onInteract,
  onCallMeeting,
  onSendChat,
  onCompleteMission,
  onInviteRecruit,
  onEliminateRefuser,
  onInitiateCapture,
  onConfess,
  onMobileMove,
}: {
  room: RoomPublicState | null;
  selfId: string;
  currentRoomId: RoomId;
  playerPose: { x: number; z: number; yaw: number };
  privateState: PrivateKnowledgeState | null;
  messages: ChatMessage[];
  nearby: NearbyPrompt | null;
  soloMode: boolean;
  muted: boolean;
  onToggleMute: () => void;
  onOpenSettings: () => void;
  onPause: () => void;
  onInteract: () => void;
  onCallMeeting: (reason: string) => void;
  onSendChat: (channel: ChatChannel, text: string, recipientId?: string, topic?: NegotiationTopic) => void;
  onCompleteMission: (missionId: string) => void;
  onInviteRecruit: (targetId: string, message: string) => void;
  onEliminateRefuser: (targetId: string) => void;
  onInitiateCapture: (targetId: string) => void;
  onConfess: (recipientId?: string) => void;
  onMobileMove: (x: number, y: number, sprint: boolean) => void;
}) {
  const [activeDrawer, setActiveDrawer] = useState<'none' | 'missions' | 'comms' | 'guests'>('none');
  const [channel, setChannel] = useState<ChatChannel>('public');
  const [dmTargetId, setDmTargetId] = useState<string>('');
  const [topic, setTopic] = useState<NegotiationTopic | ''>('');
  const [chatText, setChatText] = useState('');
  const [recruitNote, setRecruitNote] = useState('Join us to expose The Circle before it is too late.');
  const [sprintActive, setSprintActive] = useState(false);
  const lastStickRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const onMobileMoveRef = useRef(onMobileMove);
  onMobileMoveRef.current = onMobileMove;
  const [joystickSize, setJoystickSize] = useState<number>(() => {
    if (typeof window === 'undefined') return 132;
    const minDim = Math.min(window.innerWidth, window.innerHeight);
    if (minDim < 380) return 108;
    if (minDim < 500) return 118;
    return 132;
  });

  useEffect(() => {
    const updateSize = () => {
      const minDim = Math.min(window.innerWidth, window.innerHeight);
      setJoystickSize(minDim < 380 ? 108 : minDim < 500 ? 118 : 132);
    };
    window.addEventListener('resize', updateSize);
    return () => {
      window.removeEventListener('resize', updateSize);
      lastStickRef.current = { x: 0, y: 0 };
      onMobileMoveRef.current(0, 0, false);
    };
  }, []);

  const zone = ROOM_BY_ID[currentRoomId];
  const mins = room ? Math.floor(room.matchTimerRemainingSec / 60) : 0;
  const secs = room ? room.matchTimerRemainingSec % 60 : 0;

  const isIndependent = privateState?.faction === 'independent';
  const isResistance = privateState?.faction === 'resistance';
  const isCircle = privateState?.faction === 'circle';
  const showMissionsTab = !soloMode && !isIndependent && (privateState?.missions.length ?? 0) > 0;

  const missionInteractableIds = new Set(
    privateState?.missions.filter((m) => m.status === 'available').map((m) => m.interactableId) ?? []
  );

  // Check if standing right next to an actionable mission object
  const nearbyMission =
    !soloMode && nearby?.kind === 'interactable'
      ? privateState?.missions.find(
          (m) => m.interactableId === nearby.id && m.status === 'available' && m.type !== 'recruit'
        )
      : undefined;

  const visibleMessages = messages.filter((m) => {
    if (channel === 'public') return m.channel === 'public';
    if (channel === 'resistance') return m.channel === 'resistance';
    if (channel === 'private') {
      return m.channel === 'private' && (!dmTargetId || m.senderId === dmTargetId || m.recipientId === dmTargetId);
    }
    return false;
  });

  const handleJoystickMove = useCallback(
    (x: number, y: number) => {
      lastStickRef.current = { x, y };
      onMobileMoveRef.current(x, y, sprintActive);
    },
    [sprintActive]
  );

  const toggleSprint = () => {
    const next = !sprintActive;
    setSprintActive(next);
    onMobileMoveRef.current(lastStickRef.current.x, lastStickRef.current.y, next);
  };

  // Contextual label & icon for primary big right-thumb action button
  const primaryLabel = nearbyMission
    ? 'Use'
    : nearby?.kind === 'door'
    ? nearby.hint.startsWith('Open')
      ? 'Open'
      : 'Close'
    : nearby?.id === 'council_bell'
    ? 'Meeting'
    : nearby
    ? 'Use'
    : 'Interact';

  const PrimaryIcon =
    nearby?.kind === 'door'
      ? DoorOpen
      : nearby?.id === 'council_bell'
      ? Gavel
      : Hand;

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none">
      {/* Top-Left: Compact Mansion & Current Room Badge */}
      <div className="absolute top-3 left-3 sm:top-4 sm:left-4 pointer-events-auto flex items-center gap-2.5 bg-[#0e1522]/90 border border-[#e0be76]/45 rounded-2xl px-3.5 py-2 shadow-lg">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-display text-sm sm:text-base text-[#f6eedb] leading-tight tracking-wide">
              {zone?.name ?? 'Central Hall'}
            </span>
          </div>
          <div className="text-[11px] text-[#e0be76] leading-tight mt-0.5">
            {soloMode ? 'Free Exploration' : privateState ? `${privateState.faction[0].toUpperCase()}${privateState.faction.slice(1)}` : 'Orbit · Mafia Nights'}
          </div>
        </div>
      </div>

      {/* Top-Center: Compact Timer & Player Count Chips */}
      {!soloMode && room && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 pointer-events-none flex items-center gap-2">
          <div className="bg-[#0e1522]/90 border border-[#e0be76]/40 rounded-full px-3.5 py-1.5 text-xs sm:text-sm font-semibold text-[#f6eedb] tabular-nums shadow-lg">
            {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
          </div>
          <div className="bg-[#0e1522]/90 border border-[#e0be76]/40 rounded-full px-3 py-1.5 text-xs sm:text-sm font-semibold text-[#f6eedb] flex items-center gap-1.5 tabular-nums shadow-lg">
            <Users size={13} className="text-[#e0be76]" />
            <span>
              {room.players.filter((p) => p.status === 'active').length}/{room.players.length}
            </span>
          </div>
        </div>
      )}

      {/* Top-Right: Sector Mini-Map + Compact Touch Utility Buttons */}
      <div className="absolute top-3 right-3 sm:top-4 sm:right-4 pointer-events-auto flex items-start gap-2">
        <div className="flex flex-col gap-1.5">
          <button
            onClick={onToggleMute}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center bg-[#0e1522]/88 border border-[#e0be76]/35 text-[#f3efe6] active:scale-95 rounded-xl transition-transform shadow-md"
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          >
            {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>
          <button
            onClick={onOpenSettings}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center bg-[#0e1522]/88 border border-[#e0be76]/35 text-[#f3efe6] active:scale-95 rounded-xl transition-transform shadow-md"
            aria-label="Settings"
          >
            <Settings size={16} />
          </button>
          <button
            onClick={onPause}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center bg-[#0e1522]/88 border border-[#e0be76]/35 text-[#f3efe6] active:scale-95 rounded-xl transition-transform shadow-md"
            aria-label="Pause"
          >
            <Pause size={16} />
          </button>
        </div>
        <SectorMinimap
          playerX={playerPose.x}
          playerZ={playerPose.z}
          playerYaw={playerPose.yaw}
          currentRoomId={currentRoomId}
          missionInteractableIds={missionInteractableIds}
        />
      </div>

      {/* Subtle Contextual Nearby Object Label (bottom-center, non-blocking) */}
      {nearby && (
        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 pointer-events-auto hidden sm:block">
          <button
            onClick={onInteract}
            className="flex items-center gap-2.5 px-4 py-2 bg-[#0e1522]/92 border border-[#f0be62] rounded-2xl shadow-xl active:scale-95 transition-transform"
          >
            <span className="text-xs font-bold text-[#f0be62]">{nearby.label}</span>
            <span aria-hidden="true" className="text-white/30">·</span>
            <span className="text-xs text-[#e6e9ef]">{nearbyMission ? nearbyMission.title : nearby.hint}</span>
          </button>
        </div>
      )}

      {/* Active Drawer: Missions (strictly hidden for Independents) */}
      {activeDrawer === 'missions' && showMissionsTab && privateState && (
        <div className="absolute bottom-44 right-4 w-[min(360px,92vw)] max-h-[52vh] overflow-y-auto bg-[#0f1724]/96 border border-[#e0be76]/45 rounded-2xl p-4 pointer-events-auto shadow-2xl space-y-3">
          <div className="flex items-center justify-between border-b border-white/10 pb-2">
            <div>
              <h3 className="font-display text-base text-[#f0be62]">
                {privateState.faction === 'circle' ? 'Circle Objectives' : 'Resistance Operations'}
              </h3>
              <p className="text-[11px] text-[#9fb0c7] tabular-nums">Progress: {privateState.factionProgress}%</p>
            </div>
            <button
              onClick={() => setActiveDrawer('none')}
              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#b4c0cf] hover:text-white"
              aria-label="Close objectives"
            >
              <X size={16} />
            </button>
          </div>
          <div className="space-y-2">
            {privateState.missions.map((m) => (
              <div key={m.id} className="p-3 rounded-xl bg-[#182235] border border-white/10 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#f3efe6]">{m.code} · {m.title}</span>
                  <span className={`text-[11px] font-medium capitalize ${
                    m.status === 'completed' ? 'text-[#4ef5ce]' : m.status === 'locked' ? 'text-[#6e7b8c]' : m.status === 'disrupted' ? 'text-[#ff7d93]' : 'text-[#f0be62]'
                  }`}>
                    {m.status}
                  </span>
                </div>
                <p className="text-[11px] text-[#b4c0cf] leading-snug">{m.description}</p>
                {m.status === 'available' && nearby?.id === m.interactableId && m.type !== 'recruit' && (
                  <button
                    onClick={() => onCompleteMission(m.id)}
                    className="w-full py-2.5 text-xs font-bold bg-[#f0be62] text-[#0c121e] rounded-xl active:scale-95 transition-transform"
                  >
                    Complete Objective
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Active Drawer: Comms & Private Negotiation */}
      {activeDrawer === 'comms' && !soloMode && room && (
        <div className="absolute bottom-44 left-4 w-[min(370px,92vw)] h-[360px] flex flex-col bg-[#0f1724]/96 border border-[#e0be76]/45 rounded-2xl p-3 pointer-events-auto shadow-2xl">
          <div className="flex items-center justify-between border-b border-white/10 pb-2 mb-2">
            <div className="flex items-center gap-1">
              <button
                onClick={() => setChannel('public')}
                className={`px-3 py-1.5 text-xs rounded-lg ${channel === 'public' ? 'bg-[#f0be62] text-[#0c121e] font-bold' : 'text-[#9fb0c7]'}`}
              >
                Public
              </button>
              <button
                onClick={() => setChannel('private')}
                className={`px-3 py-1.5 text-xs rounded-lg ${channel === 'private' ? 'bg-[#f0be62] text-[#0c121e] font-bold' : 'text-[#9fb0c7]'}`}
              >
                Private
              </button>
              {isResistance && (
                <button
                  onClick={() => setChannel('resistance')}
                  className={`px-3 py-1.5 text-xs rounded-lg ${channel === 'resistance' ? 'bg-[#8f283a] text-[#f3efe6] font-bold' : 'text-[#ff7d93]'}`}
                >
                  Resistance
                </button>
              )}
            </div>
            <button
              onClick={() => setActiveDrawer('none')}
              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#b4c0cf]"
              aria-label="Close comms"
            >
              <X size={16} />
            </button>
          </div>

          {channel === 'private' && (
            <div className="grid grid-cols-2 gap-1.5 mb-2">
              <select
                value={dmTargetId}
                onChange={(e) => setDmTargetId(e.target.value)}
                className="bg-[#0b111c] border border-white/15 rounded-lg px-2 py-2 text-xs text-[#f3efe6]"
              >
                <option value="">Select guest...</option>
                {room.players.filter((p) => p.id !== selfId).map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
              <select
                value={topic}
                onChange={(e) => setTopic(e.target.value as NegotiationTopic | '')}
                className="bg-[#0b111c] border border-white/15 rounded-lg px-2 py-2 text-xs text-[#f3efe6]"
              >
                <option value="">Deal topic</option>
                {Object.entries(TOPIC_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </select>
            </div>
          )}

          <div className="flex-1 overflow-y-auto space-y-2 pr-1 text-xs">
            {visibleMessages.length === 0 ? (
              <p className="text-[#78889e] py-6 text-center">No messages on this channel yet.</p>
            ) : (
              visibleMessages.map((m) => (
                <div key={m.id} className="bg-[#182235] rounded-xl px-3 py-2 border border-white/5">
                  <div className="flex items-center justify-between text-[10px] text-[#9fb0c7]">
                    <span className={m.channel === 'resistance' ? 'text-[#ff7d93] font-semibold' : 'text-[#f0be62] font-semibold'}>{m.senderName}</span>
                    {m.topic && <span className="text-[#e0be76]">{TOPIC_LABELS[m.topic]}</span>}
                  </div>
                  <p className="text-[#e9edf2] mt-0.5 break-words">{m.text}</p>
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!chatText.trim()) return;
              if (channel === 'private' && !dmTargetId) return;
              onSendChat(channel, chatText.trim(), channel === 'private' ? dmTargetId : undefined, topic || undefined);
              setChatText('');
            }}
            className="flex gap-1.5 pt-2 mt-2 border-t border-white/10"
          >
            <input
              value={chatText}
              onChange={(e) => setChatText(e.target.value)}
              maxLength={320}
              placeholder={channel === 'private' ? 'Propose a private deal...' : 'Write a message...'}
              className="flex-1 bg-[#0b111c] border border-white/15 rounded-xl px-3 py-2 text-xs text-[#f3efe6] focus:outline-none focus:border-[#f0be62]"
            />
            <button type="submit" className="min-w-[44px] px-3 py-2 bg-[#f0be62] text-[#0c121e] rounded-xl flex items-center justify-center" aria-label="Send message">
              <Send size={15} />
            </button>
          </form>
        </div>
      )}

      {/* Active Drawer: Guests & Role-Specific Actions */}
      {activeDrawer === 'guests' && !soloMode && room && (
        <div className="absolute bottom-44 right-4 w-[min(370px,92vw)] max-h-[54vh] overflow-y-auto bg-[#0f1724]/96 border border-[#e0be76]/45 rounded-2xl p-4 pointer-events-auto shadow-2xl space-y-3">
          <div className="flex items-center justify-between border-b border-white/10 pb-2">
            <h3 className="font-display text-base text-[#f0be62]">Guests & Actions</h3>
            <button
              onClick={() => setActiveDrawer('none')}
              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-[#b4c0cf]"
              aria-label="Close guests"
            >
              <X size={16} />
            </button>
          </div>
          {isResistance && (
            <input
              value={recruitNote}
              onChange={(e) => setRecruitNote(e.target.value)}
              placeholder="Recruitment message..."
              className="w-full bg-[#0b111c] border border-white/15 rounded-xl px-3 py-2 text-xs text-[#f3efe6]"
            />
          )}
          <div className="space-y-2">
            {room.players.filter((p) => p.id !== selfId).map((p) => {
              const known = privateState?.knownPlayers.find((k) => k.playerId === p.id);
              const refusedOffer = privateState?.sentRecruitments.find(
                (o) => o.toPlayerId === p.id && o.status === 'refused'
              );
              return (
                <div key={p.id} className="p-3 rounded-xl bg-[#182235] border border-white/10 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <CharacterAvatar characterId={p.characterId} size="sm" />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#f3efe6] truncate">{p.name}</div>
                        <div className="text-[11px] text-[#9fb0c7]">
                          {p.status === 'eliminated' ? 'Removed' : ROOM_BY_ID[p.currentRoom]?.name ?? 'Estate'}
                          {known && (
                            <span className={known.faction === 'resistance' ? 'text-[#ff7d93]' : 'text-[#f0be62]'}>
                              {' '}· Known {known.faction}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                  {p.status === 'active' && (
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        onClick={() => {
                          setDmTargetId(p.id);
                          setChannel('private');
                          setActiveDrawer('comms');
                        }}
                        className="px-3 py-1.5 text-xs border border-white/20 text-[#e4e9f0] rounded-lg"
                      >
                        Negotiate
                      </button>
                      <button
                        onClick={() => onConfess(p.id)}
                        className="px-3 py-1.5 text-xs border border-white/15 text-[#9fb0c7] rounded-lg"
                      >
                        Disclose Role
                      </button>
                      {isResistance && known?.faction === 'independent' && !refusedOffer && (
                        <button
                          onClick={() => onInviteRecruit(p.id, recruitNote)}
                          className="px-3 py-1.5 text-xs bg-[#8f283a] text-[#f3efe6] font-semibold rounded-lg"
                        >
                          Recruit
                        </button>
                      )}
                      {isResistance && refusedOffer && (privateState?.resistanceEliminationCharges ?? 0) > 0 && (
                        <button
                          onClick={() => onEliminateRefuser(p.id)}
                          className="px-3 py-1.5 text-xs bg-[#611725] border border-[#ff7d93] text-[#f3efe6] rounded-lg"
                        >
                          Silence Refuser
                        </button>
                      )}
                      {isCircle && (
                        <button
                          onClick={() => onInitiateCapture(p.id)}
                          className="px-3 py-1.5 text-xs border border-[#f0be62]/60 text-[#f0be62] rounded-lg"
                        >
                          Detain Suspect
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ALWAYS-VISIBLE BOTTOM-LEFT VIRTUAL CIRCULAR JOYSTICK */}
      <div className="absolute bottom-4 left-4 sm:bottom-6 sm:left-6 pointer-events-auto flex flex-col items-center gap-1.5">
        <MobileJoystick onMove={handleJoystickMove} size={joystickSize} />
      </div>

      {/* BOTTOM-RIGHT CONTEXTUAL MOBILE ACTION BUTTON CLUSTER */}
      <div className="absolute bottom-5 right-5 sm:bottom-6 sm:right-6 pointer-events-auto flex flex-col items-end gap-2.5">
        {/* Role & social quick action row */}
        {!soloMode && (
          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveDrawer(activeDrawer === 'comms' ? 'none' : 'comms')}
              className={`w-12 h-12 rounded-full flex flex-col items-center justify-center border-2 shadow-lg active:scale-95 transition-transform ${
                activeDrawer === 'comms'
                  ? 'bg-[#f0be62] border-[#fff0c4] text-[#0c121e]'
                  : 'bg-[#0e1522]/88 border-[#e0be76]/45 text-[#f3efe6]'
              }`}
              aria-label="Open chat"
            >
              <MessageSquare size={17} />
              <span className="text-[9px] font-semibold leading-none mt-0.5">Chat</span>
            </button>

            <button
              onClick={() => setActiveDrawer(activeDrawer === 'guests' ? 'none' : 'guests')}
              className={`w-12 h-12 rounded-full flex flex-col items-center justify-center border-2 shadow-lg active:scale-95 transition-transform ${
                activeDrawer === 'guests'
                  ? 'bg-[#f0be62] border-[#fff0c4] text-[#0c121e]'
                  : 'bg-[#0e1522]/88 border-[#e0be76]/45 text-[#f3efe6]'
              }`}
              aria-label="Guests and role actions"
            >
              <Users size={17} />
              <span className="text-[9px] font-semibold leading-none mt-0.5">Role</span>
            </button>

            {showMissionsTab && (
              <button
                onClick={() => setActiveDrawer(activeDrawer === 'missions' ? 'none' : 'missions')}
                className={`w-12 h-12 rounded-full flex flex-col items-center justify-center border-2 shadow-lg active:scale-95 transition-transform ${
                  activeDrawer === 'missions'
                    ? 'bg-[#f0be62] border-[#fff0c4] text-[#0c121e]'
                    : 'bg-[#0e1522]/88 border-[#e0be76]/45 text-[#f3efe6]'
                }`}
                aria-label="Missions"
              >
                <ClipboardList size={17} />
                <span className="text-[9px] font-semibold leading-none mt-0.5">Tasks</span>
              </button>
            )}

            <button
              onClick={() => onCallMeeting('Urgent suspicion inside the Blackwood estate.')}
              className="w-12 h-12 rounded-full flex flex-col items-center justify-center bg-[#5e2230]/92 border-2 border-[#f28597]/75 text-[#fff2f4] shadow-lg active:scale-95 transition-transform"
              aria-label="Call Meeting"
            >
              <Gavel size={17} />
              <span className="text-[9px] font-semibold leading-none mt-0.5">Report</span>
            </button>
          </div>
        )}

        {/* Primary thumb row: Run toggle + Giant Contextual Interact/Use Button */}
        <div className="flex items-end gap-3">
          <button
            onClick={toggleSprint}
            className={`w-14 h-14 rounded-full flex flex-col items-center justify-center border-2 shadow-xl active:scale-95 transition-transform ${
              sprintActive
                ? 'bg-[#3ef0c7] border-[#d6fff5] text-[#081b18]'
                : 'bg-[#0e1522]/86 border-[#4ef5ce]/55 text-[#8cf5dc]'
            }`}
            aria-label={sprintActive ? 'Disable sprint' : 'Enable sprint'}
          >
            <Zap size={20} />
            <span className="text-[10px] font-bold leading-none mt-0.5">{sprintActive ? 'Run' : 'Walk'}</span>
          </button>

          <button
            onClick={onInteract}
            disabled={!nearby}
            className={`w-20 h-20 rounded-full flex flex-col items-center justify-center border-2 shadow-2xl active:scale-95 transition-transform ${
              nearby
                ? 'bg-gradient-to-br from-[#f6d17c] to-[#cc983b] border-[#fff4d4] text-[#111722] shadow-[0_0_24px_rgba(240,190,98,0.42)]'
                : 'bg-[#0e1522]/78 border-[#e0be76]/35 text-[#8b98aa] cursor-not-allowed'
            }`}
            aria-label={primaryLabel}
          >
            <PrimaryIcon size={26} />
            <span className="text-[11px] font-bold leading-tight mt-0.5">{primaryLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
