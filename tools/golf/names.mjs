// Names the game's files use but never declare or import, imports of files that are missing, and imports the other file does
// not export. A merge can drop an import line without a conflict; the browser finds out only when that line runs.
// node tools/golf/names.mjs [folder]
import { createRequire } from 'node:module';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const acorn = createRequire(import.meta.url)('./vendor/acorn.cjs');
const JS = fileURLToPath(new URL('../../public/golf/js/', import.meta.url));

// What a browser has besides JavaScript itself. A name that node has and browsers lack is not known.
const NODE_ONLY = new Set(['Buffer', 'global', 'setImmediate', 'clearImmediate', 'require', 'module', 'exports']);
const KNOWN = new Set([...Object.getOwnPropertyNames(globalThis).filter(name => !NODE_ONLY.has(name)), ...`
  AudioContext Audio AudioWorkletNode CSS CustomEvent DOMMatrix DOMParser DOMPoint DOMRect Element FileReader FontFace GPUBufferUsage
  GPUMapMode GPUShaderStage GPUTextureUsage HTMLAnchorElement HTMLButtonElement HTMLCanvasElement HTMLElement HTMLImageElement
  HTMLInputElement HTMLSelectElement HTMLTextAreaElement HTMLVideoElement Image ImageBitmap ImageData InputEvent
  IntersectionObserver KeyboardEvent MediaMetadata MouseEvent MutationObserver Node Notification OfflineAudioContext
  OffscreenCanvas Option PannerNode Path2D PerformanceObserver PointerEvent RTCPeerConnection ResizeObserver SharedWorker
  SpeechSynthesisUtterance TouchEvent WebGL2RenderingContext WebGLRenderingContext WheelEvent Worker XMLHttpRequest
  addEventListener alert arguments blur caches cancelAnimationFrame cancelIdleCallback close confirm createImageBitmap
  crossOriginIsolated devicePixelRatio dispatchEvent document focus getComputedStyle history importScripts indexedDB
  innerHeight innerWidth isSecureContext localStorage location matchMedia navigator onmessage open origin parent postMessage
  process prompt removeEventListener requestAnimationFrame requestIdleCallback scheduler screen scrollTo self sessionStorage
  speechSynthesis top undefined visualViewport webkitAudioContext window`.trim().split(/\s+/)]);

/** Calls `use` with every name a declaration's pattern binds. */
function bound(pattern, use) {
  if (!pattern) return;
  if (pattern.type === 'Identifier') use(pattern.name);
  else if (pattern.type === 'ObjectPattern') for (const p of pattern.properties) bound(p.value ?? p.argument, use);
  else if (pattern.type === 'ArrayPattern') for (const p of pattern.elements) bound(p, use);
  else if (pattern.type === 'AssignmentPattern') bound(pattern.left, use);
  else if (pattern.type === 'RestElement') bound(pattern.argument, use);
}
const isNode = value => value && typeof value.type === 'string';
function* children(node) {
  for (const key in node) {
    if (key === 'loc') continue;
    for (const child of Array.isArray(node[key]) ? node[key] : [node[key]]) if (isNode(child)) yield child;
  }
}

