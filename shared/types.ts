/**
 * Shared types for Mafia Nights: The Circle.
 * STRICT SEPARATION: Public state types NEVER contain secret faction/role fields.
 */

export type Faction = 'circle' | 'resistance' | 'independent';

export type PlayerStatus = 'active' | 'captured' | 'eliminated' | 'disconnected';

export type GamePhase =
  | 'lobby'
  | 'role_reveal'
  | 'cinematic_intro'
  | 'playing'
  | 'meeting'
  | 'capture_event'
  | 'ended';

export type AnimationState =
  | 'idle'
  | 'walking'
  | 'running'
  | 'turning'
  | 'interacting'
  | 'sitting'
  | 'talking'
  | 'reacting'
  | 'eliminated';

export type RoomId =
  | 'entrance'
  | 'grand_hall'
  | 'council_room'
  | 'library'
  | 'private_lounge'
  | 'chairmans_office'
  | 'dining_hall'
  | 'kitchen'
  | 'financial_office'
  | 'operations_room'
  | 'basement_archive'
  | 'secret_passage'
  | 'garden';

export type ChatChannel = 'public' | 'private' | 'resistance' | 'meeting';

export type NegotiationTopic =
  | 'join_resistance'
  | 'protect_player'
  | 'share_info'
  | 'temporary_alliance'
  | 'future_advantage'
  | 'request_protection'
  | 'secret_deal';

export type MissionStatus = 'locked' | 'available' | 'in_progress' | 'completed' | 'disrupted';

export interface PlayerTransform {
  x: number;
  y: number;
  z: number;
  yaw: number;
  anim: AnimationState;
}

/**
 * Safe public player view broadcast to everyone in the room.
 * NEVER includes faction, role, defection status, or private mission progress.
 */
export interface PublicPlayerState {
  id: string;
  name: string;
  characterId: string;
  isHost: boolean;
  ready: boolean;
  connected: boolean;
  status: PlayerStatus;
  currentRoom: RoomId;
  transform: PlayerTransform;
  seatIndex: number | null;
}

export interface MissionDefinition {
  id: string;
  code: string;
  faction: 'circle' | 'resistance';
  title: string;
  description: string;
  roomId: RoomId;
  interactableId: string;
  stage: number; // 1 = available immediately, 2+ = unlocked after prior stage completions
  durationMs: number;
  shared: boolean;
  type: 'secure' | 'verify' | 'investigate' | 'disrupt' | 'recruit' | 'final';
}

export interface PlayerMissionState extends MissionDefinition {
  status: MissionStatus;
  progress: number; // 0..100
  completedBy?: string; // player name only for authorized faction view
}

/**
 * Strictly private knowledge sent ONLY to the owning player's WebSocket.
 */
export interface PrivateKnowledgeState {
  faction: Faction;
  startingFaction: Faction;
  isDefector: boolean;
  defectionCondition?: 'accepted' | 'conditional' | 'rejected';
  /** Known faction identities permitted by game rules & revealed events */
  knownPlayers: Array<{
    playerId: string;
    faction: Faction;
    reason: 'resistance_partner' | 'starting_independent' | 'recruited' | 'defector_intel' | 'investigation' | 'confession';
  }>;
  /** Empty array for Independents — Independents NEVER have assigned missions */
  missions: PlayerMissionState[];
  /** Only populated for authorized Resistance members */
  resistanceEliminationCharges: number;
  /** Pending private recruitment offer (for Independent receiving it) */
  incomingRecruitment?: RecruitmentOffer;
  /** Tracked private recruitment offers sent by this Resistance member */
  sentRecruitments: RecruitmentOffer[];
  /** Active capture decision if this player is the captured Resistance member */
  capturePrompt?: CaptureEventPublicView;
  /** Authorized Circle capture proposal view */
  circleCaptureDecision?: CircleCaptureDecisionView;
  /** Faction progress bar (visible only to that faction) */
  factionProgress: number; // 0..100
}

export interface RecruitmentOffer {
  id: string;
  fromPlayerId: string;
  fromPlayerName: string;
  toPlayerId: string;
  toPlayerName: string;
  message: string;
  status: 'pending' | 'accepted' | 'refused' | 'cancelled';
  createdAt: number;
}

export interface CaptureEventPublicView {
  id: string;
  capturedPlayerId: string;
  capturedPlayerName: string;
  expiresAt: number;
  stage: 'awaiting_captive' | 'awaiting_circle' | 'resolved';
}

export interface CircleCaptureDecisionView {
  eventId: string;
  capturedPlayerId: string;
  capturedPlayerName: string;
  offeredDefection: boolean;
  revealedPartnerId?: string;
  revealedPartnerName?: string;
  votes: Record<string, 'accept' | 'conditional' | 'reject'>;
  expiresAt: number;
}

export interface ChatMessage {
  id: string;
  channel: ChatChannel;
  senderId: string;
  senderName: string;
  recipientId?: string; // only for 'private' channel
  topic?: NegotiationTopic;
  text: string;
  timestamp: number;
  system?: boolean;
}

