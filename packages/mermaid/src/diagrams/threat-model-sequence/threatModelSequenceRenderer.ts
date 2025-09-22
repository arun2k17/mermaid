import { select } from 'd3';
import type { DrawDefinition, SVG, SVGGroup } from '../../diagram-api/types.js';
import { log } from '../../logger.js';
import { selectSvgElement } from '../../rendering-util/selectSvgElement.js';
import { configureSvgSize } from '../../setupGraphViewbox.js';
import { getConfig } from '../../diagram-api/diagramAPI.js';
import { db } from './threatModelSequenceDb.js';
import type { Zone, Participant, ThreatMessage, ThreatNote, ReviewResult } from './threatModelSequenceTypes.js';

// Layout constants
const ZONE_HEIGHT = 60;
const ZONE_MARGIN = 20;
const PARTICIPANT_WIDTH = 150;
const PARTICIPANT_HEIGHT = 60;
const PARTICIPANT_MARGIN = 30;
const MESSAGE_HEIGHT = 40;
const NOTE_HEIGHT = 30;
const TITLE_HEIGHT = 40;

interface LayoutBounds {
  width: number;
  height: number;
  participantPositions: Map<string, { x: number; y: number; width: number; height: number }>;
  zonePositions: Map<string, { x: number; y: number; width: number; height: number }>;
}

/**
 * Calculate layout positions for all elements
 */
function calculateLayout(zones: Map<string, Zone>, participants: Map<string, Participant>): LayoutBounds {
  const bounds: LayoutBounds = {
    width: 0,
    height: TITLE_HEIGHT + ZONE_MARGIN,
    participantPositions: new Map(),
    zonePositions: new Map(),
  };

  let currentX = ZONE_MARGIN;
  
  // Layout zones and their participants
  for (const [zoneName, zone] of zones) {
    const zoneParticipants = zone.participantKeys
      .map(key => participants.get(key))
      .filter(p => p !== undefined) as Participant[];
    
    const zoneWidth = Math.max(
      200, // Minimum zone width
      zoneParticipants.length * (PARTICIPANT_WIDTH + PARTICIPANT_MARGIN) - PARTICIPANT_MARGIN + 40
    );
    
    // Position zone
    bounds.zonePositions.set(zoneName, {
      x: currentX,
      y: bounds.height,
      width: zoneWidth,
      height: ZONE_HEIGHT,
    });
    
    // Position participants within zone
    let participantX = currentX + 20;
    const participantY = bounds.height + ZONE_HEIGHT + PARTICIPANT_MARGIN;
    
    for (const participant of zoneParticipants) {
      bounds.participantPositions.set(participant.name, {
        x: participantX,
        y: participantY,
        width: PARTICIPANT_WIDTH,
        height: PARTICIPANT_HEIGHT,
      });
      participantX += PARTICIPANT_WIDTH + PARTICIPANT_MARGIN;
    }
    
    currentX += zoneWidth + ZONE_MARGIN;
  }
  
  bounds.width = Math.max(800, currentX);
  bounds.height += ZONE_HEIGHT + PARTICIPANT_HEIGHT + PARTICIPANT_MARGIN * 2;
  
  return bounds;
}

/**
 * Draw zones (trust boundaries)
 */
function drawZones(svg: SVGGroup, zones: Map<string, Zone>, bounds: LayoutBounds): void {
  const zonesGroup = svg.append('g').attr('class', 'zones');
  
  for (const [zoneName, zone] of zones) {
    const pos = bounds.zonePositions.get(zoneName);
    if (!pos) continue;
    
    const zoneGroup = zonesGroup.append('g').attr('class', 'zone');
    
    // Zone rectangle
    zoneGroup
      .append('rect')
      .attr('x', pos.x)
      .attr('y', pos.y)
      .attr('width', pos.width)
      .attr('height', pos.height)
      .attr('fill', zone.color || getTrustColor(zone.trust))
      .attr('stroke', '#333')
      .attr('stroke-width', 2)
      .attr('rx', 8);
    
    // Zone label
    zoneGroup
      .append('text')
      .attr('x', pos.x + 10)
      .attr('y', pos.y + 20)
      .attr('class', 'zone-label')
      .style('font-weight', 'bold')
      .style('font-size', '14px')
      .text(zone.label);
    
    // Trust level
    zoneGroup
      .append('text')
      .attr('x', pos.x + 10)
      .attr('y', pos.y + 40)
      .attr('class', 'zone-trust')
      .style('font-size', '12px')
      .style('fill', '#666')
      .text(`Trust: ${zone.trust}`);
  }
}

