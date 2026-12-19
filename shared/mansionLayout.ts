import type { MissionDefinition, RoomId } from './types';

export interface RoomZone {
  id: RoomId;
  name: string;
  subtitle: string;
  sectorCode: string;
  accentHex: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  floorY: number;
  ceilingY: number;
  ambientHex: number;
  floorStyle:
    | 'marble'
    | 'walnut'
    | 'carpet_burgundy'
    | 'carpet_emerald'
    | 'stone'
    | 'garden'
    | 'slate'
    | 'terrazzo'
    | 'kitchen_tile'
    | 'deck_steel';
  hideOnMinimap?: boolean;
}

export interface CorridorZone {
  id: string;
  label: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  ceilingY: number;
  guideHex: number;
  axis: 'x' | 'z';
  exterior?: boolean;
  secret?: boolean;
  mappedRoom: RoomId;
}

export interface AABB {
  id?: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  doorId?: string;
  height?: number;
}

export interface DoorSpec {
  id: string;
  label: string;
  x: number;
  z: number;
  width: number;
  height: number;
  axis: 'x' | 'z'; // wall direction ('x' = spans along X, faces +/-Z)
  defaultOpen: boolean;
  requiresUnlock?: 'archive';
  secret?: boolean;
}

export interface InteractableSpec {
  id: string;
  roomId: RoomId;
  label: string;
  hint: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  kind: 'document' | 'terminal' | 'safe' | 'archive' | 'meeting_bell' | 'sabotage' | 'fountain' | 'desk' | 'seat_cluster' | 'evidence';
}

export interface SeatSpec {
  index: number;
  x: number;
  y: number;
  z: number;
  yaw: number; // facing toward table center
  isChairman?: boolean;
}

export const WORLD_BOUNDS = {
  minX: -30,
  maxX: 30,
  minZ: -31,
  maxZ: 28,
};

/**
 * Compact symmetrical luxury mansion layout (12 named rooms + Archive Vault).
 * Cutaway top-down / isometric diorama proportions for effortless Among Us-style visibility.
 */
export const ROOM_ZONES: RoomZone[] = [
  {
    id: 'grand_hall',
    name: 'Central Hall',
    subtitle: 'Grand Compass Atrium',
    sectorCode: 'HUB',
    accentHex: 0xf0be62,
    minX: -8,
    maxX: 8,
    minZ: -7,
    maxZ: 10,
    floorY: 0,
    ceilingY: 4.2,
    ambientHex: 0xffe4b8,
    floorStyle: 'marble',
  },
  {
    id: 'entrance',
    name: 'Grand Entrance',
    subtitle: 'Reception Foyer',
    sectorCode: 'ENT',
    accentHex: 0xf0be62,
    minX: -8,
    maxX: 8,
    minZ: 10,
    maxZ: 17,
    floorY: 0,
    ceilingY: 4.0,
    ambientHex: 0xffe0ac,
    floorStyle: 'marble',
  },
  {
    id: 'council_room',
    name: 'Ballroom',
    subtitle: 'Grand Council Chamber',
    sectorCode: 'BAL',
    accentHex: 0xf2a65a,
    minX: -8,
    maxX: 8,
    minZ: -22,
    maxZ: -10,
    floorY: 0,
    ceilingY: 4.2,
    ambientHex: 0xffd592,
    floorStyle: 'walnut',
  },
  {
    id: 'private_lounge',
    name: 'Lounge',
    subtitle: 'Fireside Parlour',
    sectorCode: 'LNG',
    accentHex: 0xe67c6e,
    minX: -24,
    maxX: -11,
    minZ: 5,
    maxZ: 17,
    floorY: 0,
    ceilingY: 3.8,
    ambientHex: 0xffc88a,
    floorStyle: 'carpet_burgundy',
  },
  {
    id: 'library',
    name: 'Library',
    subtitle: 'Reading Wing & Stacks',
    sectorCode: 'LIB',
    accentHex: 0x45c491,
    minX: -24,
    maxX: -11,
    minZ: -7,
    maxZ: 5,
    floorY: 0,
    ceilingY: 3.8,
    ambientHex: 0xffe3a8,
    floorStyle: 'carpet_emerald',
  },
  {
    id: 'chairmans_office',
    name: 'Private Study',
    subtitle: 'Executive Study',
    sectorCode: 'STD',
    accentHex: 0xf2c96b,
    minX: -24,
    maxX: -11,
    minZ: -22,
    maxZ: -7,
    floorY: 0,
    ceilingY: 3.8,
    ambientHex: 0xffd796,
    floorStyle: 'walnut',
  },
  {
    id: 'dining_hall',
    name: 'Dining Room',
    subtitle: 'Banquet Hall',
    sectorCode: 'DIN',
    accentHex: 0xf4a872,
    minX: 11,
    maxX: 24,
    minZ: 5,
    maxZ: 17,
    floorY: 0,
    ceilingY: 3.8,
    ambientHex: 0xffe1b0,
    floorStyle: 'terrazzo',
  },
  {
    id: 'kitchen',
    name: 'Kitchen',
    subtitle: 'Estate Culinary Suite',
    sectorCode: 'KTC',
    accentHex: 0xd6d9de,
    minX: 11,
    maxX: 24,
    minZ: -7,
    maxZ: 5,
    floorY: 0,
    ceilingY: 3.8,
    ambientHex: 0xfff3de,
    floorStyle: 'kitchen_tile',
  },
  {
    id: 'operations_room',
    name: 'Laboratory',
    subtitle: 'Bio-Tech Research Wing',
    sectorCode: 'LAB',
    accentHex: 0x4cd8ff,
    minX: 11,
    maxX: 24,
    minZ: -22,
    maxZ: -7,
    floorY: 0,
    ceilingY: 3.8,
    ambientHex: 0xc2e6ff,
    floorStyle: 'deck_steel',
  },
  {
    id: 'basement_archive',
    name: 'Archive Vault',
    subtitle: 'Classified Core',
    sectorCode: 'VLT',
    accentHex: 0x3ef0c7,
    minX: -11,
    maxX: 0,
    minZ: -29,
    maxZ: -22,
    floorY: 0,
    ceilingY: 3.8,
    ambientHex: 0x9ef0dc,
    floorStyle: 'stone',
  },
  {
    id: 'financial_office',
    name: 'Security Room',
    subtitle: 'Surveillance & Audit',
    sectorCode: 'SEC',
    accentHex: 0x60b6f5,
    minX: 0,
    maxX: 11,
    minZ: -29,
    maxZ: -22,
    floorY: 0,
    ceilingY: 3.8,
    ambientHex: 0xd4ebff,
    floorStyle: 'slate',
  },
  {
    id: 'secret_passage',
    name: 'Secret Passage',
    subtitle: 'Concealed Service Corridor',
    sectorCode: 'SEC-P',
    accentHex: 0xc99c52,
    minX: -27,
    maxX: -24,
    minZ: -26,
    maxZ: 14,
    floorY: 0,
    ceilingY: 3.2,
    ambientHex: 0xd2b37c,
    floorStyle: 'slate',
    hideOnMinimap: true,
  },
  {
    id: 'garden',
    name: 'Garden',
    subtitle: 'Fountain Courtyard',
    sectorCode: 'GDN',
    accentHex: 0x7bd3ff,
    minX: -30,
    maxX: 30,
    minZ: 17,
    maxZ: 28,
    floorY: 0,
    ceilingY: 16,
    ambientHex: 0x9ac3f8,
    floorStyle: 'garden',
  },
];