/** One line for each file with a fault, and how many files were read. */
export function checkNames(root = JS) {
  const files = [], faults = [], modules = new Map();
  (function walk(dir) {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.isDirectory()) walk(join(dir, entry.name));
      else if (/\.m?js$/.test(entry.name)) files.push(join(dir, entry.name));
    }
  })(resolve(root));

  function parse(file) {
    if (modules.has(file)) return modules.get(file);
    let ast;
    try { ast = acorn.parse(readFileSync(file, 'utf8'), { ecmaVersion: 'latest', sourceType: 'module', locations: true }); }
    catch (error) { faults.push(`${relative(root, file)}: ${error.message}`); modules.set(file, null); return null; }
    const own = new Set(), stars = [];
    for (const n of ast.body) {
      if (n.type === 'ExportDefaultDeclaration') own.add('default');
      else if (n.type === 'ExportAllDeclaration') { if (n.exported) own.add(n.exported.name); else stars.push(n.source.value); }
      else if (n.type === 'ExportNamedDeclaration') {
        for (const s of n.specifiers) own.add(s.exported.name);
        if (n.declaration?.id) own.add(n.declaration.id.name);
        for (const d of n.declaration?.declarations ?? []) bound(d.id, name => own.add(name));
      }
    }
    const module = { ast, own, stars };
    modules.set(file, module);
    return module;
  }
  const target = (file, source) => resolve(dirname(file), source.split('?')[0]);
  /** Every name a file exports, or null when a part of it cannot be read here. */
  function exportsOf(file, seen = new Set()) {
    if (seen.has(file)) return new Set();
    seen.add(file);
    const module = parse(file);
    if (!module) return null;
    const all = new Set(module.own);
    for (const source of module.stars) {
      const next = target(file, source);
      const more = source.startsWith('.') && existsSync(next) ? exportsOf(next, seen) : null;
      if (!more) return null;
      for (const name of more) all.add(name);
    }
    return all;
  }

  for (const file of files) {
    const module = parse(file);
    if (!module) continue;
    const scopes = [], bad = new Set();
    /** Opens a scope with what `list` declares; `whole` for a function or a file, which also hold the `var`s of inner blocks. */
    function open(list, whole, names = []) {
      const scope = new Set(names), add = name => scope.add(name);
      const hoist = (n, inner) => {
        if (!n) return;
        if (n.type === 'ExportNamedDeclaration' || n.type === 'ExportDefaultDeclaration') return hoist(n.declaration, inner);
        if (n.type === 'ImportDeclaration') { for (const s of n.specifiers) add(s.local.name); return; }
        if (n.type === 'VariableDeclaration' && (!inner || n.kind === 'var' && whole)) for (const d of n.declarations) bound(d.id, add);
        if (/^(Function|Class)Declaration$/.test(n.type) && !inner && n.id) add(n.id.name);
        if (/Function|^Class/.test(n.type)) return;
        if (whole) for (const child of children(n)) hoist(child, true);
      };
      for (const n of list) hoist(n, false);
      scopes.push(scope);
    }
    /** The parts of a pattern that are read: defaults and computed keys. */
    function pattern(p) {
      if (!p) return;
      if (p.type === 'AssignmentPattern') { pattern(p.left); visit(p.right); }
      else if (p.type === 'ObjectPattern') for (const q of p.properties) { if (q.computed) visit(q.key); pattern(q.value ?? q.argument); }
      else if (p.type === 'ArrayPattern') p.elements.forEach(pattern);
      else if (p.type === 'RestElement') pattern(p.argument);
      else visit(p);
    }
    function visit(n) {
      if (!n) return;
      switch (n.type) {
        case 'Identifier':
          if (!KNOWN.has(n.name) && !scopes.some(scope => scope.has(n.name))) bad.add(`${n.name} (line ${n.loc.start.line})`);
          return;
        case 'Program': case 'BlockStatement': case 'StaticBlock':
          open(n.body, n.type !== 'BlockStatement'); n.body.forEach(visit); scopes.pop(); return;
        case 'FunctionDeclaration': case 'FunctionExpression': case 'ArrowFunctionExpression': {
          const block = n.body.type === 'BlockStatement', names = ['arguments'];
          for (const p of n.params) bound(p, name => names.push(name));
          if (n.id) names.push(n.id.name);
          open(block ? n.body.body : [], true, names);
          n.params.forEach(pattern);
          if (block) n.body.body.forEach(visit); else visit(n.body);
          scopes.pop(); return;
        }
        case 'ClassDeclaration': case 'ClassExpression':
          scopes.push(new Set(n.id ? [n.id.name] : [])); visit(n.superClass);
          for (const member of n.body.body) {
            if (member.type === 'StaticBlock') { visit(member); continue; }
            if (member.computed) visit(member.key);
            visit(member.value);
          }
          scopes.pop(); return;
        case 'ForStatement': case 'ForInStatement': case 'ForOfStatement':
          open([n.init ?? n.left].filter(Boolean), false);
          for (const key of ['init', 'left', 'test', 'update', 'right', 'body']) visit(n[key]);
          scopes.pop(); return;
        case 'SwitchStatement':
          visit(n.discriminant); open(n.cases.flatMap(c => c.consequent), false);
          for (const c of n.cases) { visit(c.test); c.consequent.forEach(visit); }
          scopes.pop(); return;
        case 'CatchClause': {
          const names = [];
          bound(n.param, name => names.push(name));
          scopes.push(new Set(names)); pattern(n.param); visit(n.body); scopes.pop(); return;
        }
        case 'MemberExpression': visit(n.object); if (n.computed) visit(n.property); return;
        case 'Property': if (n.computed) visit(n.key); visit(n.value); return;
        case 'VariableDeclarator': pattern(n.id); visit(n.init); return;
        case 'AssignmentExpression': if (/Pattern/.test(n.left.type)) pattern(n.left); else visit(n.left); visit(n.right); return;
        case 'LabeledStatement': visit(n.body); return;
        case 'BreakStatement': case 'ContinueStatement': case 'MetaProperty': case 'ExportAllDeclaration': return;
        case 'UnaryExpression': if (n.operator !== 'typeof' || n.argument.type !== 'Identifier') visit(n.argument); return;
        case 'ExportNamedDeclaration':
          if (n.source) { imported(n.source.value, n.specifiers.map(s => s.local.name)); return; }
          visit(n.declaration); for (const s of n.specifiers) visit(s.local); return;
        case 'ImportDeclaration':
          imported(n.source.value, n.specifiers.filter(s => s.type !== 'ImportNamespaceSpecifier').map(s => s.imported?.name ?? 'default')); return;
        default: for (const child of children(n)) visit(child);
      }
    }
    function imported(source, names) {
      if (!source.startsWith('.')) return;
      const from = target(file, source);
      if (!existsSync(from)) { bad.add(`missing file ${source}`); return; }
      const has = exportsOf(from);
      if (has) for (const name of names) if (!has.has(name)) bad.add(`${name} is not exported by ${source}`);
    }
    visit(module.ast);
    if (bad.size) faults.push(`${relative(root, file)}: ${[...bad].join(', ')}`);
  }
  return { faults, files: files.length };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { faults, files } = checkNames(process.argv[2]);
  console.log(faults.length ? faults.join('\n') : 'every name is declared', `\n${files} files`);
  process.exitCode = faults.length ? 1 : 0;
}