/**
 * Draw participants (actors)
 */
function drawParticipants(svg: SVGGroup, participants: Map<string, Participant>, bounds: LayoutBounds): void {
  const participantsGroup = svg.append('g').attr('class', 'participants');
  
  for (const [participantName, participant] of participants) {
    const pos = bounds.participantPositions.get(participantName);
    if (!pos) continue;
    
    const participantGroup = participantsGroup.append('g').attr('class', 'participant');
    
    // Participant rectangle
    participantGroup
      .append('rect')
      .attr('x', pos.x)
      .attr('y', pos.y)
      .attr('width', pos.width)
      .attr('height', pos.height)
      .attr('fill', '#fff')
      .attr('stroke', '#333')
      .attr('stroke-width', 1)
      .attr('rx', 4);
    
    // Participant label
    participantGroup
      .append('text')
      .attr('x', pos.x + pos.width / 2)
      .attr('y', pos.y + pos.height / 2 + 5)
      .attr('class', 'participant-label')
      .attr('text-anchor', 'middle')
      .style('font-size', '12px')
      .text(participant.label || participant.name);
  }
}

/**
 * Get review icon configuration based on review result
 */
function getReviewIconConfig(reviewResult: ReviewResult): { symbol: string; color: string; bgColor: string } {
  switch (reviewResult) {
    case 'passed':
      return { symbol: '✓', color: 'white', bgColor: '#4CAF50' };
    case 'failed':
      return { symbol: '✗', color: 'white', bgColor: '#F44336' };
    case 'needsInfo':
      return { symbol: '?', color: 'white', bgColor: '#FF9800' };
    default:
      return { symbol: '?', color: 'white', bgColor: '#999' };
  }
}

/**
 * Draw messages between participants with automatic numbering and review status
 */
function drawMessages(svg: SVGGroup, messages: ThreatMessage[], bounds: LayoutBounds): void {
  const messagesGroup = svg.append('g').attr('class', 'messages');
  
  let currentY = bounds.height + MESSAGE_HEIGHT;
  let messageNumber = 1; // Autonumber counter (always enabled)
  
  for (const message of messages) {
    const fromPos = bounds.participantPositions.get(message.from);
    const toPos = bounds.participantPositions.get(message.to);
    
    if (!fromPos || !toPos) continue;
    
    const messageGroup = messagesGroup.append('g').attr('class', 'message');
    
    const fromX = fromPos.x + fromPos.width / 2;
    const toX = toPos.x + toPos.width / 2;
    const numberX = Math.min(fromX, toX) - 25; // Position number circle to the left
    const reviewX = Math.max(fromX, toX) + 25; // Position review icon to the right
    
    // Message number circle (autonumber feature)
    messageGroup
      .append('circle')
      .attr('cx', numberX)
      .attr('cy', currentY)
      .attr('r', 12)
      .attr('fill', '#4CAF50')
      .attr('stroke', '#388E3C')
      .attr('stroke-width', 2)
      .attr('class', 'message-number-circle');
    
    // Message number text
    messageGroup
      .append('text')
      .attr('x', numberX)
      .attr('y', currentY + 4)
      .attr('text-anchor', 'middle')
      .attr('class', 'message-number-text')
      .style('font-size', '11px')
      .style('font-weight', 'bold')
      .style('fill', 'white')
      .text(messageNumber.toString());
    
    // Review status icon (if present)
    if (message.reviewResult) {
      const iconConfig = getReviewIconConfig(message.reviewResult);
      
      // Review status circle
      const reviewCircle = messageGroup
        .append('circle')
        .attr('cx', reviewX)
        .attr('cy', currentY)
        .attr('r', 10)
        .attr('fill', iconConfig.bgColor)
        .attr('stroke', '#333')
        .attr('stroke-width', 1)
        .attr('class', 'review-status-circle')
        .style('cursor', 'help');
      
      // Review status symbol
      messageGroup
        .append('text')
        .attr('x', reviewX)
        .attr('y', currentY + 3)
        .attr('text-anchor', 'middle')
        .attr('class', 'review-status-text')
        .style('font-size', '12px')
        .style('font-weight', 'bold')
        .style('fill', iconConfig.color)
        .style('cursor', 'help')
        .text(iconConfig.symbol);
      
      // Add hover tooltip for review notes
      if (message.reviewNotes) {
        reviewCircle
          .append('title')
          .text(`Review: ${message.reviewResult} - ${message.reviewNotes}`);
      } else {
        reviewCircle
          .append('title')
          .text(`Review: ${message.reviewResult}`);
      }
    }
    
    // Message arrow
    messageGroup
      .append('line')
      .attr('x1', fromX)
      .attr('y1', currentY)
      .attr('x2', toX)
      .attr('y2', currentY)
      .attr('stroke', '#333')
      .attr('stroke-width', 2)
      .attr('marker-end', 'url(#arrowhead)');
    
    // Message label
    messageGroup
      .append('text')
      .attr('x', (fromX + toX) / 2)
      .attr('y', currentY - 5)
      .attr('class', 'message-label')
      .attr('text-anchor', 'middle')
      .style('font-size', '11px')
      .text(message.summary);
    
    currentY += MESSAGE_HEIGHT;
    messageNumber++; // Increment autonumber for next message
  }
  
  // Update bounds height to include messages
  bounds.height = currentY + ZONE_MARGIN;
}