/** Connecting galleries, grand staircase, and concealed secret passageways */
export const CORRIDOR_ZONES: CorridorZone[] = [
  { id: 'cor_ballroom_stairs', label: 'Grand Staircase', minX: -8, maxX: 8, minZ: -10, maxZ: -7, ceilingY: 4.0, guideHex: 0xd4515c, axis: 'z', mappedRoom: 'grand_hall' },
  { id: 'cor_west_gallery', label: 'West Gallery', minX: -11, maxX: -8, minZ: -22, maxZ: 17, ceilingY: 3.6, guideHex: 0xe0be76, axis: 'z', mappedRoom: 'grand_hall' },
  { id: 'cor_east_gallery', label: 'East Gallery', minX: 8, maxX: 11, minZ: -22, maxZ: 17, ceilingY: 3.6, guideHex: 0xe0be76, axis: 'z', mappedRoom: 'grand_hall' },
  { id: 'cor_secret_west', label: 'West Secret Passage', minX: -27, maxX: -24, minZ: -26, maxZ: 14, ceilingY: 3.2, guideHex: 0xc99c52, axis: 'z', secret: true, mappedRoom: 'secret_passage' },
  { id: 'cor_secret_nw', label: 'NW Secret Link', minX: -24, maxX: -11, minZ: -26, maxZ: -22, ceilingY: 3.2, guideHex: 0xc99c52, axis: 'x', secret: true, mappedRoom: 'secret_passage' },
  { id: 'cor_secret_east', label: 'East Secret Passage', minX: 24, maxX: 27, minZ: -26, maxZ: 14, ceilingY: 3.2, guideHex: 0xc99c52, axis: 'z', secret: true, mappedRoom: 'secret_passage' },
  { id: 'cor_secret_ne', label: 'NE Secret Link', minX: 11, maxX: 24, minZ: -26, maxZ: -22, ceilingY: 3.2, guideHex: 0xc99c52, axis: 'x', secret: true, mappedRoom: 'secret_passage' },
];

export const ROOM_BY_ID: Record<RoomId, RoomZone> = Object.fromEntries(
  ROOM_ZONES.map((r) => [r.id, r])
) as Record<RoomId, RoomZone>;

export function getRoomAt(x: number, z: number): RoomId {
  for (const r of ROOM_ZONES) {
    if (x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ) {
      return r.id;
    }
  }
  for (const c of CORRIDOR_ZONES) {
    if (x >= c.minX && x <= c.maxX && z >= c.minZ && z <= c.maxZ) {
      return c.mappedRoom;
    }
  }
  return z >= 17 ? 'garden' : 'grand_hall';
}

