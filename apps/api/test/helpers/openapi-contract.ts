import { readFileSync } from 'fs';
import { resolve } from 'path';

/**
 * Contract-test support. The workspace has no YAML parser and ajv is only a transitive dependency
 * of fastify, so this file holds (1) a reader for the YAML subset openapi.yaml uses and (2) a
 * validator for the JSON-schema subset it uses (type, enum, const, required, properties,
 * additionalProperties:false, items, oneOf, min/max, minLength, maxLength, pattern, format, $ref).
 * Any other schema keyword throws, so a schema the validator cannot check never passes vacuously.
 * The contract itself is never copied: it is read from docs/features/autopilot-setup/contracts.
 */

type Json = any;

// ─── YAML subset reader ──────────────────────────────────────────────────────

interface Line {
  indent: number;
  text: string;
}

function stripComment(text: string): string {
  let quote: string | null = null;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quote) {
      if (c === '\\' && quote === '"') i++;
      else if (c === quote) quote = null;
    } else if (c === '"' || c === "'") {
      // a quote only opens a string at the start of a token
      if (i === 0 || /[\s\[{,:]/.test(text[i - 1])) quote = c;
    } else if (c === '#' && (i === 0 || /\s/.test(text[i - 1]))) {
      return text.slice(0, i).trimEnd();
    }
  }
  return text.trimEnd();
}

function scalar(raw: string): Json {
  const s = raw.trim();
  if (s.startsWith('"')) return JSON.parse(s);
  if (s.startsWith("'")) return s.slice(1, -1).replace(/''/g, "'");
  if (s === 'null' || s === '~' || s === '') return null;
  if (s === 'true') return true;
  if (s === 'false') return false;
  if (/^-?\d+(\.\d+)?$/.test(s)) return Number(s);
  return s;
}

/** Position of the `:` that ends a block-mapping key, or -1. */
function keyEnd(text: string): number {
  let quote: string | null = null;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quote) {
      if (c === '\\' && quote === '"') i++;
      else if (c === quote) quote = null;
    } else if (c === '"' || c === "'") {
      if (i === 0) quote = c;
    } else if (c === ':' && (i === text.length - 1 || text[i + 1] === ' ')) {
      return i;
    }
  }
  return -1;
}

function parseFlow(src: string): Json {
  let i = 0;
  const ws = () => {
    while (i < src.length && /\s/.test(src[i])) i++;
  };
  function value(): Json {
    ws();
    if (src[i] === '{') {
      i++;
      const obj: Record<string, Json> = {};
      ws();
      while (src[i] !== '}') {
        const k = token(':');
        i++; // ':'
        obj[String(scalar(k))] = value();
        ws();
        if (src[i] === ',') i++;
        ws();
      }
      i++;
      return obj;
    }
    if (src[i] === '[') {
      i++;
      const arr: Json[] = [];
      ws();
      while (src[i] !== ']') {
        arr.push(value());
        ws();
        if (src[i] === ',') i++;
        ws();
      }
      i++;
      return arr;
    }
    return scalar(token(',}]'));
  }
  function token(stops: string): string {
    ws();
    const start = i;
    if (src[i] === '"' || src[i] === "'") {
      const q = src[i++];
      while (src[i] !== q) i += src[i] === '\\' && q === '"' ? 2 : 1;
      i++;
      return src.slice(start, i);
    }
    while (i < src.length && !stops.includes(src[i])) i++;
    return src.slice(start, i).trim();
  }
  return value();
}

function parseValue(rest: string): Json {
  const r = rest.trim();
  return r.startsWith('{') || r.startsWith('[') ? parseFlow(r) : scalar(r);
}