export interface MeetingState {
  id: string;
  initiatorId: string;
  initiatorName: string;
  reason: string;
  startedAt: number;
  discussionEndsAt: number;
  votingEndsAt: number;
  stage: 'discussion' | 'voting' | 'result';
  eligibleVoterIds: string[];
  votedPlayerIds: string[]; // NEVER exposes who voted for whom until result
  accusations: Array<{ fromId: string; fromName: string; targetId: string; targetName: string; note: string }>;
  result?: {
    eliminatedPlayerId: string | null;
    eliminatedPlayerName: string | null;
    isTie: boolean;
    tallies: Array<{ targetId: string | null; targetName: string; count: number }>;
  };
}

export interface RevealedPlayerResult {
  id: string;
  name: string;
  characterId: string;
  startingFaction: Faction;
  finalFaction: Faction;
  isDefector: boolean;
  defectionCondition?: 'accepted' | 'conditional' | 'rejected';
  status: PlayerStatus;
  won: boolean;
  personalOutcome: string;
  missionsCompleted: number;
}

export interface MatchEventLogItem {
  id: string;
  timestamp: number;
  type: 'meeting' | 'elimination' | 'capture' | 'defection' | 'recruitment' | 'mission' | 'exposure' | 'match_start' | 'match_end';
  text: string;
}

export interface MatchResult {
  winningFaction: 'circle' | 'resistance' | 'draw';
  winReason: string;
  independentWinners: string[]; // player names who survived unrecruited
  players: RevealedPlayerResult[];
  timeline: MatchEventLogItem[];
  endedAt: number;
}

export interface DoorState {
  id: string;
  isOpen: boolean;
  locked: boolean;
  requiresUnlock?: 'archive';
}

export interface RoomPublicState {
  code: string;
  name: string;
  hostId: string;
  phase: GamePhase;
  requiredPlayers: number;
  players: PublicPlayerState[];
  doors: DoorState[];
  archiveUnlocked: boolean;
  matchTimerRemainingSec: number;
  meeting: MeetingState | null;
  activeCapture: CaptureEventPublicView | null;
  result: MatchResult | null;
  publicEvents: MatchEventLogItem[];
  mutedVoice?: boolean;
  settings: {
    matchDurationMin: number;
    meetingDiscussionSec: number;
    meetingVotingSec: number;
  };
}

export interface FullClientSnapshot {
  selfId: string;
  room: RoomPublicState;
  privateState: PrivateKnowledgeState | null;
  messages: ChatMessage[];
}

export interface ServerErrorPayload {
  code: string;
  message: string;
}

// Client -> Server WebSocket messages
export type ClientMessage =
  | { type: 'auth:reconnect'; token: string; roomCode: string }
  | { type: 'room:join'; roomCode: string; name: string; characterId?: string }
  | { type: 'room:leave' }
  | { type: 'room:select_character'; characterId: string }
  | { type: 'room:set_ready'; ready: boolean }
  | { type: 'room:start_match' }
  | { type: 'room:return_lobby' }
  | { type: 'intro:skip' }
  | { type: 'move:update'; x: number; y: number; z: number; yaw: number; anim: AnimationState }
  | { type: 'door:toggle'; doorId: string }
  | { type: 'interact:object'; interactableId: string }
  | { type: 'mission:complete'; missionId: string }
  | { type: 'chat:send'; channel: ChatChannel; text: string; recipientId?: string; topic?: NegotiationTopic }
  | { type: 'recruitment:invite'; targetPlayerId: string; message: string }
  | { type: 'recruitment:respond'; offerId: string; accept: boolean }
  | { type: 'recruitment:eliminate_refuser'; targetPlayerId: string }
  | { type: 'capture:initiate'; targetPlayerId: string }
  | { type: 'capture:respond'; eventId: string; choice: 'loyal' | 'defect' }
  | { type: 'capture:circle_vote'; eventId: string; decision: 'accept' | 'conditional' | 'reject' }
  | { type: 'meeting:call'; reason: string }
  | { type: 'meeting:accuse'; targetPlayerId: string; note: string }
  | { type: 'meeting:vote'; targetPlayerId: string | 'skip' }
  | { type: 'player:confess_faction'; recipientId?: string }
  | { type: 'seat:toggle'; seatIndex: number | null }
  | { type: 'ping' };

// Server -> Client WebSocket messages
export type ServerMessage =
  | { type: 'auth:session'; token: string; selfId: string; roomCode: string }
  | { type: 'snapshot'; data: FullClientSnapshot }
  | { type: 'room:updated'; room: RoomPublicState }
  | { type: 'private:updated'; privateState: PrivateKnowledgeState }
  | { type: 'player:moved'; playerId: string; transform: PlayerTransform; currentRoom: RoomId }
  | { type: 'door:updated'; door: DoorState }
  | { type: 'chat:message'; message: ChatMessage }
  | { type: 'notification'; level: 'info' | 'warning' | 'urgent'; title: string; body: string }
  | { type: 'elimination:sequence'; playerId: string; playerName: string; reason: string }
  | { type: 'error'; error: ServerErrorPayload }
  | { type: 'pong' };