export const DOOR_SPECS: DoorSpec[] = [
  // Main entrance & central spine
  { id: 'door_entrance_garden', label: 'Grand Entrance Doors', x: 0, z: 17, width: 4.4, height: 3.2, axis: 'x', defaultOpen: true },
  { id: 'door_council_main', label: 'Ballroom Grand Arch', x: 0, z: -10, width: 6.4, height: 3.4, axis: 'x', defaultOpen: true },
  { id: 'door_archive_vault', label: 'Archive Vault Door', x: -4.5, z: -22, width: 3.0, height: 3.1, axis: 'x', defaultOpen: true },
  { id: 'door_council_security', label: 'Security Room Door', x: 4.5, z: -22, width: 3.0, height: 3.1, axis: 'x', defaultOpen: true },

  // Central Hall <-> Galleries
  { id: 'door_hall_library', label: 'West Hall South Door', x: -8, z: 5.5, width: 3.4, height: 3.1, axis: 'z', defaultOpen: true },
  { id: 'door_hall_lounge', label: 'West Hall North Door', x: -8, z: -1.0, width: 3.4, height: 3.1, axis: 'z', defaultOpen: true },
  { id: 'door_hall_dining', label: 'East Hall South Door', x: 8, z: 5.5, width: 3.4, height: 3.1, axis: 'z', defaultOpen: true },
  { id: 'door_hall_financial', label: 'East Hall North Door', x: 8, z: -1.0, width: 3.4, height: 3.1, axis: 'z', defaultOpen: true },

  // Ballroom <-> Galleries
  { id: 'door_council_chairman', label: 'Ballroom West Door', x: -8, z: -16, width: 3.2, height: 3.1, axis: 'z', defaultOpen: true },
  { id: 'door_council_ops', label: 'Ballroom East Door', x: 8, z: -16, width: 3.2, height: 3.1, axis: 'z', defaultOpen: true },

  // Wing inter-room doors
  { id: 'door_library_lounge', label: 'Library–Lounge Door', x: -17.5, z: 5, width: 3.2, height: 3.0, axis: 'x', defaultOpen: true },
  { id: 'door_lounge_chairman', label: 'Library–Study Door', x: -17.5, z: -7, width: 3.2, height: 3.0, axis: 'x', defaultOpen: true },
  { id: 'door_dining_financial', label: 'Dining–Kitchen Door', x: 17.5, z: 5, width: 3.2, height: 3.0, axis: 'x', defaultOpen: true },
  { id: 'door_financial_ops', label: 'Kitchen–Lab Door', x: 17.5, z: -7, width: 3.2, height: 3.0, axis: 'x', defaultOpen: true },

  // Garden wing terrace exits
  { id: 'door_lounge_garden', label: 'Lounge Garden Exit', x: -17.5, z: 17, width: 3.0, height: 3.0, axis: 'x', defaultOpen: true },
  { id: 'door_dining_garden', label: 'Dining Garden Exit', x: 17.5, z: 17, width: 3.0, height: 3.0, axis: 'x', defaultOpen: true },

  // Concealed Secret Passage Doors (West & East wings + NW/NE Vault/Security links)
  { id: 'door_secret_lounge', label: 'Lounge Panel', x: -24, z: 11, width: 2.6, height: 2.8, axis: 'z', defaultOpen: true, secret: true },
  { id: 'door_secret_library', label: 'Bookcase Passage', x: -24, z: -1, width: 2.6, height: 2.8, axis: 'z', defaultOpen: true, secret: true },
  { id: 'door_secret_study_w', label: 'Study West Panel', x: -24, z: -15, width: 2.6, height: 2.8, axis: 'z', defaultOpen: true, secret: true },
  { id: 'door_secret_study_n', label: 'Study North Panel', x: -17.5, z: -22, width: 2.6, height: 2.8, axis: 'x', defaultOpen: true, secret: true },
  { id: 'door_secret_vault', label: 'Vault Secret Hatch', x: -11, z: -24.2, width: 2.4, height: 2.8, axis: 'z', defaultOpen: true, secret: true },
  { id: 'door_secret_dining', label: 'Dining Service Panel', x: 24, z: 11, width: 2.6, height: 2.8, axis: 'z', defaultOpen: true, secret: true },
  { id: 'door_secret_kitchen', label: 'Pantry Secret Door', x: 24, z: -1, width: 2.6, height: 2.8, axis: 'z', defaultOpen: true, secret: true },
  { id: 'door_secret_lab_e', label: 'Lab Service Hatch', x: 24, z: -15, width: 2.6, height: 2.8, axis: 'z', defaultOpen: true, secret: true },
  { id: 'door_secret_lab_n', label: 'Lab North Hatch', x: 17.5, z: -22, width: 2.6, height: 2.8, axis: 'x', defaultOpen: true, secret: true },
  { id: 'door_secret_security', label: 'Security Bypass Hatch', x: 11, z: -24.2, width: 2.4, height: 2.8, axis: 'z', defaultOpen: true, secret: true },
];

/** Ten executive seating positions surrounding the oval Ballroom table at (0, -16) */
export const COUNCIL_SEATS: SeatSpec[] = (() => {
  const cx = 0;
  const cz = -16;
  const rx = 4.35;
  const rz = 2.95;
  const seats: SeatSpec[] = [];
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + (i / 10) * Math.PI * 2;
    const x = cx + Math.cos(angle) * rx;
    const z = cz + Math.sin(angle) * rz;
    const yaw = Math.atan2(cx - x, cz - z);
    seats.push({
      index: i,
      x: Number(x.toFixed(2)),
      y: 0,
      z: Number(z.toFixed(2)),
      yaw: Number(yaw.toFixed(3)),
      isChairman: i === 0,
    });
  }
  return seats;
})();

