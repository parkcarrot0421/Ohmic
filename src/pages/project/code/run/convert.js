part(() => {
    function wrapCalls(src, names) {                           // delay·사용자 함수 호출을 (yield* …) 로 감쌈
      let out = '', i = 0; const idRe = /[A-Za-z_]\w*/y;
      while (i < src.length) {
        const c = src[i];
        if (c === '"' || c === "'") { let j = i + 1; while (j < src.length && src[j] !== c) { if (src[j] === '\\') j++; j++; } out += src.slice(i, j + 1); i = j + 1; continue; }
        if (/[A-Za-z_]/.test(c)) {
          idRe.lastIndex = i; const name = idRe.exec(src)[0]; const j = i + name.length; let k = j; while (/\s/.test(src[k] || '')) k++;
          if (names.has(name) && src[k] === '(' && !/function\*?\s*$/.test(out) && !/\.\s*$/.test(out)) {
            let depth = 0, p = k, q = null;
            for (; p < src.length; p++) { const ch = src[p]; if (q) { if (ch === '\\') p++; else if (ch === q) q = null; continue; } if (ch === '"' || ch === "'") q = ch; else if (ch === '(') depth++; else if (ch === ')') { depth--; if (!depth) break; } }
            out += `(yield* ${name}(${wrapCalls(src.slice(k + 1, p), names)}))`; i = p + 1; continue;
          }
          out += name; i = j; continue;
        }
        out += c; i++;
      }
      return out;
    }
    function toJS(src) {
      let code = removeComments(src); const defs = [], statics = [], names = new Set(['delay', 'delayMicroseconds']);
      const TYPE = '(?:unsigned\\s+)?(?:void|int|long|float|double|bool|boolean|byte|char|word|short|String|uint8_t|uint16_t|uint32_t|int8_t|int16_t|int32_t)';
      code = code.replace(/^\s*#\s*define\s+(\w+)\s+(.+)$/gm, (_, n, v) => { defs.push(`const ${n} = ${v};`); return ''; });
      code = code.replace(/^\s*#.*$/gm, '');
      code = code.replace(/\bServo\s+([A-Za-z_][\w\s,]*);/g, (_, ns) => ns.split(',').map(n => `let ${n.trim()} = __servo();`).join(' '));
      code = code.replace(/\bstatic\s+(?:const\s+)?(?:unsigned\s+)?(?:long|int|byte|bool|boolean|float|double|char|word|short)\s+(\w+)\s*(?:=\s*([^;]+))?;/g, (_, n, v) => { statics.push(`let ${n} = ${v == null ? '0' : v};`); return ''; });
      code = code.replace(new RegExp('^\\s*' + TYPE + '\\s+(\\w+)\\s*\\(([^)]*)\\)\\s*\\{', 'gm'), (_, name, params) => {
        names.add(name);
        const ps = params.split(',').map(p => p.trim()).filter(p => p && p !== 'void').map(p => p.replace(/^.*?(\w+)\s*(?:\[\s*\])?$/, '$1')).join(', ');
        return `function* ${name}(${ps}) {`;
      });
      code = code.replace(new RegExp('\\(\\s*(?:unsigned\\s+)?(?:int|long|byte|char|uint8_t)\\s*\\)\\s*\\(', 'g'), '__t(');
      code = code.replace(new RegExp('\\(\\s*(?:unsigned\\s+)?(?:int|long|byte|char|uint8_t)\\s*\\)\\s*(\\w+(?:\\([^()]*\\))?)', 'g'), '__t($1)');
      code = code.replace(/\(\s*(?:float|double)\s*\)\s*/g, '');
      code = code.replace(new RegExp('\\b(?:const\\s+|volatile\\s+)*' + TYPE + '\\s+(?=[A-Za-z_]\\w*\\s*(?:=|;|,|\\[))', 'g'), 'let ');
      code = code.replace(/let\s+(\w+)\s*\[\s*\w*\s*\]\s*=\s*\{([^}]*)\}/g, 'let $1 = [$2]').replace(/let\s+(\w+)\s*\[\s*(\w+)\s*\]\s*;/g, 'let $1 = new Array($2).fill(0);');
      code = wrapCalls(code, names);
      return defs.join('\n') + '\n' + statics.join('\n') + '\n' + code + '\nreturn { setup: typeof setup === "function" ? setup : null, loop: typeof loop === "function" ? loop : null };';
    }
});