export function parseYaml(source: string): Json {
  const raw = source.split('\n');
  let pos = 0;

  const isBlank = (l: string) => l.trim() === '' || l.trim().startsWith('#');
  const indentOf = (l: string) => l.length - l.trimStart().length;
  const skipBlank = () => {
    while (pos < raw.length && isBlank(raw[pos])) pos++;
  };
  const peek = (): Line | null => {
    skipBlank();
    if (pos >= raw.length) return null;
    return { indent: indentOf(raw[pos]), text: stripComment(raw[pos].trim()) };
  };

  function blockScalar(parentIndent: number): string {
    const out: string[] = [];
    let base = -1;
    while (pos < raw.length) {
      const l = raw[pos];
      if (l.trim() !== '' && indentOf(l) <= parentIndent) break;
      if (l.trim() !== '' && base < 0) base = indentOf(l);
      out.push(l.trim() === '' ? '' : l.slice(base));
      pos++;
    }
    return out.join('\n').trim();
  }

  function parseNode(indent: number): Json {
    const line = peek()!;
    return line.text.startsWith('- ') || line.text === '-' ? parseSeq(indent) : parseMap(indent);
  }

  function parseMap(indent: number): Json {
    const obj: Record<string, Json> = {};
    for (let line = peek(); line && line.indent === indent && !line.text.startsWith('- '); line = peek()) {
      pos++;
      const colon = keyEnd(line.text);
      if (colon < 0) throw new Error(`YAML: expected "key:" at line ${pos}: ${line.text}`);
      const key = String(scalar(line.text.slice(0, colon)));
      obj[key] = entryValue(line.text.slice(colon + 1).trim(), indent);
    }
    return obj;
  }

  function entryValue(rest: string, indent: number): Json {
    if (rest === '|' || rest === '>' || rest === '|-' || rest === '>-') return blockScalar(indent);
    if (rest !== '') return parseValue(rest);
    const next = peek();
    // a block sequence may sit at the same indent as its key
    if (next && (next.indent > indent || (next.indent === indent && next.text.startsWith('- ')))) {
      return parseNode(next.indent);
    }
    return null;
  }

  function parseSeq(indent: number): Json {
    const arr: Json[] = [];
    for (let line = peek(); line && line.indent === indent && line.text.startsWith('- '); line = peek()) {
      const rest = line.text.slice(2).trim();
      const colon = rest.startsWith('{') || rest.startsWith('[') ? -1 : keyEnd(rest);
      if (colon >= 0) {
        // "- key: value" opens a mapping whose keys align after the dash
        raw[pos] = ' '.repeat(indent + 2) + rest;
        arr.push(parseMap(indent + 2));
      } else {
        pos++;
        arr.push(parseValue(rest));
      }
    }
    return arr;
  }

  const first = peek();
  return first ? parseNode(first.indent) : null;
}

// ─── Schema validation ───────────────────────────────────────────────────────

export class OpenApiContract {
  readonly doc: Json;

  constructor(path = resolve(__dirname, '../../../../docs/features/autopilot-setup/contracts/openapi.yaml')) {
    this.doc = parseYaml(readFileSync(path, 'utf8'));
  }

  resolveRef(ref: string): Json {
    if (!ref.startsWith('#/')) throw new Error(`Only local $ref is supported: ${ref}`);
    return ref
      .slice(2)
      .split('/')
      .reduce((node: Json, part) => {
        if (node === undefined || node === null) throw new Error(`Unresolvable $ref ${ref}`);
        return node[part.replace(/~1/g, '/').replace(/~0/g, '~')];
      }, this.doc);
  }

  /** The documented response object for `method path → status`, with a `$ref` response resolved. */
  response(path: string, method: string, status: number): Json {
    const op = this.doc.paths?.[path]?.[method.toLowerCase()];
    if (!op) throw new Error(`openapi.yaml has no ${method} ${path}`);
    let res = op.responses?.[String(status)];
    if (!res) throw new Error(`openapi.yaml documents no ${status} for ${method} ${path}`);
    if (res.$ref) res = this.resolveRef(res.$ref);
    return res;
  }

  responseSchema(path: string, method: string, status: number): Json {
    const schema = this.response(path, method, status).content?.['application/json']?.schema;
    if (!schema) throw new Error(`No JSON schema for ${status} ${method} ${path}`);
    return schema;
  }

  schema(name: string): Json {
    return this.resolveRef(`#/components/schemas/${name}`);
  }

  /** Validates a real response (status, JSON body and documented headers) against openapi.yaml. */
  validateResponse(
    path: string,
    method: string,
    res: { statusCode: number; json(): unknown; headers: Record<string, unknown> },
  ): string[] {
    const documented = this.response(path, method, res.statusCode);
    const errors = this.validate(this.responseSchema(path, method, res.statusCode), res.json());
    for (const [name, header] of Object.entries<Json>(documented.headers ?? {})) {
      const value = res.headers[name.toLowerCase()];
      if (value === undefined) {
        errors.push(`header ${name}: missing`);
        continue;
      }
      const typed = header.schema?.type === 'integer' ? Number(value) : value;
      errors.push(...this.validate(header.schema, typed, `header ${name}`));
    }
    return errors;
  }