/** Spawn positions in Grand Entrance foyer facing North toward Central Hall */
export const SPAWN_POINTS: Array<{ x: number; z: number; yaw: number }> = [
  { x: -3.6, z: 14.8, yaw: Math.PI },
  { x: -1.8, z: 15.0, yaw: Math.PI },
  { x: 0.0, z: 15.2, yaw: Math.PI },
  { x: 1.8, z: 15.0, yaw: Math.PI },
  { x: 3.6, z: 14.8, yaw: Math.PI },
  { x: -3.6, z: 12.2, yaw: Math.PI },
  { x: -1.8, z: 12.0, yaw: Math.PI },
  { x: 0.0, z: 11.8, yaw: Math.PI },
  { x: 1.8, z: 12.0, yaw: Math.PI },
  { x: 3.6, z: 12.2, yaw: Math.PI },
];

export const INTERACTABLES: InteractableSpec[] = [
  { id: 'council_bell', roomId: 'council_room', label: 'Ballroom Gavel', hint: 'Call a Circle Meeting', x: 0, y: 1.0, z: -16, radius: 3.8, kind: 'meeting_bell' },
  { id: 'chairmans_safe', roomId: 'chairmans_office', label: 'Study Wall Safe', hint: 'Inspect confidential documents', x: -21.8, y: 1.2, z: -19.2, radius: 2.8, kind: 'safe' },
  { id: 'chairmans_desk', roomId: 'chairmans_office', label: 'Study Executive Desk', hint: 'Review executive directives', x: -17.5, y: 1.0, z: -14.8, radius: 3.0, kind: 'desk' },
  { id: 'library_archive_desk', roomId: 'library', label: 'Reading Table', hint: 'Examine archival records', x: -17.5, y: 1.1, z: -1.0, radius: 2.9, kind: 'document' },
  { id: 'library_secret_stack', roomId: 'library', label: 'Bookcase B-4', hint: 'Search hidden compartments', x: -22.2, y: 1.4, z: 2.2, radius: 2.8, kind: 'evidence' },
  { id: 'financial_terminal', roomId: 'financial_office', label: 'Security Monitor Desk', hint: 'Verify financial continuity', x: 5.5, y: 1.1, z: -26.4, radius: 3.0, kind: 'terminal' },
  { id: 'financial_cabinet', roomId: 'financial_office', label: 'Audit Vault Cabinet', hint: 'Inspect transaction records', x: 9.2, y: 1.2, z: -27.2, radius: 2.8, kind: 'document' },
  { id: 'ops_dashboard', roomId: 'operations_room', label: 'Cryo Lab Terminal', hint: 'Access laboratory systems', x: 17.5, y: 1.2, z: -19.6, radius: 3.2, kind: 'terminal' },
  { id: 'ops_sabotage_relay', roomId: 'operations_room', label: 'Lab Relay Console', hint: 'Adjust routing controls', x: 21.8, y: 1.1, z: -11.5, radius: 2.8, kind: 'sabotage' },
  { id: 'lounge_dossier_table', roomId: 'private_lounge', label: 'Lounge Coffee Table', hint: 'Private parlour rendezvous', x: -17.5, y: 0.7, z: 11.2, radius: 3.0, kind: 'seat_cluster' },
  { id: 'dining_credenza', roomId: 'dining_hall', label: 'Banquet Credenza', hint: 'Inspect council invitation list', x: 22.0, y: 1.0, z: 14.2, radius: 2.8, kind: 'document' },
  { id: 'archive_vault_core', roomId: 'basement_archive', label: 'Master Archive Core', hint: 'Access restricted Circle records', x: -5.5, y: 1.2, z: -26.8, radius: 3.2, kind: 'archive' },
  { id: 'archive_exposure_uplink', roomId: 'basement_archive', label: 'Encrypted Uplink Node', hint: 'Initiate final transmission', x: -8.6, y: 1.2, z: -27.2, radius: 2.9, kind: 'archive' },
  { id: 'archive_lockdown_panel', roomId: 'basement_archive', label: 'Security Seal Panel', hint: 'Reinforce archive protection', x: -2.4, y: 1.2, z: -27.2, radius: 2.9, kind: 'safe' },
  { id: 'reception_logbook', roomId: 'entrance', label: 'Concierge Desk', hint: 'View guest arrival ledger', x: 5.2, y: 1.0, z: 13.6, radius: 2.8, kind: 'desk' },
  { id: 'garden_fountain', roomId: 'garden', label: 'Courtyard Fountain', hint: 'Quiet meeting spot outside', x: 0, y: 1.0, z: 22.8, radius: 3.8, kind: 'fountain' },
];

export interface WallSegment {
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  height: number;
  thickness?: number;
  openings?: Array<{ at: number; width: number; height: number; doorId?: string; secret?: boolean }>;
  exterior?: boolean;
  secretWall?: boolean;
}

const WALL_T = 0.42;

/**
 * Single source of truth for ALL walls used by BOTH Three.js 3D cutaway geometry AND
 * server/client collision AABB generation.
 */
