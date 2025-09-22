import type {
  DiagramDetector,
  DiagramLoader,
  ExternalDiagramDefinition,
} from '../../diagram-api/types.js';

const id = 'threatModelSequenceDiagram';

const detector: DiagramDetector = (txt) => {
  return /^\s*threatModelSequenceDiagram/.test(txt);
};

const loader: DiagramLoader = async () => {
  const { diagram } = await import('./threatModelSequenceDiagram.js');
  return { id, diagram };
};

export const threatModelSequenceDiagram: ExternalDiagramDefinition = {
  id,
  detector,
  loader,
};