  validate(schema: Json, value: unknown, at = '$'): string[] {
    const errors: string[] = [];
    this.check(schema, value, at, errors);
    return errors;
  }

  private check(schema: Json, value: any, at: string, errors: string[]): void {
    for (const key of Object.keys(schema)) {
      if (!SUPPORTED_KEYWORDS.has(key)) throw new Error(`${at}: unsupported schema keyword "${key}" — teach OpenApiContract to check it`);
    }
    if (schema.$ref) this.check(this.resolveRef(schema.$ref), value, at, errors);

    if (schema.oneOf) {
      const matching = schema.oneOf.filter((s: Json) => this.validate(s, value, at).length === 0).length;
      if (matching !== 1) errors.push(`${at}: matches ${matching} of ${schema.oneOf.length} oneOf branches (need exactly 1)`);
    }

    if ('const' in schema && value !== schema.const) {
      errors.push(`${at}: expected const ${JSON.stringify(schema.const)}, got ${JSON.stringify(value)}`);
    }
    if (schema.enum && !schema.enum.some((e: unknown) => e === value)) {
      errors.push(`${at}: ${JSON.stringify(value)} is not one of ${JSON.stringify(schema.enum)}`);
    }

    if (schema.type !== undefined) {
      const types: string[] = Array.isArray(schema.type) ? schema.type : [schema.type];
      if (!types.some((t) => typeMatches(t, value))) {
        errors.push(`${at}: expected ${types.join('|')}, got ${describe(value)}`);
        return;
      }
    }

    if (typeof value === 'string') {
      if (schema.minLength !== undefined && value.length < schema.minLength) errors.push(`${at}: shorter than ${schema.minLength}`);
      if (schema.maxLength !== undefined && value.length > schema.maxLength) errors.push(`${at}: longer than ${schema.maxLength}`);
      if (schema.pattern && !new RegExp(schema.pattern).test(value)) errors.push(`${at}: ${JSON.stringify(value)} does not match ${schema.pattern}`);
      if (schema.format === 'date-time' && !(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/.test(value) && !isNaN(Date.parse(value)))) {
        errors.push(`${at}: ${JSON.stringify(value)} is not a date-time`);
      }
      if (schema.format === 'uri') {
        try {
          new URL(value);
        } catch {
          errors.push(`${at}: ${JSON.stringify(value)} is not a uri`);
        }
      }
    }

    if (typeof value === 'number') {
      if (schema.minimum !== undefined && value < schema.minimum) errors.push(`${at}: ${value} is below ${schema.minimum}`);
      if (schema.maximum !== undefined && value > schema.maximum) errors.push(`${at}: ${value} is above ${schema.maximum}`);
    }

    if (Array.isArray(value) && schema.items) {
      value.forEach((item, i) => this.check(schema.items, item, `${at}[${i}]`, errors));
    }

    if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
      for (const key of schema.required ?? []) {
        if (!(key in value)) errors.push(`${at}: missing required property "${key}"`);
      }
      const props = schema.properties ?? {};
      for (const [key, v] of Object.entries(value)) {
        if (key in props) this.check(props[key], v, `${at}.${key}`, errors);
        else if (schema.additionalProperties === false) errors.push(`${at}: unexpected property "${key}"`);
      }
    }
  }
}

/** Every keyword check() enforces, plus the annotations it may ignore; anything else throws. */
const SUPPORTED_KEYWORDS = new Set([
  '$ref', 'oneOf', 'const', 'enum', 'type', 'minLength', 'maxLength', 'pattern', 'format',
  'minimum', 'maximum', 'items', 'required', 'properties', 'additionalProperties',
  'description', 'example',
]);

function typeMatches(type: string, value: unknown): boolean {
  switch (type) {
    case 'null':
      return value === null;
    case 'array':
      return Array.isArray(value);
    case 'object':
      return value !== null && typeof value === 'object' && !Array.isArray(value);
    case 'integer':
      return Number.isInteger(value);
    case 'number':
      return typeof value === 'number';
    default:
      return typeof value === type;
  }
}

function describe(value: unknown): string {
  return value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value;
}