/**
 * Draw notes over participants
 */
function drawNotes(svg: SVGGroup, notes: ThreatNote[], bounds: LayoutBounds): void {
  if (notes.length === 0) return;
  
  const notesGroup = svg.append('g').attr('class', 'notes');
  let noteY = bounds.height + NOTE_HEIGHT;
  
  for (const note of notes) {
    if (note.targets.length === 0) continue;
    
    const positions = note.targets
      .map(target => bounds.participantPositions.get(target))
      .filter(pos => pos !== undefined);
    
    if (positions.length === 0) continue;
    
    const minX = Math.min(...positions.map(pos => pos!.x));
    const maxX = Math.max(...positions.map(pos => pos!.x + pos!.width));
    const centerX = (minX + maxX) / 2;
    
    // Note background
    const noteWidth = Math.min(300, maxX - minX + 40);
    notesGroup
      .append('rect')
      .attr('x', centerX - noteWidth / 2)
      .attr('y', noteY - 15)
      .attr('width', noteWidth)
      .attr('height', 30)
      .attr('fill', '#ffffcc')
      .attr('stroke', '#cccc00')
      .attr('rx', 4);
    
    // Note text
    notesGroup
      .append('text')
      .attr('x', centerX)
      .attr('y', noteY)
      .attr('class', 'note-text')
      .attr('text-anchor', 'middle')
      .style('font-size', '10px')
      .text(note.text);
    
    noteY += NOTE_HEIGHT + 10;
  }
  
  bounds.height = Math.max(bounds.height, noteY);
}

/**
 * Get color based on trust level
 */
function getTrustColor(trust: string): string {
  const trustLower = trust.toLowerCase();
  if (trustLower.includes('high')) return '#c8e6c9';
  if (trustLower.includes('medium') || trustLower.includes('med')) return '#fff3e0'; 
  if (trustLower.includes('low')) return '#ffcdd2';
  return '#f5f5f5';
}

/**
 * Add arrow marker definition
 */
function addMarkers(svg: SVG): void {
  const defs = svg.append('defs');
  
  defs
    .append('marker')
    .attr('id', 'arrowhead')
    .attr('viewBox', '0 0 10 10')
    .attr('refX', 9)
    .attr('refY', 3)
    .attr('markerWidth', 6)
    .attr('markerHeight', 6)
    .attr('orient', 'auto')
    .append('path')
    .attr('d', 'M0,0 L0,6 L9,3 z')
    .attr('fill', '#333');
}

/**
 * Main draw function
 */
const draw: DrawDefinition = (text, id, version) => {
  log.debug('Rendering threat model sequence diagram\n' + text);

  const svg: SVG = selectSvgElement(id);
  const zones = db.getZones();
  const participants = db.getParticipants();
  const messages = db.getMessages();
  const notes = db.getNotes();
  const title = db.getTitle();

  // Calculate layout
  const bounds = calculateLayout(zones, participants);
  
  // Set SVG size
  configureSvgSize(svg, bounds.height, bounds.width, true);
  
  // Clear and setup
  svg.selectAll('*').remove();
  addMarkers(svg);
  
  const mainGroup = svg.append('g').attr('transform', 'translate(10, 10)');
  
  // Draw title
  if (title) {
    mainGroup
      .append('text')
      .attr('x', bounds.width / 2)
      .attr('y', 25)
      .attr('class', 'title')
      .attr('text-anchor', 'middle')
      .style('font-size', '16px')
      .style('font-weight', 'bold')
      .text(title);
  }
  
  // Draw all elements
  drawZones(mainGroup, zones, bounds);
  drawParticipants(mainGroup, participants, bounds);
  drawMessages(mainGroup, messages, bounds);
  drawNotes(mainGroup, notes, bounds);

  log.debug('Threat model sequence diagram rendered successfully');
};

export const renderer = { draw };