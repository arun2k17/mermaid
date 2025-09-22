grammar ThreatModelSequence
import "../common/common";

// Entry point - using 'threatModelSequenceDiagram' to match our detector
entry ThreatModelSequence:
    NEWLINE*
    'threatModelSequenceDiagram'
    NEWLINE*
    title=Title
    zones+=Zone zones+=Zone*
    participants+=Participant participants+=Participant (participants+=Participant)*
    messages+=Message+
    notes+=Note*
;

// ---------- Sections ----------

Title:
    'title' value=STRING
    EOL
;

// Zone with label + trust required; color optional
Zone:
    'zone' name=ID
    'label' label=STRING
    ('color' color=Color)?
    'trust' trust=STRING
    EOL
;

// Participant must reference a declared Zone
Participant:
    'participant' name=ID
    ('as' label=STRING)?
    '@' zone=[Zone:ID]
    EOL
;

// Message with optional annotation block
Message:
    from=[Participant:ID] '->' to=[Participant:ID] summary=STRING
    (annotation=AnnotationBlock)?
    EOL
;

// Note support
Note:
    'note' 'over' targets+=[Participant:ID] (',' targets+=[Participant:ID])* text=STRING
    EOL
;

// ---------- Annotation Block ----------

AnnotationBlock:
    '{'
    NEWLINE*
    ( (auth1=Auth ';' NEWLINE* args1=Args) | (args2=Args ';' NEWLINE* auth2=Auth) )
    ( ';' NEWLINE* items+=ExtraAnnotationItem )*
    ( ';' )?
    NEWLINE*
    '}'
;

// Extra annotation items
ExtraAnnotationItem:
      Tls
    | Assets  
    | Risk
    | Mitigations
    | Stride
    | Tests
    | ReviewResult
    | ReviewNotes
;

// Individual annotation entries
Auth:
    'auth' ':' value=Value
;

Args:
    'args' ':' '(' (args+=Arg (',' args+=Arg)*)? ')'
;

Tls:
    'tls' ':' value=Value
;

Assets:
    'assets' ':' assets=LabelList
;

Risk:
    'risk' ':' risk=RiskLevel
;

Mitigations:
    'mitigations' ':' mitigations=LabelList
;

Stride:
    'stride' ':' tags=StrideTags
;

Tests:
    'tests' ':' text=STRING
;

ReviewResult:
    'reviewResult' ':' result=ReviewResultType
;

ReviewNotes:
    'reviewNotes' ':' notes=STRING
;

Arg:
    name=ID ':' type=ID
;

LabelList:
    labels+=ID (',' labels+=ID)*
;

RiskLevel:
      'Low'
    | 'Med' 
    | 'High'
;

ReviewResultType:
      'passed'
    | 'failed'
    | 'needsInfo'
;

StrideTags:
    tags+=StrideTag (',' tags+=StrideTag)*
;

StrideTag:
      'S' | 'T' | 'R' | 'I' | 'D' | 'E'
;

// ---------- Values & Terminals ----------

Value:
      STRING
    | ID
    | Color
    | NUMBER
;

Color:
    COLOR_HEX
;

terminal COLOR_HEX: /#[0-9A-Fa-f]{6}/;
terminal NUMBER returns number: /[0-9]+(\.[0-9]+)?/;