export const WALL_SEGMENTS: WallSegment[] = [
  // ================= CENTRAL SPINE =================
  // Entrance South (Z=17, X:-8..8) with main double doors at X=0 (at=8)
  { x1: -8, z1: 17, x2: 8, z2: 17, height: 3.4, exterior: true, openings: [{ at: 8, width: 4.4, height: 3.2, doorId: 'door_entrance_garden' }] },
  // Entrance North (Z=10, X:-8..8) wide open archway into Central Hall
  { x1: -8, z1: 10, x2: 8, z2: 10, height: 3.1, openings: [{ at: 8, width: 7.0, height: 3.1 }] },
  // Entrance West/East walls opening to Galleries at Z=13.5 (at=3.5)
  { x1: -8, z1: 10, x2: -8, z2: 17, height: 3.2, openings: [{ at: 3.5, width: 3.2, height: 3.0 }] },
  { x1: 8, z1: 10, x2: 8, z2: 17, height: 3.2, openings: [{ at: 3.5, width: 3.2, height: 3.0 }] },

  // Central Hall North (Z=-7, X:-8..8) wide staircase opening
  { x1: -8, z1: -7, x2: 8, z2: -7, height: 3.2, openings: [{ at: 8, width: 6.4, height: 3.2 }] },
  // Central Hall West/East walls opening to Galleries at Z=-1 (at=6) and Z=5.5 (at=12.5)
  {
    x1: -8, z1: -7, x2: -8, z2: 10, height: 3.2,
    openings: [
      { at: 6.0, width: 3.4, height: 3.1, doorId: 'door_hall_lounge' },
      { at: 12.5, width: 3.4, height: 3.1, doorId: 'door_hall_library' },
    ],
  },
  {
    x1: 8, z1: -7, x2: 8, z2: 10, height: 3.2,
    openings: [
      { at: 6.0, width: 3.4, height: 3.1, doorId: 'door_hall_financial' },
      { at: 12.5, width: 3.4, height: 3.1, doorId: 'door_hall_dining' },
    ],
  },

  // Grand Staircase side balustrades (X=-8, X=8, Z:-10..-7)
  { x1: -8, z1: -10, x2: -8, z2: -7, height: 2.2 },
  { x1: 8, z1: -10, x2: 8, z2: -7, height: 2.2 },

  // Ballroom South (Z=-10, X:-8..8) opening to Grand Staircase
  { x1: -8, z1: -10, x2: 8, z2: -10, height: 3.4, openings: [{ at: 8, width: 6.4, height: 3.4, doorId: 'door_council_main' }] },
  // Ballroom North (Z=-22, X:-8..8) opening to Archive Vault (X=-4.5) & Security Room (X=4.5)
  {
    x1: -8, z1: -22, x2: 8, z2: -22, height: 3.4,
    openings: [
      { at: 3.5, width: 3.0, height: 3.1, doorId: 'door_archive_vault' },
      { at: 12.5, width: 3.0, height: 3.1, doorId: 'door_council_security' },
    ],
  },
  // Ballroom West/East walls opening to Galleries at Z=-16 (at=6)
  { x1: -8, z1: -22, x2: -8, z2: -10, height: 3.4, openings: [{ at: 6, width: 3.2, height: 3.1, doorId: 'door_council_chairman' }] },
  { x1: 8, z1: -22, x2: 8, z2: -10, height: 3.4, openings: [{ at: 6, width: 3.2, height: 3.1, doorId: 'door_council_ops' }] },

  // ================= NORTH ROOMS (ARCHIVE VAULT & SECURITY ROOM) =================
  { x1: -11, z1: -29, x2: 11, z2: -29, height: 3.4, exterior: true },
  { x1: 0, z1: -29, x2: 0, z2: -22, height: 3.2, openings: [{ at: 3.5, width: 2.8, height: 3.0 }] },
  { x1: -11, z1: -29, x2: -11, z2: -22, height: 3.2, openings: [{ at: 4.8, width: 2.4, height: 2.8, doorId: 'door_secret_vault', secret: true }] },
  { x1: 11, z1: -29, x2: 11, z2: -22, height: 3.2, openings: [{ at: 4.8, width: 2.4, height: 2.8, doorId: 'door_secret_security', secret: true }] },

  // ================= WEST WING (LOUNGE, LIBRARY, PRIVATE STUDY) =================
  // Inner East wall along West Gallery (X=-11, Z:-22..17)
  { x1: -11, z1: 5, x2: -11, z2: 17, height: 3.2, openings: [{ at: 6, width: 3.2, height: 3.0 }] }, // Lounge
  { x1: -11, z1: -7, x2: -11, z2: 5, height: 3.2, openings: [{ at: 6, width: 3.2, height: 3.0 }] }, // Library
  { x1: -11, z1: -22, x2: -11, z2: -7, height: 3.2, openings: [{ at: 7, width: 3.2, height: 3.0 }] }, // Private Study

  // Outer West wall with concealed Secret Passage doors (X=-24, Z:-22..17)
  { x1: -24, z1: 5, x2: -24, z2: 17, height: 3.2, exterior: true, openings: [{ at: 6, width: 2.6, height: 2.8, doorId: 'door_secret_lounge', secret: true }] },
  { x1: -24, z1: -7, x2: -24, z2: 5, height: 3.2, exterior: true, openings: [{ at: 6, width: 2.6, height: 2.8, doorId: 'door_secret_library', secret: true }] },
  { x1: -24, z1: -22, x2: -24, z2: -7, height: 3.2, exterior: true, openings: [{ at: 7, width: 2.6, height: 2.8, doorId: 'door_secret_study_w', secret: true }] },

  // West Wing horizontal dividers
  { x1: -24, z1: 17, x2: -11, z2: 17, height: 3.2, exterior: true, openings: [{ at: 6.5, width: 3.0, height: 3.0, doorId: 'door_lounge_garden' }] },
  { x1: -24, z1: 5, x2: -11, z2: 5, height: 3.1, openings: [{ at: 6.5, width: 3.2, height: 3.0, doorId: 'door_library_lounge' }] },
  { x1: -24, z1: -7, x2: -11, z2: -7, height: 3.1, openings: [{ at: 6.5, width: 3.2, height: 3.0, doorId: 'door_lounge_chairman' }] },
  { x1: -24, z1: -22, x2: -11, z2: -22, height: 3.2, exterior: true, openings: [{ at: 6.5, width: 2.6, height: 2.8, doorId: 'door_secret_study_n', secret: true }] },

  // ================= EAST WING (DINING ROOM, KITCHEN, LABORATORY) =================
  // Inner West wall along East Gallery (X=11, Z:-22..17)
  { x1: 11, z1: 5, x2: 11, z2: 17, height: 3.2, openings: [{ at: 6, width: 3.2, height: 3.0 }] }, // Dining Room
  { x1: 11, z1: -7, x2: 11, z2: 5, height: 3.2, openings: [{ at: 6, width: 3.2, height: 3.0 }] }, // Kitchen
  { x1: 11, z1: -22, x2: 11, z2: -7, height: 3.2, openings: [{ at: 7, width: 3.2, height: 3.0 }] }, // Laboratory

  // Outer East wall with concealed Secret Passage doors (X=24, Z:-22..17)
  { x1: 24, z1: 5, x2: 24, z2: 17, height: 3.2, exterior: true, openings: [{ at: 6, width: 2.6, height: 2.8, doorId: 'door_secret_dining', secret: true }] },
  { x1: 24, z1: -7, x2: 24, z2: 5, height: 3.2, exterior: true, openings: [{ at: 6, width: 2.6, height: 2.8, doorId: 'door_secret_kitchen', secret: true }] },
  { x1: 24, z1: -22, x2: 24, z2: -7, height: 3.2, exterior: true, openings: [{ at: 7, width: 2.6, height: 2.8, doorId: 'door_secret_lab_e', secret: true }] },

  // East Wing horizontal dividers
  { x1: 11, z1: 17, x2: 24, z2: 17, height: 3.2, exterior: true, openings: [{ at: 6.5, width: 3.0, height: 3.0, doorId: 'door_dining_garden' }] },
  { x1: 11, z1: 5, x2: 24, z2: 5, height: 3.1, openings: [{ at: 6.5, width: 3.2, height: 3.0, doorId: 'door_dining_financial' }] },
  { x1: 11, z1: -7, x2: 24, z2: -7, height: 3.1, openings: [{ at: 6.5, width: 3.2, height: 3.0, doorId: 'door_financial_ops' }] },
  { x1: 11, z1: -22, x2: 24, z2: -22, height: 3.2, exterior: true, openings: [{ at: 6.5, width: 2.6, height: 2.8, doorId: 'door_secret_lab_n', secret: true }] },

  // ================= SECRET PASSAGEWAY OUTER PERIMETER =================
  { x1: -27, z1: -26, x2: -27, z2: 14, height: 2.4, exterior: true, secretWall: true },
  { x1: -27, z1: 14, x2: -24, z2: 14, height: 2.4, exterior: true, secretWall: true },
  { x1: -27, z1: -26, x2: -11, z2: -26, height: 2.4, exterior: true, secretWall: true },
  { x1: 27, z1: -26, x2: 27, z2: 14, height: 2.4, exterior: true, secretWall: true },
  { x1: 24, z1: 14, x2: 27, z2: 14, height: 2.4, exterior: true, secretWall: true },
  { x1: 11, z1: -26, x2: 27, z2: -26, height: 2.4, exterior: true, secretWall: true },

  // ================= GARDEN COURTYARD PERIMETER =================
  { x1: -30, z1: 27.6, x2: 30, z2: 27.6, height: 1.4, exterior: true },
  { x1: -29.6, z1: 17, x2: -29.6, z2: 27.6, height: 1.4, exterior: true },
  { x1: 29.6, z1: 17, x2: 29.6, z2: 27.6, height: 1.4, exterior: true },
  { x1: -29.6, z1: 17, x2: -24, z2: 17, height: 1.4, exterior: true },
  { x1: 24, z1: 17, x2: 29.6, z2: 17, height: 1.4, exterior: true },
];

