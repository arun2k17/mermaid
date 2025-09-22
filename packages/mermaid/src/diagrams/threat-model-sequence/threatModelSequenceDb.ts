import { ImperativeState } from '../../utils/imperativeState.js';
import { sanitizeText } from '../common/common.js';
import { getConfig } from '../../diagram-api/diagramAPI.js';
import {
  clear as commonClear,
  getAccDescription,
  getAccTitle,
  getDiagramTitle,
  setAccDescription,
  setAccTitle,
  setDiagramTitle,
} from '../common/commonDb.js';
import type { 
  ThreatModelSequenceFields, 
  ThreatModelSequenceDB, 
  Zone, 
  Participant, 
  ThreatMessage, 
  ThreatNote,
  ReviewResult 
} from './threatModelSequenceTypes.js';

export class ThreatModelSequenceDatabase implements ThreatModelSequenceDB {
  private readonly state = new ImperativeState<ThreatModelSequenceFields>(() => ({
    title: '',
    zones: new Map(),
    participants: new Map(),
    messages: [],
    notes: [],
  }));

  constructor() {
    this.clear();
  }

  // Title management
  public getTitle(): string {
    return this.state.records.title;
  }

  public setTitle(title: string): void {
    this.state.records.title = sanitizeText(title, getConfig());
  }

  // Zone management  
  public addZone(name: string, label: string, color: string | undefined, trust: string): void {
    const zone: Zone = {
      name: sanitizeText(name, getConfig()),
      label: sanitizeText(label, getConfig()),
      color: color,
      trust: sanitizeText(trust, getConfig()),
      participantKeys: [],
    };
    this.state.records.zones.set(name, zone);
  }

  public getZones(): Map<string, Zone> {
    return this.state.records.zones;
  }

  public getZone(name: string): Zone | undefined {
    return this.state.records.zones.get(name);
  }

  // Participant management
  public addParticipant(name: string, label: string | undefined, zoneName: string): void {
    const zone = this.getZone(zoneName);
    if (!zone) {
      throw new Error(`Zone '${zoneName}' not found. Participant '${name}' must be assigned to an existing zone.`);
    }

    const participant: Participant = {
      zone: zone,
      name: sanitizeText(name, getConfig()),
      label: label ? sanitizeText(label, getConfig()) : undefined,
      description: label ? sanitizeText(label, getConfig()) : sanitizeText(name, getConfig()),
      wrap: false,
      actorCnt: null,
      rectData: null,
    };
    
    this.state.records.participants.set(name, participant);
    zone.participantKeys.push(name);
  }

  public getParticipants(): Map<string, Participant> {
    return this.state.records.participants;
  }

  public getParticipant(name: string): Participant | undefined {
    return this.state.records.participants.get(name);
  }

  // Message management
  public addMessage(from: string, to: string, summary: string, reviewResult?: ReviewResult, reviewNotes?: string): void {
    // Validate participants exist
    if (!this.getParticipant(from)) {
      throw new Error(`Participant '${from}' not found`);
    }
    if (!this.getParticipant(to)) {
      throw new Error(`Participant '${to}' not found`);
    }

    const message: ThreatMessage = {
      id: this.state.records.messages.length.toString(),
      from: from,
      to: to,
      summary: sanitizeText(summary, getConfig()),
      wrap: false,
      reviewResult: reviewResult,
      reviewNotes: reviewNotes ? sanitizeText(reviewNotes, getConfig()) : undefined,
    };
    
    this.state.records.messages.push(message);
  }

  public getMessages(): ThreatMessage[] {
    return this.state.records.messages;
  }

  // Note management
  public addNote(targets: string[], text: string): void {
    // Validate all target participants exist
    targets.forEach(target => {
      if (!this.getParticipant(target)) {
        throw new Error(`Participant '${target}' not found in note`);
      }
    });

    const note: ThreatNote = {
      targets: targets,
      text: sanitizeText(text, getConfig()),
      wrap: false,
    };
    
    this.state.records.notes.push(note);
  }

  public getNotes(): ThreatNote[] {
    return this.state.records.notes;
  }

  // Utility
  public clear(): void {
    this.state.records.title = '';
    this.state.records.zones.clear();
    this.state.records.participants.clear();
    this.state.records.messages = [];
    this.state.records.notes = [];
    commonClear();
  }
}

// Export the singleton instance
export const db = new ThreatModelSequenceDatabase();