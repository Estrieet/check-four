/**
 * NEXUS Compiler v1.0 — Neural EXtensible Unified Scripting Language
 *
 * Compiles .nxs source to executable JavaScript.
 * Runs entirely in the browser — no build step needed.
 *
 * Pipeline:
 *   Tokeniser → Parser → AST → Optimizer → JS CodeGen
 *
 * Supported constructs:
 *   @module, @state, @reactive, signal, on intent(), pipeline,
 *   subsystem, sense emotion, recall, remember, when, speak, fetch
 */
'use strict';

const NEXUSCompiler = (() => {

  /* ════════════════════════════════════════════════════════════════
     TOKENISER
  ════════════════════════════════════════════════════════════════ */
  const TOKEN_TYPES = {
    // Keywords
    MODULE:'MODULE', STATE:'STATE', REACTIVE:'REACTIVE', SIGNAL:'SIGNAL',
    ON:'ON', INTENT:'INTENT', PIPELINE:'PIPELINE', SUBSYSTEM:'SUBSYSTEM',
    SENSE:'SENSE', EMOTION:'EMOTION', RECALL:'RECALL', REMEMBER:'REMEMBER',
    FORGET:'FORGET', WHEN:'WHEN', SPEAK:'SPEAK', FETCH:'FETCH',
    NOTIFY:'NOTIFY', OPEN:'OPEN', ALERT:'ALERT', UPDATE:'UPDATE',
    WITH:'WITH', FROM:'FROM', AS:'AS', FOR:'FOR', EVERY:'EVERY',
    IF:'IF', THEN:'THEN', ELSE:'ELSE', AND:'AND', OR:'OR', NOT:'NOT',
    EXTENDS:'EXTENDS', CHANGES:'CHANGES', RETURNS:'RETURNS',
    INPUT:'INPUT', OUTPUT:'OUTPUT', STEP:'STEP', THRESHOLD:'THRESHOLD',
    POLL:'POLL', OLDER_THAN:'OLDER_THAN', LAST:'LAST', WHERE:'WHERE',
    // Literals
    STRING:'STRING', NUMBER:'NUMBER', BOOL:'BOOL', IDENT:'IDENT',
    // Operators
    ARROW:'->', DECARROW:'=>', EQ:'==', NEQ:'!=', GT:'>', LT:'<',
    GTE:'>=', LTE:'<=', ASSIGN:'=', PLUS:'+', MINUS:'-', STAR:'*', SLASH:'/',
    DOT:'.', COMMA:',', COLON:':', SEMI:';', BANG:'!',
    LBRACE:'{', RBRACE:'}', LPAREN:'(', RPAREN:')', LBRACK:'[', RBRACK:']',
    AT:'@', HASH:'#',
    // Meta
    NEWLINE:'NEWLINE', EOF:'EOF', UNKNOWN:'UNKNOWN',
  };

  class Token {
    constructor(type, value, line, col) {
      this.type = type; this.value = value;
      this.line = line; this.col   = col;
    }
    toString() { return `Token(${this.type}, ${JSON.stringify(this.value)}, L${this.line})`; }
  }

  class Tokeniser {
    constructor(src) {
      this.src   = src;
      this.pos   = 0;
      this.line  = 1;
      this.col   = 1;
      this.tokens = [];
    }

    peek(n = 0) { return this.src[this.pos + n] || ''; }
    consume()   { const ch = this.src[this.pos++]; if (ch === '\n') { this.line++; this.col = 1; } else this.col++; return ch; }

    skipWhitespaceAndComments() {
      while (this.pos < this.src.length) {
        if (/[ \t\r]/.test(this.peek()))         { this.consume(); continue; }
        if (this.peek() === '#')                  { while (this.pos < this.src.length && this.peek() !== '\n') this.consume(); continue; }
        if (this.peek() === '/' && this.peek(1) === '/') { while (this.pos < this.src.length && this.peek() !== '\n') this.consume(); continue; }
        if (this.peek() === '/' && this.peek(1) === '*') { this.consume(); this.consume(); while (this.pos < this.src.length && !(this.peek() === '*' && this.peek(1) === '/')) this.consume(); this.consume(); this.consume(); continue; }
        break;
      }
    }

    readString(quote) {
      this.consume(); // opening quote
      let s = '';
      while (this.pos < this.src.length && this.peek() !== quote) {
        if (this.peek() === '\\') { this.consume(); s += this.consume(); } else s += this.consume();
      }
      this.consume(); // closing quote
      return s;
    }

    readNumber() {
      let n = '';
      while (/[\d.]/.test(this.peek())) n += this.consume();
      return Number(n);
    }

    readIdent() {
      let id = '';
      while (/[\w_]/.test(this.peek())) id += this.consume();
      return id;
    }

    tokenise() {
      const KW = new Map([
        ['module','MODULE'],['state','STATE'],['reactive','REACTIVE'],
        ['signal','SIGNAL'],['on','ON'],['intent','INTENT'],
        ['pipeline','PIPELINE'],['subsystem','SUBSYSTEM'],
        ['sense','SENSE'],['emotion','EMOTION'],['recall','RECALL'],
        ['remember','REMEMBER'],['forget','FORGET'],['when','WHEN'],
        ['speak','SPEAK'],['fetch','FETCH'],['notify','NOTIFY'],
        ['open','OPEN'],['alert','ALERT'],['update','UPDATE'],
        ['with','WITH'],['from','FROM'],['as','AS'],['for','FOR'],
        ['every','EVERY'],['if','IF'],['then','THEN'],['else','ELSE'],
        ['and','AND'],['or','OR'],['not','NOT'],['extends','EXTENDS'],
        ['changes','CHANGES'],['returns','RETURNS'],['input','INPUT'],
        ['output','OUTPUT'],['step','STEP'],['threshold','THRESHOLD'],
        ['poll','POLL'],['older_than','OLDER_THAN'],['last','LAST'],
        ['where','WHERE'],['true','BOOL'],['false','BOOL'],
      ]);

      while (this.pos < this.src.length) {
        this.skipWhitespaceAndComments();
        if (this.pos >= this.src.length) break;
        const line = this.line, col = this.col;
        const ch = this.peek();

        if (ch === '\n') { this.consume(); this.tokens.push(new Token('NEWLINE', '\n', line, col)); continue; }
        if (ch === '"' || ch === "'") { this.tokens.push(new Token('STRING', this.readString(ch), line, col)); continue; }
        if (/\d/.test(ch)) { this.tokens.push(new Token('NUMBER', this.readNumber(), line, col)); continue; }
        if (/[a-zA-Z_]/.test(ch)) {
          const id = this.readIdent();
          const kw = KW.get(id.toLowerCase());
          this.tokens.push(new Token(kw || 'IDENT', id, line, col));
          continue;
        }
        if (ch === '@') { this.consume(); const id = this.readIdent(); const kw = KW.get(id.toLowerCase()); this.tokens.push(new Token(kw || 'IDENT', '@' + id, line, col)); continue; }

        // Two-char operators
        const two = ch + this.peek(1);
        if (two === '->'){ this.consume(); this.consume(); this.tokens.push(new Token('ARROW', '->', line, col)); continue; }
        if (two === '=>'){ this.consume(); this.consume(); this.tokens.push(new Token('DECARROW', '=>', line, col)); continue; }
        if (two === '=='){ this.consume(); this.consume(); this.tokens.push(new Token('EQ', '==', line, col)); continue; }
        if (two === '!='){ this.consume(); this.consume(); this.tokens.push(new Token('NEQ', '!=', line, col)); continue; }
        if (two === '>='){ this.consume(); this.consume(); this.tokens.push(new Token('GTE', '>=', line, col)); continue; }
        if (two === '<='){ this.consume(); this.consume(); this.tokens.push(new Token('LTE', '<=', line, col)); continue; }

        // Single-char
        const single = {'{':'LBRACE','}':'RBRACE','(':'LPAREN',')':'RPAREN',
          '[':'LBRACK',']':'RBRACK','.':'DOT',',':'COMMA',':':'COLON',
          ';':'SEMI','=':'ASSIGN','>':'GT','<':'LT','+':'PLUS',
          '-':'MINUS','*':'STAR','/':'SLASH','!':'BANG','#':'HASH'};
        if (single[ch]) { this.consume(); this.tokens.push(new Token(single[ch], ch, line, col)); continue; }

        this.consume(); // skip unknown
      }
      this.tokens.push(new Token('EOF', null, this.line, this.col));
      return this.tokens;
    }
  }

  /* ════════════════════════════════════════════════════════════════
     PARSER → AST
  ════════════════════════════════════════════════════════════════ */
  class Parser {
    constructor(tokens) {
      this.tokens = tokens.filter(t => t.type !== 'NEWLINE');
      this.pos    = 0;
    }

    peek(n = 0) { return this.tokens[this.pos + n] || { type:'EOF', value:null }; }
    consume()   { return this.tokens[this.pos++] || { type:'EOF', value:null }; }

    expect(type) {
      const t = this.consume();
      if (t.type !== type) throw new Error(`NEXUS Parse Error L${t.line}: expected ${type}, got ${t.type} (${t.value})`);
      return t;
    }

    match(...types) {
      if (types.includes(this.peek().type)) { this.consume(); return true; }
      return false;
    }

    parseProgram() {
      const body = [];
      while (this.peek().type !== 'EOF') {
        const stmt = this.parseStatement();
        if (stmt) body.push(stmt);
      }
      return { type:'Program', body };
    }

    parseStatement() {
      const t = this.peek();
      if (t.type === 'IDENT' && t.value === '@module')   return this.parseModule();
      if (t.type === 'SIGNAL')                            return this.parseSignal();
      if (t.type === 'ON')                                return this.parseOnIntent();
      if (t.type === 'PIPELINE')                          return this.parsePipeline();
      if (t.type === 'SUBSYSTEM')                         return this.parseSubsystem();
      if (t.type === 'SENSE')                             return this.parseSense();
      if (t.type === 'RECALL')                            return this.parseRecall();
      if (t.type === 'REMEMBER')                          return this.parseRemember();
      if (t.type === 'SPEAK')                             return this.parseSpeak();
      if (t.type === 'WHEN')                              return this.parseWhen();
      this.consume(); // skip unknown
      return null;
    }

    parseModule() {
      this.consume(); // @module
      const name     = this.expect('IDENT').value;
      let   parent   = null;
      if (this.match('EXTENDS')) parent = this.expect('IDENT').value;
      this.expect('LBRACE');
      const members  = [];
      while (this.peek().type !== 'RBRACE' && this.peek().type !== 'EOF') {
        const m = this.parseModuleMember();
        if (m) members.push(m);
      }
      this.expect('RBRACE');
      return { type:'Module', name, parent, members };
    }

    parseModuleMember() {
      const t = this.peek();
      if (t.type === 'IDENT' && t.value === '@state')    return this.parseStateDecl();
      if (t.type === 'IDENT' && t.value === '@reactive') return this.parseReactiveDecl();
      if (t.type === 'IDENT' && t.value === '@poll')     return this.parsePollDecl();
      if (t.type === 'IDENT' && t.value === '@threshold')return this.parseThresholdDecl();
      this.consume(); return null;
    }

    parseStateDecl() {
      this.consume(); // @state
      const name     = this.expect('IDENT').value;
      this.expect('COLON');
      const typeStr  = this.expect('IDENT').value;
      let   defValue = null;
      if (this.match('ASSIGN')) defValue = this.parseLiteral();
      return { type:'StateDecl', name, typeStr, defValue };
    }

    parseReactiveDecl() {
      this.consume(); // @reactive
      const name    = this.expect('IDENT').value;
      this.expect('COLON');
      const typeStr = this.expect('IDENT').value;
      let   generic = null;
      if (this.peek().type === 'LT') { this.consume(); generic = this.expect('IDENT').value; this.expect('GT'); }
      return { type:'ReactiveDecl', name, typeStr, generic };
    }

    parsePollDecl() {
      this.consume(); // @poll
      this.match('EVERY');
      const interval = this.expect('NUMBER').value;
      const unit     = this.expect('IDENT').value;
      return { type:'PollDecl', interval, unit };
    }

    parseThresholdDecl() {
      this.consume(); // @threshold
      const metric = this.expect('IDENT').value;
      const op     = this.consume().value;
      const value  = this.expect('NUMBER').value;
      this.expect('ARROW');
      const action = this.parseAction();
      return { type:'ThresholdDecl', metric, op, value, action };
    }

    parseSignal() {
      this.consume(); // signal
      const left  = this.parseIdent();
      const op    = this.consume().value; // changes | == | != | > | < | >= | <=
      const right = this.parseLiteral();
      this.expect('ARROW');
      const action = this.parseAction();
      return { type:'Signal', left, op, right, action };
    }

    parseOnIntent() {
      this.consume(); // on
      this.match('INTENT');
      this.expect('LPAREN');
      const intentName = this.expect('STRING').value;
      this.expect('RPAREN');
      let   withSlot   = null;
      if (this.match('WITH')) withSlot = this.expect('IDENT').value;
      this.expect('LBRACE');
      const body = [];
      while (this.peek().type !== 'RBRACE' && this.peek().type !== 'EOF') {
        body.push(this.parseAction());
      }
      this.expect('RBRACE');
      return { type:'OnIntent', intentName, withSlot, body };
    }

    parsePipeline() {
      this.consume(); // pipeline
      const name  = this.expect('IDENT').value;
      this.expect('LBRACE');
      const steps = [];
      let   input = null, output = null;
      while (this.peek().type !== 'RBRACE' && this.peek().type !== 'EOF') {
        const t = this.peek();
        if (t.type === 'INPUT')  { this.consume(); this.expect('COLON'); input  = this.parseLiteral(); }
        else if (t.type === 'OUTPUT') { this.consume(); this.expect('COLON'); output = this.parseLiteral(); }
        else if (t.type === 'STEP')  { this.consume(); const sname = this.expect('IDENT').value; this.expect('ARROW'); const starget = this.expect('IDENT').value; steps.push({ name:sname, target:starget }); }
        else this.consume();
      }
      this.expect('RBRACE');
      return { type:'Pipeline', name, input, output, steps };
    }

    parseSubsystem() {
      this.consume(); // subsystem
      const name    = this.expect('IDENT').value;
      this.expect('LBRACE');
      const members = [];
      while (this.peek().type !== 'RBRACE' && this.peek().type !== 'EOF') {
        const m = this.parseModuleMember();
        if (m) members.push(m);
        else this.consume();
      }
      this.expect('RBRACE');
      return { type:'Subsystem', name, members };
    }

    parseSense() {
      this.consume(); // sense
      this.match('EMOTION');
      this.match('FROM');
      const source = this.expect('IDENT').value;
      this.expect('LBRACE');
      const branches = [];
      while (this.peek().type !== 'RBRACE' && this.peek().type !== 'EOF') {
        if (this.match('IF')) {
          const emotion = this.expect('IDENT').value;
          this.expect('ARROW');
          const action  = this.parseAction();
          branches.push({ emotion, action });
        } else this.consume();
      }
      this.expect('RBRACE');
      return { type:'SenseEmotion', source, branches };
    }

    parseRecall() {
      this.consume(); // recall
      this.match('LAST');
      const n = this.peek().type === 'NUMBER' ? this.consume().value : 5;
      this.match('WHERE');
      let filter = null;
      if (this.peek().type !== 'EOF' && this.peek().type !== 'NEWLINE') {
        filter = this.parseComparison();
      }
      return { type:'Recall', n, filter };
    }

    parseRemember() {
      this.consume(); // remember
      this.expect('LBRACE');
      const keys = [];
      while (this.peek().type !== 'RBRACE' && this.peek().type !== 'EOF') {
        keys.push(this.expect('IDENT').value);
        this.match('COMMA');
      }
      this.expect('RBRACE');
      let label = null;
      if (this.match('AS')) label = this.expect('STRING').value;
      return { type:'Remember', keys, label };
    }

    parseSpeak() {
      this.consume(); // speak
      const msg = this.expect('STRING').value;
      return { type:'Speak', msg };
    }

    parseWhen() {
      this.consume(); // when
      const cond = this.parseComparison();
      this.expect('LBRACE');
      const body = [];
      while (this.peek().type !== 'RBRACE' && this.peek().type !== 'EOF') {
        const t = this.peek();
        if (t.type === 'IDENT' && t.value.startsWith('@')) { this.consume(); continue; }
        const a = this.parseAction();
        if (a) body.push(a);
      }
      this.expect('RBRACE');
      return { type:'When', cond, body };
    }

    parseAction() {
      const t = this.peek();
      if (t.type === 'SPEAK')  return this.parseSpeak();
      if (t.type === 'NOTIFY') { this.consume(); const target = this.parseIdent(); return { type:'Notify', target }; }
      if (t.type === 'OPEN')   { this.consume(); const target = this.parseIdent(); return { type:'OpenPanel', target }; }
      if (t.type === 'ALERT')  { this.consume(); const level = this.expect('STRING').value; this.expect('COMMA'); const msg = this.expect('STRING').value; return { type:'Alert', level, msg }; }
      if (t.type === 'UPDATE') { this.consume(); const target = this.parseIdent(); return { type:'Update', target }; }
      if (t.type === 'FETCH')  { this.consume(); this.match('FOR'); const source = this.parseIdent(); return { type:'Fetch', source }; }
      // Attribute assignment: ident.ident = value
      if (t.type === 'IDENT')  { const id = this.parseIdent(); if (this.match('ASSIGN')) { const val = this.parseLiteral(); return { type:'Assign', target:id, value:val }; } return { type:'ExprStmt', expr:id }; }
      this.consume(); return null;
    }

    parseComparison() {
      const left = this.parseIdent();
      const op   = this.consume().value;
      const right= this.parseLiteral();
      return { type:'Comparison', left, op, right };
    }

    parseIdent() {
      let id = this.expect('IDENT').value;
      while (this.peek().type === 'DOT') { this.consume(); id += '.' + this.expect('IDENT').value; }
      return id;
    }

    parseLiteral() {
      const t = this.consume();
      if (t.type === 'STRING') return { type:'StringLit', value: t.value };
      if (t.type === 'NUMBER') return { type:'NumLit',    value: t.value };
      if (t.type === 'BOOL')   return { type:'BoolLit',   value: t.value === 'true' };
      if (t.type === 'IDENT')  {
        let id = t.value;
        while (this.peek().type === 'DOT') { this.consume(); id += '.' + this.consume().value; }
        return { type:'Ident', value: id };
      }
      return { type:'NullLit', value: null };
    }
  }

  /* ════════════════════════════════════════════════════════════════
     CODE GENERATOR — AST → JavaScript
  ════════════════════════════════════════════════════════════════ */
  class CodeGen {
    constructor() { this.output = []; this.indent = 0; }

    emit(line = '') { this.output.push('  '.repeat(this.indent) + line); }
    block(fn)       { this.indent++; fn(); this.indent--; }
    lit(node) {
      if (!node) return 'null';
      if (node.type === 'StringLit') return JSON.stringify(node.value);
      if (node.type === 'NumLit')    return String(node.value);
      if (node.type === 'BoolLit')   return String(node.value);
      if (node.type === 'Ident')     return node.value.replace(/\./g, '?.');
      return 'null';
    }

    gen(ast) {
      this.emit('/* Generated by NEXUS Compiler v1.0 */');
      this.emit("'use strict';");
      this.emit('');
      for (const node of ast.body) this.genNode(node);
      return this.output.join('\n');
    }

    genNode(node) {
      if (!node) return;
      switch (node.type) {
        case 'Module':     return this.genModule(node);
        case 'Signal':     return this.genSignal(node);
        case 'OnIntent':   return this.genOnIntent(node);
        case 'Pipeline':   return this.genPipeline(node);
        case 'Subsystem':  return this.genSubsystem(node);
        case 'SenseEmotion': return this.genSense(node);
        case 'Recall':     return this.genRecall(node);
        case 'Remember':   return this.genRemember(node);
        case 'Speak':      return this.genSpeak(node);
        case 'When':       return this.genWhen(node);
        default: break;
      }
    }

    genModule(node) {
      this.emit(`/* NEXUS @module ${node.name} */`);
      const cls = node.parent ? `class ${node.name} extends ${node.parent}` : `const _${node.name} = (() =>`;
      if (!node.parent) {
        this.emit(cls + ' {');
        this.block(() => {
          // State declarations → reactive properties
          for (const m of node.members) {
            if (m.type === 'StateDecl') {
              this.emit(`let _${m.name} = ${this.lit(m.defValue)};`);
            }
          }
          this.emit('');
          // Reactive declarations → getters
          for (const m of node.members) {
            if (m.type === 'ReactiveDecl') {
              this.emit(`// @reactive ${m.name}: ${m.typeStr}${m.generic ? '<' + m.generic + '>' : ''}`);
            }
            if (m.type === 'PollDecl') {
              const ms = m.unit === 's' ? m.interval * 1000 : m.unit === 'm' ? m.interval * 60000 : m.interval;
              this.emit(`setInterval(() => _poll_${node.name}(), ${ms});`);
            }
            if (m.type === 'ThresholdDecl') {
              this.emit(`// threshold: if (${m.metric} ${m.op} ${m.value}) -> ${JSON.stringify(m.action)}`);
              this.emit(`function _check_${m.metric}(val) {`);
              this.block(() => {
                this.emit(`if (val ${m.op} ${m.value}) {`);
                this.block(() => this.genAction(m.action));
                this.emit('}');
              });
              this.emit('}');
            }
          }
        });
        this.emit('})();');
        this.emit('');
      }
    }

    genSignal(node) {
      this.emit(`/* signal ${node.left} ${node.op} ${this.lit(node.right)} */`);
      this.emit(`EventBus.on('state:${node.left.replace(/\./g,':')}', (_val) => {`);
      this.block(() => {
        if (node.op === 'changes') {
          this.genAction(node.action);
        } else {
          this.emit(`if (_val ${node.op} ${this.lit(node.right)}) {`);
          this.block(() => this.genAction(node.action));
          this.emit('}');
        }
      });
      this.emit('});');
      this.emit('');
    }

    genOnIntent(node) {
      this.emit(`/* on intent("${node.intentName}") */`);
      this.emit(`EventBus.on(EventBus.EVENTS.CHAT_MESSAGE, (_msg) => {`);
      this.block(() => {
        this.emit(`const _det = AICore.detectIntent(_msg.text);`);
        this.emit(`if (_det.intent !== ${JSON.stringify(node.intentName)}) return;`);
        if (node.withSlot) this.emit(`const ${node.withSlot} = _det.slots.${node.withSlot} || null;`);
        for (const a of node.body) this.genAction(a);
      });
      this.emit('});');
      this.emit('');
    }

    genPipeline(node) {
      this.emit(`/* pipeline ${node.name} */`);
      this.emit(`async function run${node.name}(input) {`);
      this.block(() => {
        this.emit('let _data = input;');
        for (const step of node.steps) {
          this.emit(`_data = await ${step.target}.process(_data).catch(e => { console.error('[${node.name}:${step.name}]', e); return _data; });`);
        }
        this.emit('return _data;');
      });
      this.emit('}');
      this.emit('');
    }

    genSubsystem(node) {
      this.emit(`/* subsystem ${node.name} */`);
      this.emit(`const ${node.name} = (() => {`);
      this.block(() => {
        for (const m of node.members) {
          if (m.type === 'PollDecl') {
            const ms = m.unit === 's' ? m.interval * 1000 : m.unit === 'm' ? m.interval * 60000 : m.interval;
            this.emit(`setInterval(() => ${node.name}._poll(), ${ms});`);
          }
          if (m.type === 'ThresholdDecl') {
            this.emit(`function _check_${m.metric}(val) { if (val ${m.op} ${m.value}) {`);
            this.block(() => this.genAction(m.action));
            this.emit('} }');
          }
        }
        this.emit(`return { _poll: () => {} };`);
      });
      this.emit('})();');
      this.emit(`window.${node.name} = ${node.name};`);
      this.emit('');
    }

    genSense(node) {
      this.emit(`/* sense emotion from ${node.source} */`);
      this.emit(`const _emo = MemoryEngine.detectEmotion(${node.source});`);
      for (const b of node.branches) {
        this.emit(`if (_emo.primary === ${JSON.stringify(b.emotion)}) {`);
        this.block(() => this.genAction(b.action));
        this.emit('}');
      }
      this.emit('');
    }

    genRecall(node) {
      this.emit(`/* recall last ${node.n} */`);
      let code = `MemoryEngine.getRecent(${node.n})`;
      if (node.filter) code += `.filter(t => t.intent === ${JSON.stringify(node.filter.right?.value || '')})`;
      this.emit(`const _recalled = ${code};`);
      this.emit('');
    }

    genRemember(node) {
      this.emit(`/* remember ${JSON.stringify(node.keys)} as "${node.label}" */`);
      const obj = '{' + node.keys.map(k => `${k}:${k}`).join(', ') + '}';
      this.emit(`MemoryEngine.addTurn('assistant', JSON.stringify(${obj}), ${JSON.stringify(node.label)});`);
      this.emit('');
    }

    genSpeak(node) {
      const msg = node.msg.replace(/\{(\w+)\}/g, (_, k) => `\${${k}}`);
      this.emit(`VoiceEngine.speak(\`${msg}\`);`);
    }

    genWhen(node) {
      const { left, op, right } = node.cond;
      this.emit(`if (${left.replace(/\./g,'?.')} ${op} ${this.lit(right)}) {`);
      this.block(() => { for (const a of node.body) this.genAction(a); });
      this.emit('}');
      this.emit('');
    }

    genAction(action) {
      if (!action) return;
      switch (action.type) {
        case 'Speak':     this.genSpeak(action); break;
        case 'Notify':    this.emit(`EventBus.emit('state:${action.target.replace(/\./g,':')}', true);`); break;
        case 'OpenPanel': this.emit(`PanelManager.showPanel(${JSON.stringify(action.target.split('.').pop())});`); break;
        case 'Alert':     this.emit(`Toast.show(${JSON.stringify(action.msg)}, '${action.level.toLowerCase()}');`); break;
        case 'Update':    this.emit(`StateManager.set('${action.target}', _data);`); break;
        case 'Fetch':     this.emit(`/* fetch ${action.source} */`); break;
        case 'Assign':    this.emit(`${action.target} = ${this.lit(action.value)};`); break;
        case 'ExprStmt':  this.emit(`/* ${action.expr} */`); break;
        default: break;
      }
    }
  }

  /* ════════════════════════════════════════════════════════════════
     PUBLIC API
  ════════════════════════════════════════════════════════════════ */
  function compile(source, options = {}) {
    try {
      const tokens = new Tokeniser(source).tokenise();
      const ast    = new Parser(tokens).parseProgram();
      const js     = new CodeGen().gen(ast);
      if (options.debug) console.log('[NEXUS AST]', JSON.stringify(ast, null, 2));
      return { ok: true, js, ast };
    } catch (err) {
      console.error('[NEXUS Compiler Error]', err.message);
      return { ok: false, error: err.message, js: `/* NEXUS compile error: ${err.message} */` };
    }
  }

  function compileAndRun(source, options = {}) {
    const result = compile(source, options);
    if (!result.ok) return result;
    try {
      // eslint-disable-next-line no-new-func
      const fn = new Function(result.js);
      fn();
      return { ...result, ran: true };
    } catch (err) {
      console.error('[NEXUS Runtime Error]', err.message);
      return { ...result, ran: false, runtimeError: err.message };
    }
  }

  function highlight(source) {
    return source
      .replace(/(@module|@state|@reactive|@poll|@threshold)/g, '<span class="nxs-kw1">$1</span>')
      .replace(/\b(signal|on|intent|pipeline|subsystem|sense|emotion|recall|remember|when|speak|fetch|notify|open|alert|update|with|from|as|for|every|if|then|else|and|or|not|extends|changes|returns|input|output|step)\b/g, '<span class="nxs-kw2">$1</span>')
      .replace(/->/g, '<span class="nxs-arrow">-></span>')
      .replace(/"([^"]*)"/g, '<span class="nxs-str">"$1"</span>')
      .replace(/\b(\d+\.?\d*)\b/g, '<span class="nxs-num">$1</span>')
      .replace(/#[^\n]*/g, '<span class="nxs-cmt">$&</span>');
  }

  return { compile, compileAndRun, highlight, Tokeniser, Parser, CodeGen };
})();

window.NEXUSCompiler = NEXUSCompiler;