/** Static furniture collision AABBs aligned 1:1 with the 3D scene furniture */
export const FURNITURE_COLLIDERS: AABB[] = [
  // Entrance concierge desk at (5.2, 13.6)
  { id: 'col_reception', minX: 4.1, maxX: 6.3, minZ: 12.6, maxZ: 14.6 },
  // Ballroom oval table at (0, -16)
  { id: 'col_council_table', minX: -2.65, maxX: 2.65, minZ: -17.65, maxZ: -14.35 },
  // Lounge coffee table at (-17.5, 11.2)
  { id: 'col_lounge_table', minX: -19.0, maxX: -16.0, minZ: 10.3, maxZ: 12.1 },
  // Library reading table at (-17.5, -1.0)
  { id: 'col_lib_table', minX: -19.1, maxX: -15.9, minZ: -2.2, maxZ: 0.2 },
  // Private Study desk at (-17.5, -14.8)
  { id: 'col_chairman_desk', minX: -19.6, maxX: -15.4, minZ: -15.7, maxZ: -13.9 },
  // Private Study wall safe at (-22.6, -19.2)
  { id: 'col_chairman_safe', minX: -23.4, maxX: -21.8, minZ: -20.0, maxZ: -18.4 },
  // Dining Room banquet table at (17.5, 11.0)
  { id: 'col_dining_table', minX: 15.1, maxX: 19.9, minZ: 9.7, maxZ: 12.3 },
  // Kitchen center island at (17.5, -1.0)
  { id: 'col_kitchen_island', minX: 15.4, maxX: 19.6, minZ: -1.9, maxZ: -0.1 },
  // Laboratory cryo pods back row & side console
  { id: 'col_lab_cryo', minX: 13.6, maxX: 21.4, minZ: -21.1, maxZ: -19.1 },
  { id: 'col_lab_console', minX: 21.0, maxX: 22.8, minZ: -13.2, maxZ: -9.8 },
  // Security Room monitor desk at (5.5, -26.8)
  { id: 'col_fin_desk', minX: 3.3, maxX: 7.7, minZ: -27.8, maxZ: -25.8 },
  // Archive Vault core pillar at (-5.5, -26.8)
  { id: 'col_archive_core', minX: -6.8, maxX: -4.2, minZ: -28.0, maxZ: -25.6 },
  // Garden octagonal fountain at (0, 22.8)
  { id: 'col_fountain', minX: -2.4, maxX: 2.4, minZ: 20.4, maxZ: 25.2 },
];

