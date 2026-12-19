import { useEffect, useState } from 'react';
import { Check, Copy, Crown, Users, X } from 'lucide-react';
import { CHARACTERS, CHARACTER_BY_ID } from '../../shared/characters';
import type { RoomPublicState } from '../../shared/types';
import { type PublicRoomSummary, createPrivateRoom, fetchRooms } from '../services/wsClient';
import { CircleEmblem } from './CircleEmblem';

export function CharacterAvatar({ characterId, size = 'md' }: { characterId: string; size?: 'sm' | 'md' | 'lg' }) {
  const c = CHARACTER_BY_ID[characterId] ?? CHARACTERS[0];
  const dims = size === 'sm' ? 'w-9 h-9 text-xs' : size === 'lg' ? 'w-16 h-16 text-lg' : 'w-12 h-12 text-sm';
  return (
    <div
      className={`${dims} rounded-full flex items-center justify-center font-display font-semibold tracking-wider shrink-0 border border-[#c9a255]/45 text-[#f3efe6]`}
      style={{ background: `linear-gradient(145deg, ${c.appearance.portraitGradient[0]}, ${c.appearance.portraitGradient[1]})` }}
    >
      {c.appearance.monogram}
    </div>
  );
}

export function PlayRoomModal({
  onClose,
  onJoin,
  onExploreSolo,
  initialCode = '',
}: {
  onClose: () => void;
  onJoin: (code: string, name: string, characterId?: string) => void;
  onExploreSolo: (name: string, characterId: string) => void;
  initialCode?: string;
}) {
  const [name, setName] = useState('');
  const [roomName, setRoomName] = useState('Blackwood Gathering');
  const [joinCode, setJoinCode] = useState(initialCode);
  const [charId, setCharId] = useState(CHARACTERS[0].id);
  const [rooms, setRooms] = useState<PublicRoomSummary[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetchRooms().then(setRooms).catch(() => setRooms([]));
  }, []);

  const handleCreate = async () => {
    if (name.trim().length < 2) {
      setError('Enter a display name of at least 2 characters.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const created = await createPrivateRoom(roomName);
      onJoin(created.code, name.trim(), charId);
    } catch {
      setError('Could not create room. Please retry.');
    } finally {
      setBusy(false);
    }
  };

  const handleJoin = () => {
    if (name.trim().length < 2) {
      setError('Enter a display name of at least 2 characters.');
      return;
    }
    if (joinCode.trim().length < 4) {
      setError('Enter a valid 6-character room code.');
      return;
    }
    setError('');
    onJoin(joinCode.trim().toUpperCase(), name.trim(), charId);
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-2xl bg-[#121318] border border-[#c9a255]/35 rounded-lg p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-[#c9a255]/20 pb-4 mb-5">
          <div>
            <h2 className="font-display text-2xl text-[#f3efe6] tracking-wide">Enter the Gathering</h2>
            <p className="text-sm text-[#a6a29a] mt-0.5">Open multiplayer rooms · Unrestricted map access · No player limit</p>
          </div>
          <button onClick={onClose} className="p-2 text-[#a6a29a] hover:text-[#f3efe6] transition-colors" aria-label="Close">
            <X size={20} />
          </button>
        </div>

        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block">
              <span className="text-xs text-[#a6a29a] tracking-wide block mb-1.5">Guest Display Name</span>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={24}
                placeholder="Your name"
                className="w-full bg-[#0c0c0f] border border-[#c9a255]/30 rounded px-3 py-2.5 text-sm text-[#f3efe6] focus:outline-none focus:border-[#c9a255]"
              />
            </label>
            <label className="block">
              <span className="text-xs text-[#a6a29a] tracking-wide block mb-1.5">Preferred Character</span>
              <select
                value={charId}
                onChange={(e) => setCharId(e.target.value)}
                className="w-full bg-[#0c0c0f] border border-[#c9a255]/30 rounded px-3 py-2.5 text-sm text-[#f3efe6] focus:outline-none focus:border-[#c9a255]"
              >
                {CHARACTERS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} — {c.title}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {error && <p className="text-sm text-[#d96c7e]">{error}</p>}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div className="bg-[#181920] border border-white/10 rounded-lg p-4 space-y-3">
              <h3 className="font-display text-base text-[#e0be76]">Host Private Room</h3>
              <input
                value={roomName}
                onChange={(e) => setRoomName(e.target.value)}
                maxLength={40}
                placeholder="Room name"
                className="w-full bg-[#0c0c0f] border border-white/15 rounded px-3 py-2 text-sm text-[#f3efe6] focus:outline-none focus:border-[#c9a255]"
              />
              <button
                onClick={handleCreate}
                disabled={busy}
                className="w-full py-2.5 px-4 bg-[#c9a255] hover:bg-[#e0be76] text-[#0c0c0f] font-semibold text-sm rounded transition-colors whitespace-nowrap"
              >
                {busy ? 'Creating...' : 'Create Room'}
              </button>
            </div>

            <div className="bg-[#181920] border border-white/10 rounded-lg p-4 space-y-3">
              <h3 className="font-display text-base text-[#e0be76]">Join by Code</h3>
              <input
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                maxLength={6}
                placeholder="e.g. X7K9M2"
                className="w-full bg-[#0c0c0f] border border-white/15 rounded px-3 py-2 text-sm font-mono tracking-widest uppercase text-[#f3efe6] focus:outline-none focus:border-[#c9a255]"
              />
              <button
                onClick={handleJoin}
                className="w-full py-2.5 px-4 border border-[#c9a255] text-[#e0be76] hover:bg-[#c9a255]/15 font-semibold text-sm rounded transition-colors whitespace-nowrap"
              >
                Join Room
              </button>
            </div>
          </div>

          {rooms.length > 0 && (
            <div className="pt-2">
              <h4 className="text-xs text-[#a6a29a] tracking-wide mb-2">Open Rooms</h4>
              <div className="divide-y divide-white/10 border border-white/10 rounded-lg overflow-hidden">
                {rooms.map((r) => (
                  <div key={r.code} className="flex items-center justify-between px-4 py-2.5 bg-[#16171d] text-sm">
                    <div>
                      <span className="text-[#f3efe6] font-medium">{r.name}</span>
                      <span className="text-[#a6a29a] mx-2">·</span>
                      <span className="font-mono text-[#c9a255] tabular-nums">{r.code}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-xs text-[#a6a29a] tabular-nums">
                        {r.playerCount} online · {r.phase}
                      </span>
                      {r.phase === 'lobby' && (
                        <button
                          onClick={() => {
                            if (name.trim().length < 2) {
                              setError('Enter your display name first.');
                              return;
                            }
                            onJoin(r.code, name.trim(), charId);
                          }}
                          className="text-xs text-[#e0be76] hover:underline whitespace-nowrap"
                        >
                          Join
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex items-center justify-between pt-3 border-t border-white/10">
            <span className="text-xs text-[#a6a29a]">Want to tour the 3D estate first? (Empty mansion walkthrough)</span>
            <button
              onClick={() => onExploreSolo(name.trim() || 'Guest', charId)}
              className="px-4 py-2 text-xs font-medium text-[#f3efe6] border border-white/20 hover:border-[#c9a255] rounded transition-colors whitespace-nowrap"
            >
              Tour Mansion Solo
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function LobbyScreen({
  room,
  selfId,
  onSelectCharacter,
  onToggleReady,
  onStartMatch,
  onLeave,
  errorText,
}: {
  room: RoomPublicState;
  selfId: string;
  onSelectCharacter: (charId: string) => void;
  onToggleReady: (ready: boolean) => void;
  onStartMatch: () => void;
  onLeave: () => void;
  errorText: string;
}) {
  const [copied, setCopied] = useState(false);
  const selfPlayer = room.players.find((p) => p.id === selfId);
  const isHost = room.hostId === selfId;
  const readyCount = room.players.filter((p) => p.ready || p.isHost).length;
  const canStart = isHost && room.players.length >= 1 && readyCount === room.players.length;

  const copyInvite = () => {
    const url = `${window.location.origin}/?room=${room.code}`;
    void navigator.clipboard?.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#0c0c0f]/92 p-4 overflow-y-auto">
      <div className="w-full max-w-5xl bg-[#13141a] border border-[#c9a255]/35 rounded-lg p-6 shadow-2xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#c9a255]/20 pb-4">
          <div className="flex items-center gap-4">
            <CircleEmblem size={44} />
            <div>
              <h2 className="font-display text-2xl text-[#f3efe6] tracking-wide">{room.name}</h2>
              <div className="text-xs text-[#a6a29a] flex items-center gap-2 mt-0.5 tabular-nums">
                <span>Room Code</span>
                <span className="font-mono text-[#e0be76] text-sm tracking-widest">{room.code}</span>
                <span aria-hidden="true">·</span>
                <Users size={13} className="inline" />
                <span>{room.players.length} Players (No limit)</span>
                <span aria-hidden="true">·</span>
                <span>{readyCount} Ready</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={copyInvite}
              className="px-3.5 py-2 text-xs font-medium border border-[#c9a255]/45 text-[#e0be76] hover:bg-[#c9a255]/15 rounded flex items-center gap-1.5 whitespace-nowrap"
            >
              {copied ? <Check size={14} /> : <Copy size={14} />}
              {copied ? 'Link Copied' : 'Copy Invite'}
            </button>
            <button
              onClick={onLeave}
              className="px-3.5 py-2 text-xs font-medium border border-white/15 text-[#a6a29a] hover:text-[#f3efe6] rounded whitespace-nowrap"
            >
              Leave Room
            </button>
          </div>
        </div>

        {/* Player Slots — Zero Faction Badges Displayed (expands past 10 players) */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 max-h-[38vh] overflow-y-auto pr-1">
          {Array.from({ length: Math.max(room.requiredPlayers, room.players.length) }).map((_, idx) => {
            const p = room.players[idx];
            const char = p ? CHARACTER_BY_ID[p.characterId] : null;
            return (
              <div
                key={idx}
                className={`p-3 rounded-lg border flex flex-col items-center text-center gap-2 ${
                  p
                    ? p.id === selfId
                      ? 'bg-[#1b1915] border-[#c9a255]/60'
                      : 'bg-[#181920] border-white/15'
                    : 'bg-[#0e0f13] border-dashed border-white/10'
                }`}
              >
                {p && char ? (
                  <>
                    <CharacterAvatar characterId={p.characterId} size="md" />
                    <div className="w-full min-w-0">
                      <div className="text-sm font-medium text-[#f3efe6] truncate flex items-center justify-center gap-1">
                        {p.isHost && <Crown size={12} className="text-[#c9a255] shrink-0" />}
                        <span className="truncate">{p.name}</span>
                      </div>
                      <div className="text-xs text-[#a6a29a] truncate">{char.name}</div>
                    </div>
                    <span className={`text-[11px] font-medium ${p.ready || p.isHost ? 'text-[#55b593]' : 'text-[#a6a29a]'}`}>
                      {p.isHost ? 'Host' : p.ready ? 'Ready' : 'Not Ready'}
                    </span>
                  </>
                ) : (
                  <div className="py-6 text-xs text-[#6d6a64]">Open Seat {idx + 1}</div>
                )}
              </div>
            );
          })}
        </div>

        {/* Character Selector */}
        <div className="border-t border-white/10 pt-4">
          <p className="text-xs text-[#a6a29a] mb-2.5">Select Your Guest Appearance (Secret roles are assigned randomly on match start)</p>
          <div className="flex flex-wrap gap-2">
            {CHARACTERS.map((c) => {
              const isMine = selfPlayer?.characterId === c.id;
              return (
                <button
                  key={c.id}
                  onClick={() => onSelectCharacter(c.id)}
                  className={`px-3 py-1.5 text-xs rounded border transition-colors whitespace-nowrap ${
                    isMine
                      ? 'bg-[#c9a255]/20 border-[#c9a255] text-[#f3efe6]'
                      : 'border-white/15 text-[#c8c4bc] hover:border-[#c9a255]/60'
                  }`}
                >
                  {c.name}
                </button>
              );
            })}
          </div>
        </div>

        {errorText && <p className="text-sm text-[#d96c7e]">{errorText}</p>}

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#c9a255]/20 pt-4">
          <p className="text-xs text-[#a6a29a]">
            Unrestricted estate access · No player limit · Classic 6/2/2 balance at 10 players.
          </p>
          <div className="flex items-center gap-3">
            {!isHost && selfPlayer && (
              <button
                onClick={() => onToggleReady(!selfPlayer.ready)}
                className={`px-5 py-2.5 text-sm font-semibold rounded transition-colors whitespace-nowrap ${
                  selfPlayer.ready
                    ? 'border border-[#c9a255] text-[#e0be76] hover:bg-[#c9a255]/15'
                    : 'bg-[#c9a255] hover:bg-[#e0be76] text-[#0c0c0f]'
                }`}
              >
                {selfPlayer.ready ? 'Cancel Ready' : 'Mark Ready'}
              </button>
            )}
            {isHost && (
              <button
                onClick={onStartMatch}
                disabled={!canStart}
                className={`px-6 py-2.5 text-sm font-semibold rounded transition-colors whitespace-nowrap ${
                  canStart
                    ? 'bg-[#c9a255] hover:bg-[#e0be76] text-[#0c0c0f]'
                    : 'bg-[#2a2b33] text-[#7c7974] cursor-not-allowed'
                }`}
              >
                {readyCount < room.players.length ? 'Waiting for Ready Checks' : 'Enter Estate Now'}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function HowToPlayModal({ onClose }: { onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4">
      <div className="w-full max-w-2xl bg-[#121318] border border-[#c9a255]/35 rounded-lg p-6 max-h-[88vh] overflow-y-auto space-y-5">
        <div className="flex items-center justify-between border-b border-[#c9a255]/20 pb-3">
          <h2 className="font-display text-2xl text-[#f3efe6]">How to Play</h2>
          <button onClick={onClose} className="p-2 text-[#a6a29a] hover:text-[#f3efe6]" aria-label="Close">
            <X size={20} />
          </button>
        </div>

        <div className="space-y-4 text-sm text-[#cfc9bd] leading-relaxed">
          <div>
            <h3 className="font-display text-base text-[#e0be76] mb-1">01. Ten Guests, Three Interests</h3>
            <p>Each match assigns 6 Circle members, 2 Resistance operatives, and 2 Independents strictly on the server. Secret identities never leak to unauthorized clients.</p>
          </div>
          <div>
            <h3 className="font-display text-base text-[#e0be76] mb-1">02. Who Knows Whom</h3>
            <ul className="space-y-1 list-disc pl-5 text-[#bfb9ae]">
              <li><strong className="text-[#f3efe6]">The Circle:</strong> Knows only their own loyalty. Complete organisation objectives and uncover the Resistance.</li>
              <li><strong className="text-[#f3efe6]">The Resistance:</strong> Both operatives know each other and know both starting Independents.</li>
              <li><strong className="text-[#f3efe6]">Independents:</strong> Know only themselves and carry zero assigned missions. Survive unaligned to win individually, or accept Resistance recruitment.</li>
            </ul>
          </div>
          <div>
            <h3 className="font-display text-base text-[#e0be76] mb-1">03. Negotiation, Recruitment & Betrayal</h3>
            <p>Use private messages to strike deals, lie, or share intel. The Resistance can privately invite Independents to join them. If a Circle member detains a Resistance operative, the captive chooses to remain loyal or defect by exposing their partner.</p>
          </div>
          <div>
            <h3 className="font-display text-base text-[#e0be76] mb-1">04. Council Meetings & Controls</h3>
            <p>Convene Council Room meetings to discuss suspicion and vote out a guest (majority rule; ties remove nobody). Desktop controls: <span className="font-mono text-[#e0be76]">WASD</span> Move · <span className="font-mono text-[#e0be76]">Drag</span> Camera · <span className="font-mono text-[#e0be76]">Shift</span> Sprint · <span className="font-mono text-[#e0be76]">E</span> Interact.</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function CharacterDossierModal({ onClose }: { onClose: () => void }) {
  const [selected, setSelected] = useState(CHARACTERS[0]);
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4">
      <div className="w-full max-w-4xl bg-[#121318] border border-[#c9a255]/35 rounded-lg p-6 max-h-[88vh] overflow-y-auto space-y-5">
        <div className="flex items-center justify-between border-b border-[#c9a255]/20 pb-3">
          <div>
            <h2 className="font-display text-2xl text-[#f3efe6]">Guest Dossiers</h2>
            <p className="text-xs text-[#a6a29a]">Public biographies only · Actual match loyalties are randomized secretly each gathering.</p>
          </div>
          <button onClick={onClose} className="p-2 text-[#a6a29a] hover:text-[#f3efe6]" aria-label="Close">
            <X size={20} />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="space-y-1.5 max-h-[55vh] overflow-y-auto pr-1">
            {CHARACTERS.map((c) => (
              <button
                key={c.id}
                onClick={() => setSelected(c)}
                className={`w-full text-left flex items-center gap-3 p-2.5 rounded border transition-colors ${
                  selected.id === c.id
                    ? 'bg-[#1c1a15] border-[#c9a255]/70 text-[#f3efe6]'
                    : 'bg-[#16171d] border-transparent hover:border-white/15 text-[#c8c4bc]'
                }`}
              >
                <CharacterAvatar characterId={c.id} size="sm" />
                <div className="min-w-0">
                  <div className="text-sm font-medium truncate">{c.name}</div>
                  <div className="text-xs text-[#a6a29a] truncate">{c.title}</div>
                </div>
              </button>
            ))}
          </div>

          <div className="md:col-span-2 bg-[#16171d] border border-white/10 rounded-lg p-6 space-y-4">
            <div className="flex items-center gap-4">
              <CharacterAvatar characterId={selected.id} size="lg" />
              <div>
                <h3 className="font-display text-2xl text-[#e0be76]">{selected.name}</h3>
                <p className="text-sm text-[#a6a29a]">{selected.title}</p>
              </div>
            </div>
            <div className="space-y-3 text-sm text-[#d4cfc4] leading-relaxed">
              <div>
                <span className="text-xs text-[#a6a29a] block mb-0.5">Background</span>
                <p>{selected.backstory}</p>
              </div>
              <div>
                <span className="text-xs text-[#a6a29a] block mb-0.5">Appearance</span>
                <p>{selected.appearanceSummary}</p>
              </div>
              <div>
                <span className="text-xs text-[#a6a29a] block mb-0.5">Demeanor</span>
                <p>{selected.personality} {selected.behavior}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function SettingsModal({
  muted,
  masterVol,
  musicVol,
  sfxVol,
  sensitivity,
  subtitles,
  onChange,
  onClose,
}: {
  muted: boolean;
  masterVol: number;
  musicVol: number;
  sfxVol: number;
  sensitivity: number;
  subtitles: boolean;
  onChange: (patch: Partial<{ muted: boolean; masterVol: number; musicVol: number; sfxVol: number; sensitivity: number; subtitles: boolean }>) => void;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
      <div className="w-full max-w-md bg-[#121318] border border-[#c9a255]/35 rounded-lg p-6 space-y-5">
        <div className="flex items-center justify-between border-b border-[#c9a255]/20 pb-3">
          <h2 className="font-display text-xl text-[#f3efe6]">Settings</h2>
          <button onClick={onClose} className="p-1.5 text-[#a6a29a] hover:text-[#f3efe6]" aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="space-y-4 text-sm">
          <label className="flex items-center justify-between">
            <span>Mute All Audio</span>
            <input type="checkbox" checked={muted} onChange={(e) => onChange({ muted: e.target.checked })} className="accent-[#c9a255] w-4 h-4" />
          </label>
          <label className="block">
            <div className="flex justify-between mb-1"><span>Master Volume</span><span className="tabular-nums text-[#c9a255]">{Math.round(masterVol * 100)}%</span></div>
            <input type="range" min={0} max={1} step={0.05} value={masterVol} onChange={(e) => onChange({ masterVol: Number(e.target.value) })} className="w-full accent-[#c9a255]" />
          </label>
          <label className="block">
            <div className="flex justify-between mb-1"><span>Music & Ambience</span><span className="tabular-nums text-[#c9a255]">{Math.round(musicVol * 100)}%</span></div>
            <input type="range" min={0} max={1} step={0.05} value={musicVol} onChange={(e) => onChange({ musicVol: Number(e.target.value) })} className="w-full accent-[#c9a255]" />
          </label>
          <label className="block">
            <div className="flex justify-between mb-1"><span>Sound Effects</span><span className="tabular-nums text-[#c9a255]">{Math.round(sfxVol * 100)}%</span></div>
            <input type="range" min={0} max={1} step={0.05} value={sfxVol} onChange={(e) => onChange({ sfxVol: Number(e.target.value) })} className="w-full accent-[#c9a255]" />
          </label>
          <label className="block">
            <div className="flex justify-between mb-1"><span>Camera Sensitivity</span><span className="tabular-nums text-[#c9a255]">{sensitivity.toFixed(1)}x</span></div>
            <input type="range" min={0.4} max={2.0} step={0.1} value={sensitivity} onChange={(e) => onChange({ sensitivity: Number(e.target.value) })} className="w-full accent-[#c9a255]" />
          </label>
          <label className="flex items-center justify-between">
            <span>Cinematic Subtitles</span>
            <input type="checkbox" checked={subtitles} onChange={(e) => onChange({ subtitles: e.target.checked })} className="accent-[#c9a255] w-4 h-4" />
          </label>
        </div>

        <button onClick={onClose} className="w-full py-2.5 bg-[#c9a255] hover:bg-[#e0be76] text-[#0c0c0f] font-semibold text-sm rounded">
          Done
        </button>
      </div>
    </div>
  );
}
