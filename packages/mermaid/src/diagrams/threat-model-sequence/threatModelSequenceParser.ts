import type { ThreatModelSequence } from '@mermaid-js/parser';
import { parse } from '@mermaid-js/parser';
import type { ParserDefinition } from '../../diagram-api/types.js';
import { log } from '../../logger.js';
import { db } from './threatModelSequenceDb.js';

export const parser: ParserDefinition = {
  parse: async (input: string): Promise<void> => {
    const ast: ThreatModelSequence = await parse('threatModelSequence', input);
    log.debug('Parsing ThreatModelSequence AST:', ast);
    
    // Clear previous state
    db.clear();
    
    try {
      // Parse title
      if (ast.title && ast.title.value) {
        db.setTitle(ast.title.value.replace(/"/g, ''));
      }
      
      // Parse zones
      for (const zone of ast.zones || []) {
        if (zone.name && zone.label && zone.trust) {
          db.addZone(
            zone.name,
            zone.label.replace(/"/g, ''),
            zone.color?.replace(/"/g, ''),
            zone.trust.replace(/"/g, '')
          );
        }
      }
      
      // Parse participants
      for (const participant of ast.participants || []) {
        if (participant.name && participant.zone && participant.zone.ref) {
          db.addParticipant(
            participant.name,
            participant.label?.replace(/"/g, ''),
            participant.zone.ref.name
          );
        }
      }
      
      // Parse messages
      for (const message of ast.messages || []) {
        if (message.from && message.to && message.summary && 
            message.from.ref && message.to.ref) {
          
          // Extract review fields from annotations if present
          let reviewResult: string | undefined;
          let reviewNotes: string | undefined;
          
          if (message.annotation) {
            // Look for reviewResult in annotation items
            const reviewResultItem = message.annotation.items?.find((item: any) => 
              item.$type === 'ReviewResult');
            if (reviewResultItem?.result) {
              reviewResult = reviewResultItem.result;
            }
            
            // Look for reviewNotes in annotation items  
            const reviewNotesItem = message.annotation.items?.find((item: any) => 
              item.$type === 'ReviewNotes');
            if (reviewNotesItem?.notes) {
              reviewNotes = reviewNotesItem.notes.replace(/"/g, '');
            }
          }
          
          db.addMessage(
            message.from.ref.name,
            message.to.ref.name,
            message.summary.replace(/"/g, ''),
            reviewResult as any,
            reviewNotes
          );
        }
      }
      
      // Parse notes
      for (const note of ast.notes || []) {
        if (note.targets && note.text) {
          const targetNames = note.targets
            .filter(target => target.ref)
            .map(target => target.ref!.name);
          
          if (targetNames.length > 0) {
            db.addNote(targetNames, note.text.replace(/"/g, ''));
          }
        }
      }
      
      log.debug('ThreatModelSequence parsing completed successfully');
      log.debug('Zones:', db.getZones());
      log.debug('Participants:', db.getParticipants());  
      log.debug('Messages:', db.getMessages());
      log.debug('Notes:', db.getNotes());
      
    } catch (error) {
      log.error('Error parsing ThreatModelSequence:', error);
      throw error;
    }
  },
};