export function buildStaticWallColliders(): AABB[] {
  const out: AABB[] = [];
  for (const w of WALL_SEGMENTS) {
    const t = (w.thickness ?? WALL_T) * 0.5;
    const isHorizontal = Math.abs(w.z2 - w.z1) < 0.001;
    const len = isHorizontal ? Math.abs(w.x2 - w.x1) : Math.abs(w.z2 - w.z1);
    const start = isHorizontal ? Math.min(w.x1, w.x2) : Math.min(w.z1, w.z2);
    const openings = [...(w.openings ?? [])].sort((a, b) => a.at - b.at);

    let cursor = 0;
    for (const op of openings) {
      const opStart = op.at - op.width * 0.5;
      const opEnd = op.at + op.width * 0.5;
      if (opStart > cursor + 0.05) {
        if (isHorizontal) {
          out.push({ minX: start + cursor, maxX: start + opStart, minZ: w.z1 - t, maxZ: w.z1 + t });
        } else {
          out.push({ minX: w.x1 - t, maxX: w.x1 + t, minZ: start + cursor, maxZ: start + opStart });
        }
      }
      if (op.doorId) {
        if (isHorizontal) {
          out.push({ minX: start + opStart, maxX: start + opEnd, minZ: w.z1 - t * 0.7, maxZ: w.z1 + t * 0.7, doorId: op.doorId });
        } else {
          out.push({ minX: w.x1 - t * 0.7, maxX: w.x1 + t * 0.7, minZ: start + opStart, maxZ: start + opEnd, doorId: op.doorId });
        }
      }
      cursor = opEnd;
    }
    if (len > cursor + 0.05) {
      if (isHorizontal) {
        out.push({ minX: start + cursor, maxX: start + len, minZ: w.z1 - t, maxZ: w.z1 + t });
      } else {
        out.push({ minX: w.x1 - t, maxX: w.x1 + t, minZ: start + cursor, maxZ: start + len });
      }
    }
  }
  return out;
}

export const STATIC_WALL_COLLIDERS: AABB[] = buildStaticWallColliders();

export function resolveCircleAABBCollision(
  x: number,
  z: number,
  radius: number,
  closedDoorIds: Set<string>
): { x: number; z: number } {
  let rx = Math.max(WORLD_BOUNDS.minX + radius, Math.min(WORLD_BOUNDS.maxX - radius, x));
  let rz = Math.max(WORLD_BOUNDS.minZ + radius, Math.min(WORLD_BOUNDS.maxZ - radius, z));

  const boxes = [...STATIC_WALL_COLLIDERS, ...FURNITURE_COLLIDERS];
  for (let pass = 0; pass < 2; pass++) {
    for (const b of boxes) {
      if (b.doorId && !closedDoorIds.has(b.doorId)) continue;
      const closestX = Math.max(b.minX, Math.min(rx, b.maxX));
      const closestZ = Math.max(b.minZ, Math.min(rz, b.maxZ));
      const dx = rx - closestX;
      const dz = rz - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < radius * radius) {
        if (distSq > 1e-6) {
          const dist = Math.sqrt(distSq);
          const push = radius - dist;
          rx += (dx / dist) * push;
          rz += (dz / dist) * push;
        } else {
          const dl = Math.abs(rx - b.minX);
          const dr = Math.abs(b.maxX - rx);
          const dt = Math.abs(rz - b.minZ);
          const db = Math.abs(b.maxZ - rz);
          const m = Math.min(dl, dr, dt, db);
          if (m === dl) rx = b.minX - radius;
          else if (m === dr) rx = b.maxX + radius;
          else if (m === dt) rz = b.minZ - radius;
          else rz = b.maxZ + radius;
        }
      }
    }
  }
  return { x: rx, z: rz };
}

