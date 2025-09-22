import type { DiagramDB } from '../../diagram-api/types.js';

// Zone represents a trust boundary (similar to sequence diagram Box but with trust levels)
export interface Zone {
  name: string;
  label: string;
  color?: string;
  trust: string;
  participantKeys: string[];
}

// Participant/Actor in a specific zone
export interface Participant {
  zone: Zone;
  name: string;
  label?: string;
  description: string;
  wrap: boolean;
  prevParticipant?: string;
  nextParticipant?: string;
  actorCnt: number | null;
  rectData: unknown;
}

// Security review result types
export type ReviewResult = 'passed' | 'failed' | 'needsInfo';

// Message between participants
export interface ThreatMessage {
  id: string;
  from: string;
  to: string;
  summary: string;
  wrap: boolean;
  reviewResult?: ReviewResult;
  reviewNotes?: string;
  // Other annotations will be added later
}

// Note over participants
export interface ThreatNote {
  targets: string[];
  text: string;
  wrap: boolean;
}

export interface ThreatModelSequenceFields {
  title: string;
  zones: Map<string, Zone>;
  participants: Map<string, Participant>;
  messages: ThreatMessage[];
  notes: ThreatNote[];
}

export interface ThreatModelSequenceDB extends DiagramDB {
  // Title management
  getTitle: () => string;
  setTitle: (title: string) => void;
  
  // Zone management
  addZone: (name: string, label: string, color: string | undefined, trust: string) => void;
  getZones: () => Map<string, Zone>;
  getZone: (name: string) => Zone | undefined;
  
  // Participant management
  addParticipant: (name: string, label: string | undefined, zoneName: string) => void;
  getParticipants: () => Map<string, Participant>;
  getParticipant: (name: string) => Participant | undefined;
  
  // Message management
  addMessage: (from: string, to: string, summary: string, reviewResult?: ReviewResult, reviewNotes?: string) => void;
  getMessages: () => ThreatMessage[];
  
  // Note management
  addNote: (targets: string[], text: string) => void;
  getNotes: () => ThreatNote[];
  
  // Utility
  clear: () => void;
}