import type { DiagramDefinition } from '../../diagram-api/types.js';
import { parser } from './threatModelSequenceParser.js';
import { db } from './threatModelSequenceDb.js';
import { renderer } from './threatModelSequenceRenderer.js';

export const diagram: DiagramDefinition = {
  parser,
  db,
  renderer,
};