/**
 * Distinct faction mission definitions (preserved 1:1 with existing mechanics & interactables).
 */
export const CIRCLE_MISSIONS: MissionDefinition[] = [
  {
    id: 'c_secure_docs',
    code: 'C-01',
    faction: 'circle',
    title: 'Secure the Documents',
    description: 'Locate and seal the confidential directives inside the Private Study wall safe.',
    roomId: 'chairmans_office',
    interactableId: 'chairmans_safe',
    stage: 1,
    durationMs: 2500,
    shared: false,
    type: 'secure',
  },
  {
    id: 'c_financial_continuity',
    code: 'C-02',
    faction: 'circle',
    title: 'Security Continuity',
    description: 'Verify Blackwood surveillance & ledger feeds at the Security Room terminal.',
    roomId: 'financial_office',
    interactableId: 'financial_terminal',
    stage: 1,
    durationMs: 2500,
    shared: false,
    type: 'verify',
  },
  {
    id: 'c_protect_archive',
    code: 'C-03',
    faction: 'circle',
    title: 'Protect the Archive',
    description: 'Inspect the reading table in the Library to confirm archive integrity.',
    roomId: 'library',
    interactableId: 'library_archive_desk',
    stage: 1,
    durationMs: 2500,
    shared: true,
    type: 'secure',
  },
  {
    id: 'c_maintain_control',
    code: 'C-04',
    faction: 'circle',
    title: 'Maintain Control',
    description: 'Review internal cryo containment status at the Laboratory terminal.',
    roomId: 'operations_room',
    interactableId: 'ops_dashboard',
    stage: 1,
    durationMs: 2500,
    shared: false,
    type: 'verify',
  },
  {
    id: 'c_verify_internal',
    code: 'C-05',
    faction: 'circle',
    title: 'Verify Internal Information',
    description: 'Cross-check the banquet portfolio at the Dining Room credenza.',
    roomId: 'dining_hall',
    interactableId: 'dining_credenza',
    stage: 1,
    durationMs: 2500,
    shared: false,
    type: 'investigate',
  },
  {
    id: 'c_secure_council',
    code: 'C-06',
    faction: 'circle',
    title: 'Secure the Council',
    description: 'Reinforce the security seal panel inside the Archive Vault.',
    roomId: 'basement_archive',
    interactableId: 'archive_lockdown_panel',
    stage: 2,
    durationMs: 3000,
    shared: true,
    type: 'final',
  },
];

export const RESISTANCE_MISSIONS: MissionDefinition[] = [
  {
    id: 'r_collect_evidence',
    code: 'R-01',
    faction: 'resistance',
    title: 'Collect Evidence',
    description: 'Extract hidden records from Bookcase B-4 inside the Library.',
    roomId: 'library',
    interactableId: 'library_secret_stack',
    stage: 1,
    durationMs: 2500,
    shared: true,
    type: 'investigate',
  },
  {
    id: 'r_investigate_archive',
    code: 'R-02',
    faction: 'resistance',
    title: 'Investigate the Archive',
    description: 'Audit security anomalies at the Security Room vault cabinet.',
    roomId: 'financial_office',
    interactableId: 'financial_cabinet',
    stage: 1,
    durationMs: 2500,
    shared: true,
    type: 'investigate',
  },
  {
    id: 'r_disrupt_ops',
    code: 'R-03',
    faction: 'resistance',
    title: 'Disrupt Operations',
    description: 'Interrupt Circle routing controls at the Laboratory Relay Console.',
    roomId: 'operations_room',
    interactableId: 'ops_sabotage_relay',
    stage: 1,
    durationMs: 2800,
    shared: true,
    type: 'disrupt',
  },
  {
    id: 'r_establish_connections',
    code: 'R-04',
    faction: 'resistance',
    title: 'Establish Connections',
    description: 'Approach an Independent and extend a private recruitment invitation.',
    roomId: 'private_lounge',
    interactableId: 'lounge_dossier_table',
    stage: 1,
    durationMs: 0,
    shared: true,
    type: 'recruit',
  },
  {
    id: 'r_prepare_exposure',
    code: 'R-05',
    faction: 'resistance',
    title: 'Prepare the Exposure',
    description: 'Extract the master dossier from the Archive Vault Core (unlocks after stage 1 progress).',
    roomId: 'basement_archive',
    interactableId: 'archive_vault_core',
    stage: 2,
    durationMs: 3000,
    shared: true,
    type: 'investigate',
  },
  {
    id: 'r_final_operation',
    code: 'R-06',
    faction: 'resistance',
    title: 'Final Operation',
    description: 'Transmit the complete exposure package from the Encrypted Uplink Node.',
    roomId: 'basement_archive',
    interactableId: 'archive_exposure_uplink',
    stage: 3,
    durationMs: 3200,
    shared: true,
    type: 'final',
  },
];
