/* Ploion — núcleo (lógica do grego), versão web.
   Tradução fiel das funções do ploion.py (seção 2. LÓGICA). Não depende da interface:
   roda no navegador e no Node (testes de paridade com o Python). */
(function (raiz) {
  "use strict";

  // ---------------------------------------------------------------- diacríticos
  var SUAVE = "̓", ASPERO = "̔", AGUDO = "́", GRAVE = "̀",
      CIRC = "͂", IOTA_SUB = "ͅ", DIERESE = "̈",
      MACRON = "̄", BRAQUIA = "̆";
  var ORDEM = [DIERESE, SUAVE, ASPERO, AGUDO, GRAVE, CIRC, IOTA_SUB];
  var QUANTIDADE = [MACRON, BRAQUIA];
  var GRUPOS = [[SUAVE, ASPERO], [AGUDO, GRAVE, CIRC], [MACRON, BRAQUIA]];

  var MINUSCULAS = "αβγδεζηθικλμνξοπρσςτυφχψω";
  var LETRAS_GREGAS = new Set();
  for (var i = 0; i < MINUSCULAS.length; i++) {
    var l = MINUSCULAS[i];
    LETRAS_GREGAS.add(l);
    if (l !== "ς") LETRAS_GREGAS.add(l.toUpperCase());
  }

  var BETA_LETRAS = {
    a: "α", b: "β", g: "γ", d: "δ", e: "ε", z: "ζ", h: "η", q: "θ", i: "ι", k: "κ",
    l: "λ", m: "μ", n: "ν", c: "ξ", o: "ο", p: "π", r: "ρ", s: "σ", t: "τ", u: "υ",
    f: "φ", x: "χ", y: "ψ", w: "ω"
  };
  var BETA_DIAC = {
    ")": SUAVE, "(": ASPERO, "/": AGUDO, "\\": GRAVE, "=": CIRC,
    "|": IOTA_SUB, "+": DIERESE, "_": MACRON, "^": BRAQUIA
  };
  var BETA_PONTUACAO = { ":": "·", "'": "’" };
  var ACENTOS_SOLTOS = {
    "´": [AGUDO], "`": [GRAVE], "~": [CIRC], "¨": [DIERESE],
    "΄": [AGUDO], "΅": [DIERESE, AGUDO], "῀": [CIRC], "᾿": [SUAVE], "῾": [ASPERO]
  };

  var RE_MARCA = /\p{M}/u;
  function combinante(c) { return RE_MARCA.test(c); }
  function nfc(t) { return t.normalize("NFC"); }
  function nfd(t) { return t.normalize("NFD"); }

  function alternar(marcas, marca) {
    var novas = new Set(marcas);
    if (novas.has(marca)) { novas.delete(marca); return novas; }
    GRUPOS.forEach(function (g) {
      if (g.indexOf(marca) >= 0) g.forEach(function (m) { novas.delete(m); });
    });
    novas.add(marca);
    return novas;
  }

  /* Devolve {texto} ou {erro: código}. Códigos: "nao_letra", "nao_existe", "quantidade". */
  function compor(base, marcas) {
    marcas = new Set(marcas);
    if (!marcas.size) return { texto: base };
    if (!LETRAS_GREGAS.has(base)) return { erro: "nao_letra" };
    var principais = ORDEM.filter(function (m) { return marcas.has(m); });
    var quant = QUANTIDADE.filter(function (m) { return marcas.has(m); });
    var res = base;
    if (principais.length) {
      res = nfc(base + principais.join(""));
      if (Array.from(res).length !== 1) return { erro: "nao_existe", sinais: principais };
    }
    if (quant.length) {
      if ("αιυ".indexOf(base.toLowerCase()) < 0) return { erro: "quantidade" };
      var d = Array.from(nfd(res));
      res = nfc(d[0] + quant.join("") + d.slice(1).join(""));
    }
    return { texto: res };
  }

  function decompor(seg) {
    var d = Array.from(nfd(seg));
    return { base: d[0], marcas: new Set(d.slice(1)) };
  }

  /* Último caractere visível (letra + combinantes), em unidades do JS (string). */
  function ultimoGrafema(texto) {
    var cs = Array.from(texto), j = cs.length;
    while (j > 0 && combinante(cs[j - 1])) j--;
    if (j === 0) return "";
    return cs.slice(j - 1).join("");
  }

  /* Barra de acentos pelos números (igual a estado_barra e alternar_na_barra do
     ploion.py): 1 suave, 2 áspero, 3 agudo, 4 grave, 5 circunflexo, 6 iota subscrito,
     7 diérese. estadoBarra devolve 7 pares [ligado, possivel] ou null. */
  var BARRA_ACENTOS = [SUAVE, ASPERO, AGUDO, GRAVE, CIRC, IOTA_SUB, DIERESE];
  function estadoBarra(seg) {
    if (!seg) return null;
    var d = decompor(seg);
    if (!LETRAS_GREGAS.has(d.base)) return null;
    var itens = BARRA_ACENTOS.map(function (m) {
      var ligado = d.marcas.has(m);
      return [ligado, ligado || !compor(d.base, alternar(d.marcas, m)).erro];
    });
    return itens.some(function (x) { return x[1]; }) ? itens : null;
  }
  function alternarNaBarra(seg, numero) {
    var est = estadoBarra(seg);
    if (!est || !(numero >= 1 && numero <= BARRA_ACENTOS.length) || !est[numero - 1][1]) return null;
    var d = decompor(seg), r = compor(d.base, alternar(d.marcas, BARRA_ACENTOS[numero - 1]));
    return r.erro ? null : r.texto;
  }

  var RE_SIGMA = /(?<=[\p{L}\p{N}_])σ(?![\p{L}\p{N}_])/gu;
  function aplicarSigmaFinal(t) { return t.replace(RE_SIGMA, "ς"); }

  /* Aplica um diacrítico à última letra do texto. Devolve {texto} ou {erro}. */
  function aplicarDiacritico(texto, marca) {
    var seg = ultimoGrafema(texto);
    if (!seg) return { erro: "sem_letra" };
    var d = decompor(seg);
    var r = compor(d.base, alternar(d.marcas, marca));
    if (r.erro) return r;
    return { texto: texto.slice(0, texto.length - seg.length) + r.texto };
  }

  // ---------------------------------------------------------- transliteração
  var TRANSLIT = {
    "α": "a", "β": "b", "γ": "g", "δ": "d", "ε": "e", "ζ": "z", "η": "ē",
    "θ": "th", "ι": "i", "κ": "k", "λ": "l", "μ": "m", "ν": "n", "ξ": "x",
    "ο": "o", "π": "p", "ρ": "r", "σ": "s", "ς": "s", "τ": "t", "υ": "y",
    "φ": "ph", "χ": "ch", "ψ": "ps", "ω": "ō"
  };
  var DITONGOS = { "αι": "ai", "ει": "ei", "οι": "oi", "υι": "ui", "αυ": "au",
                   "ευ": "eu", "ου": "ou", "ηυ": "ēu", "ωυ": "ōu" };
  var COM_MACRON = { a: "ā", i: "ī", y: "ȳ" };
  var PONT_TRANSLIT = { "·": ";", "·": ";", ";": "?", ";": "?", "’": "'" };

  function ordenarCodigos(arr) {
    return arr.slice().sort(function (a, b) { return a < b ? -1 : a > b ? 1 : 0; });
  }

  function transliterar(texto) {
    var u = [];
    Array.from(nfd(texto)).forEach(function (c) {
      if (combinante(c) && u.length) u[u.length - 1][1].add(c);
      else u.push([c, new Set()]);
    });
    var saida = [], i = 0, n = u.length;
    while (i < n) {
      var base = u[i][0], marcas = u[i][1], minus = base.toLowerCase();
      var maiuscula = base !== minus, s;
      if (!Object.prototype.hasOwnProperty.call(TRANSLIT, minus)) {
        saida.push((PONT_TRANSLIT[base] || base) + ordenarCodigos(Array.from(marcas)).join(""));
        i++;
        continue;
      }
      var prox = i + 1 < n ? u[i + 1] : null;
      var par = prox ? minus + prox[0].toLowerCase() : "";
      if (DITONGOS[par] && !prox[1].has(DIERESE) && !marcas.has(IOTA_SUB)) {
        s = DITONGOS[par];
        if (marcas.has(ASPERO) || prox[1].has(ASPERO)) s = "h" + s;
        i += 2;
      } else if (minus === "γ" && prox && "γκξχ".indexOf(prox[0].toLowerCase()) >= 0) {
        s = "n"; i++;
      } else if (minus === "ρ") {
        s = marcas.has(ASPERO) ? "rh" : "r"; i++;
      } else {
        s = TRANSLIT[minus];
        if (marcas.has(MACRON) && COM_MACRON[s]) s = COM_MACRON[s];
        if (marcas.has(IOTA_SUB)) s += "i";
        if (marcas.has(ASPERO)) s = "h" + s;
        i++;
      }
      if (maiuscula) s = s[0].toUpperCase() + s.slice(1);
      saida.push(s);
    }
    return saida.join("");
  }

  function betaParaGrego(beta, sigmaFinal) {
    if (sigmaFinal === undefined) sigmaFinal = true;
    var texto = "";
    Array.from(beta).forEach(function (c) {
      if (BETA_LETRAS[c]) texto += BETA_LETRAS[c];
      else if (BETA_LETRAS[c.toLowerCase()]) texto += BETA_LETRAS[c.toLowerCase()].toUpperCase();
      else if (BETA_DIAC[c]) {
        var r = aplicarDiacritico(texto, BETA_DIAC[c]);
        if (r.erro) throw new Error(r.erro);
        texto = r.texto;
      } else texto += BETA_PONTUACAO[c] || c;
    });
    if (sigmaFinal) texto = aplicarSigmaFinal(texto);
    return nfc(texto);
  }

  // ------------------------------------------------------------------- busca
  function temGrego(t) {
    for (var c of t) {
      var o = c.codePointAt(0);
      if ((o >= 0x370 && o <= 0x3FF) || (o >= 0x1F00 && o <= 0x1FFF)) return true;
    }
    return false;
  }
  function ehCjk(t) {
    for (var c of t) {
      var o = c.codePointAt(0);
      if ((o >= 0x2E80 && o <= 0x9FFF) || (o >= 0xF900 && o <= 0xFAFF) ||
          (o >= 0xAC00 && o <= 0xD7AF) || (o >= 0x1100 && o <= 0x11FF)) return true;
    }
    return false;
  }
  function semDiacriticos(t) {
    return Array.from(nfd(t.toLowerCase())).filter(function (c) { return !combinante(c); }).join("");
  }
  var RE_ALFA = /\p{L}/u, RE_ALNUM = /[\p{L}\p{N}]/u;
  function chaveGrega(t) {
    var s = semDiacriticos(t).replace(/ς/g, "σ");
    return Array.from(s).filter(function (c) { return RE_ALFA.test(c) || c === " "; }).join("").trim();
  }
  function chaveLatina(t) {
    var s = Array.from(semDiacriticos(t)).filter(function (c) {
      return !BETA_DIAC[c] && c !== "*";
    }).join("");
    s = Array.from(s).map(function (c) { return RE_ALNUM.test(c) ? c : " "; }).join("");
    return s.split(/\s+/).filter(Boolean).join(" ");
  }
  function latimParaGrego(t) {
    return Array.from(chaveLatina(t)).map(function (c) { return BETA_LETRAS[c] || c; }).join("");
  }
  var RE_PALAVRA_W = /[\p{L}\p{N}_]+/gu;
  function normalizarPt(t) { return (semDiacriticos(t).match(RE_PALAVRA_W) || []).join(" "); }
  function segmentosPt(sig) {
    return sig.split(/[,;()/，；（）／、،؛]/).map(normalizarPt).filter(Boolean);
  }
  function comparar(busca, chave) {
    if (!busca || !chave) return null;
    if (chave === busca) return 0;
    if (chave.startsWith(busca)) return 1;
    if (chave.indexOf(busca) >= 0) return 2;
    return null;
  }
  function rankPortugues(pt, norm, segs) {
    if (!pt) return null;
    if (segs.indexOf(pt) >= 0) return 0;
    if ((" " + norm + " ").indexOf(" " + pt + " ") >= 0 ||
        segs.some(function (s) { return s.startsWith(pt); })) return 1;
    if ((Array.from(pt).length >= 3 || ehCjk(pt)) && norm.indexOf(pt) >= 0) return 2;
    return null;
  }

  // ------------------------------------------------------- difflib (porte)
  function SequenceMatcher(a, b) {
    this.a = Array.from(a); this.b = Array.from(b);
    var b2j = new Map();
    this.b.forEach(function (c, j) {
      if (!b2j.has(c)) b2j.set(c, []);
      b2j.get(c).push(j);
    });
    // autojunk: o Python só descarta caracteres "populares" se len(b) >= 200
    if (this.b.length >= 200) {
      var limite = Math.floor(this.b.length / 100) + 1;
      b2j.forEach(function (idx, c) { if (idx.length > limite) b2j.delete(c); });
    }
    this.b2j = b2j;
  }
  SequenceMatcher.prototype.findLongestMatch = function (alo, ahi, blo, bhi) {
    var a = this.a, b2j = this.b2j, besti = alo, bestj = blo, bestsize = 0, j2len = new Map();
    for (var i = alo; i < ahi; i++) {
      var novo = new Map(), idx = b2j.get(a[i]) || [];
      for (var t = 0; t < idx.length; t++) {
        var j = idx[t];
        if (j < blo) continue;
        if (j >= bhi) break;
        var k = (j2len.get(j - 1) || 0) + 1;
        novo.set(j, k);
        if (k > bestsize) { besti = i - k + 1; bestj = j - k + 1; bestsize = k; }
      }
      j2len = novo;
    }
    // sem lixo (isjunk = None): as extensões do Python não mudam nada aqui,
    // exceto para caracteres "populares" descartados pelo autojunk
    var b = this.b, bpop = this.b.length >= 200;
    if (bpop) {
      var self = this;
      var ehPop = function (c) { return !self.b2j.has(c); };
      while (besti > alo && bestj > blo && ehPop(b[bestj - 1]) && a[besti - 1] === b[bestj - 1]) {
        besti--; bestj--; bestsize++;
      }
      while (besti + bestsize < ahi && bestj + bestsize < bhi && ehPop(b[bestj + bestsize]) &&
             a[besti + bestsize] === b[bestj + bestsize]) bestsize++;
    }
    return [besti, bestj, bestsize];
  };
  SequenceMatcher.prototype.matchingTotal = function () {
    if (this._total !== undefined) return this._total;
    var fila = [[0, this.a.length, 0, this.b.length]], total = 0;
    while (fila.length) {
      var q = fila.pop(), m = this.findLongestMatch(q[0], q[1], q[2], q[3]);
      if (m[2]) {
        total += m[2];
        if (q[0] < m[0] && q[2] < m[1]) fila.push([q[0], m[0], q[2], m[1]]);
        if (m[0] + m[2] < q[1] && m[1] + m[2] < q[3]) fila.push([m[0] + m[2], q[1], m[1] + m[2], q[3]]);
      }
    }
    return (this._total = total);
  };
  function razao(m, t) { return t ? 2 * m / t : 1; }
  SequenceMatcher.prototype.ratio = function () {
    return razao(this.matchingTotal(), this.a.length + this.b.length);
  };
  SequenceMatcher.prototype.quickRatio = function () {
    var cont = new Map(), m = 0;
    this.b.forEach(function (c) { cont.set(c, (cont.get(c) || 0) + 1); });
    var disp = new Map();
    this.a.forEach(function (c) {
      var n = disp.has(c) ? disp.get(c) : (cont.get(c) || 0);
      disp.set(c, n - 1);
      if (n > 0) m++;
    });
    return razao(m, this.a.length + this.b.length);
  };
  SequenceMatcher.prototype.realQuickRatio = function () {
    var la = this.a.length, lb = this.b.length;
    return razao(Math.min(la, lb), la + lb);
  };
  function getCloseMatches(palavra, possibilidades, n, cutoff) {
    var res = [];
    possibilidades.forEach(function (x) {
      var s = new SequenceMatcher(x, palavra);   // o Python compara (x, palavra)
      if (s.realQuickRatio() >= cutoff && s.quickRatio() >= cutoff && s.ratio() >= cutoff)
        res.push([s.ratio(), x]);
    });
    res.sort(function (p, q) {   // heapq.nlargest: maior razão; empate: maior texto
      if (p[0] !== q[0]) return q[0] - p[0];
      return p[1] < q[1] ? 1 : p[1] > q[1] ? -1 : 0;
    });
    return res.slice(0, n).map(function (r) { return r[1]; });
  }

  // ------------------------------------------------------------- dicionário
  function prepararVerbete(v, fontePadrao) {
    if (!v || typeof v !== "object") return null;
    var lema = nfc(String(v.lema || "").trim());
    var sigs = v.significados || [];
    if (typeof sigs === "string") sigs = sigs.split("|");
    sigs = sigs.map(function (s) { return nfc(String(s).trim()); }).filter(Boolean);
    if (!lema || !sigs.length) return null;
    var novo = { lema: lema, gram: nfc(String(v.gram || "")),
                 classe: nfc(String(v.classe || "não informada")),
                 significados: sigs, exemplo: nfc(String(v.exemplo || "")),
                 fonte: String(v.fonte || fontePadrao || "") };
    if (Array.isArray(v.formas))
      novo.formas = v.formas.map(function (f) { return nfc(String(f)); })
                            .filter(function (f) { return f.trim(); });
    if (v.em_ingles) novo.em_ingles = true;
    if (typeof v.i_passiva === "number" && v.i_passiva % 1 === 0) novo.i_passiva = v.i_passiva;  // sentido da voz passiva
    if (Array.isArray(v._sigs_pt)) novo._sigs_pt = v._sigs_pt;  // significados em português (veja traduzirVerbete)
    return novo;
  }
  function ehMeu(v) { return (v.fonte || "").startsWith("meu"); }

  function cmpTupla(a, b) {
    for (var i = 0; i < Math.max(a.length, b.length); i++) {
      if (i >= a.length) return -1;
      if (i >= b.length) return 1;
      var x = a[i], y = b[i];
      if (Array.isArray(x)) { var r = cmpTupla(x, y); if (r) return r; continue; }
      if (x < y) return -1;
      if (x > y) return 1;
    }
    return 0;
  }

  // ------------------------------------------------ formas flexionadas
  // formas_flexionadas.json (opcional), gerado por lexicos/importar_formas.py
  var ROTULO_FLEXAO = {
    "present": "presente", "imperfect": "imperfeito", "future": "futuro",
    "aorist": "aoristo", "perfect": "perfeito", "pluperfect": "mais-que-perfeito",
    "future-perfect": "futuro perfeito",
    "indicative": "indicativo", "subjunctive": "subjuntivo", "optative": "optativo",
    "imperative": "imperativo", "infinitive": "infinitivo", "participle": "particípio",
    "active": "ativo", "middle": "médio", "passive": "passivo", "mediopassive": "médio-passivo",
    "nominative": "nominativo", "genitive": "genitivo", "dative": "dativo",
    "accusative": "acusativo", "vocative": "vocativo",
    "masculine": "masculino", "feminine": "feminino", "neuter": "neutro",
    "first-person": "1ª pessoa", "second-person": "2ª pessoa", "third-person": "3ª pessoa",
    "singular": "singular", "dual": "dual", "plural": "plural",
    "comparative": "comparativo", "superlative": "superlativo",
    "Attic": "ático", "Epic": "épico", "Homeric": "homérico", "Ionic": "jônico",
    "Doric": "dórico", "Aeolic": "eólico", "Koine": "coiné", "poetic": "poético"
  };
  function chaveFlexao(p) {
    var d = String(p).trim().toLowerCase().normalize("NFD");
    d = d.replace(/[\u0304\u0306]/g, "").replace(/\u0300/g, "\u0301");
    return d.normalize("NFC");
  }
  function descreverAnalise(etiquetas, tr) {
    tr = tr || function (t) { return t; };
    return etiquetas.split(" ").filter(function (t) { return ROTULO_FLEXAO.hasOwnProperty(t); })
      .map(function (t) { return tr(ROTULO_FLEXAO[t]); }).join(" ");
  }
  // Mesmo formato de formas_flexionadas.txt do programa (veja texto_flexoes em ploion.py):
  // 1ª linha JSON; depois "forma<TAB>i:ids;i:ids", ordenadas pela chave sem acentos.
  function Flexoes(texto) {
    texto = String(texto || "");
    var nl = texto.indexOf("\n"), cab = nl < 0 ? texto : texto.slice(0, nl), c = {};
    try { c = JSON.parse(cab) || {}; } catch (e) { c = {}; }
    if (typeof c !== "object") c = {};
    this.analises = Array.isArray(c.analises) ? c.analises.slice() : [];
    this._lemas = Array.isArray(c.lemas) ? c.lemas.slice() : [];
    var corpo = this._texto = nl < 0 ? "" : texto.slice(nl + 1);
    var inicios = [], p = 0, n = corpo.length;
    while (p < n) {
      inicios.push(p);
      var q = corpo.indexOf("\n", p);
      if (q < 0) break;
      p = q + 1;
    }
    this._inicios = Uint32Array.from(inicios);
  }
  Flexoes.prototype.tamanho = function () { return this._inicios.length; };
  Flexoes.prototype._chaveEm = function (i) {
    var p = this._inicios[i];
    return chaveGrega(this._texto.slice(p, this._texto.indexOf("\t", p)));
  };
  Flexoes.prototype._linhas = function (k) {
    var lo = 0, hi = this._inicios.length, saida = [];
    while (lo < hi) {
      var m = (lo + hi) >> 1;
      if (this._chaveEm(m) < k) lo = m + 1; else hi = m;
    }
    for (; lo < this._inicios.length; lo++) {
      var p = this._inicios[lo], fim = this._texto.indexOf("\n", p);
      var partes = this._texto.slice(p, fim < 0 ? undefined : fim).split("\t");
      if (partes.length < 2 || chaveGrega(partes[0]) !== k) break;
      var regs = partes[1].split(";");
      for (var j = 0; j < regs.length; j++) {
        var d = regs[j].indexOf(":"), i = d < 0 ? regs[j] : regs[j].slice(0, d);
        if (/^\d+$/.test(i) && +i < this._lemas.length)
          saida.push([partes[0], this._lemas[+i], d < 0 ? "" : regs[j].slice(d + 1)]);
      }
    }
    return saida;
  };
  Flexoes.prototype.exatas = function (p) {
    var f = chaveFlexao(p);
    if (!f) return [];
    return this._linhas(chaveGrega(f)).filter(function (r) { return r[0] === f; });
  };
  Flexoes.prototype.semAcentos = function (p) {
    var k = chaveGrega(p);
    return k ? this._linhas(k) : [];
  };
  var ORDEM_ROTULOS = Object.keys(ROTULO_FLEXAO);
  Flexoes.prototype.descrever = function (ids, tr) {
    tr = tr || function (t) { return t; };
    var self = this, conj = [], vistos = new Set();
    String(ids).split(",").forEach(function (i) {
      if (!/^\d+$/.test(i) || +i >= self.analises.length) return;
      var c = [];
      self.analises[+i].split(" ").forEach(function (t) {
        if (ROTULO_FLEXAO.hasOwnProperty(t) && c.indexOf(t) < 0) c.push(t);
      });
      c.sort(function (a, b) { return ORDEM_ROTULOS.indexOf(a) - ORDEM_ROTULOS.indexOf(b); });
      var chave = c.join(" ");
      if (c.length && !vistos.has(chave)) { vistos.add(chave); conj.push(c); }
    });
    var contido = function (a, b) {  // a ⊂ b (estrito)
      return a.length < b.length && a.every(function (t) { return b.indexOf(t) >= 0; });
    };
    return conj.filter(function (c) { return !conj.some(function (o) { return contido(c, o); }); })
      .map(function (c) { return c.map(function (t) { return tr(ROTULO_FLEXAO[t]); }).join(" "); })
      .join(" / ");
  };
  function ordemFonte(v) {
    var f = v.fonte || "";
    return f.indexOf("Dodson") >= 0 ? 1 : f.indexOf("Middle Liddell") >= 0 ? 2 : 0;
  }

  function Dicionario(base, pessoais, idioma, flexoes) {
    this.idioma = idioma || "pt";
    this.flexoes = flexoes || null;
    this.base = (base || []).map(function (v) { return prepararVerbete(v); }).filter(Boolean);
    this.pessoais = (pessoais || []).map(function (v) { return prepararVerbete(v, "meu"); })
                                    .filter(Boolean);
    this.pessoais.forEach(function (v) { if (!ehMeu(v)) v.fonte = "meu"; });
    this.reindexar();
  }
  Dicionario.prototype.reindexar = function () {
    var porLema = new Map();
    this.base.forEach(function (v) { porLema.set(v.lema, v); });
    this.pessoais.forEach(function (v) { porLema.set(v.lema, v); });
    var lista = Array.from(porLema.values()).map(function (v) { return [chaveGrega(v.lema), v]; });
    lista.sort(function (p, q) { return p[0] < q[0] ? -1 : p[0] > q[0] ? 1 : 0; });
    this.verbetes = lista.map(function (p) { return p[1]; });
    this._idx = []; this._formas = new Map(); this._porGrega = new Map(); this._porLatina = new Map();
    this._porLema = porLema;
    var self = this;
    function por(mapa, k, v) { if (!mapa.has(k)) mapa.set(k, []); mapa.get(k).push(v); }
    this.verbetes.forEach(function (v) {
      var kg = chaveGrega(v.lema), kl = chaveLatina(transliterar(v.lema));
      var kp = v.significados.map(function (s) { return [normalizarPt(s), segmentosPt(s)]; });
      self._idx.push([v, kg, kl, kp]);
      por(self._porGrega, kg, v);
      por(self._porLatina, kl, v);
      (v.formas || []).forEach(function (f) { por(self._formas, chaveGrega(f), v); });
    });
  };
  Object.defineProperty(Dicionario.prototype, "tamanho", { get: function () { return this.verbetes.length; } });

  Dicionario.prototype._pontuar = function (consulta) {
    var q = nfc(consulta).trim(), achados = new Map(), kgs, kl, pt;
    function marcar(v, ordem, nota) {
      var at = achados.get(v);
      // o lema igual à consulta sobe, mas a análise da forma continua
      if (!at || cmpTupla(ordem, at[0]) < 0) achados.set(v, [ordem, v, nota || (at ? at[2] : "")]);
    }
    if (temGrego(q)) { kgs = [chaveGrega(q)]; kl = ""; pt = this.idioma === "el" ? normalizarPt(q) : ""; }
    else { kgs = [chaveGrega(latimParaGrego(q))]; kl = chaveLatina(q); pt = normalizarPt(q); }
    kgs = kgs.filter(Boolean);
    var self = this;
    kgs.forEach(function (kg) {
      (self._formas.get(kg) || []).forEach(function (v) { marcar(v, [0, 0, 0], { forma_de: v.lema }); });
    });
    if (this.flexoes && kgs.length) {   // formas flexionadas (ἔλυσα -> λύω)
      var achadas = temGrego(q) ? this.flexionadas(q, true) : [];
      if (!achadas.length) achadas = this.flexionadas(kgs[0], false);
      achadas.slice(0, 12).forEach(function (a) {
        // depois de um lema idêntico à consulta (ὅς relativo antes da forma homérica de ἑός)
        marcar(a[0], [0, 0, 1000], { forma: a[1], ids: a[2] });
      });
    }
    this._idx.forEach(function (e) {
      var v = e[0], vkg = e[1], vkl = e[2], vkp = e[3];
      kgs.forEach(function (kg) {
        var r = comparar(kg, vkg);
        if (r !== null) marcar(v, [r, 0, Array.from(vkg).length]);
      });
      var r2 = comparar(kl, vkl);
      if (r2 !== null) marcar(v, [r2, 1, Array.from(vkl).length]);
      vkp.forEach(function (p, pos) {
        var r3 = rankPortugues(pt, p[0], p[1]);
        if (r3 !== null) marcar(v, [r3, 2, pos]);
      });
    });
    return { achados: achados, kgs: kgs, kl: kl };
  };
  function ordenarAchados(lista) {
    return lista.map(function (x, i) { return [x, chaveGrega(x[1].lema), i]; })
      .sort(function (p, q) {
        return cmpTupla(p[0][0], q[0][0]) || (p[1] < q[1] ? -1 : p[1] > q[1] ? 1 : 0) || p[2] - q[2];
      }).map(function (p) { return p[0]; });
  }
  Dicionario.prototype.buscar = function (consulta, limite) {
    limite = limite || 200;
    consulta = Array.from(consulta).slice(0, 80).join("");  // texto colado muito longo travaria a busca
    var p = this._pontuar(consulta), todos = Array.from(p.achados.values());
    var resultados = ordenarAchados(todos).slice(0, limite).map(function (x) { return [x[1], x[2]]; });
    var sugestoes = [];
    if (!todos.some(function (x) { return x[0][0] === 0; })) {
      var ja = new Set(resultados.map(function (r) { return r[0]; }));
      sugestoes = this.sugerir(p.kgs.length ? p.kgs[0] : "", p.kl)
                      .filter(function (v) { return !ja.has(v); });
    }
    return { resultados: resultados, sugestoes: sugestoes };
  };
  Dicionario.prototype.buscarExato = function (consulta) {
    var p = this._pontuar(consulta);
    return ordenarAchados(Array.from(p.achados.values()).filter(function (x) { return x[0][0] === 0; }))
      .map(function (x) { return [x[1], x[2]]; });
  };
  Dicionario.prototype.glosar = function (palavra) {
    var p = nfc(palavra).trim(), kg = chaveGrega(p);
    if (!kg) return null;
    if (nfd(p).indexOf(GRAVE) >= 0) {  // τὴν -> τήν (grave antes de outra palavra)
      var va = this.glosar(nfc(nfd(p).split(GRAVE).join(AGUDO)));
      if (va) return va;
    }
    var mesmos = this._porGrega.get(kg) || [], formas = this._formas.get(kg) || [], i, j;
    for (i = 0; i < mesmos.length; i++)
      if (mesmos[i].lema === p || mesmos[i].lema === p.toLowerCase()) {
        if (ordemFonte(mesmos[i]) > 0)  // lema raro: forma do vocabulário básico antes (τῷ = artigo)
          for (j = 0; j < formas.length; j++) {
            var fb = formas[j].formas || [];
            if (ordemFonte(formas[j]) === 0 && (fb.indexOf(p) >= 0 || fb.indexOf(p.toLowerCase()) >= 0)) return formas[j];
          }
        return mesmos[i];
      }
    var kf = chaveFlexao(p);  // grave no lugar do agudo (ὃς -> ὅς), maiúscula, mácron
    var p0 = p.charAt(0), pMin = p0 !== p0.toUpperCase();  // nome próprio não vale para palavra minúscula
    for (i = 0; i < mesmos.length; i++) {
      var l0 = mesmos[i].lema.charAt(0);
      if (chaveFlexao(mesmos[i].lema) === kf && !(l0 !== l0.toLowerCase() && pMin)) return mesmos[i];
    }
    for (i = 0; i < formas.length; i++) {
      var fs = formas[i].formas || [];
      if (fs.indexOf(p) >= 0 || fs.indexOf(p.toLowerCase()) >= 0) return formas[i];
    }
    var flex = this.flexionadas(p, true);
    if (flex.length) return flex[0][0];
    if (formas.length) return formas[0];
    if (mesmos.length) return mesmos[0];
    flex = this.flexionadas(p, false);
    return flex.length ? flex[0][0] : null;
  };
  Dicionario.prototype.flexionadas = function (p, exatas) {
    if (!this.flexoes) return [];
    var regs = exatas ? this.flexoes.exatas(p) : this.flexoes.semAcentos(p);
    var saida = [], vistos = new Set(), self = this;
    regs.forEach(function (r) {
      var v = self._porLema.get(r[1]);
      if (!v || vistos.has(r[1] + "\u0000" + r[0])) return;
      vistos.add(r[1] + "\u0000" + r[0]);
      saida.push([v, r[0], r[2]]);
    });
    return saida.map(function (x, i) { return [x, i]; }).sort(function (a, b) {
      return ordemFonte(a[0][0]) - ordemFonte(b[0][0]) || a[1] - b[1];
    }).map(function (x) { return x[0]; });
  };
  Dicionario.prototype.analise = function (p, v, tr) {
    if (!this.flexoes || !v) return "";
    for (var e = 0; e < 2; e++) {
      var l = this.flexionadas(p, e === 0);
      for (var i = 0; i < l.length; i++) if (l[i][0] === v) return this.flexoes.descrever(l[i][2], tr);
    }
    return "";
  };
  Dicionario.prototype.sugerir = function (kg, kl, n) {
    n = n || 8;
    var cand = [], self = this;
    if (kg) {
      var chaves = [kg], ckg = Array.from(kg);
      if (kg.startsWith("ε") && ckg.length > 4) chaves.push(ckg.slice(1).join(""));
      chaves.forEach(function (chave) {
        var cc = Array.from(chave);
        for (var tam = cc.length - 1; tam > 2; tam--) {
          var pref = cc.slice(0, tam).join("");
          var achou = self._idx.filter(function (e) { return e[1].startsWith(pref); })
                               .map(function (e) { return e[0]; });
          if (achou.length) {
            achou = achou.map(function (v, i) {
              return [Math.abs(Array.from(chaveGrega(v.lema)).length - cc.length), i, v];
            }).sort(function (p, q) { return p[0] - q[0] || p[1] - q[1]; }).map(function (x) { return x[2]; });
            cand = cand.concat(achou.slice(0, 4));
            break;
          }
        }
      });
      getCloseMatches(kg, Array.from(this._porGrega.keys()), n, 0.6).forEach(function (k) {
        cand = cand.concat(self._porGrega.get(k));
      });
    }
    if (kl) getCloseMatches(kl, Array.from(this._porLatina.keys()), n, 0.7).forEach(function (k) {
      cand = cand.concat(self._porLatina.get(k));
    });
    var unicos = [], vistos = new Set();
    cand.forEach(function (v) { if (!vistos.has(v)) { vistos.add(v); unicos.push(v); } });
    return unicos.slice(0, n);
  };
  Dicionario.prototype.salvarPessoal = function (verbete, lemaAntigo) {
    this.pessoais = this.pessoais.filter(function (v) { return v.lema !== verbete.lema && v.lema !== lemaAntigo; });
    this.pessoais.push(verbete);
    this.reindexar();
  };
  Dicionario.prototype.excluirPessoal = function (lema) {
    this.pessoais = this.pessoais.filter(function (v) { return v.lema !== lema; });
    this.reindexar();
  };

  // --------------------------------------------------------------- expressões
  var RE_PALAVRA = /(?:\p{L}|[̀-ͯ])+/gu;
  function palavrasComPosicao(texto) {
    var saida = [], m;
    RE_PALAVRA.lastIndex = 0;
    while ((m = RE_PALAVRA.exec(texto)) !== null) saida.push([m.index, m.index + m[0].length, m[0]]);
    return saida;
  }
  function prepararExpressao(e) {
    if (!e || typeof e !== "object" || !String(e.expressao || "").trim()) return null;
    var nova = {};
    ["expressao", "literal", "sentido", "categoria", "uso", "exemplo", "fonte"].forEach(function (c) {
      nova[c] = nfc(String(e[c] || "")).trim();
    });
    var vars = Array.isArray(e.variantes) ? e.variantes : [];
    vars = vars.map(function (v) { return nfc(String(v)).trim(); }).filter(Boolean);
    if (vars.indexOf(nova.expressao) < 0) vars.unshift(nova.expressao);
    nova.variantes = vars;
    nova.categoria = nova.categoria || "outras";
    nova._chaves = vars.map(chaveGrega);
    nova._latinas = vars.map(function (v) { return chaveLatina(transliterar(v)); });
    nova._pt = normalizarPt([nova.literal, nova.sentido, nova.categoria, nova.uso].join(" "));
    return nova;
  }
  function IndiceExpressoes(lista) {
    var self = this;
    this.expressoes = (lista || []).map(prepararExpressao).filter(Boolean);
    this.variantes = []; this.porPrimeira = new Map();
    this.expressoes.forEach(function (e) {
      var vistos = new Set();
      e.variantes.forEach(function (v) {
        var ch = (v.match(RE_PALAVRA) || []).map(chaveGrega).filter(Boolean);
        var id = ch.join("\u0001");
        if (!ch.length || vistos.has(id)) return;
        vistos.add(id);
        var item = [ch, ch.join(" "), e];
        self.variantes.push(item);
        if (!self.porPrimeira.has(ch[0])) self.porPrimeira.set(ch[0], []);
        self.porPrimeira.get(ch[0]).push(item);
      });
    });
    this.multiplas = this.variantes.filter(function (v) { return v[0].length >= 2; });
  }
  IndiceExpressoes.prototype.categorias = function () {
    var ordem = [];
    this.expressoes.forEach(function (e) { if (ordem.indexOf(e.categoria) < 0) ordem.push(e.categoria); });
    return ordem;
  };
  var LIMIAR = 0.85;
  function mesmaTupla(a, b) {
    if (a.length !== b.length) return false;
    for (var i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
    return true;
  }
  function acharExpressoes(texto, indice, limiar) {
    limiar = limiar === undefined ? LIMIAR : limiar;
    if (!indice || !indice.variantes.length) return [];
    var pal = palavrasComPosicao(texto), ch = pal.map(function (p) { return chaveGrega(p[2]); });
    var n = pal.length, achados = [], i = 0;
    function maior(c, m) { return m === null || cmpTupla(c.slice(0, 3), m.slice(0, 3)) > 0; }
    while (i < n) {
      var melhor = null;
      (indice.porPrimeira.get(ch[i]) || []).forEach(function (it) {
        var k = it[0].length;
        if (mesmaTupla(ch.slice(i, i + k), it[0])) {
          var c = [k, 1, 1.0, it[2]];
          if (maior(c, melhor)) melhor = c;
        }
      });
      indice.multiplas.forEach(function (it) {
        var k = it[0].length, vt = it[1];
        if (i + k > n || (melhor && cmpTupla([k, 0], melhor.slice(0, 2)) <= 0)) return;
        var janela = ch.slice(i, i + k).join(" ");
        if (!janela || janela[0] !== vt[0]) return;
        var lj = Array.from(janela).length, lv = Array.from(vt).length;
        if (Math.abs(lj - lv) > Math.max(2, Math.floor(lv / 5))) return;
        var sm = new SequenceMatcher(janela, vt);
        if (sm.realQuickRatio() < limiar || sm.quickRatio() < limiar) return;
        var r = sm.ratio();
        if (r >= limiar) {
          var c = [k, 0, r, it[2]];
          if (maior(c, melhor)) melhor = c;
        }
      });
      if (melhor) {
        var k = melhor[0];
        achados.push({ inicio: pal[i][0], fim: pal[i + k - 1][1], expressao: melhor[3],
                       exato: !!melhor[1], semelhanca: Math.round(melhor[2] * 1000) / 1000 });
        i += k;
      } else i++;
    }
    return achados;
  }
  function filtrarExpressoes(expressoes, consulta, idioma) {
    var q = nfc(consulta).trim();
    if (!q) return expressoes.slice();
    var kg, kl, pal;
    if (temGrego(q)) {
      kg = chaveGrega(q);
      pal = idioma === "el" ? normalizarPt(q).split(" ").filter(Boolean) : [];
      return expressoes.filter(function (e) {
        return (kg && e._chaves.some(function (k) { return k.indexOf(kg) >= 0; })) ||
               (pal.length && pal.every(function (p) { return e._pt.indexOf(p) >= 0; }));
      });
    }
    kg = chaveGrega(latimParaGrego(q)); kl = chaveLatina(q);
    pal = normalizarPt(q).split(" ").filter(Boolean);
    return expressoes.filter(function (e) {
      return (kg && Array.from(kg).length >= 2 && e._chaves.some(function (k) { return k.indexOf(kg) >= 0; })) ||
             (kl && Array.from(kl).length >= 2 && e._latinas.some(function (k) { return k.indexOf(kl) >= 0; })) ||
             (pal.length && pal.every(function (p) { return e._pt.indexOf(p) >= 0; }));
    });
  }

  // ------------------------------------------------------- tradução aproximada
  function resumirSignificado(sig) {
    var sem = sig.replace(/\([^)]*\)|（[^）]*）/g, " ");
    var primeiro = sem.split(/[,;，；、،؛]/)[0];
    primeiro = primeiro.split(/\s+/).filter(Boolean).join(" ").replace(/^[ .]+|[ .]+$/g, "");
    return primeiro || sig.trim();
  }
  // ---- caso e voz na tradução aproximada (igual a _glosa_flexionada em ploion.py)
  var CASOS_GLOSA = ["nominative", "genitive", "dative", "accusative", "vocative"];
  var PRONOMES_CASO = {
    "ἐγώ": { genitive: "de mim", dative: "a mim", accusative: "me" },
    "σύ": { genitive: "de ti", dative: "a ti", accusative: "te" },
    "ἡμεῖς": { genitive: "de nós", dative: "a nós", accusative: "nos" },
    "ὑμεῖς": { genitive: "de vós", dative: "a vós", accusative: "vos" }
  };
  var MODELO_CASO = { genitive: "de {}", dative: "a {}", vocative: "ó {}" };
  // αὐτός nos casos oblíquos: caso e gênero/número pela forma (depois de preposição, "ele")
  var AUTOS_FORMAS = { "αὐτοῦ": ["genitive", 0], "αὐτῷ": ["dative", 0], "αὐτόν": ["accusative", 0],
    "αὐτῆς": ["genitive", 1], "αὐτῇ": ["dative", 1], "αὐτήν": ["accusative", 1],
    "αὐτῶν": ["genitive", 2], "αὐτοῖς": ["dative", 2], "αὐτούς": ["accusative", 2],
    "αὐταῖς": ["dative", 3], "αὐτάς": ["accusative", 3] };
  var AUTOS_CASO = { genitive: ["dele", "dela", "deles", "delas"],
    dative: ["a ele", "a ela", "a eles", "a elas"], accusative: ["ele", "ela", "eles", "elas"] };
  // contrações da glosa (iguais a REGRAS_CONTRACAO em ploion.py)
  var REGRAS_CONTRACAO = "de o>do|a o>ao|de a>da|a a>à|de os>dos|a os>aos|de as>das|a as>às|" +
    "em o>no|em a>na|em os>nos|em as>nas|por o>pelo|por a>pela|por os>pelos|por as>pelas";
  var VOGAIS_ELISAO = "aeiouhàáâäãåæèéêëìíîïòóôöõøœùúûü";
  var ARTIGOS_GLOSA = ["o", "a", "os", "as"];
  var ARTIGO_FORMAS = { "ὁ": 0, "τοῦ": 0, "τῷ": 0, "τόν": 0, "τό": 0, "ἡ": 1, "τῆς": 1, "τῇ": 1, "τήν": 1,
    "οἱ": 2, "τῶν": 2, "τοῖς": 2, "τούς": 2, "τά": 2, "αἱ": 3, "ταῖς": 3, "τάς": 3 };
  function formaAguda(p) { return p.toLowerCase().normalize("NFD").replace(/\u0300/g, "\u0301").normalize("NFC"); }
  var ARTIGO_NA_GRAM = /(?:^|[\s,;])(?:ὁ|ἡ|τό|οἱ|αἱ|τά)(?:$|[\s,;])/;
  function idem(t) { return t; }
  Dicionario.prototype.tracos = function (p, v) {
    if (!this.flexoes || !v) return [null, null];
    var ids = [], an = this.flexoes.analises;  // só formas idênticas (θεά não casa com θεᾷ)
    this.flexionadas(p, true).forEach(function (x) {
      if (x[0] === v) String(x[2]).split(",").forEach(function (i) { if (/^\d+$/.test(i)) ids.push(+i); });
    });
    var analises = ids.filter(function (i) { return i >= 0 && i < an.length; })
      .map(function (i) { return an[i].split(/\s+/).filter(Boolean); });
    analises = semDuais(analises);
    if (!analises.length) return [casoNomeProprio(p, v, this._td || idem), null];
    var casos = new Set(), ok = true;
    analises.forEach(function (a) {
      if (!ok) return;
      var c = a.filter(function (t) { return CASOS_GLOSA.indexOf(t) >= 0; });
      if (c.length !== 1 || a.indexOf("participle") >= 0 || a.indexOf("infinitive") >= 0) { ok = false; return; }
      casos.add(c[0]);
    });
    var caso = ok && casos.size === 1 ? Array.from(casos)[0] : null;
    var voz = analises.every(function (a) { return a.indexOf("passive") >= 0 || a.indexOf("mediopassive") >= 0; }) ? "passiva" : null;
    return [caso, voz];
  };
  // caso de um nome próprio pela posição na lista de formas (genitivo, dativo, acusativo, vocativo)
  function casoNomeProprio(palavra, v, td) {
    td = td || idem;
    if (!v || ["nome próprio", td("nome próprio")].indexOf(v.classe || "") < 0) return null;
    var formas = (v.formas || []).map(nfc), p = nfc(nfd(palavra).split(GRAVE).join(AGUDO));
    var vezes = formas.filter(function (f) { return f === p; }).length;
    if (formas.length < 3 || formas.length > 4 || vezes !== 1) return null;
    return PYM._CASOS_FORMAS_NOME[formas.indexOf(p)];
  }
  function tipoGlosa(v, td) {
    var classe = v.classe || "", tipos = [["nome", "substantivo"], ["nome", "nome próprio"], ["pronome", "pronome"],
      ["artigo", "artigo"], ["prep", "preposição"], ["verbo", "verbo"]];
    for (var i = 0; i < tipos.length; i++)
      if (classe === tipos[i][1] || classe === td(tipos[i][1])) return tipos[i][0];
    if ((classe === "não informada" || classe === td("não informada")) && ARTIGO_NA_GRAM.test(v.gram || "")) return "nome";
    return null;
  }
  function glosaFlexionada(dic, p, v, regente, tr, td) {
    var sigs = v.significados && v.significados.length ? v.significados : [""];
    if (v.lema === "ὦ") return [resumirSignificado(sigs[0]), "vocative"];  // ὦ já é o "ó" do vocativo
    var tipo = tipoGlosa(v, td), cv = ["nome", "pronome", "artigo", "verbo"].indexOf(tipo) >= 0 ? dic.tracos(p, v) : [null, null];
    var caso = cv[0], voz = cv[1], glosa;
    if (tipo === "verbo") {
      if (voz && !/(μαι|μην)$/.test(v.lema)) {  // depoentes já têm sentido próprio
        var i = v.i_passiva;
        if (typeof i === "number" && i >= 0 && i < sigs.length) return [resumirSignificado(sigs[i]), null];
        return [tr("{} (passiva)").split("{}").join(resumirSignificado(sigs[0])), null];
      }
      return [resumirSignificado(sigs[0]), null];
    }
    glosa = resumirSignificado(sigs[0]);
    if (tipo === "prep") return [glosa, "prep"];
    var forma = formaAguda(p);
    if (tipo === "artigo" && v.lema === "ὁ" && ARTIGO_FORMAS.hasOwnProperty(forma))
      glosa = tr(ARTIGOS_GLOSA[ARTIGO_FORMAS[forma]]);
    if (tipo !== "nome" && tipo !== "pronome" && tipo !== "artigo") return [glosa, tipo === null ? regente : null];
    if (POSSESSIVOS_GR.indexOf(v.lema) >= 0) return [glosa, regente];
    if (tipo === "pronome" && v.lema === "αὐτός" && (regente === null || regente === "prep") &&
        AUTOS_FORMAS.hasOwnProperty(forma)) {
      var af = AUTOS_FORMAS[forma];
      return [tr(AUTOS_CASO[regente === "prep" ? "accusative" : af[0]][af[1]]), null];
    }
    if (tipo === "pronome" && PRONOMES_CASO.hasOwnProperty(v.lema) && caso && PRONOMES_CASO[v.lema][caso]) {
      if (regente === "prep") return [glosa, null];
      return [tr(PRONOMES_CASO[v.lema][caso]), null];
    }
    if (!MODELO_CASO.hasOwnProperty(caso) || regente === "prep" || regente === caso)
      return [glosa, tipo === "artigo" ? regente : null];
    return [tr(MODELO_CASO[caso]).split("{}").join(glosa), tipo === "artigo" ? caso : null];
  }

  function regrasContracao(tr) {
    var regras = [];
    tr(REGRAS_CONTRACAO).split("|").forEach(function (r) {
      var k = r.indexOf(">");
      if (k <= 0) return;
      var antes = r.slice(0, k), depois = r.slice(k + 1), vogal = /\/V$/.test(depois);
      regras.push([antes, vogal ? depois.slice(0, -2) : depois, vogal]);
    });
    return regras;
  }
  function ehVogal(c) { return !!c && VOGAIS_ELISAO.indexOf(c.toLowerCase()) >= 0; }
  // --- tabelas geradas a partir de ploion.py (tools/js/gerar_g0.py); não editar à mão ---
  function pyReviver(v) {
    if (Array.isArray(v)) return v.map(pyReviver);
    if (v && typeof v === "object") {
      if (v.__set__) return new Set(v.__set__.map(pyReviver));
      if (v.__re__ !== undefined) return v.__re__;
      if (v.__dict__) { var m = {}; v.__dict__.forEach(function (kv) { m[typeof kv[0] === "number" ? String.fromCharCode(kv[0]) : kv[0]] = pyReviver(kv[1]); }); return m; }
      var o = {}; Object.keys(v).forEach(function (k) { o[k] = pyReviver(v[k]); }); return o;
    }
    return v;
  }
  var PYD = pyReviver({"mod":{"LEGENDA_FEIJOADA":"A feijoada, o prato mais querido do Brasil: feijão-preto cozido com carnes, servido com arroz, couve, farofa, torresmo e vinagrete. (Foto do autor, antes de comer.)","CONTRACAO_PRONOME_PT":"de ele>dele|de ela>dela|de eles>deles|de elas>delas|em ele>nele|em ela>nela|em eles>neles|em elas>nelas|de este>deste|de esta>desta|de estes>destes|de estas>destas|em este>neste|em esta>nesta|em estes>nestes|em estas>nestas|de aquele>daquele|de aquela>daquela|de aqueles>daqueles|de aquelas>daquelas|em aquele>naquele|em aquela>naquela|em aqueles>naqueles|em aquelas>naquelas|a aquele>àquele|a aquela>àquela|a aqueles>àqueles|a aquelas>àquelas","_PT_PESSOAS":[[1,false],[2,false],[3,false],[1,true],[2,true],[3,true]],"_PT_REFLEXIVO":["me","te","se","nos","vos","se"],"_PT_TERM":{"ar":{"pres":["o","as","a","amos","ais","am"],"impf":["ava","avas","ava","ávamos","áveis","avam"],"perf":["ei","aste","ou","amos","astes","aram"],"subj":["e","es","e","emos","eis","em"],"simp":["asse","asses","asse","ássemos","ásseis","assem"],"ger":"ando","part":"ado","imp2":"ai"},"er":{"pres":["o","es","e","emos","eis","em"],"impf":["ia","ias","ia","íamos","íeis","iam"],"perf":["i","este","eu","emos","estes","eram"],"subj":["a","as","a","amos","ais","am"],"simp":["esse","esses","esse","êssemos","êsseis","essem"],"ger":"endo","part":"ido","imp2":"ei"},"ir":{"pres":["o","es","e","imos","is","em"],"impf":["ia","ias","ia","íamos","íeis","iam"],"perf":["i","iste","iu","imos","istes","iram"],"subj":["a","as","a","amos","ais","am"],"simp":["isse","isses","isse","íssemos","ísseis","issem"],"ger":"indo","part":"ido","imp2":"i"}},"_PT_FUT":["ei","ás","á","emos","eis","ão"],"_PT_COND":["ia","ias","ia","íamos","íeis","iam"],"_PT_IRREG":{"ser":{"pres":"sou és é somos sois são","impf":"era eras era éramos éreis eram","perf":"fui foste foi fomos fostes foram","subj":"seja sejas seja sejamos sejais sejam","simp":"fosse fosses fosse fôssemos fôsseis fossem","ger":"sendo","part":"sido","imp":"sê sede"},"estar":{"pres":"estou estás está estamos estais estão","perf":"estive estiveste esteve estivemos estivestes estiveram","subj":"esteja estejas esteja estejamos estejais estejam","simp":"estivesse estivesses estivesse estivéssemos estivésseis estivessem","imp":"está estai"},"ter":{"pres":"tenho tens tem temos tendes têm","impf":"tinha tinhas tinha tínhamos tínheis tinham","perf":"tive tiveste teve tivemos tivestes tiveram","subj":"tenha tenhas tenha tenhamos tenhais tenham","simp":"tivesse tivesses tivesse tivéssemos tivésseis tivessem","imp":"tem tende"},"haver":{"pres":"hei hás há havemos haveis hão","perf":"houve houveste houve houvemos houvestes houveram","subj":"haja hajas haja hajamos hajais hajam","simp":"houvesse houvesses houvesse houvéssemos houvésseis houvessem"},"ir":{"pres":"vou vais vai vamos ides vão","impf":"ia ias ia íamos íeis iam","perf":"fui foste foi fomos fostes foram","subj":"vá vás vá vamos vades vão","simp":"fosse fosses fosse fôssemos fôsseis fossem","imp":"vai ide"},"vir":{"pres":"venho vens vem vimos vindes vêm","impf":"vinha vinhas vinha vínhamos vínheis vinham","perf":"vim vieste veio viemos viestes vieram","subj":"venha venhas venha venhamos venhais venham","simp":"viesse viesses viesse viéssemos viésseis viessem","ger":"vindo","part":"vindo","imp":"vem vinde"},"fazer":{"pres":"faço fazes faz fazemos fazeis fazem","perf":"fiz fizeste fez fizemos fizestes fizeram","subj":"faça faças faça façamos façais façam","simp":"fizesse fizesses fizesse fizéssemos fizésseis fizessem","fut":"far","part":"feito","imp":"faze fazei"},"dizer":{"pres":"digo dizes diz dizemos dizeis dizem","perf":"disse disseste disse dissemos dissestes disseram","subj":"diga digas diga digamos digais digam","simp":"dissesse dissesses dissesse disséssemos dissésseis dissessem","fut":"dir","part":"dito","imp":"dize dizei"},"trazer":{"pres":"trago trazes traz trazemos trazeis trazem","perf":"trouxe trouxeste trouxe trouxemos trouxestes trouxeram","subj":"traga tragas traga tragamos tragais tragam","simp":"trouxesse trouxesses trouxesse trouxéssemos trouxésseis trouxessem","fut":"trar","imp":"traze trazei"},"ver":{"pres":"vejo vês vê vemos vedes veem","perf":"vi viste viu vimos vistes viram","subj":"veja vejas veja vejamos vejais vejam","simp":"visse visses visse víssemos vísseis vissem","part":"visto","imp":"vê vede"},"dar":{"pres":"dou dás dá damos dais dão","perf":"dei deste deu demos destes deram","subj":"dê dês dê demos deis deem","simp":"desse desses desse déssemos désseis dessem","imp":"dá dai"},"saber":{"pres":"sei sabes sabe sabemos sabeis sabem","perf":"soube soubeste soube soubemos soubestes souberam","subj":"saiba saibas saiba saibamos saibais saibam","simp":"soubesse soubesses soubesse soubéssemos soubésseis soubessem"},"poder":{"pres":"posso podes pode podemos podeis podem","perf":"pude pudeste pôde pudemos pudestes puderam","subj":"possa possas possa possamos possais possam","simp":"pudesse pudesses pudesse pudéssemos pudésseis pudessem"},"querer":{"pres":"quero queres quer queremos quereis querem","perf":"quis quiseste quis quisemos quisestes quiseram","subj":"queira queiras queira queiramos queirais queiram","simp":"quisesse quisesses quisesse quiséssemos quisésseis quisessem"},"pôr":{"pres":"ponho pões põe pomos pondes põem","impf":"punha punhas punha púnhamos púnheis punham","perf":"pus puseste pôs pusemos pusestes puseram","subj":"ponha ponhas ponha ponhamos ponhais ponham","simp":"pusesse pusesses pusesse puséssemos pusésseis pusessem","fut":"por","ger":"pondo","part":"posto","imp":"põe ponde"},"ler":{"pres":"leio lês lê lemos ledes leem","subj":"leia leias leia leiamos leiais leiam","imp":"lê lede"},"crer":{"pres":"creio crês crê cremos credes creem","subj":"creia creias creia creiamos creiais creiam","imp":"crê crede"},"caber":{"pres":"caibo cabes cabe cabemos cabeis cabem","perf":"coube coubeste coube coubemos coubestes couberam","subj":"caiba caibas caiba caibamos caibais caibam","simp":"coubesse coubesses coubesse coubéssemos coubésseis coubessem"},"valer":{"pres":"valho vales vale valemos valeis valem","subj":"valha valhas valha valhamos valhais valham"},"perder":{"pres":"perco perdes perde perdemos perdeis perdem","subj":"perca percas perca percamos percais percam"},"pedir":{"pres":"peço pedes pede pedimos pedis pedem","subj":"peça peças peça peçamos peçais peçam"},"medir":{"pres":"meço medes mede medimos medis medem","subj":"meça meças meça meçamos meçais meçam"},"ouvir":{"pres":"ouço ouves ouve ouvimos ouvis ouvem","subj":"ouça ouças ouça ouçamos ouçais ouçam"},"rir":{"pres":"rio ris ri rimos rides riem","subj":"ria rias ria riamos riais riam","perf":"ri riste riu rimos ristes riram","imp":"ri ride"},"odiar":{"pres":"odeio odeias odeia odiamos odiais odeiam","subj":"odeie odeies odeie odiemos odieis odeiem"},"ansiar":{"pres":"anseio anseias anseia ansiamos ansiais anseiam","subj":"anseie anseies anseie ansiemos ansieis anseiem"},"construir":{"pres":"construo constróis constrói construímos construís constroem"},"destruir":{"pres":"destruo destróis destrói destruímos destruís destroem"},"requerer":{"pres":"requeiro requeres requer requeremos requereis requerem","subj":"requeira requeiras requeira requeiramos requeirais requeiram"},"prover":{"pres":"provejo provês provê provemos provedes proveem","subj":"proveja provejas proveja provejamos provejais provejam"},"jazer":{"pres":"jazo jazes jaz jazemos jazeis jazem"},"doer":{"pres":"doo dóis dói doemos doeis doem"},"moer":{"pres":"moo móis mói moemos moeis moem"},"reunir":{"pres":"reúno reúnes reúne reunimos reunis reúnem","subj":"reúna reúnas reúna reunamos reunais reúnam"},"proibir":{"pres":"proíbo proíbes proíbe proibimos proibis proíbem","subj":"proíba proíbas proíba proibamos proibais proíbam"},"abrir":{"part":"aberto"},"cobrir":{"part":"coberto"},"escrever":{"part":"escrito"},"morrer":{},"nascer":{}},"_PT_COMPOSTOS":{"pôr":null,"ter":["de","con","ob","man","re","abs","entre","sus"],"vir":["con","inter","pro","sobre","ad"],"fazer":["des","satis","re","contra"],"dizer":["pre","contra","bem","mal","des"],"ver":["pre","re","ante","entre"],"ler":["re"],"crer":["des"],"rir":["sor"],"pedir":["des","im","ex"],"trazer":["re"]},"_PT_E_I":["sentir","mentir","seguir","servir","vestir","ferir","preferir","repetir","despir","competir","advertir","divertir","digerir","conseguir","perseguir","prosseguir","investir","sugerir","inserir","conferir","transferir","referir","proferir","aderir","agredir","progredir","prevenir","refletir","ressentir","consentir","pressentir","desmentir","revestir","travestir","inferir","interferir","deferir","diferir","impelir","repelir","expelir","compelir","seguir","gerir","ingerir"],"_PT_O_U":["dormir","cobrir","descobrir","encobrir","recobrir","tossir","engolir"],"_PT_U_O":["subir","fugir","sacudir","consumir","cuspir","acudir","sumir","bulir","escapulir"],"_PT_FEMININOS":{"__set__":["alma","análise","apoteose","arte","atriz","ave","base","canção","carne","catástrofe","chave","cicatriz","cidade","classe","clave","codorniz","colher","cor","corrente","crise","cruz","doença","dor","eclipse","elipse","escravidão","escuridão","espécie","estação","estrela","face","fase","febre","flor","fome","fonte","foz","frase","frente","fé","gente","grade","gratidão","grei","greve","hidra","hoste","hélice","idade","imagem","imperatriz","irmã","lebre","lei","lente","lição","luz","lã","manhã","mansão","matriz","maçã","mente","meretriz","morte","mulher","multidão","mãe","mão","nave","nação","neve","noite","noz","nuvem","opinião","ordem","origem","paixão","parede","paz","pele","perdiz","planície","plebe","ponte","prisão","prole","raiz","razão","rede","região","religião","romã","rã","sebe","sede","semente","serpente","servidão","solidão","sorte","superfície","sé","série","síntese","tarde","tese","tez","torre","tosse","tribo","verdade","vez","viagem","virgem","visão","vontade","voz","árvore"]},"_PT_MASCULINOS":{"__set__":["alemão","algodão","argonauta","aroma","astronauta","atleta","axioma","bastão","caminhão","capitão","carisma","chão","cidadão","cinema","cisma","clima","cometa","coração","cristão","cão","dia","diadema","dilema","diploma","dogma","drama","déspota","emblema","enigma","escorpião","esquema","estigma","estratagema","fantasma","feijão","grão","guia","hipócrita","idioma","idiota","irmão","jesuíta","ladrão","lema","leão","limão","mamão","mapa","monarca","monograma","nauta","panorama","papa","paradigma","patriarca","peão","pirata","planeta","poema","poeta","prisma","problema","profeta","programa","pária","pão","sabão","sintoma","sistema","sótão","telefonema","tema","teorema","tetrarca","trema","trovão","verão","órgão"]},"_PT_INVARIAVEIS":{"__set__":["atlas","bíceps","fênix","lápis","pires","três","tênis","tórax","vírus","ônibus","ônix"]},"_PT_PREP":{"__set__":["a","ante","ao","aos","após","até","com","como","contra","da","das","de","desde","do","dos","e","em","entre","na","nas","no","nos","ou","para","pela","pelo","perante","por","que","sem","sob","sobre","à","às"]},"_PT_FIXAS":{"__set__":["bem","já","mais","mal","menos","muito","nunca","não","pouco","sempre","tão"]},"_PT_ARTIGOS":{"o":[false,false],"a":[true,false],"os":[false,true],"as":[true,true]},"_PT_COMUNS":["ista","ita","ota","ata","eta","arca","persa","cida","ícola","nauta","ense","ante","ente","inte","crata","grafo","ólogo","jovem","colega","hóspede","cliente","intérprete","mártir","herege","dote"],"_PT_NAO_FLEXIONA":{"__set__":["com","contra","de","em","entre","para","por","que","sem","sob","sobre"]},"_GR_TEMPOS":{"present":"pres","imperfect":"impf","aorist":"aor","perfect":"perf","pluperfect":"mqp","future":"fut","future-perfect":"fut"},"_GR_MODOS":["indicative","subjunctive","optative","imperative","infinitive","participle"],"_GR_PREVERBIOS":["αμφι","αντι","απο","δια","εισ","εκ","εξ","εν","επι","κατα","μετα","παρα","περι","προ","προσ","συν","υπερ","υπο","ανα"],"_GR_DESASPIRA":{"φ":"π","θ":"τ","χ":"κ"},"_GR_TEMATICAS":["ομεθα","ουσιν","ονται","ουμεν","ουμαι","ειται","ομεν","ουσι","ομαι","εσθε","εται","ειτε","ωσιν","εις","ετε","ωσι","ει","ω","η"],"_GR_LEMA_FIM":["ομαι","υμι","ημι","ωμι","αω","εω","οω","ω","ουμαι","ωμαι","μαι"],"_PT_TEMPO_IND":{"pres":"pres","impf":"impf","aor":"perf","perf":"perf","mqp":"mqp","fut":"fut"},"_PT_PART_PASSIVA":{"salvar":"salvo","soltar":"solto","ganhar":"ganho","gastar":"gasto","pagar":"pago","aceitar":"aceito","entregar":"entregue","matar":"morto","prender":"preso","acender":"aceso","eleger":"eleito","imprimir":"impresso","expulsar":"expulso","extinguir":"extinto","morrer":"morto","suspender":"suspenso","benzer":"bento","limpar":"limpo","secar":"seco","fartar":"farto","corromper":"corrupto","submergir":"submerso","inserir":"inserto","omitir":"omisso","salvar-se":"salvo","libertar":"liberto","envolver":"envolto","isentar":"isento","juntar":"junto","enxugar":"enxuto","aceitar-se":"aceito"},"_GR_PARTICIPIOS":[["θεισαισ","θεισ","dative",true,"f"],["ουσαισ","ων","dative",true,"f"],["ουντοσ","ων","genitive",false,"m"],["ουντεσ","ων","nominative",true,"m"],["ουντων","ων","genitive",true,"m"],["ουντασ","ων","accusative",true,"m"],["ουσαισ","ων","dative",true,"f"],["σαντοσ","σασ","genitive",false,"m"],["σαντεσ","σασ","nominative",true,"m"],["σαντων","σασ","genitive",true,"m"],["σαντασ","σασ","accusative",true,"m"],["σασαισ","σασ","dative",true,"f"],["ξαντοσ","ξασ","genitive",false,"m"],["ξαντεσ","ξασ","nominative",true,"m"],["ξαντων","ξασ","genitive",true,"m"],["ξαντασ","ξασ","accusative",true,"m"],["ξασαισ","ξασ","dative",true,"f"],["ψαντοσ","ψασ","genitive",false,"m"],["ψαντεσ","ψασ","nominative",true,"m"],["ψαντων","ψασ","genitive",true,"m"],["ψαντασ","ψασ","accusative",true,"m"],["ψασαισ","ψασ","dative",true,"f"],["θεντοσ","θεισ","genitive",false,"m"],["θεντεσ","θεισ","nominative",true,"m"],["θεντων","θεισ","genitive",true,"m"],["θεντασ","θεισ","accusative",true,"m"],["θεισησ","θεισ","genitive",false,"f"],["θεισαν","θεισ","accusative",false,"f"],["θεισαι","θεισ","nominative",true,"f"],["θεισων","θεισ","genitive",true,"f"],["θεισασ","θεισ","accusative",true,"f"],["θεισιν","θεισ","dative",true,"m"],["κυιαισ","κωσ","dative",true,"f"],["μενοισ","μενοσ","dative",true,"m"],["μενουσ","μενοσ","accusative",true,"m"],["μεναισ","μενοσ","dative",true,"f"],["οντοσ","ων","genitive",false,"m"],["οντεσ","ων","nominative",true,"m"],["οντων","ων","genitive",true,"m"],["οντασ","ων","accusative",true,"m"],["ουσησ","ων","genitive",false,"f"],["ουσαν","ων","accusative",false,"f"],["ουσαι","ων","nominative",true,"f"],["ουσων","ων","genitive",true,"f"],["ουσασ","ων","accusative",true,"f"],["ουσιν","ων","dative",true,"m"],["ουντι","ων","dative",false,"m"],["ουντα","ων","accusative",false,"m"],["ουσησ","ων","genitive",false,"f"],["ουσαν","ων","accusative",false,"f"],["ουσαι","ων","nominative",true,"f"],["ουσων","ων","genitive",true,"f"],["ουσασ","ων","accusative",true,"f"],["ουσιν","ων","dative",true,"m"],["ωντοσ","ων","genitive",false,"m"],["ωντεσ","ων","nominative",true,"m"],["ωντων","ων","genitive",true,"m"],["ωντασ","ων","accusative",true,"m"],["ωσαισ","ων","dative",true,"f"],["σαντι","σασ","dative",false,"m"],["σαντα","σασ","accusative",false,"m"],["σασησ","σασ","genitive",false,"f"],["σασαν","σασ","accusative",false,"f"],["σασαι","σασ","nominative",true,"f"],["σασων","σασ","genitive",true,"f"],["σασασ","σασ","accusative",true,"f"],["σασιν","σασ","dative",true,"m"],["ξαντι","ξασ","dative",false,"m"],["ξαντα","ξασ","accusative",false,"m"],["ξασησ","ξασ","genitive",false,"f"],["ξασαν","ξασ","accusative",false,"f"],["ξασαι","ξασ","nominative",true,"f"],["ξασων","ξασ","genitive",true,"f"],["ξασασ","ξασ","accusative",true,"f"],["ξασιν","ξασ","dative",true,"m"],["ψαντι","ψασ","dative",false,"m"],["ψαντα","ψασ","accusative",false,"m"],["ψασησ","ψασ","genitive",false,"f"],["ψασαν","ψασ","accusative",false,"f"],["ψασαι","ψασ","nominative",true,"f"],["ψασων","ψασ","genitive",true,"f"],["ψασασ","ψασ","accusative",true,"f"],["ψασιν","ψασ","dative",true,"m"],["θεντι","θεισ","dative",false,"m"],["θεντα","θεισ","accusative",false,"m"],["θεισα","θεισ","nominative",false,"f"],["θειση","θεισ","dative",false,"f"],["θεισι","θεισ","dative",true,"m"],["κοτοσ","κωσ","genitive",false,"m"],["κοτεσ","κωσ","nominative",true,"m"],["κοτων","κωσ","genitive",true,"m"],["κοτασ","κωσ","accusative",true,"m"],["κυιασ","κωσ","genitive",false,"f"],["κυιαν","κωσ","accusative",false,"f"],["κυιαι","κωσ","nominative",true,"f"],["κυιων","κωσ","genitive",true,"f"],["κοσιν","κωσ","dative",true,"m"],["μενου","μενοσ","genitive",false,"m"],["μενον","μενοσ","accusative",false,"m"],["μενοι","μενοσ","nominative",true,"m"],["μενων","μενοσ","genitive",true,"m"],["μενησ","μενοσ","genitive",false,"f"],["μενην","μενοσ","accusative",false,"f"],["μεναι","μενοσ","nominative",true,"f"],["μενασ","μενοσ","accusative",true,"f"],["οντι","ων","dative",false,"m"],["οντα","ων","accusative",false,"m"],["ουσα","ων","nominative",false,"f"],["ουση","ων","dative",false,"f"],["ουσι","ων","dative",true,"m"],["ουσα","ων","nominative",false,"f"],["ουση","ων","dative",false,"f"],["ουσι","ων","dative",true,"m"],["ωντι","ων","dative",false,"m"],["ωντα","ων","accusative",false,"m"],["ωσησ","ων","genitive",false,"f"],["ωσαν","ων","accusative",false,"f"],["ωσαι","ων","nominative",true,"f"],["ωσων","ων","genitive",true,"f"],["ωσασ","ων","accusative",true,"f"],["ωσιν","ων","dative",true,"m"],["σασα","σασ","nominative",false,"f"],["σαση","σασ","dative",false,"f"],["σασι","σασ","dative",true,"m"],["ξασα","ξασ","nominative",false,"f"],["ξαση","ξασ","dative",false,"f"],["ξασι","ξασ","dative",true,"m"],["ψασα","ψασ","nominative",false,"f"],["ψαση","ψασ","dative",false,"f"],["ψασι","ψασ","dative",true,"m"],["κοτι","κωσ","dative",false,"m"],["κοτα","κωσ","accusative",false,"m"],["κυια","κωσ","nominative",false,"f"],["κοσι","κωσ","dative",true,"m"],["μενω","μενοσ","dative",false,"m"],["μενη","μενοσ","nominative",false,"f"],["μενα","μενοσ","nominative",true,"n"],["ωσα","ων","nominative",false,"f"],["ωση","ων","dative",false,"f"],["ωσι","ων","dative",true,"m"]],"_FIM_INFINITIVO":[["σασθαι","aor","media"],["ξασθαι","aor","media"],["ψασθαι","aor","media"],["σεσθαι","fut","media"],["ξεσθαι","fut","media"],["εισθαι","pres","media"],["ουσθαι","pres","media"],["θηναι","aor","passiva"],["εσθαι","pres","media"],["ασθαι","pres","media"],["κεναι","perf",null],["σειν","fut",null],["ξειν","fut",null],["ψειν","fut",null],["ειν","pres",null],["σαι","aor",null],["ξαι","aor",null],["ψαι","aor",null]],"_LEMA_INFINITIVO":["ω","ομαι","εω","αω","οω","εομαι","αομαι","οομαι"],"_ENCURTA":{"η":["ε","α"],"ω":["ο"]},"AUTOS_NOM_PT":{"αὐτός":0,"αὐτή":1,"αὐτοί":2,"αὐταί":3},"AUTOS_MESMO_PT":["mesmo","mesma","mesmos","mesmas"],"AUTOS_PROPRIO_PT":["próprio","própria","próprios","próprias"],"AUTOS_PESSOA_PT":{"ἐγώ":"eu","σύ":"tu","ἡμεῖς":"nós","ὑμεῖς":"vós"},"AUTOS_GLOSAS":{"pt":{"mesmo":["mesmo","mesma","mesmos","mesmas"],"pessoa":{"ele":["ele mesmo","ela mesma","eles mesmos","elas mesmas"],"eu":["eu mesmo","eu mesma","eu mesmo","eu mesma"],"tu":["tu mesmo","tu mesma","tu mesmo","tu mesma"],"nós":["nós mesmos","nós mesmas","nós mesmos","nós mesmas"],"vós":["vós mesmos","vós mesmas","vós mesmos","vós mesmas"]},"junto":{"eu":["mesmo","mesma","mesmos","mesmas"],"tu":["mesmo","mesma","mesmos","mesmas"],"nós":["mesmo","mesma","mesmos","mesmas"],"vós":["mesmo","mesma","mesmos","mesmas"]},"proprio":["próprio {}","própria {}","próprios {}","próprias {}"],"proprio_nome":["o próprio {}","a própria {}","os próprios {}","as próprias {}"],"com":["com ele","com ela","com eles","com elas"]},"en":{"mesmo":["same","same","same","same"],"pessoa":{"ele":["he himself","she herself","they themselves","they themselves"],"eu":["I myself","I myself","I myself","I myself"],"tu":["you yourself","you yourself","you yourself","you yourself"],"nós":["we ourselves","we ourselves","we ourselves","we ourselves"],"vós":["you yourselves","you yourselves","you yourselves","you yourselves"]},"junto":{"eu":["myself","myself","myself","myself"],"tu":["yourself","yourself","yourself","yourself"],"nós":["ourselves","ourselves","ourselves","ourselves"],"vós":["yourselves","yourselves","yourselves","yourselves"]},"proprio":["{} himself","{} herself","{} themselves","{} themselves"],"proprio_nome":["{} himself","{} herself","{} themselves","{} themselves"],"com":["with him","with her","with them","with them"]},"es":{"mesmo":["mismo","misma","mismos","mismas"],"pessoa":{"ele":["él mismo","ella misma","ellos mismos","ellas mismas"],"eu":["yo mismo","yo misma","yo mismo","yo misma"],"tu":["tú mismo","tú misma","tú mismo","tú misma"],"nós":["nosotros mismos","nosotras mismas","nosotros mismos","nosotras mismas"],"vós":["vosotros mismos","vosotras mismas","vosotros mismos","vosotras mismas"]},"junto":{"eu":["mismo","misma","mismos","mismas"],"tu":["mismo","misma","mismos","mismas"],"nós":["mismo","misma","mismos","mismas"],"vós":["mismo","misma","mismos","mismas"]},"proprio":["propio {}","propia {}","propios {}","propias {}"],"proprio_nome":["el propio {}","la propia {}","los propios {}","las propias {}"],"com":["con él","con ella","con ellos","con ellas"]},"fr":{"mesmo":["même","même","mêmes","mêmes"],"pessoa":{"ele":["lui-même","elle-même","eux-mêmes","elles-mêmes"],"eu":["moi-même","moi-même","moi-même","moi-même"],"tu":["toi-même","toi-même","toi-même","toi-même"],"nós":["nous-mêmes","nous-mêmes","nous-mêmes","nous-mêmes"],"vós":["vous-mêmes","vous-mêmes","vous-mêmes","vous-mêmes"]},"junto":{"eu":["moi-même","moi-même","moi-même","moi-même"],"tu":["toi-même","toi-même","toi-même","toi-même"],"nós":["nous-mêmes","nous-mêmes","nous-mêmes","nous-mêmes"],"vós":["vous-mêmes","vous-mêmes","vous-mêmes","vous-mêmes"]},"proprio":["{} lui-même","{} elle-même","{} eux-mêmes","{} elles-mêmes"],"proprio_nome":["{} lui-même","{} elle-même","{} eux-mêmes","{} elles-mêmes"],"com":["avec lui","avec elle","avec eux","avec elles"]},"it":{"mesmo":["medesimo","medesima","medesimi","medesime"],"pessoa":{"ele":["egli stesso","ella stessa","essi stessi","esse stesse"],"eu":["io stesso","io stessa","io stesso","io stessa"],"tu":["tu stesso","tu stessa","tu stesso","tu stessa"],"nós":["noi stessi","noi stesse","noi stessi","noi stesse"],"vós":["voi stessi","voi stesse","voi stessi","voi stesse"]},"junto":{"eu":["stesso","stessa","stessi","stesse"],"tu":["stesso","stessa","stessi","stesse"],"nós":["stesso","stessa","stessi","stesse"],"vós":["stesso","stessa","stessi","stesse"]},"proprio":["{} stesso","{} stessa","{} stessi","{} stesse"],"proprio_nome":["{} stesso","{} stessa","{} stessi","{} stesse"],"com":["con lui","con lei","con loro","con loro"]},"de":{"mesmo":["selbe","selbe","selbe","selbe"],"pessoa":{"ele":["er selbst","sie selbst","sie selbst","sie selbst"],"eu":["ich selbst","ich selbst","ich selbst","ich selbst"],"tu":["du selbst","du selbst","du selbst","du selbst"],"nós":["wir selbst","wir selbst","wir selbst","wir selbst"],"vós":["ihr selbst","ihr selbst","ihr selbst","ihr selbst"]},"junto":{"eu":["selbst","selbst","selbst","selbst"],"tu":["selbst","selbst","selbst","selbst"],"nós":["selbst","selbst","selbst","selbst"],"vós":["selbst","selbst","selbst","selbst"]},"proprio":["{} selbst","{} selbst","{} selbst","{} selbst"],"proprio_nome":["{} selbst","{} selbst","{} selbst","{} selbst"],"com":["mit ihm","mit ihr","mit ihnen","mit ihnen"]},"ru":{"mesmo":["тот же","та же","те же","те же"],"pessoa":{"ele":["он сам","она сама","они сами","они сами"],"eu":["я сам","я сама","я сам","я сама"],"tu":["ты сам","ты сама","ты сам","ты сама"],"nós":["мы сами","мы сами","мы сами","мы сами"],"vós":["вы сами","вы сами","вы сами","вы сами"]},"junto":{"eu":["сам","сама","сами","сами"],"tu":["сам","сама","сами","сами"],"nós":["сам","сама","сами","сами"],"vós":["сам","сама","сами","сами"]},"proprio":["сам {}","сама {}","сами {}","сами {}"],"proprio_nome":["сам {}","сама {}","сами {}","сами {}"],"com":["с ним","с ней","с ними","с ними"]},"el":{"mesmo":["ίδιος","ίδια","ίδιοι","ίδιες"],"pessoa":{"ele":["ο ίδιος","η ίδια","οι ίδιοι","οι ίδιες"],"eu":["εγώ ο ίδιος","εγώ η ίδια","εγώ ο ίδιος","εγώ η ίδια"],"tu":["εσύ ο ίδιος","εσύ η ίδια","εσύ ο ίδιος","εσύ η ίδια"],"nós":["εμείς οι ίδιοι","εμείς οι ίδιες","εμείς οι ίδιοι","εμείς οι ίδιες"],"vós":["εσείς οι ίδιοι","εσείς οι ίδιες","εσείς οι ίδιοι","εσείς οι ίδιες"]},"junto":{"eu":["ο ίδιος","η ίδια","οι ίδιοι","οι ίδιες"],"tu":["ο ίδιος","η ίδια","οι ίδιοι","οι ίδιες"],"nós":["ο ίδιος","η ίδια","οι ίδιοι","οι ίδιες"],"vós":["ο ίδιος","η ίδια","οι ίδιοι","οι ίδιες"]},"proprio":["{} ο ίδιος","{} η ίδια","{} οι ίδιοι","{} οι ίδιες"],"proprio_nome":["ο ίδιος ο {}","η ίδια η {}","οι ίδιοι οι {}","οι ίδιες οι {}"],"com":["μαζί του","μαζί της","μαζί τους","μαζί τους"]},"ja":{"mesmo":["同じ","同じ","同じ","同じ"],"pessoa":{"ele":["彼自身","彼女自身","彼ら自身","彼女ら自身"],"eu":["私自身","私自身","私自身","私自身"],"tu":["あなた自身","あなた自身","あなた自身","あなた自身"],"nós":["私たち自身","私たち自身","私たち自身","私たち自身"],"vós":["あなたたち自身","あなたたち自身","あなたたち自身","あなたたち自身"]},"junto":{"eu":["自身","自身","自身","自身"],"tu":["自身","自身","自身","自身"],"nós":["自身","自身","自身","自身"],"vós":["自身","自身","自身","自身"]},"proprio":["{}自身","{}自身","{}自身","{}自身"],"proprio_nome":["{}自身","{}自身","{}自身","{}自身"],"com":["彼と","彼女と","彼らと","彼女らと"]},"ko":{"mesmo":["같은","같은","같은","같은"],"pessoa":{"ele":["그 자신","그녀 자신","그들 자신","그녀들 자신"],"eu":["나 자신","나 자신","나 자신","나 자신"],"tu":["너 자신","너 자신","너 자신","너 자신"],"nós":["우리 자신","우리 자신","우리 자신","우리 자신"],"vós":["너희 자신","너희 자신","너희 자신","너희 자신"]},"junto":{"eu":["자신","자신","자신","자신"],"tu":["자신","자신","자신","자신"],"nós":["자신","자신","자신","자신"],"vós":["자신","자신","자신","자신"]},"proprio":["{} 자신","{} 자신","{} 자신","{} 자신"],"proprio_nome":["{} 자신","{} 자신","{} 자신","{} 자신"],"com":["그와","그녀와","그들과","그녀들과"]},"zh":{"mesmo":["同一","同一","同一","同一"],"pessoa":{"ele":["他自己","她自己","他们自己","她们自己"],"eu":["我自己","我自己","我自己","我自己"],"tu":["你自己","你自己","你自己","你自己"],"nós":["我们自己","我们自己","我们自己","我们自己"],"vós":["你们自己","你们自己","你们自己","你们自己"]},"junto":{"eu":["自己","自己","自己","自己"],"tu":["自己","自己","自己","自己"],"nós":["自己","自己","自己","自己"],"vós":["自己","自己","自己","自己"]},"proprio":["{}本人","{}本人","{}本人","{}本人"],"proprio_nome":["{}本人","{}本人","{}本人","{}本人"],"com":["和他","和她","和他们","和她们"]},"ar":{"mesmo":["نفسه","نفسها","أنفسهم","أنفسهن"],"pessoa":{"ele":["هو نفسه","هي نفسها","هم أنفسهم","هن أنفسهن"],"eu":["أنا نفسي","أنا نفسي","أنا نفسي","أنا نفسي"],"tu":["أنت نفسك","أنت نفسك","أنت نفسك","أنت نفسك"],"nós":["نحن أنفسنا","نحن أنفسنا","نحن أنفسنا","نحن أنفسنا"],"vós":["أنتم أنفسكم","أنتم أنفسكم","أنتم أنفسكم","أنتم أنفسكم"]},"junto":{"eu":["نفسي","نفسي","نفسي","نفسي"],"tu":["نفسك","نفسك","نفسك","نفسك"],"nós":["أنفسنا","أنفسنا","أنفسنا","أنفسنا"],"vós":["أنفسكم","أنفسكم","أنفسكم","أنفسكم"]},"proprio":["{} نفسه","{} نفسها","{} أنفسهم","{} أنفسهن"],"proprio_nome":["{} نفسه","{} نفسها","{} أنفسهم","{} أنفسهن"],"com":["معه","معها","معهم","معهن"]}},"VERBOS_DIZER_GR":["φημί","λέγω","νομίζω","οἴομαι","ἡγέομαι","δοκέω","ἀκούω","πυνθάνομαι"],"_KO_NUMERAL":{"하나":"한","둘":"두","셋":"세","넷":"네","스물":"스무"},"_RU_2_4":["два","две","три","четыре","оба","обе"],"_RU_5":["пять","шесть","семь","восемь","девять","десять","одиннадцать","двенадцать","двадцать","тридцать","сорок","пятьдесят","сто","тысяча","много","несколько","сколько"],"_RU_IRREG":{"ребёнок":["ребёнка","детей"],"человек":["человека","человек"],"брат":["брата","братьев"],"сын":["сына","сыновей"],"друг":["друга","друзей"],"мать":["матери","матерей"],"дочь":["дочери","дочерей"],"время":["времени","времён"],"имя":["имени","имён"],"день":["дня","дней"],"год":["года","лет"],"сестра":["сестры","сестёр"],"муж":["мужа","мужей"],"отец":["отца","отцов"],"конец":["конца","концов"],"церковь":["церкви","церквей"],"господин":["господина","господ"],"гражданин":["гражданина","граждан"],"глаз":["глаза","глаз"],"раз":["раза","раз"],"солдат":["солдата","солдат"],"деньги":["денег","денег"],"овца":["овцы","овец"],"звезда":["звезды","звёзд"],"жена":["жены","жён"],"слово":["слова","слов"],"море":["моря","морей"],"поле":["поля","полей"],"лицо":["лица","лиц"],"сердце":["сердца","сердец"],"письмо":["письма","писем"],"окно":["окна","окон"],"весна":["весны","вёсен"],"камень":["камня","камней"],"огонь":["огня","огней"],"царь":["царя","царей"],"учитель":["учителя","учителей"],"конь":["коня","коней"],"корабль":["корабля","кораблей"],"путь":["пути","путей"],"ночь":["ночи","ночей"],"дверь":["двери","дверей"]},"_RU_SIB_GEN":"гкхжшчщ","_AUX_SER":{"fr":{"__set__":["aller","arriver","descendre","devenir","entrer","monter","mourir","naître","partir","parvenir","rester","retourner","revenir","sortir","survenir","tomber","venir"]},"it":{"__set__":["accadere","andare","arrivare","cadere","divenire","diventare","entrare","essere","giungere","morire","nascere","partire","rimanere","sembrare","stare","succedere","tornare","uscire","venire"]},"de":{"__set__":["bleiben","eilen","fahren","fallen","fliehen","gehen","geschehen","kommen","laufen","reisen","sein","steigen","sterben","wandern","werden","ziehen"]}},"FEMININO_COMUM":{"θεός":"θεά"},"DEMONSTRATIVOS_GR":["οὗτος","ἐκεῖνος","ὅδε"],"_PT_ANTEPOSTOS":{"__set__":["algum","alguma","algumas","alguns","ambos","antiga","antigas","antigo","antigos","aquela","aquelas","aquele","aqueles","bela","belas","belo","belos","boa","boas","bom","bons","breve","breves","cada","cadas","cem","cens","certa","certas","certo","certos","cinca","cincas","cinco","cincos","demais","dez","dezes","dois","doze","dozes","duas","essa","essas","esse","esses","esta","estas","este","estes","grande","grandes","justa","justas","justo","justos","longa","longas","longo","longos","mau","maus","mera","meras","mero","meros","mesma","mesmas","mesmo","mesmos","meu","meus","mil","minha","minhas","mis","muita","muitas","muito","muitos","má","más","nenhum","nenhuma","nenhumas","nenhuns","nossa","nossas","nosso","nossos","nova","novas","nove","noves","novo","novos","oita","oitas","oito","oitos","outra","outras","outro","outros","pequena","pequenas","pequeno","pequenos","plena","plenas","pleno","plenos","pobre","pobres","pouca","poucas","pouco","poucos","primeira","primeiras","primeiro","primeiros","própria","próprias","próprio","próprios","qualquer","qualqueres","quanta","quantas","quanto","quantos","quatra","quatras","quatro","quatros","santa","santas","santo","santos","segunda","segundas","segundo","segundos","seis","sete","setes","seu","seus","sua","suas","suma","sumas","sumo","sumos","tais","tal","tanta","tantas","tanto","tantos","terceira","terceiras","terceiro","terceiros","teu","teus","toda","todas","todo","todos","tresa","tresas","três","tua","tuas","um","uma","umas","uns","velha","velhas","velho","velhos","vossa","vossas","vosso","vossos","vária","várias","vário","vários","última","últimas","último","últimos","única","únicas","único","únicos"]},"_ES_TERM":{"ar":{"pres":"o as a amos áis an","impf":"aba abas aba ábamos abais aban","perf":"é aste ó amos asteis aron","subj":"e es e emos éis en","ger":"ando","part":"ado","imp2":"ad"},"er":{"pres":"o es e emos éis en","impf":"ía ías ía íamos íais ían","perf":"í iste ió imos isteis ieron","subj":"a as a amos áis an","ger":"iendo","part":"ido","imp2":"ed"},"ir":{"pres":"o es e imos ís en","impf":"ía ías ía íamos íais ían","perf":"í iste ió imos isteis ieron","subj":"a as a amos áis an","ger":"iendo","part":"ido","imp2":"id"}},"_ES_FUT":"é ás á emos éis án","_ES_COND":"ía ías ía íamos íais ían","_ES_IRREG":{"ser":{"pres":"soy eres es somos sois son","impf":"era eras era éramos erais eran","perf":"fui fuiste fue fuimos fuisteis fueron","subj":"sea seas sea seamos seáis sean","imp":"sé sed","part":"sido","ger":"siendo"},"estar":{"pres":"estoy estás está estamos estáis están","perf":"estuve estuviste estuvo estuvimos estuvisteis estuvieron","subj":"esté estés esté estemos estéis estén","imp":"está estad"},"ir":{"pres":"voy vas va vamos vais van","impf":"iba ibas iba íbamos ibais iban","perf":"fui fuiste fue fuimos fuisteis fueron","subj":"vaya vayas vaya vayamos vayáis vayan","imp":"ve id","ger":"yendo"},"haber":{"pres":"he has ha hemos habéis han","perf":"hube hubiste hubo hubimos hubisteis hubieron","subj":"haya hayas haya hayamos hayáis hayan","fut":"habr"},"tener":{"pres":"tengo tienes tiene tenemos tenéis tienen","perf":"tuve tuviste tuvo tuvimos tuvisteis tuvieron","subj":"tenga tengas tenga tengamos tengáis tengan","fut":"tendr","imp":"ten tened"},"hacer":{"pres":"hago haces hace hacemos hacéis hacen","perf":"hice hiciste hizo hicimos hicisteis hicieron","subj":"haga hagas haga hagamos hagáis hagan","fut":"har","part":"hecho","imp":"haz haced"},"decir":{"pres":"digo dices dice decimos decís dicen","perf":"dije dijiste dijo dijimos dijisteis dijeron","subj":"diga digas diga digamos digáis digan","fut":"dir","part":"dicho","ger":"diciendo","imp":"di decid"},"venir":{"pres":"vengo vienes viene venimos venís vienen","perf":"vine viniste vino vinimos vinisteis vinieron","subj":"venga vengas venga vengamos vengáis vengan","fut":"vendr","ger":"viniendo","imp":"ven venid"},"poder":{"pres":"puedo puedes puede podemos podéis pueden","perf":"pude pudiste pudo pudimos pudisteis pudieron","subj":"pueda puedas pueda podamos podáis puedan","fut":"podr","ger":"pudiendo"},"querer":{"pres":"quiero quieres quiere queremos queréis quieren","perf":"quise quisiste quiso quisimos quisisteis quisieron","subj":"quiera quieras quiera queramos queráis quieran","fut":"querr"},"saber":{"pres":"sé sabes sabe sabemos sabéis saben","perf":"supe supiste supo supimos supisteis supieron","subj":"sepa sepas sepa sepamos sepáis sepan","fut":"sabr"},"poner":{"pres":"pongo pones pone ponemos ponéis ponen","perf":"puse pusiste puso pusimos pusisteis pusieron","subj":"ponga pongas ponga pongamos pongáis pongan","fut":"pondr","part":"puesto","imp":"pon poned"},"dar":{"pres":"doy das da damos dais dan","perf":"di diste dio dimos disteis dieron","subj":"dé des dé demos deis den"},"ver":{"pres":"veo ves ve vemos veis ven","impf":"veía veías veía veíamos veíais veían","perf":"vi viste vio vimos visteis vieron","subj":"vea veas vea veamos veáis vean","part":"visto"},"salir":{"pres":"salgo sales sale salimos salís salen","subj":"salga salgas salga salgamos salgáis salgan","fut":"saldr","imp":"sal salid"},"traer":{"pres":"traigo traes trae traemos traéis traen","perf":"traje trajiste trajo trajimos trajisteis trajeron","subj":"traiga traigas traiga traigamos traigáis traigan","ger":"trayendo","part":"traído"},"oír":{"pres":"oigo oyes oye oímos oís oyen","perf":"oí oíste oyó oímos oísteis oyeron","subj":"oiga oigas oiga oigamos oigáis oigan","ger":"oyendo","part":"oído","imp":"oye oíd"},"caer":{"pres":"caigo caes cae caemos caéis caen","perf":"caí caíste cayó caímos caísteis cayeron","subj":"caiga caigas caiga caigamos caigáis caigan","ger":"cayendo","part":"caído"},"jugar":{"pres":"juego juegas juega jugamos jugáis juegan","subj":"juegue juegues juegue juguemos juguéis jueguen"},"andar":{"perf":"anduve anduviste anduvo anduvimos anduvisteis anduvieron"},"caber":{"pres":"quepo cabes cabe cabemos cabéis caben","perf":"cupe cupiste cupo cupimos cupisteis cupieron","subj":"quepa quepas quepa quepamos quepáis quepan","fut":"cabr"},"valer":{"pres":"valgo vales vale valemos valéis valen","subj":"valga valgas valga valgamos valgáis valgan","fut":"valdr"},"morir":{"part":"muerto"},"volver":{"part":"vuelto"},"escribir":{"part":"escrito"},"abrir":{"part":"abierto"},"romper":{"part":"roto"},"cubrir":{"part":"cubierto"},"resolver":{"part":"resuelto"},"freír":{"part":"frito"},"imprimir":{"part":"impreso"},"describir":{"part":"descrito"},"devolver":{"part":"devuelto"},"envolver":{"part":"envuelto"},"descubrir":{"part":"descubierto"},"prescribir":{"part":"prescrito"},"leer":{"perf":"leí leíste leyó leímos leísteis leyeron","ger":"leyendo","part":"leído"},"creer":{"perf":"creí creíste creyó creímos creísteis creyeron","ger":"creyendo","part":"creído"},"reír":{"pres":"río ríes ríe reímos reís ríen","perf":"reí reíste rio reímos reísteis rieron","subj":"ría rías ría riamos riáis rían","ger":"riendo","part":"reído"}},"_ES_COMPOSTOS":{"tener":["con","de","ob","man","re","sos","abs","entre","a"],"venir":["con","inter","pro","sobre","pre","re","ad"],"poner":["com","dis","ex","im","o","pro","su","de","re","pos","trans","contra","inter","yux","sobre"],"hacer":["des","re","satis","contra"],"decir":["pre","contra","ben","mal"],"traer":["a","con","dis","ex","sus","re","sub"],"ver":["pre","re","entre"],"caer":["de","re"],"salir":["sobre"],"volver":["de","en","re"],"escribir":["de","ins","pres","pros","sus","trans","sobre","circun","ad"],"cubrir":["des","en","re"],"oír":["des"],"reír":["son"]},"_ES_E_IE":{"__set__":["acertar","advertir","alentar","apretar","arrepentir","ascender","atender","atravesar","calentar","cerrar","comenzar","concertar","conferir","confesar","consentir","convertir","defender","descender","desconcertar","despertar","diferir","digerir","discernir","divertir","empezar","encender","entender","enterrar","extender","fregar","gobernar","helar","herir","hervir","inferir","ingerir","invertir","manifestar","mentir","negar","nevar","pensar","perder","preferir","pretender","quebrar","querer","recomendar","referir","regar","requerir","segar","sembrar","sentar","sentir","serrar","sugerir","temblar","tender","tentar","transferir","tropezar"]},"_ES_O_UE":{"__set__":["absolver","acordar","acostar","almorzar","aprobar","avergonzar","colgar","comprobar","conmover","consolar","contar","costar","degollar","demostrar","devolver","disolver","doler","dormir","encontrar","envolver","esforzar","forzar","llover","morder","morir","mostrar","mover","poblar","probar","promover","recordar","recostar","reforzar","remover","renovar","resolver","resonar","rodar","rogar","soler","soltar","sonar","soñar","torcer","tostar","trocar","tronar","volar","volcar","volver"]},"_ES_E_I":{"__set__":["ceñir","competir","conseguir","corregir","derretir","despedir","elegir","expedir","gemir","impedir","investir","medir","pedir","perseguir","proseguir","rendir","repetir","revestir","reñir","seguir","servir","sonreír","teñir","vestir"]},"_ES_PREP":{"__set__":["a","al","ante","bajo","como","con","contra","de","del","desde","en","entre","hasta","o","para","por","que","sin","sobre","tras","y"]},"_IT_TERM":{"are":{"pres":"o i a iamo ate ano","impf":"avo avi ava avamo avate avano","perf":"ai asti ò ammo aste arono","subj":"i i i iamo iate ino","ger":"ando","part":"ato","imp":"a ate","fut":"er"},"ere":{"pres":"o i e iamo ete ono","impf":"evo evi eva evamo evate evano","perf":"ei esti é emmo este erono","subj":"a a a iamo iate ano","ger":"endo","part":"uto","imp":"i ete","fut":"er"},"ire":{"pres":"o i e iamo ite ono","impf":"ivo ivi iva ivamo ivate ivano","perf":"ii isti ì immo iste irono","subj":"a a a iamo iate ano","ger":"endo","part":"ito","imp":"i ite","fut":"ir"}},"_IT_FUT":"ò ai à emo ete anno","_IT_COND":"ei esti ebbe emmo este ebbero","_IT_IRREG":{"essere":{"pres":"sono sei è siamo siete sono","impf":"ero eri era eravamo eravate erano","perf":"fui fosti fu fummo foste furono","fut":"sar","subj":"sia sia sia siamo siate siano","ger":"essendo","part":"stato","imp":"sii siate"},"avere":{"pres":"ho hai ha abbiamo avete hanno","perf":"ebbi avesti ebbe avemmo aveste ebbero","fut":"avr","subj":"abbia abbia abbia abbiamo abbiate abbiano","imp":"abbi abbiate"},"andare":{"pres":"vado vai va andiamo andate vanno","fut":"andr","subj":"vada vada vada andiamo andiate vadano","imp":"va' andate"},"fare":{"pres":"faccio fai fa facciamo fate fanno","impf":"facevo facevi faceva facevamo facevate facevano","perf":"feci facesti fece facemmo faceste fecero","fut":"far","subj":"faccia faccia faccia facciamo facciate facciano","ger":"facendo","part":"fatto","imp":"fa' fate"},"dire":{"pres":"dico dici dice diciamo dite dicono","impf":"dicevo dicevi diceva dicevamo dicevate dicevano","perf":"dissi dicesti disse dicemmo diceste dissero","fut":"dir","subj":"dica dica dica diciamo diciate dicano","ger":"dicendo","part":"detto","imp":"di' dite"},"venire":{"pres":"vengo vieni viene veniamo venite vengono","perf":"venni venisti venne venimmo veniste vennero","fut":"verr","subj":"venga venga venga veniamo veniate vengano","part":"venuto"},"tenere":{"pres":"tengo tieni tiene teniamo tenete tengono","perf":"tenni tenesti tenne tenemmo teneste tennero","fut":"terr","subj":"tenga tenga tenga teniamo teniate tengano"},"potere":{"pres":"posso puoi può possiamo potete possono","fut":"potr","subj":"possa possa possa possiamo possiate possano"},"volere":{"pres":"voglio vuoi vuole vogliamo volete vogliono","perf":"volli volesti volle volemmo voleste vollero","fut":"vorr","subj":"voglia voglia voglia vogliamo vogliate vogliano"},"dovere":{"pres":"devo devi deve dobbiamo dovete devono","fut":"dovr","subj":"debba debba debba dobbiamo dobbiate debbano"},"sapere":{"pres":"so sai sa sappiamo sapete sanno","perf":"seppi sapesti seppe sapemmo sapeste seppero","fut":"sapr","subj":"sappia sappia sappia sappiamo sappiate sappiano","imp":"sappi sappiate"},"dare":{"pres":"do dai dà diamo date danno","perf":"diedi desti diede demmo deste diedero","fut":"dar","subj":"dia dia dia diamo diate diano","imp":"da' date"},"stare":{"pres":"sto stai sta stiamo state stanno","perf":"stetti stesti stette stemmo steste stettero","fut":"star","subj":"stia stia stia stiamo stiate stiano","imp":"sta' state"},"vedere":{"perf":"vidi vedesti vide vedemmo vedeste videro","fut":"vedr","part":"visto"},"uscire":{"pres":"esco esci esce usciamo uscite escono","subj":"esca esca esca usciamo usciate escano"},"salire":{"pres":"salgo sali sale saliamo salite salgono","subj":"salga salga salga saliamo saliate salgano"},"rimanere":{"pres":"rimango rimani rimane rimaniamo rimanete rimangono","fut":"rimarr","subj":"rimanga rimanga rimanga rimaniamo rimaniate rimangano"},"morire":{"pres":"muoio muori muore moriamo morite muoiono","part":"morto","subj":"muoia muoia muoia moriamo moriate muoiano"},"bere":{"pres":"bevo bevi beve beviamo bevete bevono","impf":"bevevo bevevi beveva bevevamo bevevate bevevano","perf":"bevvi bevesti bevve bevemmo beveste bevvero","fut":"berr","ger":"bevendo","part":"bevuto","subj":"beva beva beva beviamo beviate bevano"},"porre":{"pres":"pongo poni pone poniamo ponete pongono","impf":"ponevo ponevi poneva ponevamo ponevate ponevano","perf":"posi ponesti pose ponemmo poneste posero","fut":"porr","ger":"ponendo","part":"posto","subj":"ponga ponga ponga poniamo poniate pongano","imp":"poni ponete"},"durre":{"pres":"duco duci duce duciamo ducete ducono","impf":"ducevo ducevi duceva ducevamo ducevate ducevano","perf":"dussi ducesti dusse ducemmo duceste dussero","fut":"durr","ger":"ducendo","part":"dotto","subj":"duca duca duca duciamo duciate ducano","imp":"duci ducete"},"trarre":{"pres":"traggo trai trae traiamo traete traggono","impf":"traevo traevi traeva traevamo traevate traevano","perf":"trassi traesti trasse traemmo traeste trassero","fut":"trarr","ger":"traendo","part":"tratto","subj":"tragga tragga tragga traiamo traiate traggano"},"sciogliere":{"pres":"sciolgo sciogli scioglie sciogliamo sciogliete sciolgono","subj":"sciolga sciolga sciolga sciogliamo sciogliate sciolgano"},"scegliere":{"pres":"scelgo scegli sceglie scegliamo scegliete scelgono","subj":"scelga scelga scelga scegliamo scegliate scelgano"},"togliere":{"pres":"tolgo togli toglie togliamo togliete tolgono","subj":"tolga tolga tolga togliamo togliate tolgano"},"cogliere":{"pres":"colgo cogli coglie cogliamo cogliete colgono","subj":"colga colga colga cogliamo cogliate colgano"},"sedere":{"pres":"siedo siedi siede sediamo sedete siedono","subj":"sieda sieda sieda sediamo sediate siedano"},"parere":{"pres":"paio pari pare paiamo parete paiono","fut":"parr"},"piacere":{"pres":"piaccio piaci piace piacciamo piacete piacciono"},"tacere":{"pres":"taccio taci tace tacciamo tacete tacciono"},"valere":{"pres":"valgo vali vale valiamo valete valgono","fut":"varr"},"apparire":{"pres":"appaio appari appare appariamo apparite appaiono"},"cuocere":{"pres":"cuocio cuoci cuoce cuociamo cuocete cuociono"},"nuocere":{"pres":"nuoccio nuoci nuoce nuociamo nuocete nuocciono"},"udire":{"pres":"odo odi ode udiamo udite odono","subj":"oda oda oda udiamo udiate odano"}},"_IT_REMOTO":{"prendere":["pres","preso"],"mettere":["mis","messo"],"scrivere":["scriss","scritto"],"leggere":["less","letto"],"vivere":["viss","vissuto"],"chiedere":["chies","chiesto"],"rispondere":["rispos","risposto"],"correre":["cors","corso"],"vincere":["vins","vinto"],"perdere":["pers","perso"],"uccidere":["uccis","ucciso"],"decidere":["decis","deciso"],"chiudere":["chius","chiuso"],"nascere":["nacqu","nato"],"conoscere":["conobb","conosciuto"],"crescere":["crebb","cresciuto"],"cadere":["cadd","caduto"],"rompere":["rupp","rotto"],"muovere":["moss","mosso"],"piangere":["pians","pianto"],"giungere":["giuns","giunto"],"porgere":["pors","porto"],"spingere":["spins","spinto"],"dipingere":["dipins","dipinto"],"accendere":["aces","acceso"],"scendere":["sces","sceso"],"difendere":["difes","difeso"],"offendere":["offes","offeso"],"rendere":["res","reso"],"spendere":["spes","speso"],"ridere":["ris","riso"],"dividere":["divis","diviso"],"nascondere":["nascos","nascosto"],"mordere":["mors","morso"],"spegnere":["spens","spento"],"piacere":["piacqu","piaciuto"],"tacere":["tacqu","taciuto"],"valere":["vals","valso"],"parere":["parv","parso"],"cuocere":["coss","cotto"],"discutere":["discuss","discusso"],"esprimere":["espress","espresso"],"apparire":["apparv","apparso"],"sciogliere":["sciols","sciolto"],"scegliere":["scels","scelto"],"togliere":["tols","tolto"],"cogliere":["cols","colto"],"tenere":["tenn","tenuto"],"venire":["venn","venuto"],"volere":["voll","voluto"],"sapere":["sepp","saputo"],"vedere":["vid","visto"],"rimanere":["rimas","rimasto"],"bere":["bevv","bevuto"],"fare":["fec","fatto"],"dire":["diss","detto"],"porre":["pos","posto"],"durre":["duss","dotto"],"trarre":["trass","tratto"],"stringere":["strins","stretto"],"fingere":["fins","finto"],"volgere":["vols","volto"],"sorgere":["sors","sorto"],"scorgere":["scors","scorto"],"assumere":["assuns","assunto"],"redimere":["redens","redento"],"uccidere ":["uccis","ucciso"],"fondere":["fus","fuso"],"invadere":["invas","invaso"],"evadere":["evas","evaso"],"persuadere":["persuas","persuaso"],"radere":["ras","raso"],"ledere":["les","leso"],"conquidere":["conquis","conquiso"],"affiggere":["affiss","affisso"],"friggere":["friss","fritto"],"reggere":["ress","retto"],"proteggere":["protess","protetto"],"distruggere":["distruss","distrutto"],"struggere":["struss","strutto"],"trafiggere":["trafiss","trafitto"],"sconfiggere":["sconfiss","sconfitto"],"mungere":["muns","munto"],"pungere":["puns","punto"],"ungere":["uns","unto"],"torcere":["tors","torto"]},"_IT_PART":{"aprire":"aperto","offrire":"offerto","coprire":"coperto","soffrire":"sofferto","morire":"morto","essere":"stato","scoprire":"scoperto","ricoprire":"ricoperto"},"_IT_PREFIXOS":["ri","com","con","per","pro","am","ap","pre","di","sor","ac","sop","trat","ot","man","sos","dis","ap","ad","in","e","s","de","pos","sup","es","im","op","trasm","sotto","inter","contrad","contraf","sottom","tras","ab","a","o","re","sod","contro","intro","pro","se","con","estra","di","de","at","con","pre","bene","male","sovra","sopra"],"_IT_ISC":{"__set__":["abolire","aderire","agire","ammonire","arricchire","attribuire","bandire","capire","chiarire","colpire","condire","contribuire","costruire","custodire","definire","digerire","diminuire","distribuire","esaurire","eseguire","fallire","ferire","finire","fiorire","fornire","garantire","gestire","gradire","guarire","impallidire","impedire","inghiottire","inserire","intuire","istruire","largire","nutrire","obbedire","percepire","perire","preferire","proibire","pulire","punire","reagire","restituire","riferire","seppellire","smarrire","sostituire","sparire","spedire","stabilire","stupire","suggerire","tradire","trasferire","ubbidire","unire","zittire"]},"_IT_ESSERE":{"__set__":["accadere","andare","apparire","arrivare","cadere","correre","crescere","divenire","diventare","entrare","essere","fuggire","giungere","morire","nascere","partire","restare","rimanere","ritornare","salire","scendere","sembrare","sorgere","sparire","stare","succedere","tornare","uscire","venire"]},"_IT_PREP":{"__set__":["a","agli","ai","al","alla","alle","che","come","con","contro","da","dal","dalla","degli","dei","del","della","delle","dello","di","e","fra","in","negli","nei","nel","nella","nelle","o","per","senza","sopra","sotto","su","sul","sulla","tra","verso"]},"_FR_IRREG":{"être":{"pres":"suis es est sommes êtes sont","impf":"ét","ps":["f","u"],"fut":"ser","subj":"sois sois soit soyons soyez soient","part":"été","ger":"étant","imp":"sois soyez"},"avoir":{"pres":"ai as a avons avez ont","impf":"av","ps":["e","u"],"fut":"aur","subj":"aie aies ait ayons ayez aient","part":"eu","ger":"ayant","imp":"aie ayez"},"aller":{"pres":"vais vas va allons allez vont","fut":"ir","subj":"aille ailles aille allions alliez aillent","imp":"va allez"},"faire":{"pres":"fais fais fait faisons faites font","impf":"fais","ps":["f","i"],"fut":"fer","subj":"fasse fasses fasse fassions fassiez fassent","part":"fait","ger":"faisant","imp":"fais faites"},"dire":{"pres":"dis dis dit disons dites disent","impf":"dis","ps":["d","i"],"part":"dit","ger":"disant","imp":"dis dites"},"venir":{"pres":"viens viens vient venons venez viennent","ps":["v","in"],"fut":"viendr","subj":"vienne viennes vienne venions veniez viennent","part":"venu"},"tenir":{"pres":"tiens tiens tient tenons tenez tiennent","ps":["t","in"],"fut":"tiendr","subj":"tienne tiennes tienne tenions teniez tiennent","part":"tenu"},"pouvoir":{"pres":"peux peux peut pouvons pouvez peuvent","ps":["p","u"],"fut":"pourr","subj":"puisse puisses puisse puissions puissiez puissent","part":"pu"},"vouloir":{"pres":"veux veux veut voulons voulez veulent","ps":["voul","u"],"fut":"voudr","subj":"veuille veuilles veuille voulions vouliez veuillent","part":"voulu","imp":"veuille veuillez"},"savoir":{"pres":"sais sais sait savons savez savent","ps":["s","u"],"fut":"saur","subj":"sache saches sache sachions sachiez sachent","part":"su","ger":"sachant","imp":"sache sachez"},"devoir":{"pres":"dois dois doit devons devez doivent","ps":["d","u"],"fut":"devr","subj":"doive doives doive devions deviez doivent","part":"dû"},"voir":{"pres":"vois vois voit voyons voyez voient","ps":["v","i"],"fut":"verr","subj":"voie voies voie voyions voyiez voient","part":"vu"},"prendre":{"pres":"prends prends prend prenons prenez prennent","ps":["pr","i"],"subj":"prenne prennes prenne prenions preniez prennent","part":"pris"},"mettre":{"pres":"mets mets met mettons mettez mettent","ps":["m","i"],"part":"mis"},"croire":{"pres":"crois crois croit croyons croyez croient","ps":["cr","u"],"subj":"croie croies croie croyions croyiez croient","part":"cru"},"boire":{"pres":"bois bois boit buvons buvez boivent","ps":["b","u"],"subj":"boive boives boive buvions buviez boivent","part":"bu"},"écrire":{"pres":"écris écris écrit écrivons écrivez écrivent","ps":["écriv","i"],"part":"écrit"},"lire":{"pres":"lis lis lit lisons lisez lisent","ps":["l","u"],"part":"lu"},"rire":{"pres":"ris ris rit rions riez rient","ps":["r","i"],"part":"ri"},"suivre":{"pres":"suis suis suit suivons suivez suivent","ps":["suiv","i"],"part":"suivi"},"vivre":{"pres":"vis vis vit vivons vivez vivent","ps":["véc","u"],"part":"vécu"},"connaître":{"pres":"connais connais connaît connaissons connaissez connaissent","ps":["conn","u"],"part":"connu"},"paraître":{"pres":"parais parais paraît paraissons paraissez paraissent","ps":["par","u"],"part":"paru"},"naître":{"pres":"nais nais naît naissons naissez naissent","ps":["naqu","i"],"part":"né"},"plaire":{"pres":"plais plais plaît plaisons plaisez plaisent","ps":["pl","u"],"part":"plu"},"taire":{"pres":"tais tais tait taisons taisez taisent","ps":["t","u"],"part":"tu"},"mourir":{"pres":"meurs meurs meurt mourons mourez meurent","ps":["mour","u"],"fut":"mourr","subj":"meure meures meure mourions mouriez meurent","part":"mort"},"courir":{"pres":"cours cours court courons courez courent","ps":["cour","u"],"fut":"courr","part":"couru"},"fuir":{"pres":"fuis fuis fuit fuyons fuyez fuient","ps":["fu","i"],"subj":"fuie fuies fuie fuyions fuyiez fuient","part":"fui"},"acquérir":{"pres":"acquiers acquiers acquiert acquérons acquérez acquièrent","ps":["acqu","i"],"fut":"acquerr","subj":"acquière acquières acquière acquérions acquériez acquièrent","part":"acquis"},"recevoir":{"pres":"reçois reçois reçoit recevons recevez reçoivent","ps":["reç","u"],"fut":"recevr","subj":"reçoive reçoives reçoive recevions receviez reçoivent","part":"reçu"},"valoir":{"pres":"vaux vaux vaut valons valez valent","ps":["val","u"],"fut":"vaudr","subj":"vaille vailles vaille valions valiez vaillent","part":"valu"},"falloir":{"pres":"faut faut faut faut faut faut","ps":["fall","u"],"fut":"faudr","part":"fallu"},"asseoir":{"pres":"assieds assieds assied asseyons asseyez asseyent","ps":["ass","i"],"fut":"assiér","part":"assis"},"vaincre":{"pres":"vaincs vaincs vainc vainquons vainquez vainquent","ps":["vainqu","i"],"part":"vaincu"},"conclure":{"pres":"conclus conclus conclut concluons concluez concluent","ps":["concl","u"],"part":"conclu"},"résoudre":{"pres":"résous résous résout résolvons résolvez résolvent","ps":["résol","u"],"part":"résolu"},"envoyer":{"fut":"enverr"},"ouvrir":{"part":"ouvert"},"offrir":{"part":"offert"},"couvrir":{"part":"couvert"},"souffrir":{"part":"souffert"},"cueillir":{"fut":"cueiller"}},"_FR_COMPOSTOS":{"venir":["con","de","inter","pré","pro","re","sou","sur","ad","par","contre","sur"],"tenir":["ap","con","dé","ob","main","re","sou","abs","entre","at"],"prendre":["com","ap","re","sur","entre","dé","é"],"mettre":["ad","com","dé","o","per","pro","re","sou","trans","ad","s'en"],"faire":["dé","re","satis","contre","par","sur"],"dire":["contre","inter","pré","re","mé"],"voir":["pré","re","entre","pour"],"écrire":["dé","ins","pres","pros","sous","trans","ré"],"suivre":["pour","pour"],"vivre":["re","sur"],"connaître":["re","mé"],"paraître":["ap","com","dis","re"],"courir":["ac","con","dis","par","re","se","en"],"mourir":[],"fuir":["en","s'en"],"recevoir":[],"ouvrir":["ré","entr"],"couvrir":["dé","re","re"],"offrir":[],"croire":[],"battre":["com","dé","a","re","s'"],"rompre":["cor","inter"],"conclure":["ex","in"]},"_FR_DOBRA":{"__set__":["appeler","cacheter","feuilleter","ficeler","jeter","niveler","projeter","rappeler","rejeter","renouveler","épeler","étinceler"]},"_FR_TROIS_IR":{"__set__":["accueillir","acquérir","appartenir","assaillir","bouillir","conquérir","consentir","contenir","convenir","courir","couvrir","cueillir","desservir","devenir","dormir","découvrir","détenir","endormir","enfuir","entretenir","faillir","fuir","intervenir","maintenir","mentir","mourir","obtenir","offrir","ouvrir","partir","parvenir","pressentir","provenir","prévenir","recouvrir","recueillir","repartir","requérir","ressentir","ressortir","retenir","revenir","sentir","servir","sortir","souffrir","soutenir","souvenir","subvenir","survenir","tenir","tressaillir","venir","vêtir"]},"_FR_ETRE":{"__set__":["aller","arriver","descendre","devenir","entrer","intervenir","monter","mourir","naître","partir","parvenir","passer","rester","retourner","revenir","sortir","tomber","venir"]},"_FR_PREP":{"__set__":["après","au","aux","avant","avec","chez","comme","contre","d'","dans","de","depuis","des","devant","du","en","entre","et","jusqu","ou","par","pour","que","sans","sous","sur","vers","à"]},"_EN_IRREG":{"arise":["arose","arisen"],"awake":["awoke","awoken"],"be":["was","been"],"bear":["bore","borne"],"beat":["beat","beaten"],"become":["became","become"],"begin":["began","begun"],"bend":["bent","bent"],"bind":["bound","bound"],"bite":["bit","bitten"],"bleed":["bled","bled"],"blow":["blew","blown"],"break":["broke","broken"],"breed":["bred","bred"],"bring":["brought","brought"],"build":["built","built"],"burn":["burnt","burnt"],"burst":["burst","burst"],"buy":["bought","bought"],"cast":["cast","cast"],"catch":["caught","caught"],"choose":["chose","chosen"],"cling":["clung","clung"],"come":["came","come"],"cost":["cost","cost"],"creep":["crept","crept"],"cut":["cut","cut"],"deal":["dealt","dealt"],"dig":["dug","dug"],"do":["did","done"],"draw":["drew","drawn"],"dream":["dreamt","dreamt"],"drink":["drank","drunk"],"drive":["drove","driven"],"dwell":["dwelt","dwelt"],"eat":["ate","eaten"],"fall":["fell","fallen"],"feed":["fed","fed"],"feel":["felt","felt"],"fight":["fought","fought"],"find":["found","found"],"flee":["fled","fled"],"fling":["flung","flung"],"fly":["flew","flown"],"forbid":["forbade","forbidden"],"forget":["forgot","forgotten"],"forgive":["forgave","forgiven"],"forsake":["forsook","forsaken"],"freeze":["froze","frozen"],"get":["got","got"],"give":["gave","given"],"go":["went","gone"],"grind":["ground","ground"],"grow":["grew","grown"],"hang":["hung","hung"],"have":["had","had"],"hear":["heard","heard"],"hide":["hid","hidden"],"hit":["hit","hit"],"hold":["held","held"],"hurt":["hurt","hurt"],"keep":["kept","kept"],"kneel":["knelt","knelt"],"know":["knew","known"],"lay":["laid","laid"],"lead":["led","led"],"lean":["leant","leant"],"leap":["leapt","leapt"],"learn":["learnt","learnt"],"leave":["left","left"],"lend":["lent","lent"],"let":["let","let"],"lie":["lay","lain"],"light":["lit","lit"],"lose":["lost","lost"],"make":["made","made"],"mean":["meant","meant"],"meet":["met","met"],"pay":["paid","paid"],"put":["put","put"],"quit":["quit","quit"],"read":["read","read"],"rend":["rent","rent"],"rid":["rid","rid"],"ride":["rode","ridden"],"ring":["rang","rung"],"rise":["rose","risen"],"run":["ran","run"],"say":["said","said"],"see":["saw","seen"],"seek":["sought","sought"],"sell":["sold","sold"],"send":["sent","sent"],"set":["set","set"],"sew":["sewed","sewn"],"shake":["shook","shaken"],"shed":["shed","shed"],"shine":["shone","shone"],"shoot":["shot","shot"],"show":["showed","shown"],"shrink":["shrank","shrunk"],"shut":["shut","shut"],"sing":["sang","sung"],"sink":["sank","sunk"],"sit":["sat","sat"],"slay":["slew","slain"],"sleep":["slept","slept"],"slide":["slid","slid"],"sling":["slung","slung"],"smite":["smote","smitten"],"sow":["sowed","sown"],"speak":["spoke","spoken"],"speed":["sped","sped"],"spend":["spent","spent"],"spill":["spilt","spilt"],"spin":["spun","spun"],"spit":["spat","spat"],"split":["split","split"],"spread":["spread","spread"],"spring":["sprang","sprung"],"stand":["stood","stood"],"steal":["stole","stolen"],"stick":["stuck","stuck"],"sting":["stung","stung"],"stink":["stank","stunk"],"stride":["strode","stridden"],"strike":["struck","struck"],"string":["strung","strung"],"strive":["strove","striven"],"swear":["swore","sworn"],"sweep":["swept","swept"],"swell":["swelled","swollen"],"swim":["swam","swum"],"swing":["swung","swung"],"take":["took","taken"],"teach":["taught","taught"],"tear":["tore","torn"],"tell":["told","told"],"think":["thought","thought"],"throw":["threw","thrown"],"thrust":["thrust","thrust"],"tread":["trod","trodden"],"understand":["understood","understood"],"wake":["woke","woken"],"wear":["wore","worn"],"weave":["wove","woven"],"weep":["wept","wept"],"win":["won","won"],"wind":["wound","wound"],"withdraw":["withdrew","withdrawn"],"wring":["wrung","wrung"],"write":["wrote","written"],"overcome":["overcame","overcome"],"undergo":["underwent","undergone"],"undertake":["undertook","undertaken"],"withstand":["withstood","withstood"],"foretell":["foretold","foretold"],"foresee":["foresaw","foreseen"],"mislead":["misled","misled"],"outrun":["outran","outrun"],"overtake":["overtook","overtaken"],"overthrow":["overthrew","overthrown"],"uphold":["upheld","upheld"],"behold":["beheld","beheld"],"beget":["begot","begotten"],"bid":["bade","bidden"],"cleave":["cleft","cleft"],"abide":["abode","abode"],"befall":["befell","befallen"],"beseech":["besought","besought"],"forgo":["forwent","forgone"],"partake":["partook","partaken"],"seethe":["seethed","seethed"],"smell":["smelt","smelt"],"spoil":["spoilt","spoilt"],"wet":["wet","wet"],"upset":["upset","upset"],"bet":["bet","bet"],"broadcast":["broadcast","broadcast"],"forecast":["forecast","forecast"],"shear":["sheared","shorn"],"stave":["stove","stove"],"hew":["hewed","hewn"],"mow":["mowed","mown"],"prove":["proved","proven"]},"_EN_DOBRA":{"__set__":["admit","begin","commit","compel","control","excel","expel","forget","occur","patrol","permit","prefer","propel","rebel","refer","regret","repel","submit","transfer","upset"]},"_EN_PREP":{"__set__":["about","against","among","at","by","for","from","in","into","of","on","over","through","to","under","upon","with"]},"_DE_FORTES":{"backen":["buk","gebacken"],"befehlen":["befahl","befohlen"],"beginnen":["begann","begonnen"],"beißen":["biss","gebissen"],"bergen":["barg","geborgen"],"bersten":["barst","geborsten"],"betrügen":["betrog","betrogen"],"bewegen":["bewog","bewogen"],"biegen":["bog","gebogen"],"bieten":["bot","geboten"],"binden":["band","gebunden"],"bitten":["bat","gebeten"],"blasen":["blies","geblasen"],"bleiben":["blieb","geblieben"],"braten":["briet","gebraten"],"brechen":["brach","gebrochen"],"brennen":["brannte","gebrannt"],"bringen":["brachte","gebracht"],"denken":["dachte","gedacht"],"dringen":["drang","gedrungen"],"empfehlen":["empfahl","empfohlen"],"essen":["aß","gegessen"],"fahren":["fuhr","gefahren"],"fallen":["fiel","gefallen"],"fangen":["fing","gefangen"],"fechten":["focht","gefochten"],"finden":["fand","gefunden"],"flechten":["flocht","geflochten"],"fliegen":["flog","geflogen"],"fliehen":["floh","geflohen"],"fließen":["floss","geflossen"],"fressen":["fraß","gefressen"],"frieren":["fror","gefroren"],"gebären":["gebar","geboren"],"geben":["gab","gegeben"],"gedeihen":["gedieh","gediehen"],"gehen":["ging","gegangen"],"gelingen":["gelang","gelungen"],"gelten":["galt","gegolten"],"genießen":["genoss","genossen"],"geschehen":["geschah","geschehen"],"gewinnen":["gewann","gewonnen"],"gießen":["goss","gegossen"],"gleichen":["glich","geglichen"],"gleiten":["glitt","geglitten"],"graben":["grub","gegraben"],"greifen":["griff","gegriffen"],"haben":["hatte","gehabt"],"halten":["hielt","gehalten"],"hängen":["hing","gehangen"],"hauen":["hieb","gehauen"],"heben":["hob","gehoben"],"heißen":["hieß","geheißen"],"helfen":["half","geholfen"],"kennen":["kannte","gekannt"],"klingen":["klang","geklungen"],"kommen":["kam","gekommen"],"kriechen":["kroch","gekrochen"],"laden":["lud","geladen"],"lassen":["ließ","gelassen"],"laufen":["lief","gelaufen"],"leiden":["litt","gelitten"],"leihen":["lieh","geliehen"],"lesen":["las","gelesen"],"liegen":["lag","gelegen"],"lügen":["log","gelogen"],"meiden":["mied","gemieden"],"messen":["maß","gemessen"],"nehmen":["nahm","genommen"],"nennen":["nannte","genannt"],"pfeifen":["pfiff","gepfiffen"],"preisen":["pries","gepriesen"],"raten":["riet","geraten"],"reiben":["rieb","gerieben"],"reißen":["riss","gerissen"],"reiten":["ritt","geritten"],"rennen":["rannte","gerannt"],"riechen":["roch","gerochen"],"ringen":["rang","gerungen"],"rinnen":["rann","geronnen"],"rufen":["rief","gerufen"],"saufen":["soff","gesoffen"],"schaffen":["schuf","geschaffen"],"scheiden":["schied","geschieden"],"scheinen":["schien","geschienen"],"schelten":["schalt","gescholten"],"schieben":["schob","geschoben"],"schießen":["schoss","geschossen"],"schlafen":["schlief","geschlafen"],"schlagen":["schlug","geschlagen"],"schleichen":["schlich","geschlichen"],"schließen":["schloss","geschlossen"],"schlingen":["schlang","geschlungen"],"schmelzen":["schmolz","geschmolzen"],"schneiden":["schnitt","geschnitten"],"schreiben":["schrieb","geschrieben"],"schreien":["schrie","geschrien"],"schreiten":["schritt","geschritten"],"schweigen":["schwieg","geschwiegen"],"schwimmen":["schwamm","geschwommen"],"schwinden":["schwand","geschwunden"],"schwören":["schwor","geschworen"],"sehen":["sah","gesehen"],"sein":["war","gewesen"],"senden":["sandte","gesandt"],"singen":["sang","gesungen"],"sinken":["sank","gesunken"],"sitzen":["saß","gesessen"],"spinnen":["spann","gesponnen"],"sprechen":["sprach","gesprochen"],"springen":["sprang","gesprungen"],"stechen":["stach","gestochen"],"stehen":["stand","gestanden"],"stehlen":["stahl","gestohlen"],"steigen":["stieg","gestiegen"],"sterben":["starb","gestorben"],"stinken":["stank","gestunken"],"stoßen":["stieß","gestoßen"],"streichen":["strich","gestrichen"],"streiten":["stritt","gestritten"],"tragen":["trug","getragen"],"treffen":["traf","getroffen"],"treiben":["trieb","getrieben"],"treten":["trat","getreten"],"trinken":["trank","getrunken"],"tun":["tat","getan"],"verderben":["verdarb","verdorben"],"vergessen":["vergaß","vergessen"],"verlieren":["verlor","verloren"],"wachsen":["wuchs","gewachsen"],"waschen":["wusch","gewaschen"],"weichen":["wich","gewichen"],"weisen":["wies","gewiesen"],"wenden":["wandte","gewandt"],"werben":["warb","geworben"],"werden":["wurde","geworden"],"werfen":["warf","geworfen"],"wiegen":["wog","gewogen"],"winden":["wand","gewunden"],"wissen":["wusste","gewusst"],"ziehen":["zog","gezogen"],"zwingen":["zwang","gezwungen"],"dürfen":["durfte","gedurft"],"können":["konnte","gekonnt"],"mögen":["mochte","gemocht"],"müssen":["musste","gemusst"],"sollen":["sollte","gesollt"],"wollen":["wollte","gewollt"],"erschrecken":["erschrak","erschrocken"],"hinken":["hinkte","gehinkt"],"stecken":["steckte","gesteckt"]},"_DE_PRES3":{"geben":"gibt","nehmen":"nimmt","sehen":"sieht","lesen":"liest","sprechen":"spricht","helfen":"hilft","essen":"isst","treffen":"trifft","werfen":"wirft","sterben":"stirbt","vergessen":"vergisst","fahren":"fährt","tragen":"trägt","schlagen":"schlägt","fallen":"fällt","halten":"hält","laufen":"läuft","schlafen":"schläft","lassen":"lässt","waschen":"wäscht","wachsen":"wächst","stehlen":"stiehlt","empfehlen":"empfiehlt","befehlen":"befiehlt","brechen":"bricht","treten":"tritt","werden":"wird","wissen":"weiß","sein":"ist","haben":"hat","fangen":"fängt","raten":"rät","braten":"brät","graben":"gräbt","laden":"lädt","stoßen":"stößt","messen":"misst","fressen":"frisst","stechen":"sticht","verderben":"verdirbt","werben":"wirbt","schelten":"schilt","gelten":"gilt","bergen":"birgt","gebären":"gebiert","geschehen":"geschieht","können":"kann","dürfen":"darf","mögen":"mag","müssen":"muss","sollen":"soll","wollen":"will","tun":"tut","blasen":"bläst","backen":"bäckt","saufen":"säuft","schaffen":"schafft"},"_DE_SEIN_PRES":["bin","bist","ist","sind","seid","sind"],"_DE_SEP":["entgegen","herunter","hinunter","zusammen","hinüber","vorüber","herauf","heraus","herbei","herein","hervor","hinauf","hinaus","hinein","hinweg","nieder","voraus","vorbei","weiter","zurück","empor","herab","heran","herum","hinab","voran","davon","umher","fort","heim","nach","dazu","auf","aus","bei","dar","ein","her","hin","los","mit","vor","weg","ab","an","zu"],"_DE_INSEP":["be","emp","ent","er","ge","miss","ver","zer","über","unter","wider","hinter"],"_DE_SEIN_AUX":{"__set__":["aufstehen","begegnen","bleiben","eilen","einschlafen","entkommen","erscheinen","fahren","fallen","fliegen","fliehen","folgen","gehen","geschehen","kommen","kriechen","landen","laufen","reisen","reiten","rennen","schwimmen","sein","sinken","springen","steigen","sterben","verschwinden","wachsen","wandern","weichen","werden"]},"_DE_PLURAIS":{"Kind":"Kinder","Mann":"Männer","Gott":"Götter","Haus":"Häuser","Wort":"Wörter","Volk":"Völker","Land":"Länder","Buch":"Bücher","Geist":"Geister","Leib":"Leiber","Weib":"Weiber","Feld":"Felder","Grab":"Gräber","Lied":"Lieder","Bild":"Bilder","Kleid":"Kleider","Ei":"Eier","Licht":"Lichter","Rind":"Rinder","Dorf":"Dörfer","Glied":"Glieder","Gesicht":"Gesichter","Geld":"Gelder","Gut":"Güter","Amt":"Ämter","Lamm":"Lämmer","Kalb":"Kälber","Huhn":"Hühner","Horn":"Hörner","Loch":"Löcher","Wald":"Wälder","Rad":"Räder","Schwert":"Schwerter","Tal":"Täler","Dach":"Dächer","Sohn":"Söhne","Vater":"Väter","Mutter":"Mütter","Tochter":"Töchter","Bruder":"Brüder","Stadt":"Städte","Hand":"Hände","Nacht":"Nächte","Kraft":"Kräfte","Stuhl":"Stühle","Baum":"Bäume","Fuß":"Füße","Gast":"Gäste","Kopf":"Köpfe","Platz":"Plätze","Sturm":"Stürme","Traum":"Träume","Zahn":"Zähne","Fluss":"Flüsse","Wolf":"Wölfe","Gang":"Gänge","Turm":"Türme","Schatz":"Schätze","Rat":"Räte","Topf":"Töpfe","Bach":"Bäche","Bauch":"Bäuche","Brauch":"Bräuche","Wand":"Wände","Maus":"Mäuse","Kuh":"Kühe","Gans":"Gänse","Nuss":"Nüsse","Kunst":"Künste","Vogel":"Vögel","Apfel":"Äpfel","Garten":"Gärten","Mantel":"Mäntel","Ofen":"Öfen","Hafen":"Häfen","Acker":"Äcker","Nagel":"Nägel","Boden":"Böden","Herr":"Herren","Mensch":"Menschen","Held":"Helden","Fürst":"Fürsten","Hirt":"Hirten","Prophet":"Propheten","Soldat":"Soldaten","Graf":"Grafen","Bär":"Bären","Narr":"Narren","Nachbar":"Nachbarn","Bauer":"Bauern","Ohr":"Ohren","Herz":"Herzen","Bett":"Betten","Hemd":"Hemden","Name":"Namen","Frau":"Frauen","Tür":"Türen","Zeit":"Zeiten","Welt":"Welten","Tat":"Taten","Pflicht":"Pflichten","Burg":"Burgen","Schlacht":"Schlachten","Arbeit":"Arbeiten","Jungfrau":"Jungfrauen","Schwester":"Schwestern","Mauer":"Mauern","Insel":"Inseln","Regel":"Regeln","Feder":"Federn","Opfer":"Opfer","Zeichen":"Zeichen","Wunder":"Wunder","Mädchen":"Mädchen","Feuer":"Feuer","Wasser":"Wasser","Lehrer":"Lehrer","Schüler":"Schüler","Engel":"Engel","Tempel":"Tempel","Himmel":"Himmel","Apostel":"Apostel","Jünger":"Jünger","Diener":"Diener","Fenster":"Fenster","Messer":"Messer","Kaiser":"Kaiser","Bürger":"Bürger","Priester":"Priester","Gesetz":"Gesetze","Geschenk":"Geschenke","Gebot":"Gebote","Jahr":"Jahre","Tag":"Tage","Brief":"Briefe","Freund":"Freunde","König":"Könige","Weg":"Wege","Fisch":"Fische","Hund":"Hunde","Berg":"Berge","Tisch":"Tische","Schiff":"Schiffe","Pferd":"Pferde","Schaf":"Schafe","Brot":"Brote","Tier":"Tiere","Heer":"Heere","Meer":"Meere","Werk":"Werke","Feind":"Feinde","Stern":"Sterne","Ort":"Orte","Eid":"Eide","Zweig":"Zweige","Krieg":"Kriege","Stein":"Steine","Monat":"Monate","Ding":"Dinge","Haar":"Haare","Bein":"Beine","Knie":"Knie","Mond":"Monde","Thron":"Throne","Altar":"Altäre","Palast":"Paläste","Ratschlag":"Ratschläge","Anfang":"Anfänge","Fall":"Fälle","Gesang":"Gesänge","Dank":"Danke","Hof":"Höfe","Saal":"Säle","Wurm":"Würmer","Strauch":"Sträucher","Mund":"Münder","Rand":"Ränder","Bad":"Bäder","Blatt":"Blätter","Glas":"Gläser","Gras":"Gräser","Kraut":"Kräuter","Schloss":"Schlösser","Gemüt":"Gemüter","Ufer":"Ufer","Lager":"Lager","Mitglied":"Mitglieder","Kamel":"Kamele","Löwe":"Löwen","Knecht":"Knechte","Magd":"Mägde","Braut":"Bräute","Gebet":"Gebete","Fest":"Feste","Recht":"Rechte","Heiligtum":"Heiligtümer","Reichtum":"Reichtümer","Irrtum":"Irrtümer"},"_RU_VOG":"аеёиоуыэюя","_RU_SIB":"гкхжшчщ","_RU_PRES":{"быть":"есть есть есть есть есть есть","идти":"иду идёшь идёт идём идёте идут","ехать":"еду едешь едет едем едете едут","есть":"ем ешь ест едим едите едят","дать":"дам дашь даст дадим дадите дадут","хотеть":"хочу хочешь хочет хотим хотите хотят","мочь":"могу можешь может можем можете могут","бежать":"бегу бежишь бежит бежим бежите бегут","жить":"живу живёшь живёт живём живёте живут","брать":"беру берёшь берёт берём берёте берут","звать":"зову зовёшь зовёт зовём зовёте зовут","ждать":"жду ждёшь ждёт ждём ждёте ждут","рвать":"рву рвёшь рвёт рвём рвёте рвут","писать":"пишу пишешь пишет пишем пишете пишут","казать":"кажу кажешь кажет кажем кажете кажут","резать":"режу режешь режет режем режете режут","искать":"ищу ищешь ищет ищем ищете ищут","плакать":"плачу плачешь плачет плачем плачете плачут","вязать":"вяжу вяжешь вяжет вяжем вяжете вяжут","слать":"шлю шлёшь шлёт шлём шлёте шлют","петь":"пою поёшь поёт поём поёте поют","мыть":"мою моешь моет моем моете моют","крыть":"крою кроешь кроет кроем кроете кроют","взять":"возьму возьмёшь возьмёт возьмём возьмёте возьмут","нять":"ниму нимешь нимет нимем нимете нимут","начать":"начну начнёшь начнёт начнём начнёте начнут","мереть":"мру мрёшь мрёт мрём мрёте мрут","стать":"стану станешь станет станем станете станут","сесть":"сяду сядешь сядет сядем сядете сядут","лечь":"лягу ляжешь ляжет ляжем ляжете лягут","класть":"кладу кладёшь кладёт кладём кладёте кладут","красть":"краду крадёшь крадёт крадём крадёте крадут","вести":"веду ведёшь ведёт ведём ведёте ведут","нести":"несу несёшь несёт несём несёте несут","везти":"везу везёшь везёт везём везёте везут","расти":"расту растёшь растёт растём растёте растут","спасти":"спасу спасёшь спасёт спасём спасёте спасут","печь":"пеку печёшь печёт печём печёте пекут","беречь":"берегу бережёшь бережёт бережём бережёте берегут","течь":"теку течёшь течёт течём течёте текут","влечь":"влеку влечёшь влечёт влечём влечёте влекут","жечь":"жгу жжёшь жжёт жжём жжёте жгут","спать":"сплю спишь спит спим спите спят","стоять":"стою стоишь стоит стоим стоите стоят","бояться":"боюсь боишься боится боимся боитесь боятся","гнать":"гоню гонишь гонит гоним гоните гонят","деть":"дену денешь денет денем денете денут","петь ":"","пить":"пью пьёшь пьёт пьём пьёте пьют","бить":"бью бьёшь бьёт бьём бьёте бьют","лить":"лью льёшь льёт льём льёте льют","шить":"шью шьёшь шьёт шьём шьёте шьют","гнить":"гнию гниёшь гниёт гниём гниёте гниют","плыть":"плыву плывёшь плывёт плывём плывёте плывут","давать":"даю даёшь даёт даём даёте дают","ставать":"стаю стаёшь стаёт стаём стаёте стают","знавать":"знаю знаёшь знаёт знаём знаёте знают","сосать":"сосу сосёшь сосёт сосём сосёте сосут","лгать":"лгу лжёшь лжёт лжём лжёте лгут"},"_RU_CONJ2":{"__set__":["блестеть","болеть","вертеть","веть","видеть","визжать","висеть","ворчать","глядеть","гореть","держать","дрожать","дышать","жужжать","зависеть","звенеть","звучать","кипеть","кричать","лежать","лететь","молчать","мчаться","мычать","ненавидеть","обидеть","пищать","пыхтеть","рычать","свистеть","сидеть","скрипеть","слышать","смотреть","сопеть","стучать","терпеть","торчать","трещать","храпеть","хрипеть","шуметь"]},"_RU_PASSADO":{"идти":["шёл","шла","шло","шли"],"мочь":["мог","могла","могло","могли"],"нести":["нёс","несла","несло","несли"],"вести":["вёл","вела","вело","вели"],"везти":["вёз","везла","везло","везли"],"расти":["рос","росла","росло","росли"],"печь":["пёк","пекла","пекло","пекли"],"беречь":["берёг","берегла","берегло","берегли"],"течь":["тёк","текла","текло","текли"],"лечь":["лёг","легла","легло","легли"],"жечь":["жёг","жгла","жгло","жгли"],"влечь":["влёк","влекла","влекло","влекли"],"сесть":["сел","села","село","сели"],"есть":["ел","ела","ело","ели"],"мереть":["мер","мерла","мерло","мерли"],"спасти":["спас","спасла","спасло","спасли"],"грести":["грёб","гребла","гребло","гребли"],"цвести":["цвёл","цвела","цвело","цвели"],"мести":["мёл","мела","мело","мели"],"плести":["плёл","плела","плело","плели"],"класть":["клал","клала","клало","клали"],"красть":["крал","крала","крало","крали"]},"_RU_PREF":["пере","разо","подо","пред","при","про","ото","обо","раз","рас","под","над","воз","вос","по","вы","за","на","со","от","об","до","из","ис","во","вз","вс","у","с","о","в"],"_RU_IMPERF_BASE":["ходить","носить","водить","возить","летать","бегать","плывать","лезать","езжать","ползать","вать","ывать","ивать","давать","бывать","ставать","знавать","ходиться"],"_RU_PERF_SIMPLES":{"__set__":["бросить","взять","дать","деть","кончить","купить","лечь","пасть","простить","пустить","решить","сесть","сказать","стать","явиться"]},"_EL_VOGAIS":"αεηιουωάέήίόύώϊϋΐΰ","_EL_ACENTO":{"__dict__":[[940,945],[941,949],[942,951],[943,953],[972,959],[973,965],[974,969],[912,970],[944,971]]},"_EL_COM_ACENTO":{"α":"ά","ε":"έ","η":"ή","ι":"ί","ο":"ό","υ":"ύ","ω":"ώ","ϊ":"ΐ","ϋ":"ΰ"},"_EL_TIPO_B":{"__set__":["αγνοώ","αδικώ","αμελώ","απορώ","αποχωρώ","αρνούμαι","αφαιρώ","βοηθώ","διαιρώ","εξηγώ","επαινώ","ευχαριστώ","ζητώ","ζω","θαρρώ","θεωρώ","θρηνώ","καλώ","κινώ","λυπώ","μπορώ","νικώ","οδηγώ","ομολογώ","οφείλω","παρακαλώ","παρατηρώ","ποθώ","προσπαθώ","προχωρώ","στερώ","συγχωρώ","συζητώ","συμπαθώ","τηρώ","υπακούω","χωρώ","ωφελώ"]},"_EL_IMPF":{"λέω":"έλεγ","τρώω":"έτρωγ","ακούω":"άκουγ","πάω":"πήγαιν","κλαίω":"έκλαιγ","φταίω":"έφταιγ","καίω":"έκαιγ","είμαι":null,"έχω":"είχ"},"_JA_LINHAS":{"う":"わいうえお","く":"かきくけこ","ぐ":"がぎぐげご","す":"さしすせそ","つ":"たちつてと","ぬ":"なにぬねの","ぶ":"ばびぶべぼ","む":"まみむめも","る":"らりるれろ"},"_JA_ICHIDAN_KANJI":{"__set__":["似る","出る","寝る","射る","居る","干る","得る","来る","煮る","着る","経る","見る"]},"_JA_I_E":{"__set__":["い","え","き","ぎ","け","げ","し","じ","せ","ぜ","ち","ぢ","て","で","に","ね","ひ","び","ぴ","へ","べ","ぺ","み","め","り","れ"]},"_JA_GODAN_EXC":{"__set__":["入る","切る","参る","喋る","嘲る","帰る","捻る","握る","散る","減る","湿る","滑る","焦る","照る","知る","練る","罵る","茂る","要る","走る","蹴る","遮る","限る","陥る"]},"_KO_BASE":44032,"_KO_D":{"__set__":["걷","긷","깨닫","듣","묻","붇","싣"]},"_KO_B_WA":{"__set__":["곱","돕"]},"_KO_B":{"__set__":["가깝","가볍","고맙","괴롭","굽","귀엽","놀랍","눕","더럽","덥","두렵","맵","무겁","무섭","밉","반갑","부드럽","사랑스럽","새롭","쉽","아름답","어렵","외롭","줍","즐겁","춥"]},"_KO_S":{"__set__":["긋","낫","붓","잇","젓","짓"]},"_AR_KAN":["كنت","كنت","كان","كنا","كنتم","كانوا"],"_AR_PASSADOS":{"يحبّ":"أحبّ","يحب":"أحب","يعطي":"أعطى","يرسل":"أرسل","يجيب":"أجاب","يريد":"أراد","يقيم":"أقام","يرى":"رأى","يؤمن":"آمن","يضع":"وضع","يجد":"وجد","يصل":"وصل","يقف":"وقف","يلد":"ولد","يعد":"وعد","يرث":"ورث","يستطيع":"استطاع","يكون":"كان","يجيء":"جاء","يشاء":"شاء","يموت":"مات","ينام":"نام","يخاف":"خاف","يبيع":"باع","يصير":"صار","يأتي":"أتى","يخرج":"خرج","يعلم":"علم","يظهر":"ظهر","يطلب":"طلب","يرجع":"رجع","يسمع":"سمع","يحفظ":"حفظ","يؤمن ":"آمن","يخلّص":"خلّص","يخلص":"خلّص","يطارد":"طارد","يحلّ":"حلّ","يجعل":"جعل","يصنع":"صنع","يبقى":"بقي","ينسى":"نسي","يلقي":"ألقى","يدعو":"دعا","يرمي":"رمى","يبني":"بنى","يمشي":"مشى","يعطى":"أعطى"},"_AR_TASHKIL":{"__re__":"[ً-ْ]"},"ARTIGO_GREGO_MODERNO":{"ὁ":"ο","τοῦ":"του","τῷ":"στον","τόν":"τον","τό":"το","ἡ":"η","τῆς":"της","τῇ":"στην","τήν":"την","οἱ":"οι","τῶν":"των","τοῖς":"στους","τούς":"τους","τά":"τα","αἱ":"οι","ταῖς":"στις","τάς":"τις"},"_CASO_ARTIGO":{"ὁ":"nominative","ἡ":"nominative","οἱ":"nominative","αἱ":"nominative","τοῦ":"genitive","τῆς":"genitive","τῶν":"genitive","τῷ":"dative","τῇ":"dative","τοῖς":"dative","ταῖς":"dative","τόν":"accusative","τήν":"accusative","τούς":"accusative","τάς":"accusative"},"ELISAO_MARCAS":"᾽’'ʼ̓","ELISOES":{"δι":"διά","ἀπ":"ἀπό","ἀφ":"ἀπό","ἐπ":"ἐπί","ἐφ":"ἐπί","κατ":"κατά","καθ":"κατά","μετ":"μετά","μεθ":"μετά","παρ":"παρά","ὑπ":"ὑπό","ὑφ":"ὑπό","ἀντ":"ἀντί","ἀνθ":"ἀντί","ἀμφ":"ἀμφί","ἀλλ":"ἀλλά","δ":"δέ","τ":"τε","οὐδ":"οὐδέ","μηδ":"μηδέ","ἀν":"ἀνά","γ":"γε","ἐστ":"ἐστί","οὔτ":"οὔτε","μήτ":"μήτε","ἵν":"ἵνα","ταῦτ":"ταῦτα","τοῦτ":"τοῦτο"},"ALVO_ESPECIAL":["δουγλασ","πλοιον"],"TEXTO_ESPECIAL":["Esta é a minha declaração de amor às universidades públicas brasileiras.","Meus sinceros agradecimentos à Universidade de São Paulo e à Faculdade de Filosofia, Letras e Ciências Humanas (FFLCH)."],"ASSINATURA_ESPECIAL":"Douglas Sani Pimenta, aluno de Filosofia da USP","CLASSES_GRAM":["artigo","substantivo","adjetivo","pronome","verbo","adverbio","preposicao","conjuncao","particula","interjeicao","outra"],"ROTULO_CLASSE_GRAM":{"artigo":"Artigo","substantivo":"Substantivo","adjetivo":"Adjetivo","pronome":"Pronome","verbo":"Verbo","adverbio":"Advérbio","preposicao":"Preposição / prefixo","conjuncao":"Conjunção","particula":"Partícula","interjeicao":"Interjeição","outra":"Sem verbete","aumento":"Aumento"},"CORES_GRAM":{"claro":{"artigo":"#7a5230","substantivo":"#1f5fbf","adjetivo":"#0b7f7f","pronome":"#7b3fb8","verbo":"#c0392b","adverbio":"#8d7b00","preposicao":"#2e7d32","conjuncao":"#9b2d6f","particula":"#5d6d7e","interjeicao":"#d81b60","outra":"#8a8a8a","aumento":"#e67e22","selos":{"nominative":["#cfe0ff","#13325e"],"genitive":["#ffe0b8","#5c3300"],"dative":["#cdeccf","#123d17"],"accusative":["#ffd3d3","#5e1212"],"vocative":["#ecd9f7","#3d1752"],"neutro":["#e4e4e4","#2b2b2b"],"vazio":["#f3eedc","#6b5a24"],"pergunta":["#ffe58a","#5c4300"]},"ligacao":"#fff0a0"},"escuro":{"artigo":"#d9a877","substantivo":"#7fb2ff","adjetivo":"#5fd3d3","pronome":"#c39bf0","verbo":"#ff7b6b","adverbio":"#e0cd5a","preposicao":"#7ed98a","conjuncao":"#e88cc0","particula":"#9aa9b8","interjeicao":"#ff79b0","outra":"#9a9a9a","aumento":"#ffb15c","selos":{"nominative":["#294a80","#e3edff"],"genitive":["#6b4a1f","#ffe9cc"],"dative":["#2e5a35","#dcf5df"],"accusative":["#6e2c2c","#ffe0e0"],"vocative":["#553366","#f3e4fb"],"neutro":["#4a4a4a","#eeeeee"],"vazio":["#3f3a28","#eadcaa"],"pergunta":["#7a6214","#fff0b3"]},"ligacao":"#5c5120"}},"_CLASSE_DO_DIC":[["artigo","artigo"],["substantivo","substantivo"],["nome próprio","substantivo"],["adjetivo","adjetivo"],["numeral","adjetivo"],["pronome","pronome"],["verbo","verbo"],["advérbio","adverbio"],["preposição","preposicao"],["conjunção","conjuncao"],["partícula","particula"],["interjeição","interjeicao"]],"ABREV_CASO":{"nominative":"nom.","genitive":"gen.","dative":"dat.","accusative":"ac.","vocative":"voc."},"ABREV_PESSOA":{"1s":"1ª sg.","2s":"2ª sg.","3s":"3ª sg.","1p":"1ª pl.","2p":"2ª pl.","3p":"3ª pl.","inf":"inf.","part":"part.","indecl":"indecl."},"CAMPOS_LEITURA":["tempo","modo","voz","caso","genero","pessoa","numero"],"_TOKENS_CAMPO":{"tempo":["present","imperfect","future","aorist","perfect","pluperfect","future-perfect"],"modo":["indicative","subjunctive","optative","imperative","infinitive","participle"],"voz":["active","middle","passive","mediopassive"],"caso":["nominative","genitive","dative","accusative","vocative"],"genero":["masculine","feminine","neuter"],"pessoa":["first-person","second-person","third-person"],"numero":["singular","plural","dual"]},"_TEMPO_EN":{"pres":"present","impf":"imperfect","aor":"aorist","perf":"perfect","mqp":"pluperfect","fut":"future"},"DIALETOS_FLEXAO":["Epic","Homeric","Ionic","Doric","Aeolic","Koine","poetic"],"PREP_CASOS":{"ἐν":["dative"],"εἰς":["accusative"],"ἐς":["accusative"],"ἐκ":["genitive"],"ἐξ":["genitive"],"ἀπό":["genitive"],"πρό":["genitive"],"ἀντί":["genitive"],"σύν":["dative"],"ξύν":["dative"],"ἀνά":["accusative","dative"],"διά":["genitive","accusative"],"κατά":["genitive","accusative"],"μετά":["genitive","accusative"],"ὑπέρ":["genitive","accusative"],"περί":["genitive","dative","accusative"],"ὑπό":["genitive","dative","accusative"],"παρά":["genitive","dative","accusative"],"πρός":["genitive","dative","accusative"],"ἐπί":["genitive","dative","accusative"],"ἀμφί":["genitive","dative","accusative"],"ἄνευ":["genitive"],"μέχρι":["genitive"],"ἄχρι":["genitive"]},"ARTIGO_LEITURAS":{"ὁ":[["nominative","masculine","singular"]],"ἡ":[["nominative","feminine","singular"]],"τό":[["nominative","neuter","singular"],["accusative","neuter","singular"]],"τοῦ":[["genitive","masculine","singular"],["genitive","neuter","singular"]],"τῆς":[["genitive","feminine","singular"]],"τῷ":[["dative","masculine","singular"],["dative","neuter","singular"]],"τῇ":[["dative","feminine","singular"]],"τόν":[["accusative","masculine","singular"]],"τήν":[["accusative","feminine","singular"]],"οἱ":[["nominative","masculine","plural"]],"αἱ":[["nominative","feminine","plural"]],"τά":[["nominative","neuter","plural"],["accusative","neuter","plural"]],"τῶν":[["genitive","masculine","plural"],["genitive","feminine","plural"],["genitive","neuter","plural"]],"τοῖς":[["dative","masculine","plural"],["dative","neuter","plural"]],"ταῖς":[["dative","feminine","plural"]],"τούς":[["accusative","masculine","plural"]],"τάς":[["accusative","feminine","plural"]]},"RELATIVO_LEITURAS":{"ὅς":[["nominative","masculine","singular"]],"ἥ":[["nominative","feminine","singular"]],"ὅ":[["nominative","neuter","singular"],["accusative","neuter","singular"]],"οὗ":[["genitive","masculine","singular"],["genitive","neuter","singular"]],"ἧς":[["genitive","feminine","singular"]],"ᾧ":[["dative","masculine","singular"],["dative","neuter","singular"]],"ᾗ":[["dative","feminine","singular"]],"ὅν":[["accusative","masculine","singular"]],"ἥν":[["accusative","feminine","singular"]],"οἵ":[["nominative","masculine","plural"]],"αἵ":[["nominative","feminine","plural"]],"ἅ":[["nominative","neuter","plural"],["accusative","neuter","plural"]],"ὧν":[["genitive","masculine","plural"],["genitive","feminine","plural"],["genitive","neuter","plural"]],"οἷς":[["dative","masculine","plural"],["dative","neuter","plural"]],"αἷς":[["dative","feminine","plural"]],"οὕς":[["accusative","masculine","plural"]],"ἅς":[["accusative","feminine","plural"]]},"PRONOMES_FIXOS":{"αὐτός":{"αὐτός":[["nominative","masculine","singular"]],"αὐτοῦ":[["genitive","masculine","singular"],["genitive","neuter","singular"]],"αὐτῷ":[["dative","masculine","singular"],["dative","neuter","singular"]],"αὐτόν":[["accusative","masculine","singular"]],"αὐτή":[["nominative","feminine","singular"]],"αὐτῆς":[["genitive","feminine","singular"]],"αὐτῇ":[["dative","feminine","singular"]],"αὐτήν":[["accusative","feminine","singular"]],"αὐτό":[["nominative","neuter","singular"],["accusative","neuter","singular"]],"αὐτοί":[["nominative","masculine","plural"]],"αὐτῶν":[["genitive","masculine","plural"],["genitive","feminine","plural"],["genitive","neuter","plural"]],"αὐτοῖς":[["dative","masculine","plural"],["dative","neuter","plural"]],"αὐτούς":[["accusative","masculine","plural"]],"αὐταί":[["nominative","feminine","plural"]],"αὐταῖς":[["dative","feminine","plural"]],"αὐτάς":[["accusative","feminine","plural"]],"αὐτά":[["nominative","neuter","plural"],["accusative","neuter","plural"]]},"οὗτος":{"οὗτος":[["nominative","masculine","singular"]],"τούτου":[["genitive","masculine","singular"],["genitive","neuter","singular"]],"τούτῳ":[["dative","masculine","singular"],["dative","neuter","singular"]],"τοῦτον":[["accusative","masculine","singular"]],"αὕτη":[["nominative","feminine","singular"]],"ταύτης":[["genitive","feminine","singular"]],"ταύτῃ":[["dative","feminine","singular"]],"ταύτην":[["accusative","feminine","singular"]],"τοῦτο":[["nominative","neuter","singular"],["accusative","neuter","singular"]],"οὗτοι":[["nominative","masculine","plural"]],"τούτων":[["genitive","masculine","plural"],["genitive","feminine","plural"],["genitive","neuter","plural"]],"τούτοις":[["dative","masculine","plural"],["dative","neuter","plural"]],"τούτους":[["accusative","masculine","plural"]],"αὗται":[["nominative","feminine","plural"]],"ταύταις":[["dative","feminine","plural"]],"ταύτας":[["accusative","feminine","plural"]],"ταῦτα":[["nominative","neuter","plural"],["accusative","neuter","plural"]]},"ἐκεῖνος":{"ἐκεῖνος":[["nominative","masculine","singular"]],"ἐκείνου":[["genitive","masculine","singular"],["genitive","neuter","singular"]],"ἐκείνῳ":[["dative","masculine","singular"],["dative","neuter","singular"]],"ἐκεῖνον":[["accusative","masculine","singular"]],"ἐκείνη":[["nominative","feminine","singular"]],"ἐκείνης":[["genitive","feminine","singular"]],"ἐκείνῃ":[["dative","feminine","singular"]],"ἐκείνην":[["accusative","feminine","singular"]],"ἐκεῖνο":[["nominative","neuter","singular"],["accusative","neuter","singular"]],"ἐκεῖνοι":[["nominative","masculine","plural"]],"ἐκείνων":[["genitive","masculine","plural"],["genitive","feminine","plural"],["genitive","neuter","plural"]],"ἐκείνοις":[["dative","masculine","plural"],["dative","neuter","plural"]],"ἐκείνους":[["accusative","masculine","plural"]],"ἐκεῖναι":[["nominative","feminine","plural"]],"ἐκείναις":[["dative","feminine","plural"]],"ἐκείνας":[["accusative","feminine","plural"]],"ἐκεῖνα":[["nominative","neuter","plural"],["accusative","neuter","plural"]]},"ὅδε":{"ὅδε":[["nominative","masculine","singular"]],"τοῦδε":[["genitive","masculine","singular"],["genitive","neuter","singular"]],"τῷδε":[["dative","masculine","singular"],["dative","neuter","singular"]],"τόνδε":[["accusative","masculine","singular"]],"ἥδε":[["nominative","feminine","singular"]],"τῆσδε":[["genitive","feminine","singular"]],"τῇδε":[["dative","feminine","singular"]],"τήνδε":[["accusative","feminine","singular"]],"τόδε":[["nominative","neuter","singular"],["accusative","neuter","singular"]],"οἵδε":[["nominative","masculine","plural"]],"τῶνδε":[["genitive","masculine","plural"],["genitive","feminine","plural"],["genitive","neuter","plural"]],"τοῖσδε":[["dative","masculine","plural"],["dative","neuter","plural"]],"τούσδε":[["accusative","masculine","plural"]],"αἵδε":[["nominative","feminine","plural"]],"ταῖσδε":[["dative","feminine","plural"]],"τάσδε":[["accusative","feminine","plural"]],"τάδε":[["nominative","neuter","plural"],["accusative","neuter","plural"]]},"ὅς":{"ὅς":[["nominative","masculine","singular"]],"ἥ":[["nominative","feminine","singular"]],"ὅ":[["nominative","neuter","singular"],["accusative","neuter","singular"]],"οὗ":[["genitive","masculine","singular"],["genitive","neuter","singular"]],"ἧς":[["genitive","feminine","singular"]],"ᾧ":[["dative","masculine","singular"],["dative","neuter","singular"]],"ᾗ":[["dative","feminine","singular"]],"ὅν":[["accusative","masculine","singular"]],"ἥν":[["accusative","feminine","singular"]],"οἵ":[["nominative","masculine","plural"]],"αἵ":[["nominative","feminine","plural"]],"ἅ":[["nominative","neuter","plural"],["accusative","neuter","plural"]],"ὧν":[["genitive","masculine","plural"],["genitive","feminine","plural"],["genitive","neuter","plural"]],"οἷς":[["dative","masculine","plural"],["dative","neuter","plural"]],"αἷς":[["dative","feminine","plural"]],"οὕς":[["accusative","masculine","plural"]],"ἅς":[["accusative","feminine","plural"]]}},"REFLEXIVOS_GEN":["ἐμαυτοῦ","σεαυτοῦ","σαυτοῦ","ἑαυτοῦ","αὑτοῦ"],"_GENERO_ARTIGO":{"ὁ":"masculine","ἡ":"feminine","τό":"neuter","οἱ":"masculine","αἱ":"feminine","τά":"neuter"},"POSPOSITIVAS_GR":["δέ","γάρ","μέν","οὖν","τε","γε","ἄρα","δή","τοι"],"PREVERBIOS_GR":[["ἀμφί","αμφι",["αμφ"],[]],["ἀντί","αντι",["αντ","ανθ"],[]],["ἀπό","απο",["απ","αφ"],[]],["διά","δια",["δι"],[]],["εἰς","εισ",[],[]],["ἐκ","εκ",[],["εξ"]],["ἐν","εν",[],["εμ"]],["ἐπί","επι",["επ","εφ"],[]],["κατά","κατα",["κατ","καθ"],[]],["μετά","μετα",["μετ","μεθ"],[]],["παρά","παρα",["παρ"],[]],["περί","περι",[],[]],["πρό","προ",[],[]],["πρός","προσ",[],[]],["σύν","συν",[],["συμ","συγ","συλ","συσ","συ"]],["ὑπέρ","υπερ",[],[]],["ὑπό","υπο",["υπ","υφ"],[]],["ἀνά","ανα",["αν"],[]]],"NAO_COMPOSTOS":{"__set__":["παρθενεύω","προσκυνέω","ἀναγκάζω","ἀπορέω","ἐπίσταμαι","ἐσθίω"]},"_FIM_PARTICIPIO":[["ουσαισ",["dative","feminine","plural"]],["εισαισ",["dative","feminine","plural"]],["μενοισ",["dative","masculine","plural"],["dative","neuter","plural"]],["μενουσ",["accusative","masculine","plural"]],["μεναισ",["dative","feminine","plural"]],["ουσων",["genitive","feminine","plural"]],["ουσασ",["accusative","feminine","plural"]],["ουσαι",["nominative","feminine","plural"]],["ουσαν",["accusative","feminine","singular"]],["ουσησ",["genitive","feminine","singular"]],["ουσηι",["dative","feminine","singular"]],["ασαισ",["dative","feminine","plural"]],["εισων",["genitive","feminine","plural"]],["εισασ",["accusative","feminine","plural"]],["εισαι",["nominative","feminine","plural"]],["εισαν",["accusative","feminine","singular"]],["εισησ",["genitive","feminine","singular"]],["εισηι",["dative","feminine","singular"]],["ουσιν",["dative","masculine","plural"],["dative","neuter","plural"]],["εισιν",["dative","masculine","plural"],["dative","neuter","plural"]],["μενοσ",["nominative","masculine","singular"]],["μενου",["genitive","masculine","singular"],["genitive","neuter","singular"]],["μενωι",["dative","masculine","singular"],["dative","neuter","singular"]],["μενον",["accusative","masculine","singular"],["nominative","neuter","singular"],["accusative","neuter","singular"]],["μενοι",["nominative","masculine","plural"]],["μενων",["genitive","masculine","plural"],["genitive","feminine","plural"],["genitive","neuter","plural"]],["μενησ",["genitive","feminine","singular"]],["μενηι",["dative","feminine","singular"]],["μενην",["accusative","feminine","singular"]],["μεναι",["nominative","feminine","plural"]],["μενασ",["accusative","feminine","plural"]],["ουσα",["nominative","feminine","singular"]],["ασων",["genitive","feminine","plural"]],["ασασ",["accusative","feminine","plural"]],["ασαι",["nominative","feminine","plural"]],["ασαν",["accusative","feminine","singular"]],["ασησ",["genitive","feminine","singular"]],["ασηι",["dative","feminine","singular"]],["εισα",["nominative","feminine","singular"]],["ντοσ",["genitive","masculine","singular"],["genitive","neuter","singular"]],["ντεσ",["nominative","masculine","plural"]],["ντων",["genitive","masculine","plural"],["genitive","neuter","plural"]],["ντασ",["accusative","masculine","plural"]],["οτοσ",["genitive","masculine","singular"],["genitive","neuter","singular"]],["οτεσ",["nominative","masculine","plural"]],["οτων",["genitive","masculine","plural"],["genitive","neuter","plural"]],["οτασ",["accusative","masculine","plural"]],["ουσι",["dative","masculine","plural"],["dative","neuter","plural"]],["ασιν",["dative","masculine","plural"],["dative","neuter","plural"]],["εισι",["dative","masculine","plural"],["dative","neuter","plural"]],["μενε",["vocative","masculine","singular"]],["μενη",["nominative","feminine","singular"]],["μενα",["nominative","neuter","plural"],["accusative","neuter","plural"]],["ασα",["nominative","feminine","singular"]],["ντι",["dative","masculine","singular"],["dative","neuter","singular"]],["ντα",["accusative","masculine","singular"],["nominative","neuter","plural"],["accusative","neuter","plural"]],["οτι",["dative","masculine","singular"],["dative","neuter","singular"]],["οτα",["accusative","masculine","singular"],["nominative","neuter","plural"],["accusative","neuter","plural"]],["ασι",["dative","masculine","plural"],["dative","neuter","plural"]],["εισ",["nominative","masculine","singular"]],["ουσ",["nominative","masculine","singular"]],["ων",["nominative","masculine","singular"]],["ωσ",["nominative","masculine","singular"]],["ασ",["nominative","masculine","singular"]],["υσ",["nominative","masculine","singular"]],["ον",["nominative","neuter","singular"],["accusative","neuter","singular"]],["αν",["nominative","neuter","singular"],["accusative","neuter","singular"]],["εν",["nominative","neuter","singular"],["accusative","neuter","singular"]],["οσ",["nominative","neuter","singular"],["accusative","neuter","singular"]]],"_FIM_LEMA":[["ευσιν","ευσ",[["dative","masculine","plural"]]],["εσιν","ησ",[["dative","masculine","plural"],["dative","neuter","plural"]]],["ευσι","ευσ",[["dative","masculine","plural"]]],["οισ","οσ",[["dative","masculine","plural"],["dative","neuter","plural"]]],["ουσ","οσ",[["accusative","masculine","plural"]]],["αισ","οσ",[["dative","feminine","plural"]]],["ουσ","ησ",[["genitive","masculine","singular"],["genitive","neuter","singular"]]],["εισ","ησ",[["nominative","masculine","plural"],["accusative","masculine","plural"]]],["εσι","ησ",[["dative","masculine","plural"],["dative","neuter","plural"]]],["εωσ","ευσ",[["genitive","masculine","singular"]]],["εισ","ευσ",[["nominative","masculine","plural"],["accusative","masculine","plural"]]],["εων","ευσ",[["genitive","masculine","plural"]]],["εασ","ευσ",[["accusative","masculine","plural"]]],["ου","οσ",[["genitive","masculine","singular"],["genitive","neuter","singular"]]],["ωι","οσ",[["dative","masculine","singular"],["dative","neuter","singular"]]],["ον","οσ",[["accusative","masculine","singular"],["nominative","neuter","singular"],["accusative","neuter","singular"]]],["οι","οσ",[["nominative","masculine","plural"]]],["ων","οσ",[["genitive","masculine","plural"],["genitive","neuter","plural"]]],["ησ","οσ",[["genitive","feminine","singular"]]],["ηι","οσ",[["dative","feminine","singular"]]],["ην","οσ",[["accusative","feminine","singular"]]],["αι","οσ",[["nominative","feminine","plural"]]],["ασ","οσ",[["accusative","feminine","plural"]]],["ει","ησ",[["dative","masculine","singular"],["dative","neuter","singular"]]],["εσ","ησ",[["nominative","neuter","singular"],["accusative","neuter","singular"]]],["ων","ησ",[["genitive","masculine","plural"],["genitive","neuter","plural"]]],["ει","ευσ",[["dative","masculine","singular"]]],["εα","ευσ",[["accusative","masculine","singular"]]],["α","οσ",[["nominative","neuter","plural"],["accusative","neuter","plural"]]],["η","οσ",[["nominative","feminine","singular"]]],["η","ησ",[["accusative","masculine","singular"],["nominative","neuter","plural"],["accusative","neuter","plural"]]],["α","ησ",[["nominative","neuter","plural"],["accusative","neuter","plural"]]]],"_CASOS_FORMAS_NOME":["genitive","dative","accusative","vocative"],"_FIM_NOME":[["οισι",["dative",null,"plural"]],["αισι",["dative",null,"plural"]],["οιο",["genitive",null,"singular"]],["ηοσ",["genitive",null,"singular"]],["εωσ",["genitive",null,"singular"]],["ουσ",["genitive",null,"singular"],["accusative",null,"plural"]],["οισ",["dative",null,"plural"]],["αισ",["dative",null,"plural"]],["εω",["genitive",null,"singular"]],["αο",["genitive",null,"singular"]],["ων",["genitive",null,"plural"]],["ω!",["dative",null,"singular"]],["η!",["dative",null,"singular"]],["α!",["dative",null,"singular"]],["ου",["genitive",null,"singular"]],["ον",["accusative",null,"singular"]],["ην",["accusative",null,"singular"]],["αν",["accusative",null,"singular"]],["ιν",["accusative",null,"singular"]],["υν",["accusative",null,"singular"]],["εα",["accusative",null,"singular"]],["ει",["dative",null,"singular"]],["εσ",["nominative",null,"plural"]],["οι",["nominative",null,"plural"]],["αι",["nominative",null,"plural"]],["ησ",["genitive",null,"singular"]],["ασ",["genitive",null,"singular"],["accusative",null,"plural"]],["οσ",["genitive",null,"singular"]],["ι",["dative",null,"singular"]],["α",["accusative",null,"singular"]],["ε",["vocative",null,"singular"]]],"_MODOS_FINITOS":["indicative","subjunctive","optative","imperative"],"SUBORDINANTES_GR":["ὅτι","ὡς","ἵνα","ὅπως","εἰ","ἐάν","ἤν","ἐπεί","ἐπειδή","ὅτε","ὅταν","ὥστε","διότι","καθώς","πρίν","ἕως","μέχρι","ὁπότε","ἐπάν","ἐπειδάν","ὥσπερ"],"_ADJ_PRONOMES":["οὗτος","ἐκεῖνος","ὅδε","αὐτός","πᾶς","ἅπας","ὅλος","ἄλλος","ἕτερος"],"PESSOA_OCULTA":{"1s":"eu","2s":"tu","3s":"ele/ela","1p":"nós","2p":"vós","3p":"eles/elas"},"ROTULO_SUBSTANTIVANDO":{"__dict__":[[["masculine","singular"],"aquele que…"],[["feminine","singular"],"aquela que…"],[["neuter","singular"],"o que é…"],[["masculine","plural"],"os que…"],[["feminine","plural"],"as que…"],[["neuter","plural"],"as coisas…"]]},"TEXTOS_LIGACAO":{"artigo_de":"Artigo de {}","concorda":"Concorda com {} (mesmo caso, gênero e número)","rege":"Complemento: {}","complemento_de":"Complemento da preposição {}","sujeito":"Sujeito: {}","sujeito_de":"Sujeito do verbo {}"},"ROTULOS_NIVEIS_TREINO":["Nível 1 — nominativo e acusativo","Nível 2 — genitivo e dativo","Nível 3 — adjetivos e preposições","Nível 4 — Novo Testamento","Nível 5 — prosa clássica"],"GRUPOS_DECLINACAO":[["1a","1ª declinação"],["2a","2ª declinação"],["3a","3ª declinação"],["adj","Adjetivos"],["pron","Pronomes e artigo"],["part","Particípios"]],"GRUPOS_SUBSTANTIVOS":["1a","2a","3a"],"ARTIGO_GENITIVO":{"m":"τοῦ","f":"τῆς","n":"τοῦ"},"GENERO_ABREV":{"m":"masc.","f":"fem.","n":"neutro"},"DISTINGUE_PELO_ACENTO":["τίς","τις","τί","τι","ἤ","ἥ","ἡ","ἦ","ὁ","ὅ","οἱ","οἵ","αἱ","αἵ","εἰ","εἶ","εἰς","εἷς","οὐ","οὗ","ἐν","ἕν","ὤν","ὧν","πού","ποῦ","πώς","πῶς","πότε","ποτέ","πόθεν","ποθέν","ἀλλά","ἄλλα","αὐτή","αὕτη","αὐταί","αὗται","αὐτοῦ","αὑτοῦ","αὐτῷ","αὑτῷ","αὐτόν","αὑτόν","αὐτῆς","αὑτῆς","αὐτῶν","αὑτῶν","ὡς","ὥς","ἆρα","ἄρα","εἰμί","εἶμι","ὄρος","ὅρος","φῶς","φώς","βίος","βιός","νόμος","νομός","ἥν","ἤν","ἧς","ᾗ","ἵνα"],"GRUPOS_CONJUGACAO":[["w","Verbos em -ω"],["contrato","Verbos contratos"],["mi","Verbos em -μι"],["irregular","εἰμί e depoentes"]],"TEMPOS_CONJUGACAO":[["pres","Presente"],["impf","Imperfeito"],["fut","Futuro"],["aor","Aoristo"],["perf","Perfeito"],["inf","Infinitivos"]],"PESSOAS_CONJUGACAO":["1ª pessoa","2ª pessoa","3ª pessoa"],"FILTROS_FORMAS":[["","Substantivos e verbos"],["nome","Só substantivos"],["verbo","Só verbos"]],"INTERVALOS_VOCAB":[0,1,3,7,16,35,90],"CAIXA_APRENDIDA":4,"NOVAS_POR_DIA":10,"PALAVRAS_COMUNS":["ὁ","καί","δέ","τε","μέν","γάρ","οὖν","ἐν","εἰς","ἐκ","οὐ","μή","εἰμί","αὐτός","ὅς","οὗτος","ἐγώ","σύ","ἀλλά","ὅτι","ἤ","ὡς","ἐπί","πρός","κατά","διά","ἀπό"],"LIMITE_HISTORICO":3000,"TIPOS_HISTORICO":[["caso","Exercício de casos"],["decl","Declinações"],["conj","Conjugações"],["forma","Identificar formas"],["vocab","Vocabulário"],["prova","Prova"]],"ROTULO_FUNCAO":{"sujeito":"sujeito","predicativo":"predicativo do sujeito","objeto_direto":"objeto direto","objeto_indireto":"objeto indireto","adjunto_adnominal":"adjunto adnominal","adjunto_adverbial":"adjunto adverbial","agente_passiva":"agente da passiva","vocativo":"vocativo"},"PORQUE_FUNCAO":{"sujeito":"Nominativo que concorda com o verbo {v}.","predicativo":"Nominativo que, pelo verbo {v}, diz algo do sujeito {s}.","objeto_direto":"Acusativo sem preposição, complemento do verbo {v}.","objeto_indireto":"Dativo sem preposição, complemento do verbo {v} (a quem?).","adjunto_adnominal":"Genitivo que se liga ao substantivo {n} (de quem? de quê?).","adjunto_adverbial":"Expressão com a preposição {p}: indica uma circunstância (lugar, tempo, modo…).","agente_passiva":"ὑπό + genitivo com o verbo {v} na voz passiva: quem pratica a ação.","vocativo":"Vocativo: a pessoa a quem se fala."},"VERBOS_OBJ_INDIRETO":["δίδωμι","λέγω","εἶπον","πέμπω","δείκνυμι","γράφω","φέρω","πιστεύω","πείθομαι","ἕπομαι","βοηθέω","ἀγγέλλω","ἀποκρίνομαι","παρέχω","ἐπιστέλλω","ὑπισχνέομαι","μέμφομαι","χαρίζομαι","ἀπειλέω","ὀργίζομαι"],"VERBOS_LIGACAO":["εἰμί","γίγνομαι","γίνομαι"],"PRONOMES_PESSOAIS_NOM":["ἐγώ","σύ","ἡμεῖς","ὑμεῖς"],"CAMPOS_NOMINAIS":["caso","genero","numero"],"CAMPOS_VERBAIS":["pessoa","numero","tempo","modo","voz"],"OPCOES_CAMPO":{"caso":["nominative","genitive","dative","accusative","vocative"],"genero":["masculine","feminine","neuter"],"numero":["singular","plural"],"pessoa":["first-person","second-person","third-person"],"tempo":["present","imperfect","future","aorist","perfect","pluperfect"],"modo":["indicative","subjunctive","optative","imperative"],"voz":["active","middle","passive","mediopassive"]},"ROTULO_CAMPO":{"caso":"Caso","genero":"Gênero","numero":"Número","pessoa":"Pessoa","tempo":"Tempo","modo":"Modo","voz":"Voz","funcao":"Função","classe":"Classe","lema":"Lema"},"CLASSES_PROVA":["substantivo","adjetivo","artigo","pronome","verbo","adverbio","preposicao","conjuncao","particula"],"_POS_LEITURA":{"tempo":0,"modo":1,"voz":2,"caso":3,"genero":4,"pessoa":5,"numero":6},"_PONTUACAO_ORACAO":".;··;!?:,","_LINHAS_CASOS":["nominative","genitive","dative","accusative","vocative"],"_COLS_GENERO":["masculine singular","feminine singular","neuter singular","masculine plural","feminine plural","neuter plural"],"TABELAS_TERMINACOES":[["1a","1ª declinação",[["Feminino em -η","ἡ τιμή, τῆς τιμῆς",["-η","-ης","-ῃ","-ην","-η"],["-αι","-ῶν","-αις","-ας","-αι"]],["Feminino em -α longo (depois de ε, ι, ρ)","ἡ χώρα, τῆς χώρας",["-α","-ας","-ᾳ","-αν","-α"],["-αι","-ῶν","-αις","-ας","-αι"]],["Feminino em -α breve","ἡ θάλαττα, τῆς θαλάττης",["-α","-ης","-ῃ","-αν","-α"],["-αι","-ῶν","-αις","-ας","-αι"]],["Masculino em -ης","ὁ πολίτης, τοῦ πολίτου",["-ης","-ου","-ῃ","-ην","-α / -η"],["-αι","-ῶν","-αις","-ας","-αι"]],["Masculino em -ας","ὁ νεανίας, τοῦ νεανίου",["-ας","-ου","-ᾳ","-αν","-α"],["-αι","-ῶν","-αις","-ας","-αι"]]],"No plural, os cinco tipos têm as mesmas terminações, e o genitivo plural é sempre -ῶν. No masculino em -ης, o vocativo é -α nas palavras em -της (πολῖτα) e -η nas outras."],["2a","2ª declinação",[["Masculino (e feminino) em -ος","ὁ λόγος, τοῦ λόγου",["-ος","-ου","-ῳ","-ον","-ε"],["-οι","-ων","-οις","-ους","-οι"]],["Neutro em -ον","τὸ δῶρον, τοῦ δώρου",["-ον","-ου","-ῳ","-ον","-ον"],["-α","-ων","-οις","-α","-α"]]],"Os femininos da 2ª declinação (ἡ ὁδός, ἡ νῆσος) têm as mesmas terminações do masculino. No neutro, o nominativo, o acusativo e o vocativo são sempre iguais e, no plural, terminam em -α."],["3a","3ª declinação",[["Masculino e feminino","ὁ φύλαξ, τοῦ φύλακος",["-ς / —","-ος","-ι","-α / -ν","-ς / —"],["-ες","-ων","-σι(ν)","-ας","-ες"]],["Neutro","τὸ σῶμα, τοῦ σώματος",["—","-ος","-ι","—","—"],["-α","-ων","-σι(ν)","-α","-α"]],["Tema em -ι","ἡ πόλις, τῆς πόλεως",["-ις","-εως","-ει","-ιν","-ι"],["-εις","-εων","-εσι(ν)","-εις","-εις"]],["Tema em -ευ","ὁ βασιλεύς, τοῦ βασιλέως",["-εύς","-έως","-εῖ","-έα","-εῦ"],["-ῆς / -εῖς","-έων","-εῦσι(ν)","-έας","-ῆς / -εῖς"]],["Neutro em -ος","τὸ γένος, τοῦ γένους",["-ος","-ους","-ει","-ος","-ος"],["-η","-ῶν","-εσι(ν)","-η","-η"]]],"Para achar o tema, tire o -ος do genitivo singular (φύλακος → φυλακ-) e junte as terminações. “—” quer dizer sem terminação: no nominativo, a palavra fica só com o tema, às vezes modificado (φύλαξ, σῶμα). O -σι do dativo plural se junta ao tema (φύλαξι, σώμασι); (ν) é o ν móvel."],["adj","Adjetivos",[["Masculino","ἀγαθός",["-ος","-ου","-ῳ","-ον","-ε"],["-οι","-ων","-οις","-ους","-οι"]],["Feminino","ἀγαθή (δικαία)",["-η (-α)","-ης (-ας)","-ῃ (-ᾳ)","-ην (-αν)","-η (-α)"],["-αι","-ων","-αις","-ας","-αι"]],["Neutro","ἀγαθόν",["-ον","-ου","-ῳ","-ον","-ον"],["-α","-ων","-οις","-α","-α"]]],"Adjetivos como ἀγαθός, -ή, -όν: o masculino e o neutro seguem a 2ª declinação, e o feminino, a 1ª. Depois de ε, ι, ρ, o feminino usa -α no lugar de -η (δίκαιος, δικαία, δίκαιον)."],["art","Artigo",[["Masculino","ὁ",["ὁ","τοῦ","τῷ","τόν","—"],["οἱ","τῶν","τοῖς","τούς","—"]],["Feminino","ἡ",["ἡ","τῆς","τῇ","τήν","—"],["αἱ","τῶν","ταῖς","τάς","—"]],["Neutro","τό",["τό","τοῦ","τῷ","τό","—"],["τά","τῶν","τοῖς","τά","—"]]],"O artigo concorda com o substantivo em gênero, número e caso, e por isso ajuda a reconhecer a forma. Ele não tem vocativo: no lugar dele, usa-se ὦ (ὦ ἄνδρες)."]],"NOTA_TERMINACOES":"As terminações aparecem sem acento, porque o acento muda de palavra para palavra; ele só aparece quando é sempre o mesmo (como no genitivo plural -ῶν da 1ª declinação).","AJUDA_EXERCICIOS":{"decl":"Complete a tabela: escreva a palavra em cada caso, no singular e no plural (dá para digitar em Beta Code). Enter confere a casa e passa para a próxima; “Conferir” corrige a tabela inteira. Erro só de acento ou de espírito vale como acerto. Na dúvida, abra a “Tabela de terminações”.","conj":"Complete a tabela do verbo no tempo, no modo e na voz do título (em geral, uma casa para cada pessoa: eu, tu, ele; nós, vós, eles). Escolha acima os verbos e o tempo que quer treinar. Enter confere a casa e passa para a próxima.","formas":"O caminho inverso das tabelas: aparece uma forma solta, e você diz de que palavra ela vem (o lema) e o que ela é. Escolha a análise nos menus e clique em “Conferir”.","vocab":"Cartões de vocabulário: veja a palavra grega, tente lembrar o significado e clique em “Mostrar significado” (ou aperte espaço). Depois diga se lembrou (teclas 1 e 2): o que você esquece volta hoje mesmo, e o que lembra volta cada vez mais espaçado.","prova":"Uma prova como as da faculdade: escolha um texto (ou use o seu), responda às perguntas sobre as palavras numeradas e escreva a tradução. “Corrigir” mostra o certo e o porquê.","progresso":"Tudo o que você faz nos exercícios fica registrado aqui: quanto já fez, a porcentagem de acertos nos últimos dias e o que mais precisa de revisão."}},"cls":{"Lingua":{"codigo":"","art_com_possessivo":true,"art_com_proprio":false,"cabeca":"primeira","negacoes":[],"artigos":null,"artigo_inicial":null,"adj_depois":false,"antepostos":{"__set__":[]},"atonos":{},"atonos_acus":{"__set__":[]},"objeto_antes":false,"sem_artigo":false,"prefixo_artigo":"","estar":null,"em_entrar":null,"adverbiais":{},"fixas":{},"uns_outros":null,"artigo_subst":{},"fsubj":"pres"},"LinguaPadrao":{},"LinguaRomanica":{"adj_depois":true,"SER":null,"ESTAR":null,"TENDO":"","QUE_SUBJ":"que","QUE_REL":"que","reflexivos":[],"TEMPO_PASSIVA":{"aor":"perf","perf":"perf"}},"LinguaES":{"codigo":"es","atonos_acus":{"__set__":["la","las","lo","los"]},"art_com_possessivo":false,"SER":"ser","ESTAR":"estar","TENDO":"habiendo","negacoes":["no"],"artigos":["el","la","los","las"],"artigo_inicial":"(el|la|los|las) ","reflexivos":["me","te","se","nos","os","se"],"antepostos":{"__set__":["alguna","algunas","alguno","algunos","ambos","antigua","antiguas","antiguo","antiguos","aquel","aqueles","breve","breves","buena","buenas","bueno","buenos","cada","cadas","cierta","ciertas","cierto","ciertos","cualquier","cualquieres","cuanta","cuantas","cuanto","cuantos","demases","demás","ese","eses","este","estes","grande","grandes","larga","largas","largo","largos","mala","malas","malo","malos","mera","meras","mero","meros","mi","mis","misma","mismas","mismo","mismos","mucha","muchas","mucho","muchos","ninguna","ningunas","ninguno","ningunos","nuestra","nuestras","nuestro","nuestros","nueva","nuevas","nuevo","nuevos","otra","otras","otro","otros","pequeña","pequeñas","pequeño","pequeños","plena","plenas","pleno","plenos","pobre","pobres","poca","pocas","poco","pocos","primera","primeras","primero","primeros","propia","propias","propio","propios","santa","santas","santo","santos","segunda","segundas","segundo","segundos","su","suma","sumas","sumo","sumos","sus","tal","tales","tanta","tantas","tanto","tantos","tercera","terceras","tercero","terceros","toda","todas","todo","todos","tu","tus","varios","vieja","viejas","viejo","viejos","vuestra","vuestras","vuestro","vuestros","última","últimas","último","últimos","única","únicas","único","únicos"]},"estar":"estar","em_entrar":"en","adverbiais":{"τέλος":"por fin","ἀρχήν":"al principio"},"fixas":{"ταῦτα":"estas cosas","τοῦτο":"esto","ἐκεῖνα":"aquellas cosas","ἐκεῖνο":"aquello","τάδε":"estas cosas","τόδε":"esto"},"uns_outros":{"uns":["uno","una","unos","unas"],"outros":["otro","otra","otros","otras"],"ele":["él","ella","ellos","ellas"]},"atonos":{"me":"me","a mí":"me","te":"te","a ti":"te","nos":"nos","a nosotros":"nos","os":"os","a vosotros":"os","a él":"le","a ella":"le","a ellos":"les","a ellas":"les","él":"lo","ella":"la","ellos":"los","ellas":"las"},"_FEM":{"__set__":["arte","base","calle","canción","carne","certidumbre","clase","col","corriente","costumbre","cumbre","cárcel","estación","fase","fe","fiebre","flor","frase","frente","fuente","gente","gloria","hambre","hiel","imagen","juventud","lección","ley","llave","lumbre","luz","madre","mano","mente","miel","mies","muchedumbre","muerte","mujer","multitud","nación","nave","nieve","noche","nupcias","opinión","orden","parte","pasión","paz","piel","podredumbre","prisión","quietud","razón","red","región","religión","sal","salud","sangre","sed","serpiente","servidumbre","sien","simiente","suerte","tarde","tinieblas","torre","tribu","vez","virtud","visión","voz"]},"_MASC":{"__set__":["aroma","atleta","axioma","carisma","cisma","clima","cometa","corazón","diadema","dilema","diploma","dogma","drama","déspota","día","emblema","enigma","esquema","estigma","fantasma","guía","hipócrita","idioma","idiota","lema","mapa","mar","monarca","pan","papa","patriarca","pirata","planeta","poema","poeta","prisma","problema","profeta","programa","sistema","sol","síntoma","tema","teorema","tetrarca"]}},"LinguaIT":{"atonos_acus":{"__set__":["la","li","lo"]},"codigo":"it","SER":"essere","ESTAR":null,"TENDO":"avendo","QUE_SUBJ":"che","QUE_REL":"che","negacoes":["non"],"artigos":["il","la","i","le"],"artigo_inicial":"(il|lo|la|i|gli|le) |l'","reflexivos":["mi","ti","si","ci","vi","si"],"em_entrar":"in","adverbiais":{"τέλος":"infine","ἀρχήν":"all'inizio"},"fixas":{"ταῦτα":"queste cose","τοῦτο":"questo","ἐκεῖνα":"quelle cose","ἐκεῖνο":"quello","τάδε":"queste cose","τόδε":"questo"},"uns_outros":{"uns":["uno","una","alcuni","alcune"],"outros":["l'altro","l'altra","altri","altre"],"ele":["egli","ella","essi","esse"]},"artigo_subst":{"il":"colui","la":"colei","i":"coloro","le":"coloro","lo":"colui","gli":"coloro"},"atonos":{"mi":"mi","a me":"mi","ti":"ti","a te":"ti","ci":"ci","a noi":"ci","vi":"vi","a voi":"vi","a lui":"gli","a lei":"le","lui":"lo","lei":"la","loro":"li"},"_FEM":{"__set__":["arte","canzone","carne","chiave","città","classe","corrente","croce","fame","febbre","fede","fonte","fronte","gente","gioventù","gratitudine","immagine","legge","lezione","lode","luce","madre","mano","mente","moglie","moltitudine","morte","nave","nazione","neve","notte","opinione","origine","pace","parte","passione","pelle","prigione","radice","ragione","regione","religione","salute","schiavitù","serie","serpe","sete","solitudine","sorgente","sorte","specie","stagione","superficie","torre","tribù","virtù","visione","voce","volta"]},"_MASC":{"__set__":["aroma","assioma","atleta","carisma","clima","cometa","cuore","despota","diadema","dilemma","dio","diploma","dogma","dramma","emblema","enigma","fantasma","fiore","fratello","giorno","idioma","idiota","ipocrita","mare","monarca","padre","pane","papa","patriarca","pianeta","pirata","poema","poeta","prisma","problema","profeta","programma","re","schema","scisma","sintomo","sistema","sole","stigma","tema","teorema","tetrarca"]},"antepostos":{"__set__":["alcuna","alcune","alcuni","alcuno","altra","altre","altri","altro","amba","ambe","ambi","ambo","antica","antiche","antici","antico","bella","belle","belli","bello","breve","brevi","buona","buone","buoni","buono","cattiva","cattive","cattivi","cattivo","certa","certe","certi","certo","grande","grandi","lunga","lunghe","lunghi","lungo","medesima","medesime","medesimi","medesimo","mera","mere","meri","mero","mia","mie","miei","mio","molta","molti","molto","nessuna","nessune","nessuni","nessuno","nostra","nostre","nostri","nostro","nuova","nuove","nuovi","nuovo","ogni","piccola","piccole","piccoli","piccolo","piena","piene","pieni","pieno","poca","poche","pochi","poco","povera","povere","poveri","povero","prima","prime","primi","primo","propri","propria","proprie","proprio","qualche","qualchi","quanta","quante","quanti","quanto","quella","quelle","quelli","quello","questa","queste","questi","questo","santa","sante","santi","santo","seconda","seconde","secondi","secondo","somma","somme","sommi","sommo","stessa","stesse","stessi","stesso","sua","sue","suo","suoi","tale","tali","tanta","tante","tanti","tanto","terza","terze","terzi","terzo","tua","tue","tuo","tuoi","tutta","tutte","tutti","tutto","ultima","ultime","ultimi","ultimo","unica","uniche","unichi","unico","vari","vecchi","vecchia","vecchie","vecchio","vostra","vostre","vostri","vostro"]}},"LinguaFR":{"codigo":"fr","atonos_acus":{"__set__":["la","le","les"]},"art_com_possessivo":false,"SER":"être","ESTAR":null,"TENDO":"ayant","QUE_SUBJ":"que","QUE_REL":"qui","negacoes":["ne","n'","pas"],"artigos":["le","la","les","les"],"artigo_inicial":"(le|la|les) |l'","reflexivos":["me","te","se","nous","vous","se"],"em_entrar":"dans","adverbiais":{"τέλος":"enfin","ἀρχήν":"au début"},"fixas":{"ταῦτα":"ces choses","τοῦτο":"cela","ἐκεῖνα":"ces choses-là","ἐκεῖνο":"cela","τάδε":"ces choses","τόδε":"ceci"},"uns_outros":{"uns":["l'un","l'une","les uns","les unes"],"outros":["l'autre","l'autre","les autres","les autres"],"ele":["il","elle","ils","elles"]},"artigo_subst":{"le":"celui","la":"celle","les":"ceux"},"atonos":{"me":"me","moi":"me","à moi":"me","te":"te","toi":"te","à toi":"te","nous":"nous","à nous":"nous","vous":"vous","à vous":"vous","à lui":"lui","à elle":"lui","à eux":"leur","à elles":"leur","lui":"le","elle":"la","eux":"les","elles":"les"},"_FEM":{"__set__":["chair","chaleur","cité","clef","clé","couleur","cour","croix","dent","douleur","erreur","faim","femme","fille","fin","fleur","foi","fois","forêt","gent","hauteur","humeur","image","largeur","loi","longueur","lumière","main","mer","mort","mère","nation","nef","nuit","odeur","opinion","paix","parole","part","passion","peur","prison","profondeur","raison","religion","région","saison","soif","source","sueur","sœur","terre","tour","valeur","vie","ville","vision","voix","âme"]},"_MASC":{"__set__":["ange","athlète","athée","axiome","climat","comète","cœur","despote","dieu","dilemme","dogme","drame","emblème","fantôme","frère","génie","homme","hypocrite","idiot","lycée","marin","monarque","monde","musée","navire","nombre","pain","pape","patriarche","peuple","pirate","planète","poème","poète","prisme","problème","programme","prophète","pygmée","père","rivage","roi","sacrifice","scarabée","schéma","signe","silence","siècle","soldat","soleil","stigmate","symptôme","système","temple","thème","théorème","trophée","tétrarque","verbe"]},"antepostos":{"__set__":["ambo","amboe","amboes","ambos","ancien","ancienne","anciennes","anciens","aucun","aucune","aucunes","aucuns","autre","autres","beau","beaux","belle","belles","bon","bonne","bonnes","bons","bref","brefe","brefes","brefs","ce","certain","certaine","certaines","certains","ces","cet","cets","cette","cettes","chaque","chaques","dernier","derniers","dernière","dernières","grand","grande","grandes","grands","gros","grosse","grosses","haut","haute","hautes","hauts","jeune","jeunes","long","longs","longue","longues","ma","mauvais","mauvaise","mauvaises","mes","mon","même","mêmes","nos","notre","nouveau","nouveaux","nouvelle","nouvelles","pauvre","pauvres","petit","petite","petites","petits","plusieurs","plusieurse","plusieurses","premier","premiers","première","premières","pur","pure","pures","purs","quelque","quelques","sa","saint","sainte","saintes","saints","second","seconde","secondes","seconds","ses","seul","seulle","seulles","seuls","son","ta","tant","tante","tantes","tants","tel","telle","telles","tels","tes","ton","tout","toute","toutes","touts","troisième","troisièmes","vieille","vieilles","vieux","vos","votre"]}},"LinguaEN":{"codigo":"en","negacoes":["not"],"artigos":["the","the","the","the"],"artigo_inicial":"(the|a|an) ","art_com_possessivo":false,"em_entrar":"into","adverbiais":{"τέλος":"finally","ἀρχήν":"at first"},"fixas":{"ταῦτα":"these things","τοῦτο":"this","ἐκεῖνα":"those things","ἐκεῖνο":"that","τάδε":"these things","τόδε":"this"},"uns_outros":{"uns":["one","one","some","some"],"outros":["the other","the other","others","others"],"ele":["he","she","they","they"]},"_IRREG_PL":{"man":"men","woman":"women","child":"children","foot":"feet","tooth":"teeth","mouse":"mice","goose":"geese","ox":"oxen","person":"people","sheep":"sheep","fish":"fish","deer":"deer","swine":"swine","louse":"lice","die":"dice","brother":"brothers","life":"lives","wife":"wives","knife":"knives","leaf":"leaves","wolf":"wolves","half":"halves","self":"selves","thief":"thieves","loaf":"loaves","calf":"calves","shelf":"shelves","sheaf":"sheaves","staff":"staves","hero":"heroes","potato":"potatoes","tomato":"tomatoes","echo":"echoes"}},"LinguaDE":{"codigo":"de","art_com_possessivo":false,"artigo_subst":{"der":"der,","die":"die,","das":"das,"},"cabeca":"ultima","em_entrar":"in","adverbiais":{"τέλος":"schließlich","ἀρχήν":"anfangs"},"fixas":{"ταῦτα":"dies","τοῦτο":"dies","ἐκεῖνα":"jenes","ἐκεῖνο":"jenes","τάδε":"dies","τόδε":"dies"},"uns_outros":{"uns":["der eine","die eine","die einen","die einen"],"outros":["der andere","die andere","die anderen","die anderen"],"ele":["er","sie","sie","sie"]}},"LinguaRU":{"codigo":"ru","negacoes":["не"],"sem_artigo":true,"adverbiais":{"τέλος":"наконец","ἀρχήν":"сначала"},"fixas":{"ταῦτα":"это","τοῦτο":"это","ἐκεῖνα":"то","ἐκεῖνο":"то","τάδε":"это","τόδε":"это"},"uns_outros":{"uns":["один","одна","одни","одни"],"outros":["другой","другая","другие","другие"],"ele":["он","она","они","они"]},"_FEM_B":{"__set__":["боль","вещь","власть","глубь","грудь","даль","дверь","дочь","жизнь","кость","кровь","лошадь","любовь","мать","медь","милость","мудрость","мысль","мышь","ночь","ось","печаль","плоть","правда","пыль","радость","речь","рысь","сеть","сила","слабость","смерть","соль","степь","страсть","тень","ткань","цель","часть","честь"]},"_MASC_A":{"__set__":["дядя","мужчина","папа","пророк","слуга","судья","юноша"]},"_PL_IRREG":{"человек":"люди","ребёнок":"дети","брат":"братья","друг":"друзья","сын":"сыновья","муж":"мужья","лист":"листья","стул":"стулья","дом":"дома","город":"города","глаз":"глаза","лес":"леса","берег":"берега","век":"века","голос":"голоса","остров":"острова","учитель":"учителя","имя":"имена","время":"времена","мать":"матери","дочь":"дочери","небо":"небеса","чудо":"чудеса","ухо":"уши","око":"очи","хозяин":"хозяева","господин":"господа","отец":"отцы","день":"дни","сон":"сны","конец":"концы","рот":"рты","лев":"львы","камень":"камни","огонь":"огни","угол":"углы","орёл":"орлы","пёс":"псы","кусок":"куски","песок":"пески","бог":"боги","князь":"князья","дерево":"деревья","крыло":"крылья","перо":"перья","колено":"колени","плечо":"плечи","христианин":"христиане","гражданин":"граждане","крестьянин":"крестьяне","египтянин":"египтяне","римлянин":"римляне","афинянин":"афиняне","волос":"волосы","цветок":"цветы","котёнок":"котята","царь":"цари","сосед":"соседи","чёрт":"черти","мир":"миры","народ":"народы","корабль":"корабли","моряк":"моряки"},"_POSS":{"мой":["моя","моё","мои"],"твой":["твоя","твоё","твои"],"свой":["своя","своё","свои"],"наш":["наша","наше","наши"],"ваш":["ваша","ваше","ваши"],"весь":["вся","всё","все"],"этот":["эта","это","эти"],"тот":["та","то","те"],"один":["одна","одно","одни"]}},"LinguaEL":{"codigo":"el","art_com_proprio":true,"atonos_acus":{"__set__":["τα","την","τις","το","τον"]},"artigo_subst":{"ο":"αυτός","η":"αυτή","οι":"αυτοί","το":"αυτό","τα":"αυτά"},"negacoes":["δεν","μην","μη"],"artigos":["ο","η","οι","οι","το","τα"],"artigo_inicial":"(ο|η|το|οι|τα) ","adverbiais":{"τέλος":"τελικά","ἀρχήν":"αρχικά"},"fixas":{"ταῦτα":"αυτά","τοῦτο":"αυτό","ἐκεῖνα":"εκείνα","ἐκεῖνο":"εκείνο","τάδε":"αυτά","τόδε":"αυτό"},"uns_outros":{"uns":["ο ένας","η μία","άλλοι","άλλες"],"outros":["ο άλλος","η άλλη","άλλοι","άλλες"],"ele":["αυτός","αυτή","αυτοί","αυτές"]},"atonos":{"σε μένα":"μου","εμένα":"με","με":"με","σε σένα":"σου","εσένα":"σε","σε":"σε","σε μας":"μας","μας":"μας","σε σας":"σας","σας":"σας","σε αυτόν":"του","σε αυτήν":"της","σε αυτούς":"τους","σε αυτές":"τους","αυτόν":"τον","αυτήν":"την","αυτούς":"τους","αυτές":"τις","αυτό":"το","αυτά":"τα"},"_ART_CASO":{"nominative":["ο","η","το","οι","οι","τα"],"genitive":["του","της","του","των","των","των"],"accusative":["τον","την","το","τους","τις","τα"],"dative":["στον","στην","στο","στους","στις","στα"],"vocative":["","","","","",""]}},"LinguaJA":{"codigo":"ja","cabeca":"ultima","sem_artigo":true,"objeto_antes":true,"adverbiais":{"τέλος":"最後に","ἀρχήν":"初めに"},"fixas":{"ταῦτα":"これらのこと","τοῦτο":"これ","ἐκεῖνα":"あれらのこと","ἐκεῖνο":"あれ","τάδε":"これらのこと","τόδε":"これ"},"uns_outros":{"uns":["ある者は","ある者は","ある者たちは","ある者たちは"],"outros":["他の者は","他の者は","他の者たちは","他の者たちは"],"ele":["彼は","彼女は","彼らは","彼女らは"]}},"LinguaKO":{"codigo":"ko","cabeca":"ultima","sem_artigo":true,"objeto_antes":true,"adverbiais":{"τέλος":"마침내","ἀρχήν":"처음에"},"fixas":{"ταῦτα":"이것들","τοῦτο":"이것","ἐκεῖνα":"저것들","ἐκεῖνο":"저것","τάδε":"이것들","τόδε":"이것"},"uns_outros":{"uns":["어떤 이는","어떤 이는","어떤 이들은","어떤 이들은"],"outros":["다른 이는","다른 이는","다른 이들은","다른 이들은"],"ele":["그는","그녀는","그들은","그녀들은"]}},"LinguaZH":{"codigo":"zh","sem_artigo":true,"adverbiais":{"τέλος":"最后","ἀρχήν":"起初"},"fixas":{"ταῦτα":"这些事","τοῦτο":"这","ἐκεῖνα":"那些事","ἐκεῖνο":"那","τάδε":"这些事","τόδε":"这"},"uns_outros":{"uns":["有的人","有的人","有的人","有的人"],"outros":["有的人","有的人","有的人","有的人"],"ele":["他","她","他们","她们"]},"_ESTADO":["是","在","有","为","成为","像","属于"]},"LinguaAR":{"codigo":"ar","adj_depois":true,"prefixo_artigo":"ال","adverbiais":{"τέλος":"أخيرًا","ἀρχήν":"في البدء"},"fixas":{"ταῦτα":"هذه الأمور","τοῦτο":"هذا","ἐκεῖνα":"تلك الأمور","ἐκεῖνο":"ذلك","τάδε":"هذه الأمور","τόδε":"هذا"},"uns_outros":{"uns":["أحدهم","إحداهن","بعضهم","بعضهن"],"outros":["الآخر","الأخرى","آخرون","أخريات"],"ele":["هو","هي","هم","هن"]}},"LinguaPT":{"codigo":"pt","art_com_proprio":true,"atonos_acus":{"__set__":["a","as","o","os"]},"adj_depois":true,"artigos":["o","a","os","as"],"artigo_inicial":"(o|a|os|as) ","estar":"estar","em_entrar":"em","fsubj":"fsubj","negacoes":["não"],"uns_outros":{"uns":["um","uma","uns","umas"],"outros":["outro","outra","outros","outras"],"ele":["ele","ela","eles","elas"]},"_TEMPO":{"aor":"perf"}}}});
  var PYM = PYD.mod;
  function aplicarAtributos(cls, nome) {
    var a = PYD.cls[nome] || {};
    Object.keys(a).forEach(function (k) {
      var v = a[k];
      if (k === "artigo_inicial" && typeof v === "string") v = new RegExp("^(?:" + v + ")");
      if (typeof v === "number" && String(v) === "[object Number]") v = v;
      cls.prototype[k] = v;
    });
  }

  // ====================================================================================
  // Glosa com conjugação, número, gênero e ordem (igual à parte "Glosa em português" e
  // às classes Lingua* de ploion.py; qualquer mudança lá precisa vir para cá)
  // ====================================================================================
  function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function fimEm(s, lista) {
    if (typeof lista === "string") return s.endsWith(lista);
    for (var i = 0; i < lista.length; i++) if (s.endsWith(lista[i])) return true;
    return false;
  }
  function iniEm(s, lista) {
    if (typeof lista === "string") return s.startsWith(lista);
    for (var i = 0; i < lista.length; i++) if (s.startsWith(lista[i])) return true;
    return false;
  }
  function tab6(x) { return typeof x === "string" ? x.split(/\s+/).filter(Boolean) : x; }
  function conjunto(s) { return new Set(s.split(/\s+/).filter(Boolean)); }
  function ehLetra(c) { return !!c && /\p{L}/u.test(c); }
  function ultimo(s) { return s.length ? s[s.length - 1] : ""; }
  function trocarCaracteres(s, de, para) {
    var r = "";
    for (var i = 0; i < s.length; i++) { var k = de.indexOf(s[i]); r += k >= 0 ? para[k] : s[i]; }
    return r;
  }
  var PESSOAS6 = [[1, false], [2, false], [3, false], [1, true], [2, true], [3, true]];
  function indicePessoa(pessoa, plural) {
    plural = !!plural;
    for (var i = 0; i < 6; i++) if (PESSOAS6[i][0] === pessoa && PESSOAS6[i][1] === plural) return i;
    return 2;
  }

  // --- português --------------------------------------------------------------------
  var PT_REFLEXIVO = ["me", "te", "se", "nos", "vos", "se"];
  var PT_TERM = {
    ar: { pres: "o as a amos ais am", impf: "ava avas ava ávamos áveis avam", perf: "ei aste ou amos astes aram",
          subj: "e es e emos eis em", simp: "asse asses asse ássemos ásseis assem", ger: "ando", part: "ado", imp2: "ai" },
    er: { pres: "o es e emos eis em", impf: "ia ias ia íamos íeis iam", perf: "i este eu emos estes eram",
          subj: "a as a amos ais am", simp: "esse esses esse êssemos êsseis essem", ger: "endo", part: "ido", imp2: "ei" },
    ir: { pres: "o es e imos is em", impf: "ia ias ia íamos íeis iam", perf: "i iste iu imos istes iram",
          subj: "a as a amos ais am", simp: "isse isses isse íssemos ísseis issem", ger: "indo", part: "ido", imp2: "i" }
  };
  var PT_FUT = tab6("ei ás á emos eis ão"), PT_COND = tab6("ia ias ia íamos íeis iam");
  var PT_IRREG = {
    "ser": { pres: "sou és é somos sois são", impf: "era eras era éramos éreis eram",
             perf: "fui foste foi fomos fostes foram", subj: "seja sejas seja sejamos sejais sejam",
             simp: "fosse fosses fosse fôssemos fôsseis fossem", ger: "sendo", part: "sido", imp: "sê sede" },
    "estar": { pres: "estou estás está estamos estais estão", perf: "estive estiveste esteve estivemos estivestes estiveram",
               subj: "esteja estejas esteja estejamos estejais estejam",
               simp: "estivesse estivesses estivesse estivéssemos estivésseis estivessem", imp: "está estai" },
    "ter": { pres: "tenho tens tem temos tendes têm", impf: "tinha tinhas tinha tínhamos tínheis tinham",
             perf: "tive tiveste teve tivemos tivestes tiveram", subj: "tenha tenhas tenha tenhamos tenhais tenham",
             simp: "tivesse tivesses tivesse tivéssemos tivésseis tivessem", imp: "tem tende" },
    "haver": { pres: "hei hás há havemos haveis hão", perf: "houve houveste houve houvemos houvestes houveram",
               subj: "haja hajas haja hajamos hajais hajam", simp: "houvesse houvesses houvesse houvéssemos houvésseis houvessem" },
    "ir": { pres: "vou vais vai vamos ides vão", impf: "ia ias ia íamos íeis iam", perf: "fui foste foi fomos fostes foram",
            subj: "vá vás vá vamos vades vão", simp: "fosse fosses fosse fôssemos fôsseis fossem", imp: "vai ide" },
    "vir": { pres: "venho vens vem vimos vindes vêm", impf: "vinha vinhas vinha vínhamos vínheis vinham",
             perf: "vim vieste veio viemos viestes vieram", subj: "venha venhas venha venhamos venhais venham",
             simp: "viesse viesses viesse viéssemos viésseis viessem", ger: "vindo", part: "vindo", imp: "vem vinde" },
    "fazer": { pres: "faço fazes faz fazemos fazeis fazem", perf: "fiz fizeste fez fizemos fizestes fizeram",
               subj: "faça faças faça façamos façais façam", simp: "fizesse fizesses fizesse fizéssemos fizésseis fizessem",
               fut: "far", part: "feito", imp: "faze fazei" },
    "dizer": { pres: "digo dizes diz dizemos dizeis dizem", perf: "disse disseste disse dissemos dissestes disseram",
               subj: "diga digas diga digamos digais digam", simp: "dissesse dissesses dissesse disséssemos dissésseis dissessem",
               fut: "dir", part: "dito", imp: "dize dizei" },
    "trazer": { pres: "trago trazes traz trazemos trazeis trazem", perf: "trouxe trouxeste trouxe trouxemos trouxestes trouxeram",
                subj: "traga tragas traga tragamos tragais tragam",
                simp: "trouxesse trouxesses trouxesse trouxéssemos trouxésseis trouxessem", fut: "trar", imp: "traze trazei" },
    "ver": { pres: "vejo vês vê vemos vedes veem", perf: "vi viste viu vimos vistes viram",
             subj: "veja vejas veja vejamos vejais vejam", simp: "visse visses visse víssemos vísseis vissem",
             part: "visto", imp: "vê vede" },
    "dar": { pres: "dou dás dá damos dais dão", perf: "dei deste deu demos destes deram",
             subj: "dê dês dê demos deis deem", simp: "desse desses desse déssemos désseis dessem", imp: "dá dai" },
    "saber": { pres: "sei sabes sabe sabemos sabeis sabem", perf: "soube soubeste soube soubemos soubestes souberam",
               subj: "saiba saibas saiba saibamos saibais saibam", simp: "soubesse soubesses soubesse soubéssemos soubésseis soubessem" },
    "poder": { pres: "posso podes pode podemos podeis podem", perf: "pude pudeste pôde pudemos pudestes puderam",
               subj: "possa possas possa possamos possais possam", simp: "pudesse pudesses pudesse pudéssemos pudésseis pudessem" },
    "querer": { pres: "quero queres quer queremos quereis querem", perf: "quis quiseste quis quisemos quisestes quiseram",
                subj: "queira queiras queira queiramos queirais queiram",
                simp: "quisesse quisesses quisesse quiséssemos quisésseis quisessem" },
    "pôr": { pres: "ponho pões põe pomos pondes põem", impf: "punha punhas punha púnhamos púnheis punham",
             perf: "pus puseste pôs pusemos pusestes puseram", subj: "ponha ponhas ponha ponhamos ponhais ponham",
             simp: "pusesse pusesses pusesse puséssemos pusésseis pusessem", fut: "por", ger: "pondo", part: "posto",
             imp: "põe ponde" },
    "ler": { pres: "leio lês lê lemos ledes leem", subj: "leia leias leia leiamos leiais leiam", imp: "lê lede" },
    "crer": { pres: "creio crês crê cremos credes creem", subj: "creia creias creia creiamos creiais creiam", imp: "crê crede" },
    "caber": { pres: "caibo cabes cabe cabemos cabeis cabem", perf: "coube coubeste coube coubemos coubestes couberam",
               subj: "caiba caibas caiba caibamos caibais caibam", simp: "coubesse coubesses coubesse coubéssemos coubésseis coubessem" },
    "valer": { pres: "valho vales vale valemos valeis valem", subj: "valha valhas valha valhamos valhais valham" },
    "perder": { pres: "perco perdes perde perdemos perdeis perdem", subj: "perca percas perca percamos percais percam" },
    "pedir": { pres: "peço pedes pede pedimos pedis pedem", subj: "peça peças peça peçamos peçais peçam" },
    "medir": { pres: "meço medes mede medimos medis medem", subj: "meça meças meça meçamos meçais meçam" },
    "ouvir": { pres: "ouço ouves ouve ouvimos ouvis ouvem", subj: "ouça ouças ouça ouçamos ouçais ouçam" },
    "rir": { pres: "rio ris ri rimos rides riem", subj: "ria rias ria riamos riais riam",
             perf: "ri riste riu rimos ristes riram", imp: "ri ride" },
    "odiar": { pres: "odeio odeias odeia odiamos odiais odeiam", subj: "odeie odeies odeie odiemos odieis odeiem" },
    "ansiar": { pres: "anseio anseias anseia ansiamos ansiais anseiam", subj: "anseie anseies anseie ansiemos ansieis anseiem" },
    "construir": { pres: "construo constróis constrói construímos construís constroem" },
    "destruir": { pres: "destruo destróis destrói destruímos destruís destroem" },
    "requerer": { pres: "requeiro requeres requer requeremos requereis requerem",
                  subj: "requeira requeiras requeira requeiramos requeirais requeiram" },
    "prover": { pres: "provejo provês provê provemos provedes proveem", subj: "proveja provejas proveja provejamos provejais provejam" },
    "jazer": { pres: "jazo jazes jaz jazemos jazeis jazem" },
    "doer": { pres: "doo dóis dói doemos doeis doem" },
    "moer": { pres: "moo móis mói moemos moeis moem" },
    "reunir": { pres: "reúno reúnes reúne reunimos reunis reúnem", subj: "reúna reúnas reúna reunamos reunais reúnam" },
    "proibir": { pres: "proíbo proíbes proíbe proibimos proibis proíbem", subj: "proíba proíbas proíba proibamos proibais proíbam" },
    "abrir": { part: "aberto" }, "cobrir": { part: "coberto" }, "escrever": { part: "escrito" },
    "morrer": {}, "nascer": {}
  };
  var PT_COMPOSTOS = [["pôr", null], ["ter", ["de", "con", "ob", "man", "re", "abs", "entre", "sus"]],
    ["vir", ["con", "inter", "pro", "sobre", "ad"]], ["fazer", ["des", "satis", "re", "contra"]],
    ["dizer", ["pre", "contra", "bem", "mal", "des"]], ["ver", ["pre", "re", "ante", "entre"]],
    ["ler", ["re"]], ["crer", ["des"]], ["rir", ["sor"]], ["pedir", ["des", "im", "ex"]], ["trazer", ["re"]]];
  var PT_E_I = conjunto("sentir mentir seguir servir vestir ferir preferir repetir despir competir advertir divertir " +
    "digerir conseguir perseguir prosseguir investir sugerir inserir conferir transferir referir proferir aderir agredir " +
    "progredir prevenir refletir ressentir consentir pressentir desmentir revestir travestir inferir interferir deferir " +
    "diferir impelir repelir expelir compelir seguir gerir ingerir");
  var PT_O_U = conjunto("dormir cobrir descobrir encobrir recobrir tossir engolir");
  var PT_U_O = conjunto("subir fugir sacudir consumir cuspir acudir sumir bulir escapulir");

  function ptIrregular(inf) {
    if (has(PT_IRREG, inf)) return [PT_IRREG[inf], ""];
    for (var k = 0; k < PT_COMPOSTOS.length; k++) {
      var base = PT_COMPOSTOS[k][0], prefixos = PT_COMPOSTOS[k][1];
      var raiz = base === "pôr" ? "por" : base;
      if (inf.endsWith(raiz) && inf.length > raiz.length) {
        var pre = inf.slice(0, inf.length - raiz.length);
        if (prefixos !== null && prefixos.indexOf(pre) < 0) continue;
        var tab = PT_IRREG[base];
        if (base === "pôr" || base === "ter" || base === "vir") tab = ptAcentuarComposto(tab, base);
        return [tab, pre];
      }
    }
    return [null, ""];
  }
  function ptAcentuarComposto(tab, base) {
    var t = Object.assign({}, tab);
    if (base === "ter") { t.pres = "tenho téns tém temos tendes têm"; t.imp = "tém tende"; }
    else if (base === "vir") { t.pres = "venho véns vém vimos vindes vêm"; t.imp = "vém vinde"; }
    else if (base === "pôr") t.perf = "pus puseste pôs pusemos pusestes puseram";
    return t;
  }
  function ptOrtografia(raiz, term, conj) {
    if (!term) return raiz;
    var t0 = term[0];
    if (conj === "ar") {
      if ("eéê".indexOf(t0) >= 0) {
        if (raiz.endsWith("c")) return raiz.slice(0, -1) + "qu";
        if (raiz.endsWith("g")) return raiz.slice(0, -1) + "gu";
        if (raiz.endsWith("ç")) return raiz.slice(0, -1) + "c";
      }
      return raiz;
    }
    if ("aoáó".indexOf(t0) >= 0) {
      if (fimEm(raiz, ["gu", "qu"])) return raiz.slice(0, -2) + (raiz.endsWith("gu") ? "g" : "c");
      if (raiz.endsWith("c")) return raiz.slice(0, -1) + "ç";
      if (raiz.endsWith("g")) return raiz.slice(0, -1) + "j";
    }
    return raiz;
  }
  function ptRegular(inf, tempo, i) {
    var conj = inf.slice(-2), raiz = inf.slice(0, -2), tab = PT_TERM[conj];
    if (tempo === "fut" || tempo === "cond") return inf + (tempo === "fut" ? PT_FUT : PT_COND)[i];
    if (tempo === "ger") return raiz + tab.ger;
    if (tempo === "part") {
      if (conj === "ir" && (ultimo(raiz) === "u" || ultimo(raiz) === "a") && !fimEm(raiz, ["gu", "qu"])) return raiz + "ído";
      return raiz + tab.part;
    }
    if (conj === "ir" && raiz && "ua".indexOf(ultimo(raiz)) >= 0 && !fimEm(raiz, ["gu", "qu"])) {
      var pres = ultimo(raiz) === "u" ? ["o", "is", "i", "ímos", "ís", "em"] : ["io", "is", "i", "ímos", "ís", "em"];
      if (tempo === "pres") return raiz + pres[i];
      if (tempo === "subj") return ultimo(raiz) === "u" ? raiz + ["a", "as", "a", "amos", "ais", "am"][i]
                                                       : raiz + ["ia", "ias", "ia", "iamos", "iais", "iam"][i];
      if (tempo === "impf") return raiz + ["ía", "ías", "ía", "íamos", "íeis", "íam"][i];
      if (tempo === "perf") return raiz + ["í", "íste", "iu", "ímos", "ístes", "íram"][i];
      if (tempo === "simp") return raiz + ["ísse", "ísses", "ísse", "íssemos", "ísseis", "íssem"][i];
      if (tempo === "part") return raiz + "ído";
    }
    if (conj === "ar" && raiz.endsWith("e") && (tempo === "pres" || tempo === "subj") && [0, 1, 2, 5].indexOf(i) >= 0)
      return raiz + "i" + tab6(tab[tempo])[i];
    if (conj === "ir" && raiz.endsWith("z") && tempo === "pres" && i === 2) return raiz;
    var r = raiz, p;
    if (conj === "ir" && (tempo === "pres" || tempo === "subj")) {
      var umOuSubj = (tempo === "pres" && i === 0) || tempo === "subj";
      if (PT_E_I.has(inf) && umOuSubj) { p = r.lastIndexOf("e"); r = r.slice(0, p) + "i" + r.slice(p + 1); }
      else if (PT_O_U.has(inf) && umOuSubj) { p = r.lastIndexOf("o"); r = r.slice(0, p) + "u" + r.slice(p + 1); }
      else if (PT_U_O.has(inf) && tempo === "pres" && [1, 2, 5].indexOf(i) >= 0) {
        p = r.lastIndexOf("u"); r = r.slice(0, p) + "o" + r.slice(p + 1);
      }
    }
    var term = tab6(tab[tempo])[i];
    return ptOrtografia(r, term, conj) + term;
  }
  function ptFuturoSubjuntivo(inf, i) {
    var p3 = ptConjugar(inf, "perf", 3, true);
    if (!p3 || !p3.endsWith("ram")) return null;
    return p3.slice(0, -3) + ["r", "res", "r", "rmos", "rdes", "rem"][i];
  }
  function ptConjugar(inf, tempo, pessoa, plural) {
    if (pessoa === undefined) pessoa = 3;
    plural = !!plural;
    inf = inf.trim();
    if (!has(PT_IRREG, inf) && !/^[a-zà-ü]+(ar|er|ir|or)$/.test(inf)) return null;
    if (inf.endsWith("or") && !inf.endsWith("por")) return null;
    var i = indicePessoa(pessoa, plural);
    if (tempo === "inf") return inf;
    if (tempo === "fsubj") return ptFuturoSubjuntivo(inf, i);
    if (tempo === "mqp") return ptConjugar("ter", "impf", pessoa, plural) + " " + ptConjugar(inf, "part");
    var ti = ptIrregular(inf), tab = ti[0], pre = ti[1];
    if (tab !== null) {
      var base = inf.slice(pre.length);
      if (base === "pôr") base = "por";
      if (tempo === "imp") {
        if (has(tab, "imp")) return pre + tab6(tab.imp)[plural ? 1 : 0];
        if (!plural) return ptConjugar(inf, "pres", 3, false);
        return has(PT_TERM, inf.slice(-2)) ? inf.slice(0, -2) + PT_TERM[inf.slice(-2)].imp2 : null;
      }
      if (has(tab, tempo) && tempo !== "fut") {
        var v = tab[tempo];
        return pre + (tempo === "ger" || tempo === "part" ? v : tab6(v)[i]);
      }
      if (tempo === "fut" || tempo === "cond") {
        var raizFut = has(tab, "fut") ? tab.fut : base;
        return pre + raizFut + (tempo === "fut" ? PT_FUT : PT_COND)[i];
      }
      if (base === "por") return null;
      return pre + ptRegular(base, tempo, i);
    }
    if (fimEm(inf, ["or", "ôr"])) return null;
    if (tempo === "imp") {
      if (plural) return inf.slice(0, -2) + PT_TERM[inf.slice(-2)].imp2;
      return ptRegular(inf, "pres", 2);
    }
    return ptRegular(inf, tempo, i);
  }

  var PT_FEMININOS = conjunto("flor cor dor lei luz paz voz vez noite morte fome sede parede gente mente arte ponte " +
    "sorte fonte tarde carne nave chave árvore febre lebre nuvem ordem origem virgem imagem viagem mulher " +
    "colher mão irmã mãe tribo foz cruz raiz rede neve tez torre serpente semente lente corrente frente " +
    "hoste ave alma vontade cidade verdade idade razão nação canção lição prisão visão região religião estação " +
    "mansão paixão opinião multidão gratidão solidão escuridão servidão escravidão estrela pele sebe série " +
    "espécie superfície planície face fase tese base frase classe catástrofe apoteose doença crise análise " +
    "síntese elipse eclipse hélice cicatriz matriz meretriz imperatriz atriz perdiz codorniz noz vez tosse " +
    "fé lã rã maçã manhã romã sé clave greve plebe prole grei grade hidra");
  var PT_MASCULINOS = conjunto("dia mapa problema poema sistema profeta planeta cometa clima tema idioma drama " +
    "programa cinema diadema dilema emblema enigma esquema estratagema fantasma lema monograma panorama " +
    "paradigma prisma sintoma telefonema teorema trema axioma dogma estigma carisma aroma cisma diploma " +
    "patriarca monarca papa poeta atleta pirata tetrarca jesuíta guia pária déspota idiota hipócrita " +
    "nauta argonauta astronauta coração pão chão cão irmão cidadão cristão grão órgão sótão bastão algodão " +
    "leão ladrão capitão sabão feijão trovão verão limão mamão peão escorpião caminhão alemão");
  var PT_INVARIAVEIS = conjunto("lápis vírus ônibus pires tórax ônix fênix tênis atlas bíceps três");
  var PT_PREP = conjunto("de do da dos das em no na nos nas para por pelo pela com sem sob sobre entre até que e " +
    "ou a ao à aos às como contra desde após perante ante");
  var PT_FIXAS = conjunto("não muito mais menos bem mal pouco tão já sempre nunca");
  var PT_COMUNS = ["ista", "ita", "ota", "ata", "eta", "arca", "persa", "cida", "ícola", "nauta", "ense",
    "ante", "ente", "inte", "crata", "grafo", "ólogo", "jovem", "colega", "hóspede",
    "cliente", "intérprete", "mártir", "herege", "dote"];
  function ptComum(palavra) {
    var p = palavra.toLowerCase();
    return !PT_MASCULINOS.has(p) && !PT_FEMININOS.has(p) && fimEm(p, PT_COMUNS);
  }
  function ptSoPlural(palavra) {
    return ["trevas", "núpcias", "férias", "costas", "óculos", "arredores", "víveres", "exéquias",
      "fezes", "condolências", "primícias", "entranhas", "cãs", "alvíssaras", "calças",
      "ceroulas", "olheiras", "algemas", "manes", "pêsames", "anais", "afazeres"].indexOf(palavra.toLowerCase()) >= 0;
  }
  function ptFeminino(palavra) {
    var p = palavra.toLowerCase();
    if (["núpcias", "férias", "costas", "trevas", "exéquias", "fezes", "primícias", "entranhas"].indexOf(p) >= 0) return true;
    if (PT_FEMININOS.has(p)) return true;
    if (PT_MASCULINOS.has(p)) return false;
    if (fimEm(p, ["ção", "são", "dade", "tude", "gem", "ice", "ie", "ez", "eza", "ura", "ase", "ose", "ite"])) return true;
    return fimEm(p, ["a", "ã"]);
  }
  var PT_PL_IRREG = { "mão": "mãos", "irmão": "irmãos", "cidadão": "cidadãos", "cristão": "cristãos", "grão": "grãos",
    "órgão": "órgãos", "pão": "pães", "cão": "cães", "capitão": "capitães", "alemão": "alemães",
    "escrivão": "escrivães", "sacristão": "sacristães", "chão": "chãos", "pagão": "pagãos",
    "mal": "males", "cônsul": "cônsules", "caráter": "caracteres", "júnior": "juniores" };
  function ptPlural(p) {
    if (!p || PT_INVARIAVEIS.has(p.toLowerCase()) || !ehLetra(ultimo(p))) return p;
    var low = p.toLowerCase();
    if (has(PT_PL_IRREG, low)) return p[0] + PT_PL_IRREG[low].slice(1);
    if (low.endsWith("ão")) return p.slice(0, -2) + "ões";
    if (low.endsWith("ês")) return p.slice(0, -2) + "eses";
    if (fimEm(low, ["al", "ol", "ul"])) return !low.endsWith("ol") ? p.slice(0, -1) + "is" : p.slice(0, -2) + "óis";
    if (low.endsWith("el")) return p.slice(0, -2) + (/[áéíóúâêô]/.test(low.slice(0, -2)) ? "eis" : "éis");  // papel -> papéis; admirável -> admiráveis
    if (low.endsWith("il")) return /[áéíóúâêô]/.test(low.slice(0, -2)) ? p.slice(0, -2) + "eis" : p.slice(0, -1) + "s";
    if (low.endsWith("m")) return p.slice(0, -1) + "ns";
    if (fimEm(low, ["r", "z"])) return p + "es";
    if (low.endsWith("s") || low.endsWith("x")) {
      if (/[áéíóúâêô]s$/.test(low) || ["deus", "mês", "gás", "ás", "rês", "pus"].indexOf(low) >= 0)
        return !low.endsWith("ês") ? p + "es" : p.slice(0, -2) + "eses";
      return p;
    }
    if ("aeiouáéíóúâêôãõ".indexOf(ultimo(low)) >= 0) return p + "s";
    return p;
  }
  function ptFemAdjetivo(p) {
    var low = p.toLowerCase();
    var esp = { "bom": "boa", "mau": "má", "são": "sã", "judeu": "judia", "europeu": "europeia",
                "plebeu": "plebeia", "hebreu": "hebreia", "ateu": "ateia", "meu": "minha", "teu": "tua",
                "seu": "sua", "este": "esta", "esse": "essa", "aquele": "aquela", "ele": "ela", "um": "uma",
                "algum": "alguma", "nenhum": "nenhuma", "dois": "duas" };
    if (has(esp, low)) return esp[low];
    if (low.endsWith("o")) return p.slice(0, -1) + "a";
    if (low.endsWith("ão")) return p.slice(0, -2) + "ã";
    if (fimEm(low, ["dor", "tor", "sor"])) return p + "a";
    if (low.endsWith("ês") && low !== "cortês" && low !== "descortês") return p.slice(0, -2) + "esa";
    if (low.endsWith("eu")) return p.slice(0, -2) + "eia";
    return p;
  }
  function ptFlexionarFrase(frase, plural, feminino, adjetivo) {
    var palavras = frase.split(" ");
    if (PYM._PT_NAO_FLEXIONA.has(palavras[0].toLowerCase())) return frase;  // "que se desvanece", "sem fama"
    for (var k = 0; k < palavras.length; k++) {
      var w = palavras[k];
      if ((k > 0 && PT_PREP.has(w.toLowerCase())) || !w || !ehLetra(w[0])) break;
      if (PT_FIXAS.has(w.toLowerCase())) continue;
      if (adjetivo && feminino) w = ptFemAdjetivo(w);
      if (plural) w = ptPlural(w);
      palavras[k] = w;
    }
    return palavras.join(" ");
  }

  // --- tempo e modo da forma grega ---------------------------------------------
  var GR_TEMPOS = [["present", "pres"], ["imperfect", "impf"], ["aorist", "aor"], ["perfect", "perf"],
                   ["pluperfect", "mqp"], ["future", "fut"], ["future-perfect", "fut"]];
  var GR_MODOS = ["indicative", "subjunctive", "optative", "imperative", "infinitive", "participle"];
  var GR_DESASPIRA = { "φ": "π", "θ": "τ", "χ": "κ" };
  var GR_TEMATICAS = ["ομεθα", "ομεν", "ουσιν", "ουσι", "ονται", "ομαι", "εσθε", "εται", "εις",
    "ετε", "ει", "ω", "η", "ουμεν", "ειτε", "ουμαι", "ειται", "ωσι", "ωσιν"]
    .map(function (t, i) { return [t, i]; })
    .sort(function (a, b) { return b[0].length - a[0].length || a[1] - b[1]; })
    .map(function (x) { return x[0]; });
  var GR_LEMA_FIM = ["ομαι", "υμι", "ημι", "ωμι", "αω", "εω", "οω", "ω", "ουμαι", "ωμαι", "μαι"];
  var VOG_GR = "αεηιουω";

  function grSimples(s) {
    return s.toLowerCase().normalize("NFD").replace(/\p{Mn}/gu, "").replace(/ς/g, "σ");
  }
  function grRaizLema(l) {
    for (var i = 0; i < GR_LEMA_FIM.length; i++) {
      var f = GR_LEMA_FIM[i];
      if (l.endsWith(f) && l.length > f.length + 1) return l.slice(0, l.length - f.length);
    }
    return l;
  }
  function grAumento(f, l) {
    var k = 0;
    while (k < Math.min(f.length, l.length) && f[k] === l[k]) k++;
    if (k >= f.length || k >= l.length) return -1;
    function cons(c) { return VOG_GR.indexOf(c) < 0; }
    if (f[k] === "ε" && cons(l[k]) && f.slice(k + 1, k + 3) === l.slice(k, k + 2)) return k + 1;
    if (f[k] === "ε" && "αεο".indexOf(l[k]) >= 0 && k > 0 && f.slice(k + 1, k + 3) === l.slice(k + 1, k + 3)) return k + 1;
    if (f[k] === "η" && "αε".indexOf(l[k]) >= 0 && f.slice(k + 1, k + 2) === l.slice(k + 1, k + 2)) return k + 1;
    if (f[k] === "η" && (l.slice(k, k + 2) === "αι" || l.slice(k, k + 2) === "ει") &&
        f.slice(k + 1, k + 2) === l.slice(k + 2, k + 3)) return k + 1;
    if (f[k] === "ω" && l[k] === "ο" && f.slice(k + 1, k + 2) === l.slice(k + 1, k + 2)) return k + 1;
    if (f[k] === "ω" && l.slice(k, k + 2) === "οι" && f.slice(k + 1, k + 2) === l.slice(k + 2, k + 3)) return k + 1;
    if (f.slice(k, k + 2) === "ηυ" && (l.slice(k, k + 2) === "ευ" || l.slice(k, k + 2) === "αυ")) return k + 2;
    if (f.slice(k, k + 2) === "ει" && l[k] === "ε" && f.slice(k + 2, k + 3) === l.slice(k + 1, k + 2)) return k + 2;
    return -1;
  }
  function grReduplicacao(f, l) {
    for (var j = 0; j < Math.min(f.length, l.length) - 2; j++) {
      if (f.slice(0, j) !== l.slice(0, j)) break;
      var c = l[j];
      if (VOG_GR.indexOf(c) >= 0) continue;
      if ((f[j] === c || f[j] === (has(GR_DESASPIRA, c) ? GR_DESASPIRA[c] : c)) && f[j + 1] === "ε" && f[j + 2] === c)
        return true;
    }
    return false;
  }
  function tempoGrego(palavra, lema) {
    var t = tempoGregoBase(palavra, lema);
    if (["pres", "fut", "perf"].indexOf(t) < 0) return t;
    var f = grSimples(palavra), l = grSimples(lema);
    if (aumentoRaiz(f, l)) return "aor";
    for (var i = 0; i < PREVERBIOS_GR.length; i++) {
      var p = PREVERBIOS_GR[i];
      var vs = [p[1]].concat(p[2], p[3]).sort(function (a, b) { return b.length - a.length || (a < b ? -1 : a > b ? 1 : 0); });
      var vl = vs.filter(function (x) { return l.startsWith(x) && l.length > x.length + 2; })[0];
      var vf = vs.filter(function (x) { return f.startsWith(x) && f.length > x.length + 2; })[0];
      if (vl && vf && aumentoRaiz(f.slice(vf.length), l.slice(vl.length))) return "aor";
    }
    return t;
  }
  function tempoGregoBase(palavra, lema) {
    var f = grSimples(palavra), l = grSimples(lema);
    if (f === l) return "pres";
    var redup = grReduplicacao(f, l), pos = grAumento(f, l), raizL, t, i;
    if (pos >= 0) {
      if (redup || grReduplicacao(f.slice(pos), pos ? l.slice(pos - 1) : l)) return "mqp";
      var resto = f.slice(pos);
      if (/(θη|θην|θησ|θημεν|θητε|θησαν)$/.test(resto)) return "aor";
      if (/[σξψ](α|ασ|ε|εν|αμεν|ατε|αν|αμην|ω|ατο|αμεθα|ασθε|αντο)$/.test(resto)) return "aor";
      if (/κ(α|ασ|ε|εν|αμεν|ατε|αν)$/.test(resto) && !l.endsWith("κω")) return "aor";
      raizL = grRaizLema(l);
      var fins = ["ομεθα", "οντο", "ομην", "ομεν", "ετο", "ετε", "ουν", "ουμεν", "ειτε", "ει", "ων", "ον",
                  "εσ", "εν", "ε", "ου", "ωμεν", "ατε", "α", "ασ", "αν"];
      for (i = 0; i < fins.length; i++) {
        t = fins[i];
        if (resto.endsWith(t)) {
          var semFim = resto.slice(0, resto.length - t.length);
          var raizF = pos ? f.slice(0, pos - 1) + semFim : semFim;
          var comp = pos ? l.slice(0, pos - 1) : "";
          var rf = raizF.startsWith(comp) ? raizF.slice(comp.length) : raizF;
          var rl = raizL.startsWith(comp) ? raizL.slice(comp.length) : raizL;
          if (rf && (rl.endsWith(rf) || rf === rl)) return "impf";
          return "aor";
        }
      }
      return "aor";
    }
    if (redup || (/κ(α|ασ|ε|εν|αμεν|ατε|ασι|ασιν)$/.test(f) && !l.endsWith("κω"))) return "perf";
    if (/ασιν?$/.test(f) && !l.endsWith("μι")) return "perf";
    if ((/(εν|ετο|οντο|ομην|σαν|θη|θησαν)$/.test(f) && !l.endsWith("μι")) || /(ετο|οντο|ομην|σαν)$/.test(f)) return "aor";
    raizL = grRaizLema(l);
    for (i = 0; i < GR_TEMATICAS.length; i++) {
      t = GR_TEMATICAS[i];
      if (f.endsWith(t)) {
        var raizF2 = f.slice(0, f.length - t.length);
        if (raizF2 === raizL || raizL.startsWith(raizF2)) return "pres";
        if ("σξψ".indexOf(ultimo(raizF2)) >= 0 && raizF2) return "fut";
        return "pres";
      }
    }
    return "pres";
  }
  function semDuais(analises) {
    var outras = analises.filter(function (a) { return a.indexOf("dual") < 0; });
    return outras.length ? outras : analises;
  }
  function tem(a, t) { return a.indexOf(t) >= 0; }
  function tempoDe(a) {
    for (var i = 0; i < GR_TEMPOS.length; i++) if (tem(a, GR_TEMPOS[i][0])) return GR_TEMPOS[i][1];
    return null;
  }
  function escolherAnalise(analises, palavra, lema, subjuntivo) {
    analises = semDuais(analises);
    if (!analises.length) return null;
    function modoDe(a) {
      for (var i = 0; i < GR_MODOS.length; i++) if (tem(a, GR_MODOS[i])) return GR_MODOS[i];
      return null;
    }
    function pessoaDe(a) {
      if (tem(a, "third-person")) return 3;
      if (tem(a, "first-person")) return 1;
      if (tem(a, "second-person")) return 2;
      return 3;
    }
    var comTempo = analises.filter(function (a) { return tempoDe(a) !== null; });
    var ordemModo = { indicative: 0, imperative: 1, subjunctive: 2, optative: 3, infinitive: 4, participle: 5, "null": 6 };
    var ordemPessoa = { 3: 0, 1: 1, 2: 2 };
    var simples = grSimples(palavra);
    if (subjuntivo && analises.some(function (a) { return tem(a, "subjunctive"); })) ordemModo.subjunctive = -2;
    if (simples.endsWith("ε") && !fimEm(simples, ["τε", "σθε"]) &&
        analises.some(function (a) { return tem(a, "imperative"); }) && grAumento(simples, grSimples(lema)) < 0)
      ordemModo.imperative = -1;
    function chave(a) { return [ordemModo[String(modoDe(a))], ordemPessoa[pessoaDe(a)], tempoDe(a) !== null ? 0 : 1]; }
    var melhor = analises[0], cm = chave(melhor);
    for (var i = 1; i < analises.length; i++) {
      var c = chave(analises[i]);
      if (c[0] < cm[0] || (c[0] === cm[0] && (c[1] < cm[1] || (c[1] === cm[1] && c[2] < cm[2])))) {
        melhor = analises[i]; cm = c;
      }
    }
    var modo = modoDe(melhor), tempo = tempoDe(melhor);
    if (tempo === null) {
      for (i = 0; i < comTempo.length; i++) {
        var a = comTempo[i];
        if (modoDe(a) === modo && pessoaDe(a) === pessoaDe(melhor) && tem(a, "plural") === tem(melhor, "plural")) {
          tempo = tempoDe(a); break;
        }
      }
    }
    if (tempo === null && modo === "infinitive")  // γενέσθαι: [infinitivo médio] + [aoristo]
      for (i = 0; i < analises.length; i++)
        if (modoDe(analises[i]) === null && tempoDe(analises[i]) !== null) { tempo = tempoDe(analises[i]); break; }
    if (tempo === null && (modo === "indicative" || modo === "participle" || modo === null)) tempo = tempoGrego(palavra, lema);
    var voz = null;
    if (tem(melhor, "passive") && !tem(melhor, "middle") && !tem(melhor, "mediopassive")) voz = "passiva";
    else if (tem(melhor, "middle") || tem(melhor, "mediopassive")) voz = "media";
    var caso = null;
    for (i = 0; i < CASOS_GLOSA.length; i++) if (tem(melhor, CASOS_GLOSA[i])) { caso = CASOS_GLOSA[i]; break; }
    var numeros = new Set(), generos = new Set(), casos = new Set();
    analises.forEach(function (a) {
      if (tem(a, "singular") || tem(a, "plural") || tem(a, "dual")) numeros.add(tem(a, "plural") || tem(a, "dual"));
      ["masculine", "feminine", "neuter"].forEach(function (g) { if (tem(a, g)) generos.add(g); });
      CASOS_GLOSA.forEach(function (c) { if (tem(a, c)) casos.add(c); });
    });
    var G = { masculine: "m", feminine: "f", neuter: "n" };
    return { modo: modo, tempo: tempo, pessoa: pessoaDe(melhor), plural: tem(melhor, "plural") || tem(melhor, "dual"),
             voz: voz, caso: caso, plural_certo: numeros.size === 1 && numeros.has(true),
             caso_certo: casos.size === 1 ? Array.from(casos)[0] : null,
             genero: tem(melhor, "feminine") ? "f" : (tem(melhor, "neuter") ? "n" : "m"),
             genero_certo: generos.size === 1 ? G[Array.from(generos)[0]] : null };
  }

  var PT_PART_PASSIVA = { "salvar": "salvo", "soltar": "solto", "ganhar": "ganho", "gastar": "gasto",
    "pagar": "pago", "aceitar": "aceito", "entregar": "entregue", "matar": "morto",
    "prender": "preso", "acender": "aceso", "eleger": "eleito", "imprimir": "impresso",
    "expulsar": "expulso", "extinguir": "extinto", "morrer": "morto", "suspender": "suspenso",
    "benzer": "bento", "limpar": "limpo", "secar": "seco", "fartar": "farto",
    "corromper": "corrupto", "submergir": "submerso", "inserir": "inserto",
    "omitir": "omisso", "salvar-se": "salvo", "libertar": "liberto", "envolver": "envolto",
    "isentar": "isento", "juntar": "junto", "enxugar": "enxuto", "aceitar-se": "aceito" };
  function ptPartPassiva(inf) { return (has(PT_PART_PASSIVA, inf) && PT_PART_PASSIVA[inf]) || ptConjugar(inf, "part"); }
  function ptVerboFrase(frase, tempo, pessoa, plural, voz) {
    var palavras = frase.split(" ");
    var k = palavras.length && palavras[0] === "não" && palavras.length > 1 ? 1 : 0;
    var w = palavras[k], h = w.indexOf("-");
    var base = h >= 0 ? w.slice(0, h) : w, cl = h >= 0 ? w.slice(h + 1) : "";
    var reflexivo = cl === "se", forma;
    if (cl && !reflexivo) return null;
    if ((voz === "passiva" || voz === "estado") && !reflexivo) {
      var aux = voz === "estado" ? ptConjugar("estar", tempo === "mqp" ? "impf" : "pres", pessoa, plural)
                                 : ptConjugar("ser", tempo, pessoa, plural);
      var part = ptPartPassiva(base);
      if (aux === null || part === null) return null;
      forma = aux + " " + (plural ? ptPlural(part) : part);
    } else {
      forma = ptConjugar(base, tempo, pessoa, plural);
      if (forma === null) return null;
      if (reflexivo) {
        var pron = PT_REFLEXIVO[indicePessoa(pessoa, plural)];
        if (tempo === "imp") forma = forma + "-" + pron;
        else if (tempo === "ger" || tempo === "inf") forma = forma + "-" + (tempo === "ger" ? "se" : pron);
        else if (tempo !== "part") forma = pron + " " + forma;
      }
    }
    palavras[k] = forma;
    return palavras.join(" ");
  }

  function grTabelaParticipios() {
    var m3 = [["οσ", "genitive", false], ["ι", "dative", false], ["α", "accusative", false],
              ["εσ", "nominative", true], ["ων", "genitive", true], ["ασ", "accusative", true]];
    var f1 = [["α", "nominative", false], ["ησ", "genitive", false], ["η", "dative", false],
              ["αν", "accusative", false], ["αι", "nominative", true], ["ων", "genitive", true],
              ["αισ", "dative", true], ["ασ", "accusative", true]];
    var f1a = [["α", "nominative", false], ["ασ", "genitive", false], ["αν", "accusative", false],
               ["αι", "nominative", true], ["ων", "genitive", true], ["αισ", "dative", true]];
    var m2 = [["ου", "genitive", false], ["ω", "dative", false], ["ον", "accusative", false],
              ["οι", "nominative", true], ["ων", "genitive", true], ["οισ", "dative", true],
              ["ουσ", "accusative", true]];
    var f2 = [["η", "nominative", false], ["ησ", "genitive", false], ["ην", "accusative", false],
              ["αι", "nominative", true], ["αισ", "dative", true], ["ασ", "accusative", true]];
    var t = [];
    [["οντ", "ουσ", "ουσι", "ων"], ["ουντ", "ουσ", "ουσι", "ων"], ["ωντ", "ωσ", "ωσι", "ων"],
     ["σαντ", "σασ", "σασι", "σασ"], ["ξαντ", "ξασ", "ξασι", "ξασ"], ["ψαντ", "ψασ", "ψασι", "ψασ"],
     ["θεντ", "θεισ", "θεισι", "θεισ"], ["κοτ", "κυι", "κοσι", "κωσ"]].forEach(function (g) {
      var masc = g[0], fem = g[1], datpl = g[2], nom = g[3];
      m3.forEach(function (e) { t.push([masc + e[0], nom, e[1], e[2], "m"]); });
      (fem === "κυι" ? f1a : f1).forEach(function (e) { t.push([fem + e[0], nom, e[1], e[2], "f"]); });
      t.push([datpl, nom, "dative", true, "m"]); t.push([datpl + "ν", nom, "dative", true, "m"]);
    });
    m2.forEach(function (e) { t.push(["μεν" + e[0], "μενοσ", e[1], e[2], "m"]); });
    f2.forEach(function (e) { t.push(["μεν" + e[0], "μενοσ", e[1], e[2], "f"]); });
    t.push(["μενα", "μενοσ", "nominative", true, "n"]);  // τὰ γενόμενα
    return t.map(function (x, i) { return [x, i]; })
            .sort(function (a, b) { return b[0][0].length - a[0][0].length || a[1] - b[1]; })
            .map(function (x) { return x[0]; });
  }
  var GR_PARTICIPIOS = grTabelaParticipios();
  function participioMorf(dic, palavra) {
    var f = grSimples(palavra);
    for (var k = 0; k < GR_PARTICIPIOS.length; k++) {
      var suf = GR_PARTICIPIOS[k][0], troca = GR_PARTICIPIOS[k][1], caso = GR_PARTICIPIOS[k][2],
          plural = GR_PARTICIPIOS[k][3], gen = GR_PARTICIPIOS[k][4];
      if (!f.endsWith(suf) || f.length < suf.length + 2) continue;
      var cand = f.slice(0, f.length - suf.length) + troca;
      var lista = dic.flexionadas(cand, false);
      for (var j = 0; j < lista.length; j++) {
        var v = lista[j][0], forma = lista[j][1], ids = lista[j][2], an = dic.flexoes.analises;
        var as = String(ids).split(",").filter(function (i) { return /^\d+$/.test(i) && +i < an.length; })
          .map(function (i) { return an[+i].split(/\s+/).filter(Boolean); });
        var part = as.filter(function (a) { return tem(a, "participle"); });
        if (part.length) {
          var base = escolherAnalise(part, forma, v.lema);
          return [v, Object.assign({}, base, { caso: caso, plural: plural, plural_certo: plural, genero: gen,
                                               genero_certo: gen, caso_certo: caso })];
        }
      }
    }
    return [null, null];
  }
  function corrigirVerbete(dic, palavra, v, aposArtigo) {
    if (!dic) return v;
    if (nfc(palavra.toLowerCase()) === "νυν") return dic._porLema.get("οὖν") || v;  // enclítico: "então"
    var chave = chaveFlexao(palavra);
    if (has(RELATIVO_LEITURAS, chave) && !has(ARTIGO_LEITURAS, chave) && (!v || chaveFlexao(v.lema) !== chave))
      return dic._porLema.get("ὅς") || v;
    if (v && dic.flexoes && tipoGlosa(v, dic._td || idem) !== "verbo") {
      var an = dic.analisesForma(palavra, v);
      if (an.some(function (a) { return tem(a, "participle"); })) {
        var vp = participioMorf(dic, palavra)[0];
        if (vp && !dic.flexionadas(v.lema, true).some(function (x) { return x[0] === vp; })) {
          // ἄγουσι: também é 3ª pl. de ἄγω; o verbo conjugado vem antes do particípio
          if (!aposArtigo && dic.analisesForma(palavra, vp).some(function (a) { return PYM._MODOS_FINITOS.some(function (m) { return tem(a, m); }); }))
            return vp;
          return null;
        }
      }
    }
    return v;
  }
  // verbo composto que o banco não traz: ἐπελαθόμην = ἐπ + ἐλαθόμην (λανθάνω) -> ἐπιλανθάνομαι
  function compostoDesconhecido(dic, palavra) {
    if (!dic || !dic.flexoes) return [null, null, null, null];
    var td = dic._td || idem;
    if (!dic._verbosSimples) {
      var vsm = new Map();
      dic.verbetes.forEach(function (v) {
        if (tipoGlosa(v, td) === "verbo") { var k = grSimples(v.lema); if (!vsm.has(k)) vsm.set(k, v); }
      });
      dic._verbosSimples = vsm;
    }
    var f = grSimples(palavra), cands = [];
    PREVERBIOS_GR.forEach(function (p) {
      [p[1]].concat(p[2], p[3]).forEach(function (vr) { cands.push([p[1], vr, p[2].indexOf(vr) >= 0]); });
    });
    cands.sort(function (a, b) { return b[1].length - a[1].length || (a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0); });
    for (var i = 0; i < cands.length; i++) {
      var cheia = cands[i][0], vr = cands[i][1], elidida = cands[i][2];
      if (!f.startsWith(vr) || f.length - vr.length < 4) continue;
      var resto = f.slice(vr.length);
      if (elidida && !ehVogalGr(resto[0])) continue;
      var lista = dic.flexionadas(resto, false);
      for (var j = 0; j < lista.length; j++) {
        var vs = lista[j][0];
        if (tipoGlosa(vs, td) !== "verbo") continue;
        var ls = grSimples(vs.lema), raizes = [ls];
        if (ls.endsWith("ω")) raizes.push(ls.slice(0, -1) + "ομαι");
        else if (ls.endsWith("ομαι")) raizes.push(ls.slice(0, -4) + "ω");
        for (var q = 0; q < PREVERBIOS_GR.length; q++) {
          var pq = PREVERBIOS_GR[q];
          if (pq[1] !== cheia) continue;
          var vars = [pq[1]].concat(pq[2], pq[3]);
          for (var w = 0; w < vars.length; w++)
            for (var z = 0; z < raizes.length; z++) {
              var comp = dic._verbosSimples.get(vars[w] + raizes[z]);
              if (comp) return [comp, lista[j][1], lista[j][2], vs];
            }
        }
      }
    }
    return [null, null, null, null];
  }
  function compostoMorf(dic, palavra) {
    var c = compostoDesconhecido(dic, palavra);
    if (!c[0]) return [null, null];
    var an = dic.flexoes.analises;
    var as = String(c[2]).split(",").filter(function (i) { return /^\d+$/.test(i) && +i < an.length; })
      .map(function (i) { return an[+i].split(/\s+/).filter(Boolean); });
    if (!as.length) return [null, null];
    return [c[0], escolherAnalise(as, c[1], c[0].lema)];
  }
  // jônico (Heródoto) -> ático: ἱστορίης -> ἱστορίας; βαρβάροισι -> βαρβάροις; θωμαστά -> θαυμαστά
  var MARCAS_J = "[\u0300-\u0344\u0346-\u036f]*";
  var JONICO = [[new RegExp("([ειρ]" + MARCAS_J + ")η(" + MARCAS_J + "\u0345?" + MARCAS_J + ")([ςν]?)$", "g"), "$1α$2$3"],
                [new RegExp("ο(" + MARCAS_J + ")ι(" + MARCAS_J + ")σιν?$", "g"), "οι$1$2ς"],
                [new RegExp("η(" + MARCAS_J + ")\u0345(" + MARCAS_J + ")σιν?$", "g"), "αι$1$2ς"],
                [new RegExp("θω(" + MARCAS_J + ")μ", "g"), "θαυ$1μ"], [/ωυτ/g, "αυτ"], [/ησσ/g, "ασσ"]];
  function atico(palavra) {
    var s = nfd(palavra);
    JONICO.forEach(function (r) { s = s.replace(r[0], r[1]); });
    var cands = [s], m = new RegExp("ε(" + MARCAS_J + ")ος$").exec(s);
    if (m) cands = [s.slice(0, m.index) + "ε" + m[1] + "ως", s.slice(0, m.index) + "ους"];
    return cands.map(nfc).filter(function (c) { return c !== nfc(palavra); });
  }
  function chaveArtigoAtico(forma) { return has(ARTIGO_FORMAS, nfc(nfd(forma.toLowerCase()).split(GRAVE).join(AGUDO))); }
  function buscaJonica(dic, palavra, aposArt) {
    if (!dic) return [palavra, null];
    var v = dic.glosar(palavra), cs = atico(palavra);
    var verboImpossivel = !!aposArt && !!v && tipoGlosa(v, dic._td || idem) === "verbo" &&
      !dic.analisesForma(palavra, v).some(function (a) { return tem(a, "participle") || tem(a, "infinitive"); });
    for (var i = 0; i < cs.length; i++) {
      if (chaveArtigoAtico(cs[i]) || !v || verboImpossivel) {
        var vc = dic.glosar(cs[i]);
        if (vc) return [cs[i], vc];
      }
    }
    if (verboImpossivel) {  // τοῦ στρατηγοῦ: o substantivo, não o imperativo de στρατηγέω
      var fl = dic.flexionadas(palavra, true);
      for (var j = 0; j < fl.length; j++) if (tipoGlosa(fl[j][0], dic._td || idem) !== "verbo") return [palavra, fl[j][0]];
    }
    return [palavra, v];
  }
  function inicioDeFrase(antes) {
    antes = antes.replace(/\s+$/, "");
    return !antes || ".;·!?;\n:".indexOf(antes[antes.length - 1]) >= 0;
  }
  // Φοίνικας (fora do começo da frase) é Φοῖνιξ, não φοῖνιξ (púrpura)
  function maiuscula(dic, palavra, v, antes) {
    if (!dic || !v || !ehMaiusculaInicial(palavra) || ehMaiusculaInicial(v.lema) || inicioDeFrase(antes)) return null;
    return dic._porLema.get(nfc(v.lema.charAt(0).toUpperCase() + v.lema.slice(1))) || null;
  }
  function genitivoJonico(palavra, atica) {
    return atica !== palavra && grSimples(palavra).endsWith("ησ") && grSimples(atica).endsWith("ασ");
  }
  // o lema pela terminação: ἐξίτηλα -> ἐξίτηλος; ἀκλεᾶ -> ἀκλεής
  function lemaProvavel(dic, palavra, td) {
    if (!dic) return [null, []];
    td = td || dic._td || idem;
    var f = grSimplesIota(palavra, "ι"), FL = PYM._FIM_LEMA;
    for (var i = 0; i < FL.length; i++) {
      var fim = FL[i][0];
      if (!f.endsWith(fim) || f.length - fim.length < 3) continue;
      var cand = f.slice(0, f.length - fim.length) + FL[i][1], lista = dic._porGrega.get(chaveGrega(cand)) || [];
      for (var j = 0; j < lista.length; j++) {
        var v = lista[j];
        if (grSimples(v.lema) === cand && tipoGlosa(v, td) !== "verbo" &&
            ["substantivo", "adjetivo"].indexOf(classeGramatical(v, null, td)) >= 0)
          return [v, FL[i][2].map(function (x) { return x.slice(); })];
      }
    }
    return [null, []];
  }
  function lemaProvavelMorf(dic, palavra) {
    var r = lemaProvavel(dic, palavra), v = r[0], ls = r[1];
    if (!v) return [null, null];
    var casos = new Set(ls.map(function (x) { return x[0]; })), generos = new Set(ls.map(function (x) { return x[1]; }));
    var numeros = new Set(ls.map(function (x) { return x[2]; }));
    var gen = { masculine: "m", feminine: "f", neuter: "n" }, c = ls[0][0], g = ls[0][1], n = ls[0][2];
    return [v, { modo: null, tempo: null, pessoa: 3, plural: n === "plural", voz: null, caso: c,
                 plural_certo: numeros.size === 1 && numeros.has("plural"), caso_certo: casos.size === 1 ? c : null,
                 genero: gen[g], genero_certo: generos.size === 1 ? gen[g] : null }];
  }
  function infinitivoMorf(dic, palavra) {
    if (!dic) return [null, null];
    var f = grSimples(palavra), FI = PYM._FIM_INFINITIVO, LI = PYM._LEMA_INFINITIVO, EN = PYM._ENCURTA;
    for (var k = 0; k < FI.length; k++) {
      var fim = FI[k][0];
      if (!f.endsWith(fim) || f.length < fim.length + 2) continue;
      var raiz = f.slice(0, f.length - fim.length), ult = raiz.slice(-1);
      var raizes = [raiz].concat((has(EN, ult) ? EN[ult] : []).map(function (x) { return raiz.slice(0, -1) + x; }));
      for (var a = 0; a < raizes.length; a++)
        for (var b = 0; b < LI.length; b++) {
          var vs = dic._porGrega.get(chaveGrega(raizes[a] + LI[b])) || [];
          for (var c = 0; c < vs.length; c++)
            if (tipoGlosa(vs[c], dic._td || idem) === "verbo")
              return [vs[c], { modo: "infinitive", tempo: FI[k][1], pessoa: 3, plural: false, voz: FI[k][2],
                               caso: null, genero: "m", plural_certo: false, caso_certo: null, genero_certo: null }];
        }
    }
    return [null, null];
  }
  function sentidoMarcado(sigs, marcas) {
    for (var i = 0; i < sigs.length; i++) {
      var m = /^\(([^)]*)\)/.exec(sigs[i]);
      if (m && marcas.some(function (x) { return m[1].indexOf(x) >= 0; })) return i;
    }
    return null;
  }
  function conjuncaoAntes(texto, unidades, ini) {
    var ult = unidades.slice(-4).reverse();
    for (var i = 0; i < ult.length; i++) {
      var u = ult[i];
      if (/[.;:·!?;\n]/.test(texto.slice(u[1], ini))) return null;
      var v = (u[3] || {}).verbete || {};
      if (CONJ_SUBJUNTIVO.indexOf(v.lema) >= 0) return v.lema;
    }
    return null;
  }
  var FEMININO_COMUM = PYM.FEMININO_COMUM;  // ἡ θεός: a deusa
  function artigoFeminino(infos, unidades) {
    for (var i = unidades.length - 1; i >= 0; i--) {
      var inf = infos.get(unidades[i][0]) || {};
      if (inf.tipo === "artigo") return !!inf.fem_gr;
      if (inf.tipo !== "adj") return false;
    }
    return false;
  }
  // αὐτός em português: ὁ αὐτός = o mesmo; sozinho no nominativo = ele mesmo (eu mesmo, se ἐγώ vem antes)
  // αὐτός no idioma da glosa (tabela AUTOS_GLOSAS do Python)
  function autos(v, L, palavra, antes, infos, unidades) {
    var T = PYM.AUTOS_GLOSAS[L.codigo];
    if (!T) return v;
    if (aposArtigo(infos, unidades))
      return Object.assign({}, v, { significados: [T.mesmo[0]], _sigs_pt: [T.mesmo[0]], classe: "adjetivo" });
    var forma = nfc(nfd(palavra.toLowerCase()).split(GRAVE).join(AGUDO));
    if (!has(PYM.AUTOS_NOM_PT, forma)) return v;
    var i = PYM.AUTOS_NOM_PT[forma];
    var partes = antes.split(/[.;·:!?]/), frase = partes[partes.length - 1];
    var palavras = (frase.match(/[\p{L}\p{N}_]+/gu) || []).map(function (w) {
      return nfc(nfd(w.toLowerCase()).split(GRAVE).join(AGUDO));
    });
    var glosa = T.pessoa.ele[i], junto = true;
    for (var k = palavras.length - 1; k >= 0; k--) {
      var w = palavras[k];
      if (has(PYM.AUTOS_PESSOA_PT, w)) {
        var pessoa = PYM.AUTOS_PESSOA_PT[w];
        glosa = junto ? T.junto[pessoa][i] : T.pessoa[pessoa][i];
        break;
      }
      if (POSPOSITIVAS_GR.indexOf(w) < 0) junto = false;
    }
    return Object.assign({}, v, { significados: [glosa], _sigs_pt: [glosa], classe: "advérbio" });
  }
  function ruGenitivo(w, genero, plural) {
    var I = PYM._RU_IRREG, V = PYM._RU_VOG, S = PYM._RU_SIB_GEN, u = w.slice(-1), pen = w.slice(-2, -1);
    if (has(I, w)) return I[w][plural ? 1 : 0];
    if (!plural) {
      if (w.endsWith("а")) return w.slice(0, -1) + (pen && S.indexOf(pen) >= 0 ? "и" : "ы");
      if (w.endsWith("ия")) return w.slice(0, -1) + "и";
      if (w.endsWith("я")) return w.slice(0, -1) + "и";
      if (w.endsWith("ь")) return w.slice(0, -1) + (genero === "f" ? "и" : "я");
      if (w.endsWith("й")) return w.slice(0, -1) + "я";
      if (w.endsWith("о")) return w.slice(0, -1) + "а";
      if (w.endsWith("е")) return w.slice(0, -1) + (pen && "жшчщц".indexOf(pen) >= 0 ? "а" : "я");
      return u && V.indexOf(u) < 0 ? w + "а" : w;
    }
    if (w.endsWith("ия") || w.endsWith("ие")) return w.slice(0, -1) + "й";
    if (w.endsWith("а") || w.endsWith("о")) return w.slice(0, -1);
    if (w.endsWith("я")) return w.slice(0, -1) + "ь";
    if (w.endsWith("ь") || w.endsWith("е")) return w.slice(0, -1) + "ей";
    if (w.endsWith("й")) return w.slice(0, -1) + "ев";
    if (u && "жшчщ".indexOf(u) >= 0) return w + "ей";
    if (w.endsWith("ц")) return w + "ев";
    return u && V.indexOf(u) < 0 ? w + "ов" : w;
  }
  function arDual(w) {
    if (w.endsWith("ة")) return w.slice(0, -1) + "تان";
    if (fimEm(w, ["ى", "ا", "اء", "ان", "ون", "ين"])) return null;
    return w + "ان";
  }
  function numeralENome(L, numeral, nome, genero, plural) {
    var c = L.codigo;
    if (c === "ko" && has(PYM._KO_NUMERAL, numeral)) return [PYM._KO_NUMERAL[numeral], null];
    if (c === "ru" && nome.indexOf(" ") < 0) {
      if (PYM._RU_2_4.indexOf(numeral) >= 0) {
        var num = genero === "f" ? ({ "два": "две", "оба": "обе" }[numeral] || numeral) : numeral;
        return [num, ruGenitivo(nome, genero, false)];
      }
      if (PYM._RU_5.indexOf(numeral) >= 0) return [numeral, ruGenitivo(nome, genero, true)];
    }
    if (c === "ar" && ["اثنان", "اثنين", "اثنتان"].indexOf(numeral) >= 0 && nome.indexOf(" ") < 0) {
      var pref = nome.startsWith("ال") && nome.length > 3 ? "ال" : "", d = arDual(nome.slice(pref.length));
      if (d) return ["", pref + d];
    }
    return null;
  }
  // infinitivo passado no idioma da glosa (dizem ter se tornado; say to have become)
  function infinitivoPassado(L, g, sujeito) {
    var c = L.codigo, ws = g.split(" "), p;
    var genS = sujeito ? sujeito[0] : null, plS = sujeito ? sujeito[1] : false;
    if (c === "pt") return ptInfinitivoPassado(g);
    if (c === "en") {
      if (ws[0] !== "to" || ws.length < 2) return g;
      p = L.verbo(g, "part", 3, false);
      return p ? "to have " + p : g;
    }
    if (c === "es" || c === "it" || c === "fr") {
      var br = L.separar_reflexivo(ws[0]), base = br[0], refl = br[1];
      if (c === "fr" && (ws[0] === "se" || ws[0] === "s'") && ws.length > 1) { base = ws[1]; refl = true; ws = ws.slice(1); }
      var frase = [base].concat(ws.slice(1)).join(" ");
      var ser = refl || (has(PYM._AUX_SER, c) && PYM._AUX_SER[c].has(base));
      var concorda = ser && (c === "fr" || c === "it");  // o particípio concorda com o sujeito
      p = !refl ? L.part_passivo(frase, genS === "f" && concorda, !!plS && concorda) : null;
      if (refl) {
        var pt3 = L.dividir(frase);
        var pp = pt3 && L.eh_infinitivo(pt3[1]) ? L.part(pt3[1]) : null;
        if (pp && concorda) pp = L.flexionar_adj(pp, genS || "m", plS);
        p = pp ? L.juntar(pt3[0], pp, pt3[2]) : null;
      }
      if (!p) return g;
      if (c === "es") return (refl ? "haberse " : "haber ") + p;
      if (c === "it") return (refl ? "essersi " : PYM._AUX_SER.it.has(base) ? "essere " : "aver ") + p;
      return (refl ? "s'être " : PYM._AUX_SER.fr.has(base) ? "être " : "avoir ") + p;
    }
    if (c === "de") {
      p = L.verbo(g, "part", 3, false);
      if (!p) return g;
      return p + (PYM._AUX_SER.de.has(ws[ws.length - 1]) ? " zu sein" : " zu haben");
    }
    return g;
  }
  function aposArtigo(infos, unidades) {
    for (var i = unidades.length - 1; i >= 0; i--) {
      var t = (infos.get(unidades[i][0]) || {}).tipo;
      if (t === "artigo") return true;
      if (t !== "adj") return false;
    }
    return false;
  }
  var POSPOSITIVAS = ["δέ", "γάρ", "οὖν"];
  var PRONOME_ATONO_PT = { "me": "me", "a mim": "me", "te": "te", "a ti": "te", "nos": "nos", "a nós": "nos",
    "vos": "vos", "a vós": "vos", "a ele": "lhe", "a ela": "lhe", "a eles": "lhes",
    "a elas": "lhes", "ele": "o", "ela": "a", "eles": "os", "elas": "as" };
  var ADVERBIAIS_PT = { "τέλος": "por fim", "ἀρχήν": "de início", "τὸ λοιπόν": "de resto" };
  var LUGAR_ESTAR = ["ἐν", "ἐπί", "παρά", "πρός", "ὑπό", "μετά", "σύν", "ἐκεῖ", "ὧδε", "ἐνθάδε", "ἐνταῦθα",
    "οἴκοι", "ἔνδον", "ἔξω", "πλησίον", "ἐγγύς", "μακράν", "ποῦ", "οὗ", "ἔνθα"];
  var POSSESSIVOS_GR = ["ἐμός", "σός", "ἡμέτερος", "ὑμέτερος", "σφέτερος"];
  var DEMONSTRATIVOS_GR = ["οὗτος", "ἐκεῖνος", "ὅδε"];
  var CONJ_SUBJUNTIVO = ["ἐάν", "ὅταν", "ἐπάν", "ἵνα", "ὅπως", "ἄν", "μή"];
  var FORMAS_FIXAS_PT = { "ταῦτα": "estas coisas", "τοῦτο": "isto", "ἐκεῖνα": "aquelas coisas",
    "ἐκεῖνο": "aquilo", "τάδε": "estas coisas", "τόδε": "isto" };
  var SENTIDO_PREFERIDO = { "κόσμος": 2, "πνεῦμα": 1 };
  var PT_ANTEPOSTOS = new Set();
  ("bom mau grande belo pequeno velho novo todo muito pouco outro mesmo próprio primeiro " +
   "último santo único certo tal cada ambos vário demais meu teu seu nosso vosso este esse " +
   "aquele tanto quanto qualquer nenhum algum segundo terceiro mero sumo pleno longo breve " +
   "antigo justo pobre um dois três quatro cinco seis sete oito nove dez doze cem mil").split(" ").forEach(function (a) {
    [a, ptPlural(a), ptFemAdjetivo(a), ptPlural(ptFemAdjetivo(a))].forEach(function (w) { PT_ANTEPOSTOS.add(w); });
  });

  // --- classes por idioma (iguais às Lingua* de ploion.py) ---------------------------
  function juntar() {
    return Array.prototype.slice.call(arguments).filter(function (p) { return p; }).join(" ");
  }
  class Lingua {
    verbo() { return null; }
    gerundio() { return null; }
    tendo() { return null; }
    part_passivo() { return null; }
    imperativo3() { return null; }
    substantivado() { return null; }
    genero() { return null; }
    comum() { return false; }
    so_plural() { return false; }
    plural(frase) { return frase; }
    plural_nome(frase, genero) { return this.plural(frase); }
    flexionar_adj(frase) { return frase; }
    artigo(genero, plural) {
      if (!this.artigos) return null;
      if (genero === "n" && this.artigos.length >= 6) return this.artigos[plural ? 5 : 4];
      return this.artigos[(plural ? 2 : 0) + (genero === "f" ? 1 : 0)];
    }
    possessivo_curto(w) { return w; }
    genero_do_artigo(palavra) {
      if (!this.artigos || this.artigos.indexOf(palavra) < 0) return null;
      var k = this.artigos.indexOf(palavra);
      return [k >= 4 ? "n" : (k % 2 ? "f" : "m"), [2, 3, 5].indexOf(k) >= 0];
    }
    dividir(frase) {
      var palavras = frase.split(" ");
      if (!palavras.length || !palavras[0]) return null;
      if (this.cabeca === "ultima") return [palavras.slice(0, -1).join(" "), palavras[palavras.length - 1], ""];
      var k = 0;
      while (k < palavras.length - 1 && this.negacoes.indexOf(palavras[k].toLowerCase()) >= 0) k++;
      return [palavras.slice(0, k).join(" "), palavras[k], palavras.slice(k + 1).join(" ")];
    }
  }
  Object.assign(Lingua.prototype, {
    codigo: "", art_com_possessivo: true, art_com_proprio: false, cabeca: "primeira", negacoes: [],
    artigos: null, artigo_inicial: null, adj_depois: false, antepostos: new Set(), atonos: {},
    atonos_acus: new Set(), objeto_antes: false, sem_artigo: false, prefixo_artigo: "", estar: null,
    em_entrar: null, adverbiais: {}, fixas: {}, uns_outros: null, artigo_subst: {}, fsubj: "pres"
  });

  class LinguaRomanica extends Lingua {
    conj() { return null; }
    part(inf) { return this.conj(inf, "part", 2); }
    separar_reflexivo(w) { return [w, false]; }
    com_reflexivo(forma, tempo, i) {
      if (tempo === "imp" || tempo === "ger" || tempo === "inf") return forma + this.reflexivos[i];
      return this.reflexivos[i] + " " + forma;
    }
    eh_infinitivo() { return false; }
    _forma(w, tempo, i, voz, fem) {
      var br = this.separar_reflexivo(w), base = br[0], refl = br[1];
      if (!this.eh_infinitivo(base)) return null;
      if ((voz === "passiva" || voz === "estado") && !refl) {
        var auxInf = voz === "passiva" || !this.ESTAR ? this.SER : this.ESTAR;
        var t = has(this.TEMPO_PASSIVA, tempo) ? this.TEMPO_PASSIVA[tempo] : tempo;
        if (voz === "estado") t = tempo === "mqp" ? "impf" : "pres";
        var aux = this.conj(auxInf, t, i), part = this.part(base);
        if (aux === null || aux === undefined || part === null || part === undefined) return null;
        return aux + " " + this.flexionar_adj(part, fem ? "f" : "m", i >= 3);
      }
      var forma = this.conj(base, tempo, i);
      if (forma === null || forma === undefined) return null;
      return refl ? this.com_reflexivo(forma, tempo, i) : forma;
    }
    verbo(frase, tempo, pessoa, plural, voz, fem) {
      if (tempo === "aor" && this.codigo !== "fr") tempo = "perf";
      var partes = this.dividir(frase);
      if (!partes) return null;
      var forma = this._forma(partes[1], tempo, indicePessoa(pessoa, plural), voz || null, fem);
      return forma ? juntar(partes[0], forma, partes[2]) : null;
    }
    gerundio(frase) { return this.verbo(frase, "ger", 3, false); }
    tendo(frase) { var p = this.part_passivo(frase); return p ? this.TENDO + " " + p : null; }
    part_passivo(frase, fem, plural) {
      var partes = this.dividir(frase);
      if (!partes) return null;
      var br = this.separar_reflexivo(partes[1]);
      if (br[1] || !this.eh_infinitivo(br[0])) return null;
      var p = this.part(br[0]);
      return p ? juntar(partes[0], this.flexionar_adj(p, fem ? "f" : "m", !!plural), partes[2]) : null;
    }
    imperativo3(frase, plural, voz) {
      var s = this.verbo(frase, "subj", 3, plural, voz);
      return s ? this.QUE_SUBJ + " " + s : null;
    }
    substantivado(frase, tempo, plural, fem, voz) {
      var m = { aor: "perf", impf: "impf", perf: "perf", fut: "fut", mqp: "mqp" };
      var t = has(m, tempo) ? m[tempo] : "pres";
      var s = this.verbo(frase, t, 3, plural, voz === "passiva" ? "passiva" : null);
      return s ? this.QUE_REL + " " + s : null;
    }
  }
  Object.assign(LinguaRomanica.prototype, {
    adj_depois: true, SER: null, ESTAR: null, TENDO: "", QUE_SUBJ: "que", QUE_REL: "que", reflexivos: [],
    TEMPO_PASSIVA: { aor: "perf", perf: "perf" }
  });

  // --- espanhol ---------------------------------------------------------------------
  var ES_TERM = {
    ar: { pres: "o as a amos áis an", impf: "aba abas aba ábamos abais aban", perf: "é aste ó amos asteis aron",
          subj: "e es e emos éis en", ger: "ando", part: "ado", imp2: "ad" },
    er: { pres: "o es e emos éis en", impf: "ía ías ía íamos íais ían", perf: "í iste ió imos isteis ieron",
          subj: "a as a amos áis an", ger: "iendo", part: "ido", imp2: "ed" },
    ir: { pres: "o es e imos ís en", impf: "ía ías ía íamos íais ían", perf: "í iste ió imos isteis ieron",
          subj: "a as a amos áis an", ger: "iendo", part: "ido", imp2: "id" }
  };
  var ES_FUT = "é ás á emos éis án", ES_COND = "ía ías ía íamos íais ían";
  var ES_IRREG = {
    "ser": { pres: "soy eres es somos sois son", impf: "era eras era éramos erais eran",
             perf: "fui fuiste fue fuimos fuisteis fueron", subj: "sea seas sea seamos seáis sean",
             imp: "sé sed", part: "sido", ger: "siendo" },
    "estar": { pres: "estoy estás está estamos estáis están", perf: "estuve estuviste estuvo estuvimos estuvisteis estuvieron",
               subj: "esté estés esté estemos estéis estén", imp: "está estad" },
    "ir": { pres: "voy vas va vamos vais van", impf: "iba ibas iba íbamos ibais iban",
            perf: "fui fuiste fue fuimos fuisteis fueron", subj: "vaya vayas vaya vayamos vayáis vayan",
            imp: "ve id", ger: "yendo" },
    "haber": { pres: "he has ha hemos habéis han", perf: "hube hubiste hubo hubimos hubisteis hubieron",
               subj: "haya hayas haya hayamos hayáis hayan", fut: "habr" },
    "tener": { pres: "tengo tienes tiene tenemos tenéis tienen", perf: "tuve tuviste tuvo tuvimos tuvisteis tuvieron",
               subj: "tenga tengas tenga tengamos tengáis tengan", fut: "tendr", imp: "ten tened" },
    "hacer": { pres: "hago haces hace hacemos hacéis hacen", perf: "hice hiciste hizo hicimos hicisteis hicieron",
               subj: "haga hagas haga hagamos hagáis hagan", fut: "har", part: "hecho", imp: "haz haced" },
    "decir": { pres: "digo dices dice decimos decís dicen", perf: "dije dijiste dijo dijimos dijisteis dijeron",
               subj: "diga digas diga digamos digáis digan", fut: "dir", part: "dicho", ger: "diciendo", imp: "di decid" },
    "venir": { pres: "vengo vienes viene venimos venís vienen", perf: "vine viniste vino vinimos vinisteis vinieron",
               subj: "venga vengas venga vengamos vengáis vengan", fut: "vendr", ger: "viniendo", imp: "ven venid" },
    "poder": { pres: "puedo puedes puede podemos podéis pueden", perf: "pude pudiste pudo pudimos pudisteis pudieron",
               subj: "pueda puedas pueda podamos podáis puedan", fut: "podr", ger: "pudiendo" },
    "querer": { pres: "quiero quieres quiere queremos queréis quieren", perf: "quise quisiste quiso quisimos quisisteis quisieron",
                subj: "quiera quieras quiera queramos queráis quieran", fut: "querr" },
    "saber": { pres: "sé sabes sabe sabemos sabéis saben", perf: "supe supiste supo supimos supisteis supieron",
               subj: "sepa sepas sepa sepamos sepáis sepan", fut: "sabr" },
    "poner": { pres: "pongo pones pone ponemos ponéis ponen", perf: "puse pusiste puso pusimos pusisteis pusieron",
               subj: "ponga pongas ponga pongamos pongáis pongan", fut: "pondr", part: "puesto", imp: "pon poned" },
    "dar": { pres: "doy das da damos dais dan", perf: "di diste dio dimos disteis dieron", subj: "dé des dé demos deis den" },
    "ver": { pres: "veo ves ve vemos veis ven", impf: "veía veías veía veíamos veíais veían",
             perf: "vi viste vio vimos visteis vieron", subj: "vea veas vea veamos veáis vean", part: "visto" },
    "salir": { pres: "salgo sales sale salimos salís salen", subj: "salga salgas salga salgamos salgáis salgan",
               fut: "saldr", imp: "sal salid" },
    "traer": { pres: "traigo traes trae traemos traéis traen", perf: "traje trajiste trajo trajimos trajisteis trajeron",
               subj: "traiga traigas traiga traigamos traigáis traigan", ger: "trayendo", part: "traído" },
    "oír": { pres: "oigo oyes oye oímos oís oyen", perf: "oí oíste oyó oímos oísteis oyeron",
             subj: "oiga oigas oiga oigamos oigáis oigan", ger: "oyendo", part: "oído", imp: "oye oíd" },
    "caer": { pres: "caigo caes cae caemos caéis caen", perf: "caí caíste cayó caímos caísteis cayeron",
              subj: "caiga caigas caiga caigamos caigáis caigan", ger: "cayendo", part: "caído" },
    "jugar": { pres: "juego juegas juega jugamos jugáis juegan", subj: "juegue juegues juegue juguemos juguéis jueguen" },
    "andar": { perf: "anduve anduviste anduvo anduvimos anduvisteis anduvieron" },
    "caber": { pres: "quepo cabes cabe cabemos cabéis caben", perf: "cupe cupiste cupo cupimos cupisteis cupieron",
               subj: "quepa quepas quepa quepamos quepáis quepan", fut: "cabr" },
    "valer": { pres: "valgo vales vale valemos valéis valen", subj: "valga valgas valga valgamos valgáis valgan", fut: "valdr" },
    "morir": { part: "muerto" }, "volver": { part: "vuelto" }, "escribir": { part: "escrito" },
    "abrir": { part: "abierto" }, "romper": { part: "roto" }, "cubrir": { part: "cubierto" },
    "resolver": { part: "resuelto" }, "freír": { part: "frito" }, "imprimir": { part: "impreso" },
    "describir": { part: "descrito" }, "devolver": { part: "devuelto" }, "envolver": { part: "envuelto" },
    "descubrir": { part: "descubierto" }, "prescribir": { part: "prescrito" },
    "leer": { perf: "leí leíste leyó leímos leísteis leyeron", ger: "leyendo", part: "leído" },
    "creer": { perf: "creí creíste creyó creímos creísteis creyeron", ger: "creyendo", part: "creído" },
    "reír": { pres: "río ríes ríe reímos reís ríen", perf: "reí reíste rio reímos reísteis rieron",
              subj: "ría rías ría riamos riáis rían", ger: "riendo", part: "reído" }
  };
  var ES_COMPOSTOS = [["tener", ["con", "de", "ob", "man", "re", "sos", "abs", "entre", "a"]],
    ["venir", ["con", "inter", "pro", "sobre", "pre", "re", "ad"]],
    ["poner", ["com", "dis", "ex", "im", "o", "pro", "su", "de", "re", "pos", "trans", "contra", "inter", "yux", "sobre"]],
    ["hacer", ["des", "re", "satis", "contra"]], ["decir", ["pre", "contra", "ben", "mal"]],
    ["traer", ["a", "con", "dis", "ex", "sus", "re", "sub"]], ["ver", ["pre", "re", "entre"]],
    ["caer", ["de", "re"]], ["salir", ["sobre"]], ["volver", ["de", "en", "re"]],
    ["escribir", ["de", "ins", "pres", "pros", "sus", "trans", "sobre", "circun", "ad"]],
    ["cubrir", ["des", "en", "re"]], ["oír", ["des"]], ["reír", ["son"]]];
  var ES_E_IE = conjunto("pensar cerrar comenzar empezar entender perder querer sentar despertar negar regar nevar " +
    "defender encender atravesar gobernar confesar sentir mentir preferir herir convertir advertir divertir hervir " +
    "sugerir consentir arrepentir apretar calentar recomendar temblar tropezar ascender descender extender tender " +
    "atender pretender acertar alentar enterrar fregar helar manifestar quebrar segar sembrar serrar tentar " +
    "concertar desconcertar diferir digerir ingerir invertir referir requerir transferir conferir inferir discernir");
  var ES_O_UE = conjunto("contar encontrar mostrar recordar volver mover dormir morir costar soñar probar sonar volar " +
    "rogar colgar acordar almorzar devolver resolver llover doler soler morder torcer aprobar consolar renovar " +
    "demostrar acostar resonar tronar absolver disolver envolver promover remover conmover forzar esforzar " +
    "reforzar avergonzar degollar poblar recostar rodar soltar tostar trocar volcar comprobar");
  var ES_E_I = conjunto("pedir servir seguir repetir vestir medir elegir corregir despedir impedir competir conseguir " +
    "perseguir proseguir sonreír gemir rendir teñir ceñir reñir expedir investir revestir derretir");
  function esOrtografia(raiz, term, conj) {
    if (!term) return raiz;
    var t0 = term[0];
    if (conj === "ar" && "eé".indexOf(t0) >= 0) {
      var tr = [["c", "qu"], ["g", "gu"], ["z", "c"]];
      for (var i = 0; i < tr.length; i++) if (raiz.endsWith(tr[i][0])) return raiz.slice(0, -1) + tr[i][1];
    }
    if ((conj === "er" || conj === "ir") && "aoáó".indexOf(t0) >= 0) {
      if (raiz.endsWith("gu")) return raiz.slice(0, -2) + "g";
      if (raiz.endsWith("g")) return raiz.slice(0, -1) + "j";
      if (raiz.endsWith("c")) return raiz.slice(0, -1) + ("aeiouáéíóú".indexOf(raiz.slice(-2, -1)) >= 0 ? "zc" : "z");
    }
    return raiz;
  }
  function trocaUltima(raiz, de, para) {
    var p = raiz.lastIndexOf(de);
    return p >= 0 ? raiz.slice(0, p) + para + raiz.slice(p + de.length) : raiz;
  }
  function semAcentoLatino(s) { return trocarCaracteres(s, "áéíóú", "aeiou"); }
  var ES_PREP = conjunto("de del en a al para por con sin sobre entre hasta que y o como contra desde tras ante bajo");

  class LinguaES extends LinguaRomanica {
    eh_infinitivo(w) { return has(ES_IRREG, w) || /^[a-záéíóúñü]+(ar|er|ir|ír)$/.test(w); }
    possessivo_curto(w) {
      var c = { "mío": "mi", "mía": "mi", "míos": "mis", "mías": "mis", "tuyo": "tu", "tuya": "tu",
                "tuyos": "tus", "tuyas": "tus", "suyo": "su", "suya": "su", "suyos": "sus", "suyas": "sus" };
      return has(c, w) ? c[w] : w;
    }
    separar_reflexivo(w) {
      if (/^[a-záéíóúñü]+(ar|er|ir|ír)se$/.test(w)) return [w.slice(0, -2), true];
      return [w, false];
    }
    com_reflexivo(forma, tempo, i) {
      if (tempo === "imp" && i >= 3 && forma.endsWith("d")) return forma.slice(0, -1) + "os";
      if (tempo === "imp" || tempo === "ger" || tempo === "inf") return forma + this.reflexivos[i];
      return this.reflexivos[i] + " " + forma;
    }
    _irreg(inf) {
      if (has(ES_IRREG, inf)) return [ES_IRREG[inf], "", inf];
      for (var k = 0; k < ES_COMPOSTOS.length; k++) {
        var base = ES_COMPOSTOS[k][0], pres = ES_COMPOSTOS[k][1];
        if (inf.endsWith(base) && pres.indexOf(inf.slice(0, inf.length - base.length)) >= 0)
          return [has(ES_IRREG, base) ? ES_IRREG[base] : {}, inf.slice(0, inf.length - base.length), base];
      }
      return [null, "", inf];
    }
    conj(inf, tempo, i) {
      if (!this.eh_infinitivo(inf)) return null;
      var r = this._irreg(inf), tab = r[0], pre = r[1], base = r[2];
      if (tempo === "inf") return inf;
      if (tempo === "mqp") {
        var p = this.conj(inf, "part", 2);
        return p ? this.conj("haber", "impf", i) + " " + p : null;
      }
      if (tab && Object.keys(tab).length) {
        if (tempo === "imp" && has(tab, "imp")) return pre + tab6(tab.imp)[i >= 3 ? 1 : 0];
        if (tempo === "imp" && i < 3 && has(tab, "pres")) return pre + tab6(tab.pres)[2];
        if (has(tab, tempo) && tempo !== "fut") {
          var v = tab[tempo];
          return pre + (tempo === "ger" || tempo === "part" ? v : tab6(v)[i]);
        }
        if ((tempo === "fut" || tempo === "cond") && has(tab, "fut"))
          return pre + tab.fut + tab6(tempo === "fut" ? ES_FUT : ES_COND)[i];
      }
      return pre ? pre + this._regular(base, tempo, i) : this._regular(inf, tempo, i);
    }
    _regular(inf, tempo, i) {
      var conj = inf.endsWith("ír") ? "ir" : inf.slice(-2), raiz = inf.slice(0, -2), tab = ES_TERM[conj];
      if (tempo === "fut" || tempo === "cond") return inf.replace(/ír/g, "ir") + tab6(tempo === "fut" ? ES_FUT : ES_COND)[i];
      if (tempo === "imp") {
        if (i >= 3) return raiz + tab.imp2;
        return this._regular(inf, "pres", 2);
      }
      var uir = conj === "ir" && raiz.endsWith("u") && !fimEm(raiz, ["gu", "qu"]);
      var eer = conj === "er" && fimEm(raiz, ["e", "a", "o"]);
      var r;
      if (tempo === "ger") {
        if (uir || eer) return raiz + "yendo";
        r = raiz;
        if (conj === "ir" && (ES_E_IE.has(inf) || ES_E_I.has(inf))) r = trocaUltima(r, "e", "i");
        else if (conj === "ir" && ES_O_UE.has(inf)) r = trocaUltima(r, "o", "u");
        return r + tab.ger;
      }
      if (tempo === "part") return raiz + (eer ? "ído" : tab.part);
      var term = tab6(tab[tempo])[i];
      r = raiz;
      var tonica = [0, 1, 2, 5].indexOf(i) >= 0;
      if (tempo === "pres" || tempo === "subj") {
        if (ES_E_IE.has(inf) && tonica) r = trocaUltima(r, "e", "ie");
        else if (ES_O_UE.has(inf) && tonica) {
          r = trocaUltima(r, "o", "ue");
          if (r.startsWith("ue")) r = "h" + r;
        } else if (ES_E_I.has(inf) && (tonica || tempo === "subj")) r = trocaUltima(r, "e", "i");
        if (conj === "ir" && tempo === "subj" && !tonica) {
          if (ES_E_IE.has(inf)) r = trocaUltima(r, "e", "i");
          else if (ES_O_UE.has(inf)) r = trocaUltima(r, "o", "u");
        }
        if (uir && "aeo".indexOf(term.slice(0, 1)) >= 0 && !term.startsWith("i")) return r + "y" + term;
      }
      if (tempo === "perf") {
        if (uir && (i === 2 || i === 5)) return r + (i === 2 ? "yó" : "yeron");
        if (eer && (i === 2 || i === 5)) return r + (i === 2 ? "yó" : "yeron");
        if (conj === "ir" && (i === 2 || i === 5)) {
          if (ES_E_IE.has(inf) || ES_E_I.has(inf)) r = trocaUltima(r, "e", "i");
          else if (ES_O_UE.has(inf)) r = trocaUltima(r, "o", "u");
        }
        if (conj === "ar" && i === 0) return esOrtografia(r, "é", conj) + term;
      }
      if ((tempo === "pres" || tempo === "subj") && (conj !== "ar" || tempo === "subj")) return esOrtografia(r, term, conj) + term;
      return r + term;
    }
    genero(nome) {
      var p = nome.toLowerCase();
      if (this._FEM.has(p)) return "f";
      if (this._MASC.has(p)) return "m";
      if (fimEm(p, ["ción", "sión", "dad", "tad", "tud", "umbre", "ie", "is", "ez", "eza", "ura"])) return "f";
      return p.endsWith("a") ? "f" : "m";
    }
    comum(nome) {
      var p = nome.toLowerCase();
      return !this._MASC.has(p) && fimEm(p, ["ista", "ita", "ota", "ata", "eta", "arca", "persa", "cida",
                                             "ícola", "ense", "ante", "ente", "joven"]);
    }
    so_plural(nome) {
      return ["tinieblas", "nupcias tinieblas", "exequias", "víveres", "entrañas", "primicias"].indexOf(nome.toLowerCase()) >= 0;
    }
    plural_palavra(p) {
      var low = p.toLowerCase();
      if (!p || !ehLetra(ultimo(p)) || ["lunes", "crisis", "tesis", "virus", "tórax"].indexOf(low) >= 0) return p;
      if ("aeoáéó".indexOf(ultimo(low)) >= 0) return p + "s";
      if ("iu".indexOf(ultimo(low)) >= 0) return p + "s";
      if (low.endsWith("z")) return p.slice(0, -1) + "ces";
      if (fimEm(low, ["s", "x"]) && !/[áéíóú]s$/.test(low) && low.length > 3 &&
          !fimEm(low, ["és", "ás", "ís", "ós", "ús"]) && ["mes", "dios", "país", "res"].indexOf(low) < 0) return p;
      if (/(ión|ón|án|én|ín|ún|és|ás|ís|ós|ús)$/.test(low)) return semAcentoLatino(p) + "es";
      if (low === "joven") return "jóvenes";
      return p + "es";
    }
    plural(frase) { return this._flex_frase(frase, null, true, false); }
    fem_adj(w) {
      var low = w.toLowerCase();
      if (low.endsWith("o")) return w.slice(0, -1) + "a";
      if (low.endsWith("or") && ["mejor", "peor", "mayor", "menor", "superior", "inferior",
          "exterior", "interior", "anterior", "posterior"].indexOf(low) < 0) return w + "a";
      if (low.endsWith("és")) return w.slice(0, -2) + "esa";
      if (fimEm(low, ["án", "ón", "ín"])) return semAcentoLatino(w) + "a";
      return w;
    }
    _flex_frase(frase, genero, plural, adjetivo) {
      var palavras = frase.split(" ");
      for (var k = 0; k < palavras.length; k++) {
        var w = palavras[k];
        if ((k > 0 && ES_PREP.has(w.toLowerCase())) || !w || !ehLetra(w[0])) break;
        if (["no", "muy", "más", "menos", "bien", "mal", "tan", "ya"].indexOf(w.toLowerCase()) >= 0) continue;
        if (adjetivo && genero === "f") w = this.fem_adj(w);
        if (plural) w = this.plural_palavra(w);
        palavras[k] = w;
      }
      return palavras.join(" ");
    }
    flexionar_adj(frase, genero, plural) { return this._flex_frase(frase, genero, plural, true); }
  }
  Object.assign(LinguaES.prototype, {
    codigo: "es", atonos_acus: new Set(["lo", "la", "los", "las"]), art_com_possessivo: false,
    SER: "ser", ESTAR: "estar", TENDO: "habiendo", negacoes: ["no"], artigos: ["el", "la", "los", "las"],
    artigo_inicial: /^(el|la|los|las) /, reflexivos: ["me", "te", "se", "nos", "os", "se"], estar: "estar",
    em_entrar: "en", adverbiais: { "τέλος": "por fin", "ἀρχήν": "al principio" },
    fixas: { "ταῦτα": "estas cosas", "τοῦτο": "esto", "ἐκεῖνα": "aquellas cosas", "ἐκεῖνο": "aquello",
             "τάδε": "estas cosas", "τόδε": "esto" },
    uns_outros: { uns: ["uno", "una", "unos", "unas"], outros: ["otro", "otra", "otros", "otras"],
                  ele: ["él", "ella", "ellos", "ellas"] },
    atonos: { "me": "me", "a mí": "me", "te": "te", "a ti": "te", "nos": "nos", "a nosotros": "nos",
              "os": "os", "a vosotros": "os", "a él": "le", "a ella": "le", "a ellos": "les", "a ellas": "les",
              "él": "lo", "ella": "la", "ellos": "los", "ellas": "las" },
    _FEM: conjunto("mano nave flor ley luz paz voz vez noche muerte fe sed red tribu imagen orden razón " +
      "nación canción lección prisión visión región religión estación pasión opinión multitud gente mente " +
      "arte fuente frente parte suerte tarde carne llave fiebre nieve torre serpiente simiente corriente " +
      "sangre calle clase base frase fase cárcel piel miel sal sien col hiel mies hambre muchedumbre " +
      "costumbre cumbre lumbre tinieblas nupcias servidumbre certidumbre podredumbre virtud juventud salud quietud mujer madre gloria"),
    _MASC: conjunto("día mapa problema poema sistema profeta planeta cometa clima tema idioma drama programa " +
      "diadema dilema emblema enigma esquema fantasma lema prisma síntoma teorema axioma dogma estigma carisma " +
      "aroma cisma diploma patriarca monarca papa poeta atleta pirata tetrarca guía déspota idiota hipócrita corazón pan sol mar")
  });
  (function () {
    var L = new LinguaES(), s = new Set();
    ("bueno malo grande pequeño nuevo viejo todo mucho poco otro mismo propio primero último santo " +
     "único cierto tal cada ambos varios demás mi tu su nuestro vuestro este ese aquel tanto cuanto " +
     "cualquier ninguno alguno segundo tercero mero sumo pleno largo breve antiguo pobre").split(" ").forEach(function (a) {
      [a, L.plural_palavra(a), L.fem_adj(a), L.plural_palavra(L.fem_adj(a))].forEach(function (w) { s.add(w); });
    });
    LinguaES.prototype.antepostos = s;
  })();

  function capitalizar(s) { return s ? s[0].toUpperCase() + s.slice(1).toLowerCase() : s; }
  function pyMatchIni(re, s) { var m = re.exec(s); return m && m.index === 0 ? m : null; }

  // --- italiano ---------------------------------------------------------------------
  var IT_TERM = {
    are: { pres: "o i a iamo ate ano", impf: "avo avi ava avamo avate avano", perf: "ai asti ò ammo aste arono",
           subj: "i i i iamo iate ino", ger: "ando", part: "ato", imp: "a ate", fut: "er" },
    ere: { pres: "o i e iamo ete ono", impf: "evo evi eva evamo evate evano", perf: "ei esti é emmo este erono",
           subj: "a a a iamo iate ano", ger: "endo", part: "uto", imp: "i ete", fut: "er" },
    ire: { pres: "o i e iamo ite ono", impf: "ivo ivi iva ivamo ivate ivano", perf: "ii isti ì immo iste irono",
           subj: "a a a iamo iate ano", ger: "endo", part: "ito", imp: "i ite", fut: "ir" }
  };
  var IT_FUT = "ò ai à emo ete anno", IT_COND = "ei esti ebbe emmo este ebbero";
  var IT_IRREG = {
    "essere": { pres: "sono sei è siamo siete sono", impf: "ero eri era eravamo eravate erano",
                perf: "fui fosti fu fummo foste furono", fut: "sar", subj: "sia sia sia siamo siate siano",
                ger: "essendo", part: "stato", imp: "sii siate" },
    "avere": { pres: "ho hai ha abbiamo avete hanno", perf: "ebbi avesti ebbe avemmo aveste ebbero",
               fut: "avr", subj: "abbia abbia abbia abbiamo abbiate abbiano", imp: "abbi abbiate" },
    "andare": { pres: "vado vai va andiamo andate vanno", fut: "andr", subj: "vada vada vada andiamo andiate vadano",
                imp: "va' andate" },
    "fare": { pres: "faccio fai fa facciamo fate fanno", impf: "facevo facevi faceva facevamo facevate facevano",
              perf: "feci facesti fece facemmo faceste fecero", fut: "far",
              subj: "faccia faccia faccia facciamo facciate facciano", ger: "facendo", part: "fatto", imp: "fa' fate" },
    "dire": { pres: "dico dici dice diciamo dite dicono", impf: "dicevo dicevi diceva dicevamo dicevate dicevano",
              perf: "dissi dicesti disse dicemmo diceste dissero", fut: "dir",
              subj: "dica dica dica diciamo diciate dicano", ger: "dicendo", part: "detto", imp: "di' dite" },
    "venire": { pres: "vengo vieni viene veniamo venite vengono", perf: "venni venisti venne venimmo veniste vennero",
                fut: "verr", subj: "venga venga venga veniamo veniate vengano", part: "venuto" },
    "tenere": { pres: "tengo tieni tiene teniamo tenete tengono", perf: "tenni tenesti tenne tenemmo teneste tennero",
                fut: "terr", subj: "tenga tenga tenga teniamo teniate tengano" },
    "potere": { pres: "posso puoi può possiamo potete possono", fut: "potr", subj: "possa possa possa possiamo possiate possano" },
    "volere": { pres: "voglio vuoi vuole vogliamo volete vogliono", perf: "volli volesti volle volemmo voleste vollero",
                fut: "vorr", subj: "voglia voglia voglia vogliamo vogliate vogliano" },
    "dovere": { pres: "devo devi deve dobbiamo dovete devono", fut: "dovr", subj: "debba debba debba dobbiamo dobbiate debbano" },
    "sapere": { pres: "so sai sa sappiamo sapete sanno", perf: "seppi sapesti seppe sapemmo sapeste seppero",
                fut: "sapr", subj: "sappia sappia sappia sappiamo sappiate sappiano", imp: "sappi sappiate" },
    "dare": { pres: "do dai dà diamo date danno", perf: "diedi desti diede demmo deste diedero", fut: "dar",
              subj: "dia dia dia diamo diate diano", imp: "da' date" },
    "stare": { pres: "sto stai sta stiamo state stanno", perf: "stetti stesti stette stemmo steste stettero",
               fut: "star", subj: "stia stia stia stiamo stiate stiano", imp: "sta' state" },
    "vedere": { perf: "vidi vedesti vide vedemmo vedeste videro", fut: "vedr", part: "visto" },
    "uscire": { pres: "esco esci esce usciamo uscite escono", subj: "esca esca esca usciamo usciate escano" },
    "salire": { pres: "salgo sali sale saliamo salite salgono", subj: "salga salga salga saliamo saliate salgano" },
    "rimanere": { pres: "rimango rimani rimane rimaniamo rimanete rimangono", fut: "rimarr",
                  subj: "rimanga rimanga rimanga rimaniamo rimaniate rimangano" },
    "morire": { pres: "muoio muori muore moriamo morite muoiono", part: "morto", subj: "muoia muoia muoia moriamo moriate muoiano" },
    "bere": { pres: "bevo bevi beve beviamo bevete bevono", impf: "bevevo bevevi beveva bevevamo bevevate bevevano",
              perf: "bevvi bevesti bevve bevemmo beveste bevvero", fut: "berr", ger: "bevendo", part: "bevuto",
              subj: "beva beva beva beviamo beviate bevano" },
    "porre": { pres: "pongo poni pone poniamo ponete pongono", impf: "ponevo ponevi poneva ponevamo ponevate ponevano",
               perf: "posi ponesti pose ponemmo poneste posero", fut: "porr", ger: "ponendo", part: "posto",
               subj: "ponga ponga ponga poniamo poniate pongano", imp: "poni ponete" },
    "durre": { pres: "duco duci duce duciamo ducete ducono", impf: "ducevo ducevi duceva ducevamo ducevate ducevano",
               perf: "dussi ducesti dusse ducemmo duceste dussero", fut: "durr", ger: "ducendo", part: "dotto",
               subj: "duca duca duca duciamo duciate ducano", imp: "duci ducete" },
    "trarre": { pres: "traggo trai trae traiamo traete traggono", impf: "traevo traevi traeva traevamo traevate traevano",
                perf: "trassi traesti trasse traemmo traeste trassero", fut: "trarr", ger: "traendo", part: "tratto",
                subj: "tragga tragga tragga traiamo traiate traggano" },
    "sciogliere": { pres: "sciolgo sciogli scioglie sciogliamo sciogliete sciolgono",
                    subj: "sciolga sciolga sciolga sciogliamo sciogliate sciolgano" },
    "scegliere": { pres: "scelgo scegli sceglie scegliamo scegliete scelgono", subj: "scelga scelga scelga scegliamo scegliate scelgano" },
    "togliere": { pres: "tolgo togli toglie togliamo togliete tolgono", subj: "tolga tolga tolga togliamo togliate tolgano" },
    "cogliere": { pres: "colgo cogli coglie cogliamo cogliete colgono", subj: "colga colga colga cogliamo cogliate colgano" },
    "sedere": { pres: "siedo siedi siede sediamo sedete siedono", subj: "sieda sieda sieda sediamo sediate siedano" },
    "parere": { pres: "paio pari pare paiamo parete paiono", fut: "parr" },
    "piacere": { pres: "piaccio piaci piace piacciamo piacete piacciono" },
    "tacere": { pres: "taccio taci tace tacciamo tacete tacciono" },
    "valere": { pres: "valgo vali vale valiamo valete valgono", fut: "varr" },
    "apparire": { pres: "appaio appari appare appariamo apparite appaiono" },
    "cuocere": { pres: "cuocio cuoci cuoce cuociamo cuocete cuociono" },
    "nuocere": { pres: "nuoccio nuoci nuoce nuociamo nuocete nuocciono" },
    "udire": { pres: "odo odi ode udiamo udite odono", subj: "oda oda oda udiamo udiate odano" }
  };
  var IT_REMOTO = {
    "prendere": ["pres", "preso"], "mettere": ["mis", "messo"], "scrivere": ["scriss", "scritto"],
    "leggere": ["less", "letto"], "vivere": ["viss", "vissuto"], "chiedere": ["chies", "chiesto"],
    "rispondere": ["rispos", "risposto"], "correre": ["cors", "corso"], "vincere": ["vins", "vinto"],
    "perdere": ["pers", "perso"], "uccidere": ["uccis", "ucciso"], "decidere": ["decis", "deciso"],
    "chiudere": ["chius", "chiuso"], "nascere": ["nacqu", "nato"], "conoscere": ["conobb", "conosciuto"],
    "crescere": ["crebb", "cresciuto"], "cadere": ["cadd", "caduto"], "rompere": ["rupp", "rotto"],
    "muovere": ["moss", "mosso"], "piangere": ["pians", "pianto"], "giungere": ["giuns", "giunto"],
    "porgere": ["pors", "porto"], "spingere": ["spins", "spinto"], "dipingere": ["dipins", "dipinto"],
    "accendere": ["aces", "acceso"], "scendere": ["sces", "sceso"], "difendere": ["difes", "difeso"],
    "offendere": ["offes", "offeso"], "rendere": ["res", "reso"], "spendere": ["spes", "speso"],
    "ridere": ["ris", "riso"], "dividere": ["divis", "diviso"], "nascondere": ["nascos", "nascosto"],
    "mordere": ["mors", "morso"], "spegnere": ["spens", "spento"], "piacere": ["piacqu", "piaciuto"],
    "tacere": ["tacqu", "taciuto"], "valere": ["vals", "valso"], "parere": ["parv", "parso"],
    "cuocere": ["coss", "cotto"], "discutere": ["discuss", "discusso"], "esprimere": ["espress", "espresso"],
    "apparire": ["apparv", "apparso"], "sciogliere": ["sciols", "sciolto"], "scegliere": ["scels", "scelto"],
    "togliere": ["tols", "tolto"], "cogliere": ["cols", "colto"], "tenere": ["tenn", "tenuto"],
    "venire": ["venn", "venuto"], "volere": ["voll", "voluto"], "sapere": ["sepp", "saputo"],
    "vedere": ["vid", "visto"], "rimanere": ["rimas", "rimasto"], "bere": ["bevv", "bevuto"],
    "fare": ["fec", "fatto"], "dire": ["diss", "detto"], "porre": ["pos", "posto"], "durre": ["duss", "dotto"],
    "trarre": ["trass", "tratto"], "stringere": ["strins", "stretto"], "fingere": ["fins", "finto"],
    "volgere": ["vols", "volto"], "sorgere": ["sors", "sorto"], "scorgere": ["scors", "scorto"],
    "assumere": ["assuns", "assunto"], "redimere": ["redens", "redento"], "uccidere ": ["uccis", "ucciso"],
    "fondere": ["fus", "fuso"], "invadere": ["invas", "invaso"], "evadere": ["evas", "evaso"],
    "persuadere": ["persuas", "persuaso"], "radere": ["ras", "raso"], "ledere": ["les", "leso"],
    "conquidere": ["conquis", "conquiso"], "affiggere": ["affiss", "affisso"], "friggere": ["friss", "fritto"],
    "reggere": ["ress", "retto"], "proteggere": ["protess", "protetto"], "distruggere": ["distruss", "distrutto"],
    "struggere": ["struss", "strutto"], "trafiggere": ["trafiss", "trafitto"], "sconfiggere": ["sconfiss", "sconfitto"],
    "mungere": ["muns", "munto"], "pungere": ["puns", "punto"], "ungere": ["uns", "unto"], "torcere": ["tors", "torto"]
  };
  var IT_PART = { "aprire": "aperto", "offrire": "offerto", "coprire": "coperto", "soffrire": "sofferto",
    "morire": "morto", "essere": "stato", "scoprire": "scoperto", "ricoprire": "ricoperto" };
  var IT_PREFIXOS = ["ri", "com", "con", "per", "pro", "am", "ap", "pre", "di", "sor", "ac", "sop", "trat", "ot",
    "man", "sos", "dis", "ap", "ad", "in", "e", "s", "de", "pos", "sup", "es", "im", "op", "trasm",
    "sotto", "inter", "contrad", "contraf", "sottom", "tras", "ab", "a", "o", "re", "sod", "contro",
    "intro", "pro", "se", "con", "estra", "di", "de", "at", "con", "pre", "bene", "male", "sovra", "sopra"];
  var IT_ISC = conjunto("finire capire preferire pulire spedire costruire unire colpire punire obbedire ubbidire guarire " +
    "fiorire stabilire sparire ferire tradire impedire restituire contribuire distribuire sostituire suggerire gestire " +
    "agire reagire definire istruire garantire abolire aderire arricchire impallidire inserire percepire proibire " +
    "riferire trasferire zittire seppellire esaurire condire chiarire custodire digerire fornire gradire inghiottire " +
    "ammonire bandire fallire smarrire stupire intuire attribuire diminuire eseguire largire perire nutrire");
  var IT_ESSERE = conjunto("andare venire essere stare partire arrivare entrare uscire tornare morire nascere cadere salire " +
    "scendere fuggire diventare divenire rimanere restare giungere apparire sembrare accadere succedere correre " +
    "ritornare sorgere sparire crescere");
  var IT_BASES = (function () {
    var s = new Set(Object.keys(IT_IRREG).concat(Object.keys(IT_REMOTO), Object.keys(IT_PART)));
    return Array.from(s).sort(function (a, b) { return b.length - a.length; });
  })();
  var IT_PREP = conjunto("di del della dei degli delle dello in nel nella nei negli nelle a al alla ai agli alle per " +
    "con su sul sulla tra fra da dal dalla che e o come contro verso senza sopra sotto");

  class LinguaIT extends LinguaRomanica {
    _forma(w, tempo, i, voz, fem) {
      var br = this.separar_reflexivo(w);
      if (br[1] && tempo === "mqp") {
        var p = this.conj(br[0], "part", 2);
        if (p) return this.reflexivos[i] + " " + this.conj("essere", "impf", i) + " " +
                      this.flexionar_adj(p, fem ? "f" : "m", i >= 3);
      }
      return super._forma(w, tempo, i, voz, fem);
    }
    eh_infinitivo(w) { return has(IT_IRREG, w) || /^[a-zàèéìòù']+(are|ere|ire|rre)$/.test(w); }
    separar_reflexivo(w) {
      if (/^[a-zàèéìòù]+(ar|er|ir|r)si$/.test(w)) return [w.slice(0, -2) + "e", true];
      return [w, false];
    }
    _base(inf) {
      for (var k = 0; k < IT_BASES.length; k++) {
        var b = IT_BASES[k].trim();
        if (inf === b) return [has(IT_IRREG, b) ? IT_IRREG[b] : {}, "", b];
        if (inf.endsWith(b) && IT_PREFIXOS.indexOf(inf.slice(0, inf.length - b.length)) >= 0 && b.length >= 4)
          return [has(IT_IRREG, b) ? IT_IRREG[b] : {}, inf.slice(0, inf.length - b.length), b];
      }
      if (inf.endsWith("durre")) return [IT_IRREG.durre, inf.slice(0, -5), "durre"];
      return [{}, "", inf];
    }
    conj(inf, tempo, i) {
      if (!this.eh_infinitivo(inf)) return null;
      if (tempo === "inf") return inf;
      var r = this._base(inf), tab = r[0], pre = r[1], base = r[2];
      if (tempo === "mqp") {
        var p = this.conj(inf, "part", 2);
        if (!p) return null;
        if (IT_ESSERE.has(base) || IT_ESSERE.has(inf)) return this.conj("essere", "impf", i) + " " + this.flexionar_adj(p, "m", i >= 3);
        return this.conj("avere", "impf", i) + " " + p;
      }
      if (tempo === "imp" && has(tab, "imp")) return pre + tab6(tab.imp)[i >= 3 ? 1 : 0];
      if (has(tab, tempo) && tempo !== "fut") {
        var v = tab[tempo];
        return pre + (tempo === "ger" || tempo === "part" ? v : tab6(v)[i]);
      }
      if ((tempo === "fut" || tempo === "cond") && has(tab, "fut")) return pre + tab.fut + tab6(tempo === "fut" ? IT_FUT : IT_COND)[i];
      var rem = (has(IT_REMOTO, base) && IT_REMOTO[base]) || (has(IT_REMOTO, base + " ") && IT_REMOTO[base + " "]) || null;
      if (tempo === "part") {
        if (has(IT_PART, base)) return pre + IT_PART[base];
        if (rem) return pre + rem[1];
      }
      if (tempo === "perf" && rem && [0, 2, 5].indexOf(i) >= 0) return pre + rem[0] + ["i", "", "e", "", "", "ero"][i];
      if (base === "durre") return null;
      if (pre) { var rr = this._regular(base, tempo, i); return rr === null ? null : pre + rr; }
      return this._regular(inf, tempo, i);
    }
    _regular(inf, tempo, i) {
      var conj = inf.slice(-3);
      if (!has(IT_TERM, conj)) return null;
      var raiz = inf.slice(0, -3), tab = IT_TERM[conj], isc = conj === "ire" && IT_ISC.has(inf), r;
      if (tempo === "fut" || tempo === "cond") {
        r = raiz;
        if (conj === "are") {
          if (fimEm(r, ["c", "g"])) r += "h";
          else if (fimEm(r, ["ci", "gi"])) r = r.slice(0, -1);
        }
        return r + tab.fut + tab6(tempo === "fut" ? IT_FUT : IT_COND)[i];
      }
      if (tempo === "ger" || tempo === "part") return raiz + tab[tempo];
      if (tempo === "imp") {
        if (i >= 3) return raiz + tab6(tab.imp)[1];
        if (isc) return raiz + "isci";
        return raiz + tab6(tab.imp)[0];
      }
      var term = tab6(tab[tempo])[i];
      r = raiz;
      if (isc && (tempo === "pres" || tempo === "subj") && [0, 1, 2, 5].indexOf(i) >= 0) r = raiz + "isc";
      if (iniEm(term, ["i", "e"])) {
        if (fimEm(r, ["c", "g"]) && conj === "are") r += "h";
        else if (fimEm(r, ["ci", "gi"]) || (r.endsWith("i") && term.startsWith("i"))) r = r.slice(0, -1);
      }
      return r + term;
    }
    genero(nome) {
      var p = nome.toLowerCase();
      if (this._FEM.has(p)) return "f";
      if (this._MASC.has(p)) return "m";
      if (fimEm(p, ["zione", "sione", "tà", "tù", "trice", "tudine", "ie", "i"])) return "f";
      return p.endsWith("a") ? "f" : "m";
    }
    comum(nome) {
      return !this._MASC.has(nome.toLowerCase()) &&
        fimEm(nome.toLowerCase(), ["ista", "ita", "ota", "ata", "eta", "arca", "cida", "ense", "ante", "ente"]);
    }
    so_plural(nome) { return ["tenebre", "nozze", "viscere", "esequie", "ferie", "primizie"].indexOf(nome.toLowerCase()) >= 0; }
    plural_palavra(w, genero) {
      var low = w.toLowerCase();
      var irreg = { "mio": "miei", "tuo": "tuoi", "suo": "suoi", "uomo": "uomini", "dio": "dei", "bue": "buoi",
        "mano": "mani", "uovo": "uova", "re": "re", "ala": "ali", "arma": "armi", "tempio": "templi", "amico": "amici",
        "nemico": "nemici", "greco": "greci", "porco": "porci", "medico": "medici", "mago": "magi", "dito": "dita",
        "labbro": "labbra", "osso": "ossa", "braccio": "braccia", "ginocchio": "ginocchia" };
      if (has(irreg, low)) return w[0] + irreg[low].slice(1);
      if (!w || !ehLetra(ultimo(w)) || "àèéìòù".indexOf(ultimo(low)) >= 0 || "aeio".indexOf(ultimo(low)) < 0) return w;
      if (low.endsWith("io") && !low.endsWith("ìo")) return w.slice(0, -1);
      if (low.endsWith("co")) return w.slice(0, -1) + (low.endsWith("ico") && low.length > 5 ? "i" : "hi");
      if (low.endsWith("go")) return w.slice(0, -1) + "hi";
      if (fimEm(low, ["ca", "ga"])) {
        if (genero === "m" || this._MASC.has(low)) return w.slice(0, -1) + "hi";
        return w.slice(0, -1) + "he";
      }
      if (fimEm(low, ["cia", "gia"])) return "aeiou".indexOf(low.slice(-4, -3)) < 0 ? w.slice(0, -2) + "e" : w.slice(0, -1) + "e";
      if (low.endsWith("a")) return w.slice(0, -1) + (genero === "m" || this._MASC.has(low) || fimEm(low, ["ista", "eta", "ma"]) ? "i" : "e");
      return w.slice(0, -1) + "i";
    }
    plural(frase) { return this._flex_frase(frase, null, true, false); }
    fem_adj(w) {
      var low = w.toLowerCase();
      if (low.endsWith("o")) return w.slice(0, -1) + "a";
      if (low.endsWith("tore")) return w.slice(0, -4) + "trice";
      return w;
    }
    _flex_frase(frase, genero, plural, adjetivo) {
      var palavras = frase.split(" ");
      for (var k = 0; k < palavras.length; k++) {
        var w = palavras[k];
        if ((k > 0 && IT_PREP.has(w.toLowerCase())) || !w || !ehLetra(w[0]) || w.indexOf("'") >= 0) break;
        if (["non", "molto", "più", "meno", "bene", "male", "così", "già", "assai"].indexOf(w.toLowerCase()) >= 0) continue;
        if (adjetivo && genero === "f") w = this.fem_adj(w);
        if (plural) {
          w = this.plural_palavra(w, adjetivo ? null : genero);
          if (adjetivo && genero === "f" && w.endsWith("i") && palavras[k].toLowerCase().endsWith("o")) w = w.slice(0, -1) + "e";
        }
        palavras[k] = w;
      }
      return palavras.join(" ");
    }
    flexionar_adj(frase, genero, plural) { return this._flex_frase(frase, genero, plural, true); }
  }
  Object.assign(LinguaIT.prototype, {
    codigo: "it", atonos_acus: new Set(["lo", "la", "li"]), SER: "essere", ESTAR: null, TENDO: "avendo",
    QUE_SUBJ: "che", QUE_REL: "che", negacoes: ["non"], artigos: ["il", "la", "i", "le"],
    artigo_inicial: /^(?:(il|lo|la|i|gli|le) |l')/, reflexivos: ["mi", "ti", "si", "ci", "vi", "si"], em_entrar: "in",
    adverbiais: { "τέλος": "infine", "ἀρχήν": "all'inizio" },
    fixas: { "ταῦτα": "queste cose", "τοῦτο": "questo", "ἐκεῖνα": "quelle cose", "ἐκεῖνο": "quello",
             "τάδε": "queste cose", "τόδε": "questo" },
    uns_outros: { uns: ["uno", "una", "alcuni", "alcune"], outros: ["l'altro", "l'altra", "altri", "altre"],
                  ele: ["egli", "ella", "essi", "esse"] },
    artigo_subst: { "il": "colui", "la": "colei", "i": "coloro", "le": "coloro", "lo": "colui", "gli": "coloro" },
    atonos: { "mi": "mi", "a me": "mi", "ti": "ti", "a te": "ti", "ci": "ci", "a noi": "ci", "vi": "vi",
              "a voi": "vi", "a lui": "gli", "a lei": "le", "lui": "lo", "lei": "la", "loro": "li" },
    _FEM: conjunto("mano nave città virtù gente mente arte fonte fronte parte sorte notte morte legge luce pace voce " +
      "volta carne chiave febbre neve torre serpe sete fame sorgente corrente madre moglie classe radice croce " +
      "pelle fede specie serie superficie immagine origine ragione nazione canzone lezione prigione visione " +
      "regione religione stagione passione opinione moltitudine solitudine gratitudine schiavitù gioventù salute tribù lode"),
    _MASC: conjunto("giorno problema poema sistema profeta pianeta cometa clima tema idioma dramma programma " +
      "diadema dilemma emblema enigma schema fantasma prisma sintomo teorema assioma dogma stigma carisma " +
      "aroma scisma diploma patriarca monarca papa poeta atleta pirata tetrarca despota idiota ipocrita " +
      "cuore pane sole mare fiore re dio padre fratello")
  });
  (function () {
    var L = new LinguaIT(), s = new Set();
    ("buono cattivo grande piccolo nuovo vecchio tutto molto poco altro stesso proprio primo ultimo " +
     "santo unico certo tale ogni ambo vari mio tuo suo nostro vostro questo quello tanto quanto medesimo " +
     "qualche nessuno alcuno secondo terzo mero sommo pieno lungo breve antico povero bello").split(" ").forEach(function (a) {
      [a, L.plural_palavra(a), L.fem_adj(a), L.flexionar_adj(a, "f", true)].forEach(function (w) { s.add(w); });
    });
    LinguaIT.prototype.antepostos = s;
  })();

  // --- francês ----------------------------------------------------------------------
  var FR_IRREG = {
    "être": { pres: "suis es est sommes êtes sont", impf: "ét", ps: ["f", "u"], fut: "ser",
              subj: "sois sois soit soyons soyez soient", part: "été", ger: "étant", imp: "sois soyez" },
    "avoir": { pres: "ai as a avons avez ont", impf: "av", ps: ["e", "u"], fut: "aur",
               subj: "aie aies ait ayons ayez aient", part: "eu", ger: "ayant", imp: "aie ayez" },
    "aller": { pres: "vais vas va allons allez vont", fut: "ir", subj: "aille ailles aille allions alliez aillent", imp: "va allez" },
    "faire": { pres: "fais fais fait faisons faites font", impf: "fais", ps: ["f", "i"], fut: "fer",
               subj: "fasse fasses fasse fassions fassiez fassent", part: "fait", ger: "faisant", imp: "fais faites" },
    "dire": { pres: "dis dis dit disons dites disent", impf: "dis", ps: ["d", "i"], part: "dit", ger: "disant", imp: "dis dites" },
    "venir": { pres: "viens viens vient venons venez viennent", ps: ["v", "in"], fut: "viendr",
               subj: "vienne viennes vienne venions veniez viennent", part: "venu" },
    "tenir": { pres: "tiens tiens tient tenons tenez tiennent", ps: ["t", "in"], fut: "tiendr",
               subj: "tienne tiennes tienne tenions teniez tiennent", part: "tenu" },
    "pouvoir": { pres: "peux peux peut pouvons pouvez peuvent", ps: ["p", "u"], fut: "pourr",
                 subj: "puisse puisses puisse puissions puissiez puissent", part: "pu" },
    "vouloir": { pres: "veux veux veut voulons voulez veulent", ps: ["voul", "u"], fut: "voudr",
                 subj: "veuille veuilles veuille voulions vouliez veuillent", part: "voulu", imp: "veuille veuillez" },
    "savoir": { pres: "sais sais sait savons savez savent", ps: ["s", "u"], fut: "saur",
                subj: "sache saches sache sachions sachiez sachent", part: "su", ger: "sachant", imp: "sache sachez" },
    "devoir": { pres: "dois dois doit devons devez doivent", ps: ["d", "u"], fut: "devr",
                subj: "doive doives doive devions deviez doivent", part: "dû" },
    "voir": { pres: "vois vois voit voyons voyez voient", ps: ["v", "i"], fut: "verr",
              subj: "voie voies voie voyions voyiez voient", part: "vu" },
    "prendre": { pres: "prends prends prend prenons prenez prennent", ps: ["pr", "i"],
                 subj: "prenne prennes prenne prenions preniez prennent", part: "pris" },
    "mettre": { pres: "mets mets met mettons mettez mettent", ps: ["m", "i"], part: "mis" },
    "croire": { pres: "crois crois croit croyons croyez croient", ps: ["cr", "u"],
                subj: "croie croies croie croyions croyiez croient", part: "cru" },
    "boire": { pres: "bois bois boit buvons buvez boivent", ps: ["b", "u"],
               subj: "boive boives boive buvions buviez boivent", part: "bu" },
    "écrire": { pres: "écris écris écrit écrivons écrivez écrivent", ps: ["écriv", "i"], part: "écrit" },
    "lire": { pres: "lis lis lit lisons lisez lisent", ps: ["l", "u"], part: "lu" },
    "rire": { pres: "ris ris rit rions riez rient", ps: ["r", "i"], part: "ri" },
    "suivre": { pres: "suis suis suit suivons suivez suivent", ps: ["suiv", "i"], part: "suivi" },
    "vivre": { pres: "vis vis vit vivons vivez vivent", ps: ["véc", "u"], part: "vécu" },
    "connaître": { pres: "connais connais connaît connaissons connaissez connaissent", ps: ["conn", "u"], part: "connu" },
    "paraître": { pres: "parais parais paraît paraissons paraissez paraissent", ps: ["par", "u"], part: "paru" },
    "naître": { pres: "nais nais naît naissons naissez naissent", ps: ["naqu", "i"], part: "né" },
    "plaire": { pres: "plais plais plaît plaisons plaisez plaisent", ps: ["pl", "u"], part: "plu" },
    "taire": { pres: "tais tais tait taisons taisez taisent", ps: ["t", "u"], part: "tu" },
    "mourir": { pres: "meurs meurs meurt mourons mourez meurent", ps: ["mour", "u"], fut: "mourr",
                subj: "meure meures meure mourions mouriez meurent", part: "mort" },
    "courir": { pres: "cours cours court courons courez courent", ps: ["cour", "u"], fut: "courr", part: "couru" },
    "fuir": { pres: "fuis fuis fuit fuyons fuyez fuient", ps: ["fu", "i"],
              subj: "fuie fuies fuie fuyions fuyiez fuient", part: "fui" },
    "acquérir": { pres: "acquiers acquiers acquiert acquérons acquérez acquièrent", ps: ["acqu", "i"],
                  fut: "acquerr", subj: "acquière acquières acquière acquérions acquériez acquièrent", part: "acquis" },
    "recevoir": { pres: "reçois reçois reçoit recevons recevez reçoivent", ps: ["reç", "u"], fut: "recevr",
                  subj: "reçoive reçoives reçoive recevions receviez reçoivent", part: "reçu" },
    "valoir": { pres: "vaux vaux vaut valons valez valent", ps: ["val", "u"], fut: "vaudr",
                subj: "vaille vailles vaille valions valiez vaillent", part: "valu" },
    "falloir": { pres: "faut faut faut faut faut faut", ps: ["fall", "u"], fut: "faudr", part: "fallu" },
    "asseoir": { pres: "assieds assieds assied asseyons asseyez asseyent", ps: ["ass", "i"], fut: "assiér", part: "assis" },
    "vaincre": { pres: "vaincs vaincs vainc vainquons vainquez vainquent", ps: ["vainqu", "i"], part: "vaincu" },
    "conclure": { pres: "conclus conclus conclut concluons concluez concluent", ps: ["concl", "u"], part: "conclu" },
    "résoudre": { pres: "résous résous résout résolvons résolvez résolvent", ps: ["résol", "u"], part: "résolu" },
    "envoyer": { fut: "enverr" },
    "ouvrir": { part: "ouvert" }, "offrir": { part: "offert" }, "couvrir": { part: "couvert" },
    "souffrir": { part: "souffert" }, "cueillir": { fut: "cueiller" }
  };
  var FR_COMPOSTOS = [["venir", ["con", "de", "inter", "pré", "pro", "re", "sou", "sur", "ad", "par", "contre", "sur"]],
    ["tenir", ["ap", "con", "dé", "ob", "main", "re", "sou", "abs", "entre", "at"]],
    ["prendre", ["com", "ap", "re", "sur", "entre", "dé", "é"]],
    ["mettre", ["ad", "com", "dé", "o", "per", "pro", "re", "sou", "trans", "ad", "s'en"]],
    ["faire", ["dé", "re", "satis", "contre", "par", "sur"]], ["dire", ["contre", "inter", "pré", "re", "mé"]],
    ["voir", ["pré", "re", "entre", "pour"]], ["écrire", ["dé", "ins", "pres", "pros", "sous", "trans", "ré"]],
    ["suivre", ["pour", "pour"]], ["vivre", ["re", "sur"]], ["connaître", ["re", "mé"]],
    ["paraître", ["ap", "com", "dis", "re"]], ["courir", ["ac", "con", "dis", "par", "re", "se", "en"]],
    ["mourir", []], ["fuir", ["en", "s'en"]], ["recevoir", []], ["ouvrir", ["ré", "entr"]],
    ["couvrir", ["dé", "re", "re"]], ["offrir", []], ["croire", []], ["battre", ["com", "dé", "a", "re", "s'"]],
    ["rompre", ["cor", "inter"]], ["conclure", ["ex", "in"]]];
  var FR_DOBRA = conjunto("appeler rappeler épeler renouveler jeter rejeter projeter feuilleter étinceler ficeler niveler cacheter");
  var FR_TROIS_IR = conjunto("partir sortir dormir sentir servir mentir venir tenir courir mourir ouvrir offrir couvrir " +
    "souffrir découvrir recouvrir cueillir accueillir recueillir fuir acquérir conquérir requérir vêtir bouillir " +
    "faillir assaillir tressaillir consentir ressentir pressentir repartir ressortir endormir desservir mourir enfuir " +
    "devenir revenir convenir intervenir parvenir provenir prévenir souvenir subvenir survenir obtenir retenir " +
    "maintenir contenir détenir appartenir soutenir entretenir");
  var FR_ETRE = conjunto("aller venir arriver partir entrer sortir monter descendre naître mourir tomber rester retourner " +
    "devenir revenir parvenir intervenir passer");
  var FR_PREP = conjunto("de du des d' en dans à au aux pour par avec sans sur sous entre jusqu que et ou comme contre " +
    "depuis après avant devant vers chez");

  class LinguaFR extends LinguaRomanica {
    eh_infinitivo(w) { return has(FR_IRREG, w) || /^[a-zàâäçéèêëîïôöûüùœ]+(er|ir|re|oir)$/.test(w); }
    separar_reflexivo(w) { return [w, false]; }
    verbo(frase, tempo, pessoa, plural, voz, fem) {
      var m = /^(se |s')([\s\S]+)$/.exec(frase);
      if (m && voz !== "passiva" && voz !== "estado") {
        var resto = this.verbo(m[2], tempo, pessoa, plural, null, fem);
        if (!resto) return null;
        var i = indicePessoa(pessoa, plural);
        if (tempo === "mqp") {
          var p = this.conj(m[2].split(" ")[0], "part", 2);
          if (p) resto = juntar(this.conj("être", "impf", i) + " " + this.flexionar_adj(p, fem ? "f" : "m", !!plural),
                                m[2].split(" ").slice(1).join(" "));
        }
        if (tempo === "imp") {
          var k = resto.indexOf(" ");
          var partes = k >= 0 ? [resto.slice(0, k), resto.slice(k + 1)] : [resto];
          return partes[0] + "-" + ["toi", "toi", "toi", "nous", "vous", "vous"][i] + (partes.length > 1 ? " " + partes[1] : "");
        }
        return LinguaFR.eliso(this.reflexivos[i], resto);
      }
      return super.verbo(frase, tempo, pessoa, plural, voz, fem);
    }
    static eliso(pron, resto) {
      if (["me", "te", "se", "le", "la", "que"].indexOf(pron) >= 0 && /^[aeiouhâéèêîôûœ]/.test(resto))
        return (pron === "que" ? "qu" : pron[0]) + "'" + resto;
      return pron + " " + resto;
    }
    imperativo3(frase, plural, voz) {
      var s = this.verbo(frase, "subj", 3, plural, voz);
      return s ? LinguaFR.eliso("que", s) : null;
    }
    _base(inf) {
      if (has(FR_IRREG, inf)) return [FR_IRREG[inf], "", inf];
      for (var k = 0; k < FR_COMPOSTOS.length; k++) {
        var base = FR_COMPOSTOS[k][0], pres = FR_COMPOSTOS[k][1];
        if (inf.endsWith(base) && pres.indexOf(inf.slice(0, inf.length - base.length)) >= 0)
          return [has(FR_IRREG, base) ? FR_IRREG[base] : {}, inf.slice(0, inf.length - base.length), base];
      }
      return [{}, "", inf];
    }
    _grupo(inf) {
      if (inf.endsWith("er")) return 1;
      if (inf.endsWith("ir") && !inf.endsWith("oir") && !FR_TROIS_IR.has(inf) &&
          !fimEm(inf, ["venir", "tenir", "courir", "mourir", "ouvrir", "offrir", "couvrir", "partir", "sortir",
                       "dormir", "sentir", "servir", "mentir", "fuir", "quérir"])) return 2;
      return 3;
    }
    _presente(inf) {
      var g = this._grupo(inf), r;
      if (g === 1) {
        r = inf.slice(0, -2);
        var forte = r;
        var mE = /e([^aeiouyéèê])$/.exec(r), mÉ = /é([^aeiouyéèê]+)$/.exec(r);
        if (FR_DOBRA.has(inf)) forte = r + ultimo(r);
        else if ((mE && !fimEm(r, ["ev", "nn"])) || (mE && r.endsWith("ev"))) forte = r.slice(0, mE.index) + "è" + mE[1];
        else if (mÉ) forte = r.slice(0, mÉ.index) + "è" + mÉ[1];
        if (fimEm(r, ["oy", "uy"])) forte = r.slice(0, -1) + "i";
        var nous = !r.endsWith("c") ? r + (r.endsWith("g") ? "e" : "") : r.slice(0, -1) + "ç";
        return [forte + "e", forte + "es", forte + "e", nous + "ons", r + "ez", forte + "ent"];
      }
      if (g === 2) { r = inf.slice(0, -2); return [r + "is", r + "is", r + "it", r + "issons", r + "issez", r + "issent"]; }
      if (fimEm(inf, ["vrir", "frir", "llir"])) { r = inf.slice(0, -2); return [r + "e", r + "es", r + "e", r + "ons", r + "ez", r + "ent"]; }
      if (inf.endsWith("ir")) {
        r = inf.slice(0, -2); var curto = r.slice(0, -1);
        return [curto + "s", curto + "s", curto + "t", r + "ons", r + "ez", r + "ent"];
      }
      if (fimEm(inf, ["aindre", "eindre", "oindre"])) {
        r = inf.slice(0, -4); return [r + "s", r + "s", r + "t", r + "gnons", r + "gnez", r + "gnent"];
      }
      if (inf.endsWith("uire")) { r = inf.slice(0, -2); return [r + "s", r + "s", r + "t", r + "sons", r + "sez", r + "sent"]; }
      if (inf.endsWith("re")) {
        r = inf.slice(0, -2);
        var c = r.endsWith("tt") ? r.slice(0, -1) : r;
        var t3 = fimEm(c, ["d", "t"]) ? c : c + "t";
        return [c + "s", c + "s", t3, r + "ons", r + "ez", r + "ent"];
      }
      return null;
    }
    conj(inf, tempo, i) {
      if (!this.eh_infinitivo(inf)) return null;
      if (tempo === "inf") return inf;
      var b = this._base(inf), tab = b[0], pre = b[1], base = b[2], r, g, k;
      var pres = has(tab, "pres") ? tab6(tab.pres).map(function (x) { return pre + x; }) : this._presente(base);
      if (pres && pre && !has(tab, "pres")) pres = pres.map(function (x) { return pre + x; });
      if (pres === null) return null;
      var nous = pres[3].endsWith("ons") ? pres[3].slice(0, -3) : pres[3];
      if (tempo === "pres") return pres[i];
      if (tempo === "impf") { r = has(tab, "impf") ? pre + tab.impf : nous; return r + ["ais", "ais", "ait", "ions", "iez", "aient"][i]; }
      if (tempo === "part") {
        if (has(tab, "part")) return pre + tab.part;
        g = this._grupo(base);
        if (g === 1) return inf.slice(0, -2) + "é";
        if (g === 2 || fimEm(base, ["tir", "mir", "vir", "llir"])) return inf.slice(0, -2) + "i";
        if (fimEm(base, ["vrir", "frir"])) return inf.slice(0, -3) + "ert";
        if (fimEm(base, ["aindre", "eindre", "oindre"])) return inf.slice(0, -3) + "t";
        if (base.endsWith("uire")) return inf.slice(0, -2) + "t";
        return inf.slice(0, -2) + "u";
      }
      if (tempo === "ger") return has(tab, "ger") ? pre + tab.ger : nous + "ant";
      if (tempo === "fut" || tempo === "cond") {
        if (has(tab, "fut")) r = pre + tab.fut;
        else if (inf.endsWith("re")) r = inf.slice(0, -1);
        else if (this._grupo(inf) === 1 && pres[0].endsWith("e") && pres[0].slice(0, -1) !== inf.slice(0, -2)) r = pres[0] + "r";
        else r = inf;
        return r + (tempo === "fut" ? ["ai", "as", "a", "ons", "ez", "ont"] : ["ais", "ais", "ait", "ions", "iez", "aient"])[i];
      }
      if (tempo === "subj") {
        if (has(tab, "subj")) return !pre ? tab6(tab.subj)[i] : pre + tab6(tab.subj)[i];
        var r3 = pres[5].endsWith("ent") ? pres[5].slice(0, -3) : pres[5];
        if (i === 3 || i === 4) return nous + ["ions", "iez"][i - 3];
        return r3 + ["e", "es", "e", "", "", "ent"][i];
      }
      if (tempo === "imp") {
        if (has(tab, "imp")) return pre + tab6(tab.imp)[i >= 3 ? 1 : 0];
        if (i >= 3) return pres[4];
        var f = pres[1];
        if (f.endsWith("es")) return f.slice(0, -1);
        return f;
      }
      if (tempo === "perf" || tempo === "aor") {
        var tipo;
        if (has(tab, "ps")) { r = pre + tab.ps[0]; tipo = tab.ps[1]; }
        else {
          g = this._grupo(base);
          if (g === 1) { r = inf.slice(0, -2); tipo = "a"; }
          else if (g === 2 || base.endsWith("ir")) { r = inf.slice(0, -2); tipo = "i"; }
          else if (base.endsWith("uire")) { r = inf.slice(0, -2) + "s"; tipo = "i"; }
          else if (fimEm(base, ["aindre", "eindre", "oindre"])) { r = inf.slice(0, -4) + "gn"; tipo = "i"; }
          else if (base.endsWith("re")) { r = inf.slice(0, -2); tipo = "i"; }
          else { r = inf.slice(0, -3); tipo = "u"; }
        }
        var fins = { a: ["ai", "as", "a", "âmes", "âtes", "èrent"], i: ["is", "is", "it", "îmes", "îtes", "irent"],
                     u: ["us", "us", "ut", "ûmes", "ûtes", "urent"], "in": ["ins", "ins", "int", "înmes", "întes", "inrent"] }[tipo];
        var fi = fins[i];
        if (tipo === "a") {
          if (r.endsWith("g") && "aâ".indexOf(fi[0]) >= 0) r += "e";
          else if (r.endsWith("c") && "aâ".indexOf(fi[0]) >= 0) r = r.slice(0, -1) + "ç";
        }
        return r + fi;
      }
      if (tempo === "mqp") {
        var p = this.conj(inf, "part", 2);
        if (!p) return null;
        if (FR_ETRE.has(base) || FR_ETRE.has(inf)) return this.conj("être", "impf", i) + " " + this.flexionar_adj(p, "m", i >= 3);
        return this.conj("avoir", "impf", i) + " " + p;
      }
      return null;
    }
    genero(nome) {
      var p = nome.toLowerCase();
      if (this._FEM.has(p)) return "f";
      if (this._MASC.has(p)) return "m";
      if (fimEm(p, ["tion", "sion", "té", "ance", "ence", "ure", "ade", "ée", "ette", "esse", "ie", "ise",
                    "elle", "ière", "ude", "ine", "euse", "rice", "eille", "aille", "ouille", "aison"])) return "f";
      if (fimEm(p, ["ment", "age", "isme", "eau", "oir", "ier", "on", "et", "at", "in", "ail", "eil"])) return "m";
      return p.endsWith("e") ? "f" : "m";
    }
    comum(nome) {
      var p = nome.toLowerCase();
      return !this._MASC.has(p) && fimEm(p, ["iste", "ite", "ote", "ate", "ète", "arque", "cide", "ien", "ois", "ais", "ant", "ent"]);
    }
    so_plural(nome) { return ["ténèbres", "noces", "entrailles", "funérailles", "prémices", "mœurs"].indexOf(nome.toLowerCase()) >= 0; }
    plural_palavra(w) {
      var low = w.toLowerCase();
      var irreg = { "mon": "mes", "ma": "mes", "ton": "tes", "ta": "tes", "son": "ses", "sa": "ses", "notre": "nos",
        "votre": "vos", "œil": "yeux", "ciel": "cieux", "travail": "travaux", "bijou": "bijoux", "genou": "genoux",
        "caillou": "cailloux", "chou": "choux", "pou": "poux", "hibou": "hiboux", "bal": "bals",
        "festival": "festivals", "aïeul": "aïeux", "bleu": "bleus", "pneu": "pneus" };
      if (has(irreg, low)) return w === low ? irreg[low] : capitalizar(irreg[low]);
      if (!w || !ehLetra(ultimo(w)) || fimEm(low, ["s", "x", "z"])) return w;
      if (fimEm(low, ["eau", "au", "eu"])) return w + "x";
      if (low.endsWith("al")) return w.slice(0, -2) + "aux";
      return w + "s";
    }
    plural(frase) { return this._flex_frase(frase, null, true, false); }
    fem_adj(w) {
      var low = w.toLowerCase();
      var esp = { "mon": "ma", "ton": "ta", "son": "sa", "bon": "bonne", "beau": "belle", "nouveau": "nouvelle",
        "vieux": "vieille", "blanc": "blanche", "doux": "douce", "faux": "fausse", "long": "longue", "frais": "fraîche",
        "sec": "sèche", "grec": "grecque", "public": "publique", "gentil": "gentille", "fou": "folle", "mou": "molle",
        "favori": "favorite", "malin": "maligne", "bénin": "bénigne", "roux": "rousse", "gros": "grosse",
        "bas": "basse", "gras": "grasse", "las": "lasse", "épais": "épaisse", "tiers": "tierce" };
      if (has(esp, low)) return esp[low];
      if (low.endsWith("e")) return w;
      var pares = [["eux", "euse"], ["eur", "euse"], ["teur", "trice"], ["if", "ive"], ["er", "ère"],
                   ["el", "elle"], ["eil", "eille"], ["en", "enne"], ["on", "onne"], ["et", "ette"], ["ul", "ulle"]];
      for (var k = 0; k < pares.length; k++) {
        var a = pares[k][0], b = pares[k][1];
        if (low.endsWith(a)) {
          if (a === "eur" && fimEm(low, ["érieur", "eur"]) && ["meilleur", "supérieur", "inférieur", "extérieur",
              "intérieur", "majeur", "mineur", "antérieur", "postérieur"].indexOf(low) >= 0) return w + "e";
          if (a === "eur" && low.endsWith("teur")) continue;
          return w.slice(0, w.length - a.length) + b;
        }
      }
      return w + "e";
    }
    _flex_frase(frase, genero, plural, adjetivo) {
      var palavras = frase.split(" ");
      for (var k = 0; k < palavras.length; k++) {
        var w = palavras[k];
        if ((k > 0 && FR_PREP.has(w.toLowerCase())) || !w || !ehLetra(w[0]) || w.indexOf("'") >= 0) break;
        if (["ne", "pas", "très", "plus", "moins", "bien", "mal", "si", "déjà", "non"].indexOf(w.toLowerCase()) >= 0) continue;
        if (adjetivo && genero === "f") w = this.fem_adj(w);
        if (plural) w = this.plural_palavra(w);
        palavras[k] = w;
      }
      return palavras.join(" ");
    }
    flexionar_adj(frase, genero, plural) { return this._flex_frase(frase, genero, plural, true); }
  }
  Object.assign(LinguaFR.prototype, {
    codigo: "fr", atonos_acus: new Set(["le", "la", "les"]), art_com_possessivo: false, SER: "être", ESTAR: null,
    TENDO: "ayant", QUE_SUBJ: "que", QUE_REL: "qui", negacoes: ["ne", "n'", "pas"], artigos: ["le", "la", "les", "les"],
    artigo_inicial: /^(?:(le|la|les) |l')/, reflexivos: ["me", "te", "se", "nous", "vous", "se"], em_entrar: "dans",
    adverbiais: { "τέλος": "enfin", "ἀρχήν": "au début" },
    fixas: { "ταῦτα": "ces choses", "τοῦτο": "cela", "ἐκεῖνα": "ces choses-là", "ἐκεῖνο": "cela",
             "τάδε": "ces choses", "τόδε": "ceci" },
    uns_outros: { uns: ["l'un", "l'une", "les uns", "les unes"], outros: ["l'autre", "l'autre", "les autres", "les autres"],
                  ele: ["il", "elle", "ils", "elles"] },
    artigo_subst: { "le": "celui", "la": "celle", "les": "ceux" },
    atonos: { "me": "me", "moi": "me", "à moi": "me", "te": "te", "toi": "te", "à toi": "te", "nous": "nous",
              "à nous": "nous", "vous": "vous", "à vous": "vous", "à lui": "lui", "à elle": "lui",
              "à eux": "leur", "à elles": "leur", "lui": "le", "elle": "la", "eux": "les", "elles": "les" },
    _FEM: conjunto("main fin mer loi foi nuit mort paix voix fois chair clef clé faim soif dent forêt part " +
      "gent mère sœur femme fille nation raison prison vision région religion saison passion opinion lumière " +
      "terre vie mort cité ville âme parole voix croix image cour tour fleur peur sueur couleur douleur chaleur " +
      "valeur odeur erreur humeur largeur hauteur longueur profondeur nef mer source"),
    _MASC: conjunto("musée lycée trophée athée pygmée scarabée problème poème système prophète planète comète " +
      "climat thème drame programme dilemme emblème schéma fantôme prisme symptôme théorème axiome dogme " +
      "stigmate patriarche monarque pape poète athlète pirate tétrarque despote idiot hypocrite cœur pain " +
      "soleil père frère homme peuple temple monde siècle verbe nombre ange signe sacrifice silence génie " +
      "rivage navire marin soldat roi dieu")
  });
  (function () {
    var L = new LinguaFR(), s = new Set();
    ("bon mauvais grand petit nouveau vieux tout beau autre même premier dernier saint seul certain tel " +
     "chaque ambo plusieurs mon ton son notre votre ce cet tant quelque aucun second troisième pur long " +
     "bref ancien pauvre jeune gros haut").split(" ").forEach(function (a) {
      [a, L.plural_palavra(a), L.fem_adj(a), L.plural_palavra(L.fem_adj(a))].forEach(function (w) { s.add(w); });
    });
    LinguaFR.prototype.antepostos = s;
  })();

  // --- inglês -----------------------------------------------------------------------
  var EN_IRREG = {};
  ("arise arose arisen|awake awoke awoken|be was been|bear bore borne|beat beat beaten|become became become|" +
   "begin began begun|bend bent bent|bind bound bound|bite bit bitten|bleed bled bled|blow blew blown|break broke broken|" +
   "breed bred bred|bring brought brought|build built built|burn burnt burnt|burst burst burst|buy bought bought|" +
   "cast cast cast|catch caught caught|choose chose chosen|cling clung clung|come came come|cost cost cost|" +
   "creep crept crept|cut cut cut|deal dealt dealt|dig dug dug|do did done|draw drew drawn|dream dreamt dreamt|" +
   "drink drank drunk|drive drove driven|dwell dwelt dwelt|eat ate eaten|fall fell fallen|feed fed fed|feel felt felt|" +
   "fight fought fought|find found found|flee fled fled|fling flung flung|fly flew flown|forbid forbade forbidden|" +
   "forget forgot forgotten|forgive forgave forgiven|forsake forsook forsaken|freeze froze frozen|get got got|" +
   "give gave given|go went gone|grind ground ground|grow grew grown|hang hung hung|have had had|hear heard heard|" +
   "hide hid hidden|hit hit hit|hold held held|hurt hurt hurt|keep kept kept|kneel knelt knelt|know knew known|" +
   "lay laid laid|lead led led|lean leant leant|leap leapt leapt|learn learnt learnt|leave left left|lend lent lent|" +
   "let let let|lie lay lain|light lit lit|lose lost lost|make made made|mean meant meant|meet met met|pay paid paid|" +
   "put put put|quit quit quit|read read read|rend rent rent|rid rid rid|ride rode ridden|ring rang rung|rise rose risen|" +
   "run ran run|say said said|see saw seen|seek sought sought|sell sold sold|send sent sent|set set set|sew sewed sewn|" +
   "shake shook shaken|shed shed shed|shine shone shone|shoot shot shot|show showed shown|shrink shrank shrunk|" +
   "shut shut shut|sing sang sung|sink sank sunk|sit sat sat|slay slew slain|sleep slept slept|slide slid slid|" +
   "sling slung slung|smite smote smitten|sow sowed sown|speak spoke spoken|speed sped sped|spend spent spent|" +
   "spill spilt spilt|spin spun spun|spit spat spat|split split split|spread spread spread|spring sprang sprung|" +
   "stand stood stood|steal stole stolen|stick stuck stuck|sting stung stung|stink stank stunk|stride strode stridden|" +
   "strike struck struck|string strung strung|strive strove striven|swear swore sworn|sweep swept swept|" +
   "swell swelled swollen|swim swam swum|swing swung swung|take took taken|teach taught taught|tear tore torn|" +
   "tell told told|think thought thought|throw threw thrown|thrust thrust thrust|tread trod trodden|" +
   "understand understood understood|wake woke woken|wear wore worn|weave wove woven|weep wept wept|win won won|" +
   "wind wound wound|withdraw withdrew withdrawn|wring wrung wrung|write wrote written|overcome overcame overcome|" +
   "undergo underwent undergone|undertake undertook undertaken|withstand withstood withstood|foretell foretold foretold|" +
   "foresee foresaw foreseen|mislead misled misled|outrun outran outrun|overtake overtook overtaken|" +
   "overthrow overthrew overthrown|uphold upheld upheld|behold beheld beheld|beget begot begotten|bid bade bidden|" +
   "cleave cleft cleft|abide abode abode|befall befell befallen|beseech besought besought|forgo forwent forgone|" +
   "partake partook partaken|seethe seethed seethed|smell smelt smelt|spoil spoilt spoilt|wet wet wet|lend lent lent|" +
   "upset upset upset|bet bet bet|broadcast broadcast broadcast|forecast forecast forecast|shear sheared shorn|" +
   "stave stove stove|hew hewed hewn|mow mowed mown|prove proved proven|swell swelled swollen").split("|").forEach(function (l) {
    var p = l.split(" "); EN_IRREG[p[0]] = [p[1], p[2]];
  });
  var EN_DOBRA = conjunto("begin forget admit commit permit prefer refer occur regret submit transfer upset control " +
    "compel expel propel repel rebel excel patrol");
  var EN_PREP = conjunto("of in to for with on at by from into upon about against among through over under");
  function enDobra(b) {
    if (EN_DOBRA.has(b)) return true;
    return /^[^aeiou]*[aeiou][bdgklmnprt]$/.test(b) && !fimEm(b, ["w", "x", "y"]);
  }
  class LinguaEN extends Lingua {
    dividir(frase) {
      var f = frase.startsWith("to ") ? frase.slice(3) : frase;
      var palavras = f.split(" ");
      if (!palavras.length || !/^[a-z]+$/.test(palavras[0] || "-")) return null;
      return ["", palavras[0], palavras.slice(1).join(" ")];
    }
    static passado(b) {
      if (has(EN_IRREG, b)) return EN_IRREG[b][0];
      if (b.endsWith("e")) return b + "d";
      if (/[^aeiou]y$/.test(b)) return b.slice(0, -1) + "ied";
      if (enDobra(b)) return b + ultimo(b) + "ed";
      return b + "ed";
    }
    static participio(b) { return has(EN_IRREG, b) ? EN_IRREG[b][1] : LinguaEN.passado(b); }
    static ing(b) {
      if (b === "be") return "being";
      if (b.endsWith("ie")) return b.slice(0, -2) + "ying";
      if (b.endsWith("e") && !fimEm(b, ["ee", "ye", "oe"]) && b.length > 2) return b.slice(0, -1) + "ing";
      if (enDobra(b)) return b + ultimo(b) + "ing";
      return b + "ing";
    }
    static terceira(b) {
      var esp = { "be": "is", "have": "has", "do": "does", "go": "goes" };
      if (has(esp, b)) return esp[b];
      if (fimEm(b, ["s", "x", "z", "ch", "sh", "o"])) return b + "es";
      if (/[^aeiou]y$/.test(b)) return b.slice(0, -1) + "ies";
      return b + "s";
    }
    _forma(b, tempo, i, voz) {
      var sgSer = ["am", "are", "is", "are", "are", "are"], foi = ["was", "were", "was", "were", "were", "were"];
      var tab;
      if (voz === "passiva" || voz === "estado") {
        var pp = LinguaEN.participio(b);
        if (voz === "estado") return (tempo === "mqp" ? foi[i] : sgSer[i]) + " " + pp;
        tab = { pres: sgSer[i], impf: foi[i], aor: foi[i], perf: foi[i], mqp: "had been", fut: "will be",
                subj: "may be", fsubj: sgSer[i], cond: "would be", imp: "be", inf: "to be", ger: "being" };
        return (has(tab, tempo) ? tab[tempo] : sgSer[i]) + " " + pp;
      }
      if (b === "be") {
        tab = { pres: sgSer[i], impf: foi[i], aor: foi[i], perf: foi[i], mqp: "had been", fut: "will be",
                subj: "may be", fsubj: sgSer[i], cond: "would be", imp: "be", inf: "to be", ger: "being", part: "been" };
        return has(tab, tempo) ? tab[tempo] : null;
      }
      if (tempo === "pres" || tempo === "fsubj") return i === 2 ? LinguaEN.terceira(b) : b;
      if (tempo === "impf") return b === "have" ? "had" : foi[i] + " " + LinguaEN.ing(b);
      if (tempo === "aor" || tempo === "perf") return LinguaEN.passado(b);
      if (tempo === "mqp") return "had " + LinguaEN.participio(b);
      if (tempo === "fut") return "will " + b;
      if (tempo === "subj") return "may " + b;
      if (tempo === "cond") return "would " + b;
      if (tempo === "imp") return b;
      if (tempo === "inf") return "to " + b;
      if (tempo === "ger") return LinguaEN.ing(b);
      if (tempo === "part") return LinguaEN.participio(b);
      return null;
    }
    verbo(frase, tempo, pessoa, plural, voz) {
      if (frase.startsWith("I ") && frase.length > 2)  // Dodson: "I journey together with"
        frase = frase.startsWith("I am ") ? "to be " + frase.slice(5) : "to " + frase.slice(2);
      if (!frase.startsWith("to ")) return null;
      var partes = this.dividir(frase);
      if (!partes) return null;
      var f = this._forma(partes[1], tempo, indicePessoa(pessoa, plural), voz || null);
      return f ? juntar(f, partes[2]) : null;
    }
    gerundio(frase, voz) { return this.verbo(frase, "ger", 3, false, voz); }
    tendo(frase) { var p = this.verbo(frase, "part", 3, false); return p ? "having " + p : null; }
    part_passivo(frase) { return this.verbo(frase, "part", 3, false); }
    imperativo3(frase, plural, voz) {
      var s = this.verbo(frase, "imp", 2, plural, voz);
      return s ? (plural ? "let them " : "let it ") + s : null;
    }
    substantivado(frase, tempo, plural, fem, voz) {
      var m = { aor: "aor", perf: "perf", impf: "impf", fut: "fut", mqp: "mqp" };
      var s = this.verbo(frase, has(m, tempo) ? m[tempo] : "pres", 3, plural, voz === "passiva" ? "passiva" : null);
      return s ? (plural ? "ones who " : "one who ") + s : null;
    }
    plural_palavra(w) {
      var low = w.toLowerCase();
      if (has(this._IRREG_PL, low)) { var pl = this._IRREG_PL[low]; return w === low ? pl : capitalizar(pl); }
      if (!w || !ehLetra(ultimo(w)) || low.endsWith("ness")) return w;
      if (fimEm(low, ["s", "x", "z", "ch", "sh"])) return w + "es";
      if (/[^aeiou]y$/.test(low)) return w.slice(0, -1) + "ies";
      return w + "s";
    }
    plural(frase) {
      var palavras = frase.split(" "), fim = palavras.length;
      for (var k = 0; k < palavras.length; k++) if (k > 0 && EN_PREP.has(palavras[k].toLowerCase())) { fim = k; break; }
      if (fim === 0 || ["a", "an", "the", "to"].indexOf(palavras[0].toLowerCase()) >= 0) return frase;
      palavras[fim - 1] = this.plural_palavra(palavras[fim - 1]);
      return palavras.join(" ");
    }
  }
  Object.assign(LinguaEN.prototype, {
    codigo: "en", negacoes: ["not"], artigos: ["the", "the", "the", "the"], artigo_inicial: /^(the|a|an) /,
    art_com_possessivo: false, em_entrar: "into", adverbiais: { "τέλος": "finally", "ἀρχήν": "at first" },
    fixas: { "ταῦτα": "these things", "τοῦτο": "this", "ἐκεῖνα": "those things", "ἐκεῖνο": "that",
             "τάδε": "these things", "τόδε": "this" },
    uns_outros: { uns: ["one", "one", "some", "some"], outros: ["the other", "the other", "others", "others"],
                  ele: ["he", "she", "they", "they"] },
    _IRREG_PL: { "man": "men", "woman": "women", "child": "children", "foot": "feet", "tooth": "teeth",
      "mouse": "mice", "goose": "geese", "ox": "oxen", "person": "people", "sheep": "sheep",
      "fish": "fish", "deer": "deer", "swine": "swine", "louse": "lice", "die": "dice",
      "brother": "brothers", "life": "lives", "wife": "wives", "knife": "knives", "leaf": "leaves",
      "wolf": "wolves", "half": "halves", "self": "selves", "thief": "thieves", "loaf": "loaves",
      "calf": "calves", "shelf": "shelves", "sheaf": "sheaves", "staff": "staves", "hero": "heroes",
      "potato": "potatoes", "tomato": "tomatoes", "echo": "echoes" }
  });


  // --- alemão -----------------------------------------------------------------------
  var DE_FORTES = PYM._DE_FORTES, DE_PRES3 = PYM._DE_PRES3, DE_SEIN_PRES = PYM._DE_SEIN_PRES,
      DE_SEP = PYM._DE_SEP, DE_INSEP = PYM._DE_INSEP, DE_SEIN_AUX = PYM._DE_SEIN_AUX;
  function deInicioOk(w) {
    if ("aeiouäöü".indexOf(w[0]) >= 0) return true;
    return /^(sch[lmnrw]?|pf[lr]?|spr|str|[bdfgkpt][lr]|kn|qu|sp|st|zw|tr|[bcdfghjklmnpqrstvwxyzß][aeiouäöüy])/.test(w);
  }
  var DE_E = /([td]|[^aeiouälmnrh][mn])$/;
  function ehMaiuscula(c) { return !!c && /\p{Lu}/u.test(c); }
  class LinguaDE extends Lingua {
    static separar(inf) {
      for (var k = 0; k < DE_SEP.length; k++) {
        var p = DE_SEP[k];
        if (inf.startsWith(p) && inf.length > p.length + 3 && inf.slice(p.length) !== "en") {
          var resto = inf.slice(p.length);
          if (/^[a-zäöüß]+(en|ern|eln|n)$/.test(resto) && deInicioOk(resto) &&
              (has(DE_FORTES, resto) || !iniEm(resto, DE_INSEP) || resto.length > 5)) return [p, resto];
        }
      }
      return ["", inf];
    }
    static _forte(b) {
      if (has(DE_FORTES, b)) return [DE_FORTES[b], ""];
      for (var k = 1; k < b.length - 3; k++)
        if (has(DE_FORTES, b.slice(k)) && DE_INSEP.indexOf(b.slice(0, k)) >= 0) return [DE_FORTES[b.slice(k)], b.slice(0, k)];
      return [null, ""];
    }
    eh_infinitivo(w) { return /^[a-zäöüß]+(en|ern|eln)$/.test(w) || w === "sein" || w === "tun"; }
    _raiz(b) {
      if (b === "sein" || b === "tun") return b === "tun" ? b.slice(0, -1) : "sei";
      return b.endsWith("en") ? b.slice(0, -2) : b.slice(0, -1);
    }
    _pres(b, i) {
      if (b === "sein") return DE_SEIN_PRES[i];
      if (b === "haben") return ["habe", "hast", "hat", "haben", "habt", "haben"][i];
      if (b === "werden") return ["werde", "wirst", "wird", "werden", "werdet", "werden"][i];
      if (b === "wissen") return ["weiß", "weißt", "weiß", "wissen", "wisst", "wissen"][i];
      if (["können", "dürfen", "mögen", "müssen", "sollen", "wollen"].indexOf(b) >= 0 && (i === 0 || i === 2)) return DE_PRES3[b];
      var r = this._raiz(b);
      if (b === "tun") return ["tue", "tust", "tut", "tun", "tut", "tun"][i];
      var e = DE_E.test(r) ? "e" : "";
      if (i === 2 && has(DE_PRES3, b)) return DE_PRES3[b];
      if (i === 1 && has(DE_PRES3, b)) {
        var t3 = DE_PRES3[b];
        return t3.endsWith("t") && !t3.endsWith("st") ? t3.slice(0, -1) + "st" : t3 + "t";
      }
      var fins = ["e", e + "st", e + "t", "en", e + "t", "en"];
      if (fimEm(b, ["ern", "eln"])) { fins = ["e", "st", "t", "n", "t", "n"]; r = b.slice(0, -1); }
      if (fimEm(r, ["s", "ß", "z", "x"]) && i === 1) return r + "t";
      return r + fins[i];
    }
    _praet(b, i) {
      var f = LinguaDE._forte(b), forte = f[0], pre = f[1];
      if (forte) {
        var p = forte[0];
        if (p.endsWith("e")) return pre + p + ["", "st", "", "n", "t", "n"][i];
        var fins = ["", "st", "", "en", "t", "en"];
        if (fimEm(p, ["s", "ß"]) && i === 1) return pre + p + "est";
        if (fimEm(p, ["d", "t"]) && i === 4) return pre + p + "et";
        return pre + p + fins[i];
      }
      var r = this._raiz(b);
      if (fimEm(b, ["ern", "eln"])) r = b.slice(0, -1);
      var e = DE_E.test(r) ? "e" : "";
      return r + e + ["te", "test", "te", "ten", "tet", "ten"][i];
    }
    _part2(b) {
      var f = LinguaDE._forte(b), forte = f[0], pre = f[1];
      if (forte) {
        var pp = forte[1];
        if (pre) return pre + (pp.startsWith("ge") ? pp.slice(2) : pp);
        return pp;
      }
      var r = this._raiz(b);
      if (fimEm(b, ["ern", "eln"])) r = b.slice(0, -1);
      var e = DE_E.test(r) ? "e" : "";
      if (b.endsWith("ieren") || iniEm(b, DE_INSEP)) return r + e + "t";
      return "ge" + r + e + "t";
    }
    _forma(inf, tempo, i, voz) {
      var s = LinguaDE.separar(inf), sep = s[0], b = s[1], self = this;
      function finito(f) { return f + (sep ? " " + sep : ""); }
      function part2() { return sep + self._part2(b); }
      if (voz === "passiva" || voz === "estado") {
        var pp = part2();
        if (voz === "estado") return (tempo === "mqp" ? this._praet("sein", i) : DE_SEIN_PRES[i]) + " " + pp;
        var aux = null;
        if (tempo === "pres" || tempo === "fsubj" || tempo === "fut") aux = this._pres("werden", i);
        else if (tempo === "impf" || tempo === "aor" || tempo === "perf") aux = this._praet("werden", i);
        else if (tempo === "mqp") aux = this._praet("sein", i) + " " + pp + " worden";
        else if (tempo === "subj") aux = "möge";
        else if (tempo === "cond") aux = "würde";
        else if (tempo === "imp") aux = "werde";
        else if (tempo === "inf") aux = "werden";
        else if (tempo === "ger") aux = "werdend";
        if (tempo === "mqp") return aux;
        if (tempo === "fut" || tempo === "subj" || tempo === "cond") return aux + " " + pp + " werden";
        return aux ? aux + " " + pp : null;
      }
      if (tempo === "pres" || tempo === "fsubj") return finito(this._pres(b, i));
      if (tempo === "impf" || tempo === "aor" || tempo === "perf") return finito(this._praet(b, i));
      if (tempo === "mqp") {
        var x = DE_SEIN_AUX.has(b) || DE_SEIN_AUX.has(inf) ? "sein" : "haben";
        return this._praet(x, i) + " " + part2();
      }
      if (tempo === "fut") return this._pres("werden", i) + " " + inf;
      if (tempo === "subj") return ["möge", "mögest", "möge", "mögen", "möget", "mögen"][i] + " " + inf;
      if (tempo === "cond") return ["würde", "würdest", "würde", "würden", "würdet", "würden"][i] + " " + inf;
      if (tempo === "imp") {
        if (b === "sein") return finito(i >= 3 ? "seid" : "sei");
        if (i >= 3) return finito(this._pres(b, 4));
        var t3 = has(DE_PRES3, b) ? DE_PRES3[b] : "", r = this._raiz(b);
        if (t3 && t3.indexOf("i") >= 0 && ["sein", "werden", "wissen"].indexOf(b) < 0) return finito(t3.slice(0, -1));
        if (b.endsWith("eln")) return finito(b.slice(0, -3) + "le");
        if (b.endsWith("ern")) return finito(b.slice(0, -1) + "e");
        return finito(r + "e");
      }
      if (tempo === "inf") return inf;
      if (tempo === "ger") return (inf !== "tun" ? inf : "tuen") + "d";
      if (tempo === "part") return part2();
      return null;
    }
    verbo(frase, tempo, pessoa, plural, voz) {
      var partes = this.dividir(frase);
      if (!partes) return null;
      var w = partes[1];
      if (!this.eh_infinitivo(w) || ehMaiuscula(w[0])) return null;
      var f = this._forma(w, tempo, indicePessoa(pessoa, plural), voz || null);
      return f ? juntar(partes[0], f) : null;
    }
    gerundio(frase) { return this.verbo(frase, "ger", 3, false); }
    tendo(frase) { var p = this.verbo(frase, "part", 3, false); return p ? p + " habend" : null; }
    part_passivo(frase) { return this.verbo(frase, "part", 3, false); }
    imperativo3(frase, plural, voz) {
      var s = voz !== "passiva" ? this.verbo(frase, "inf", 3, plural, voz) : null;
      if (!s) return null;
      return (plural ? "sie sollen " : "es soll ") + s;
    }
    substantivado(frase, tempo, plural, fem, voz) {
      var m = { aor: "aor", perf: "perf", impf: "impf", fut: "fut", mqp: "mqp" };
      var s = this.verbo(frase, has(m, tempo) ? m[tempo] : "pres", 3, plural, voz === "passiva" ? "passiva" : null);
      if (!s) return null;
      var rel = plural ? "die" : (fem ? "die" : "der");
      var partes = s.split(" ");
      if (partes.length > 1 && DE_SEP.indexOf(partes[partes.length - 1]) >= 0)
        s = partes.slice(0, -2).concat([partes[partes.length - 1] + partes[partes.length - 2]]).join(" ");
      return rel + " " + s;
    }
    plural(frase) { return frase; }  // sem o gênero, o plural alemão não tem regra
    plural_nome(frase, genero) {
      var ws = frase.split(" "), w = ws[ws.length - 1], pl;
      if (!ehMaiusculaInicial(w)) return frase;
      if (has(PYM._DE_PLURAIS, w)) pl = PYM._DE_PLURAIS[w];
      else if (fimEm(w, ["ung", "heit", "keit", "schaft", "ion", "tät", "ei", "ik"])) pl = w + "en";
      else if (w.endsWith("in") && genero === "f") pl = w + "nen";
      else if (w.endsWith("nis")) pl = w + "se";
      else if (w.endsWith("e")) pl = w + "n";
      else if (genero === "f") pl = w + (fimEm(w, ["el", "er"]) ? "n" : "en");
      else if (genero === "m" || genero === "n") pl = fimEm(w, ["er", "el", "en", "chen", "lein"]) ? w : w + "e";
      else return frase;
      return ws.slice(0, -1).concat([pl]).join(" ");
    }
  }
  aplicarAtributos(LinguaDE, "LinguaDE");


  // --- russo ------------------------------------------------------------------------
  function pin(sub, s) { return s.indexOf(sub) >= 0; }  // como "x in 'abc'" do Python ("" está em tudo)
  function rstripChars(s, cs) { while (s && cs.indexOf(ultimo(s)) >= 0) s = s.slice(0, -1); return s; }
  var RU_VOG = PYM._RU_VOG, RU_SIB = PYM._RU_SIB, RU_PRES = PYM._RU_PRES, RU_CONJ2 = PYM._RU_CONJ2,
      RU_PASSADO = PYM._RU_PASSADO, RU_PREF = PYM._RU_PREF, RU_IMPERF_BASE = PYM._RU_IMPERF_BASE,
      RU_PERF_SIMPLES = PYM._RU_PERF_SIMPLES;
  var RU_BUDU = ["буду", "будешь", "будет", "будем", "будете", "будут"];
  function ruJa(f) { return f + (pin(ultimo(f), RU_VOG) ? "сь" : "ся"); }
  class LinguaRU extends Lingua {
    eh_infinitivo(w) { return /^[а-яё]+(ть|ти|чь)(ся|сь)?$/.test(w); }
    static _base_tab(inf, tab) {
      if (has(tab, inf)) return ["", inf];
      for (var k = 1; k < inf.length - 2; k++) {
        var fim = inf.slice(k);
        if (has(tab, fim) && fim.length >= 3) {
          var pre = inf.slice(0, k);
          if (RU_PREF.indexOf(pre) >= 0 || RU_PREF.indexOf(rstripChars(pre, "ъо")) >= 0 ||
              ["раз", "рас", "пере", "под", "вы", "от", "об", "вз"].indexOf(pre) >= 0) return [pre, fim];
        }
      }
      return [null, null];
    }
    _pres(inf, i) {
      if (has(RU_PRES, inf) && RU_PRES[inf]) return tab6(RU_PRES[inf])[i];
      var refl = fimEm(inf, ["ся", "сь"]);
      var b = refl ? inf.slice(0, -2) : inf;
      var f = this._pres_nr(b, i);
      if (f === null || f === undefined) return null;
      return refl ? ruJa(f) : f;
    }
    _pres_nr(b, i) {
      var r, pre;
      if (b.endsWith("йти")) {
        pre = b.slice(0, -3);
        if (pre === "при") return "при" + ["ду", "дёшь", "дёт", "дём", "дёте", "дут"][i];
        return pre + ["йду", "йдёшь", "йдёт", "йдём", "йдёте", "йдут"][i];
      }
      var bt = LinguaRU._base_tab(b, RU_PRES);
      if (bt[1]) { var v = tab6(RU_PRES[bt[1]]); return v.length ? bt[0] + v[i] : null; }
      if (fimEm(b, ["овать", "евать"]) && !b.endsWith("девать")) {
        r = b.slice(0, -5);
        return r + (b.endsWith("евать") ? "ю" : "у") + ["ю", "ешь", "ет", "ем", "ете", "ют"][i];
      }
      if (b.endsWith("авать")) { r = b.slice(0, -4); return r + ["ю", "ёшь", "ёт", "ём", "ёте", "ют"][i]; }
      if (b.endsWith("нуть")) { r = b.slice(0, -3); return r + ["у", "ешь", "ет", "ем", "ете", "ут"][i]; }
      if (RU_CONJ2.has(b) || (b.endsWith("ить") && b.length > 4)) {
        r = b.slice(0, -3);
        var sib = pin(r.slice(-1), "жшчщ");
        if (i === 0) return LinguaRU._mutar(r) + (sib || pin(ultimo(LinguaRU._mutar(r)), "жшчщ") ? "у" : "ю");
        return r + ["", "ишь", "ит", "им", "ите", sib ? "ат" : "ят"][i];
      }
      if (fimEm(b, ["ать", "ять", "еть"]))
        return b.slice(0, -2) + ["ю", "ешь", "ет", "ем", "ете", "ют"][i];
      if (fimEm(b, ["ыть", "уть", "оть"])) return b.slice(0, -2) + ["ю", "ешь", "ет", "ем", "ете", "ют"][i];
      return null;
    }
    static _mutar(r) {
      var pares = [["ст", "щ"], ["д", "ж"], ["з", "ж"], ["с", "ш"], ["т", "ч"]];
      for (var k = 0; k < pares.length; k++) if (r.endsWith(pares[k][0])) return r.slice(0, -pares[k][0].length) + pares[k][1];
      if (pin(r.slice(-1), "бпвфм")) return r + "л";
      return r;
    }
    _passado(inf, plural, genero) {
      genero = genero || "m";
      var refl = fimEm(inf, ["ся", "сь"]);
      var b = refl ? inf.slice(0, -2) : inf;
      var k = plural ? 3 : ({ m: 0, f: 1, n: 2 }[genero] || 0), f;
      if (b.endsWith("йти")) {
        var pre = b.slice(0, -3);
        pre = pre.endsWith("и") && pre !== "при" ? pre.slice(0, -1) : pre;
        f = pre !== "вы" ? pre + ["шёл", "шла", "шло", "шли"][k] : "вы" + ["шел", "шла", "шло", "шли"][k];
        if (pre && !pin(ultimo(pre), RU_VOG) && pre !== "вы") f = pre + "о" + ["шёл", "шла", "шло", "шли"][k];
      } else {
        var bt = LinguaRU._base_tab(b, RU_PASSADO);
        if (bt[1]) f = bt[0] + RU_PASSADO[bt[1]][k];
        else if (b.endsWith("ть")) f = b.slice(0, -2) + ["л", "ла", "ло", "ли"][k];
        else return null;
      }
      return refl ? f + (!pin(ultimo(f), RU_VOG) ? "ся" : "сь") : f;
    }
    _perfectivo(inf) {
      var b = fimEm(inf, ["ся", "сь"]) ? inf.slice(0, -2) : inf;
      if (RU_PERF_SIMPLES.has(b) || (b.endsWith("йти") && b !== "идти")) return true;
      if (fimEm(b, RU_IMPERF_BASE)) return false;
      if (!RU_PREF.some(function (p) { return b.startsWith(p) && b.length > p.length + 3; })) return false;
      if (fimEm(b, ["ать", "ять"]))
        return fimEm(b, ["казать", "писать", "вязать", "делать", "читать", "брать", "звать", "гнать",
                         "слать", "ждать", "рвать", "стать", "дать", "лгать", "спать", "сосать",
                         "резать", "искать", "плакать", "мазать", "сказать"]);
      return true;
    }
    _part_curto(inf, genero, plural) {
      genero = genero || "m";
      var b = fimEm(inf, ["ся", "сь"]) ? inf.slice(0, -2) : inf, r;
      if (fimEm(b, ["ать", "ять"])) r = b.slice(0, -2) + "н";
      else if (fimEm(b, ["ить", "еть"])) r = LinguaRU._mutar(b.slice(0, -3)) + "ен";
      else if (fimEm(b, ["ыть", "уть", "оть", "ереть"])) r = b.slice(0, -2) + "т";
      else return null;
      return r + (plural ? "ы" : ({ m: "", f: "а", n: "о" }[genero] || ""));
    }
    _imperativo(inf, plural) {
      var f;
      if (inf === "быть") f = "будь";
      else if (inf.endsWith("авать")) f = inf.slice(0, -2) + "й";
      else {
        var p3 = this._pres(inf, 5);
        if (!p3) return null;
        var refl = fimEm(p3, ["ся", "сь"]);
        p3 = refl ? p3.slice(0, -2) : p3;
        var r = p3.slice(0, -2);
        f = pin(r.slice(-1), RU_VOG) ? r + "й" : r + "и";
        if (refl) return f + (plural ? "тесь" : (pin(ultimo(f), RU_VOG) ? "сь" : "ся"));
      }
      return f + (plural ? "те" : "");
    }
    _forma(inf, tempo, i, voz, genero) {
      genero = genero || "m";
      var plural = i >= 3, p;
      if (voz === "passiva" && !this._perfectivo(inf) && !fimEm(inf, ["ся", "сь"]))
        return this._forma(inf + "ся", tempo, i, null, genero);
      if (voz === "passiva" || voz === "estado") {
        p = this._part_curto(inf, voz === "estado" && !plural ? "n" : genero, plural);
        if (!p) return null;
        if (voz === "estado") return p;
        if (tempo === "pres" || tempo === "fsubj") return p;
        if (tempo === "fut") return (plural ? "будут " : "будет ") + p;
        if (tempo === "cond" || tempo === "subj") return this._passado("быть", plural, genero) + " бы " + p;
        return this._passado("быть", plural, genero) + " " + p;
      }
      if (tempo === "pres" || tempo === "fsubj") return inf !== "быть" ? this._pres(inf, i) : (!plural ? "есть" : "суть");
      if (["impf", "aor", "perf", "mqp"].indexOf(tempo) >= 0) return this._passado(inf, plural, genero);
      if (tempo === "fut") {
        if (inf === "быть") return RU_BUDU[i];
        if (this._perfectivo(inf)) return this._pres(inf, i);
        return RU_BUDU[i] + " " + inf;
      }
      if (tempo === "subj") return this._passado(inf, plural, genero);
      if (tempo === "cond") { p = this._passado(inf, plural, genero); return p ? p + " бы" : null; }
      if (tempo === "imp") return this._imperativo(inf, plural);
      if (tempo === "inf") return inf;
      if (tempo === "ger") {
        if (inf === "быть") return "будучи";
        if (this._perfectivo(inf)) return this.tendo(inf);
        var p3 = this._pres(inf, 5);
        if (inf.endsWith("авать")) return inf.slice(0, -2) + "я";
        if (!p3) return null;
        var refl = fimEm(p3, ["ся", "сь"]);
        var r = (refl ? p3.slice(0, -2) : p3).slice(0, -2);
        var g = r + (pin(r.slice(-1), "жшчщ") ? "а" : "я");
        return refl ? g + "сь" : g;
      }
      return null;
    }
    verbo(frase, tempo, pessoa, plural, voz, fem) {
      var partes = this.dividir(frase);
      if (!partes) return null;
      if (!this.eh_infinitivo(partes[1])) return null;
      var f = this._forma(partes[1], tempo, indicePessoa(pessoa, plural), voz || null, fem ? "f" : "m");
      return f ? juntar(partes[0], f, partes[2]) : null;
    }
    gerundio(frase) { return this.verbo(frase, "ger", 3, false); }
    tendo(frase) {
      var partes = this.dividir(frase);
      if (!partes || !this.eh_infinitivo(partes[1])) return null;
      var w = partes[1], g;
      if (w === "прийти") g = "придя";
      else if (w.endsWith("йти")) g = w.slice(0, -2) + "дя";
      else if (fimEm(w, ["ться", "тись"])) g = w.slice(0, -4) + "вшись";
      else if (w.endsWith("ть")) g = w.slice(0, -2) + "в";
      else return null;
      return juntar(partes[0], g, partes[2]);
    }
    part_passivo(frase, fem, plural) {
      var partes = this.dividir(frase);
      if (!partes || !this.eh_infinitivo(partes[1])) return null;
      var p = this._part_curto(partes[1], fem ? "f" : "m", !!plural);
      return p ? juntar(partes[0], p, partes[2]) : null;
    }
    imperativo3(frase, plural, voz) {
      var t = frase.split(" ")[0] === "быть" ? "fut" : "pres";
      var s = this.verbo(frase, t, 3, plural, voz);
      return s ? "пусть " + s : null;
    }
    substantivado(frase, tempo, plural, fem, voz) {
      var m = { aor: "aor", perf: "perf", impf: "impf", fut: "fut", mqp: "mqp" };
      var s = this.verbo(frase, has(m, tempo) ? m[tempo] : "pres", 3, false, voz === "passiva" ? "passiva" : null);
      return s ? (plural ? "те, кто " : "тот, кто ") + s : null;
    }
    genero(nome) {
      var p = nome.toLowerCase();
      if (this._MASC_A.has(p)) return "m";
      if (this._FEM_B.has(p) || p.endsWith("ость")) return "f";
      if (fimEm(p, ["а", "я"]) && !p.endsWith("мя")) return "f";
      if (fimEm(p, ["о", "е", "ё", "мя"])) return "n";
      return "m";
    }
    plural_palavra(w) {
      var low = w.toLowerCase();
      if (has(this._PL_IRREG, low)) return this._PL_IRREG[low];
      if (!w || !ehLetra(ultimo(w))) return w;
      if (low.endsWith("мя")) return w.slice(0, -2) + "мена";
      if (low.endsWith("а")) return w.slice(0, -1) + (pin(low.slice(-2, -1), RU_SIB) ? "и" : "ы");
      if (fimEm(low, ["я", "й", "ь"])) return w.slice(0, -1) + "и";
      if (low.endsWith("о")) return w.slice(0, -1) + "а";
      if (fimEm(low, ["е", "ё"])) return w.slice(0, -1) + "я";
      if (low.endsWith("ин") && low.length > 5 && low !== "воин" && low !== "блин") return w.slice(0, -2) + "е";
      if (pin(ultimo(low), RU_SIB)) return w + "и";
      if (!pin(ultimo(low), RU_VOG)) return w + "ы";
      return w;
    }
    plural(frase) {
      var palavras = frase.split(" ");
      for (var k = 0; k < palavras.length; k++) {
        var w = palavras[k];
        if (/(ый|ий|ой)$/.test(w)) { palavras[k] = LinguaRU._adj(w, "m", true); continue; }
        palavras[k] = this.plural_palavra(w);
        break;
      }
      return palavras.join(" ");
    }
    static _adj(w, genero, plural) {
      var POSS = LinguaRU.prototype._POSS;
      if (has(POSS, w)) { var f = POSS[w]; return plural ? f[2] : (genero === "f" ? f[0] : genero === "n" ? f[1] : w); }
      var m = /^([\s\S]+?)(ый|ий|ой)$/.exec(w);
      if (!m) return w;
      var r = m[1], fim = m[2];
      var mole = fim === "ий" && !pin(r.slice(-1), RU_SIB);
      if (plural) return r + (pin(r.slice(-1), RU_SIB) || mole ? "и" : "ы") + "е";
      if (genero === "f") return r + (mole ? "яя" : "ая");
      if (genero === "n") return r + (mole || (pin(r.slice(-1), "жшчщ") && fim !== "ой") ? "ее" : "ое");
      return w;
    }
    flexionar_adj(frase, genero, plural) {
      var palavras = frase.split(" ");
      for (var k = 0; k < palavras.length; k++) {
        var w = palavras[k];
        if (["не", "очень", "самый"].indexOf(w) >= 0) continue;
        palavras[k] = LinguaRU._adj(w, genero, plural);
        break;
      }
      return palavras.join(" ");
    }
  }
  aplicarAtributos(LinguaRU, "LinguaRU");


  // --- grego moderno ----------------------------------------------------------------
  var EL_TIPO_B = PYM._EL_TIPO_B, EL_IMPF = PYM._EL_IMPF, EL_COM_ACENTO = PYM._EL_COM_ACENTO;
  function elSemAcento(s) { return trocarCaracteres(s, "άέήίόύώΐΰ", "αεηιουωϊϋ"); }
  function elTrocaFim(w, quantos, novo) {
    var fim = w.slice(w.length - quantos);
    var acentuado = /[άέήίόύώ]/.test(fim);
    if (acentuado) {
      var m = /(?:ου|οι|ει|αι|υι|αυ|ευ)|[αεηιουω]/.exec(novo);
      if (m) { var k = m.index + m[0].length - 1; novo = novo.slice(0, k) + EL_COM_ACENTO[novo[k]] + novo.slice(k + 1); }
    }
    return w.slice(0, w.length - quantos) + novo;
  }
  var EL_GRUPOS = /(?:αι|ει|οι|ου|υι|αυ|ευ|ηυ|[αεηιουω])/g;
  function elSilabas(s) { return elSemAcento(s).match(EL_GRUPOS) || []; }
  function elAcentuar(palavra, daDireita) {
    var s = elSemAcento(palavra), grupos = [], m;
    EL_GRUPOS.lastIndex = 0;
    while ((m = EL_GRUPOS.exec(s)) !== null) grupos.push(m);
    if (!grupos.length) return s;
    var g = grupos[Math.max(0, grupos.length - daDireita)];
    var pos = g[0].length === 2 ? g.index + 1 : g.index;
    return s.slice(0, pos) + (has(EL_COM_ACENTO, s[pos]) ? EL_COM_ACENTO[s[pos]] : s[pos]) + s.slice(pos + 1);
  }
  class LinguaEL extends Lingua {
    eh_verbo(w) { return fimEm(w, ["ω", "ώ", "ομαι", "άμαι", "ιέμαι", "ούμαι", "είμαι"]) && w.length > 2; }
    _tipo(w) {
      if (w === "είμαι") return "ser";
      if (fimEm(w, ["ομαι", "ιέμαι", "άμαι", "ούμαι"])) return "med";
      if (w.endsWith("ώ")) return EL_TIPO_B.has(w) ? "B" : "A";
      return "1";
    }
    _pres(w, i) {
      var t = this._tipo(w), r;
      if (t === "ser") return ["είμαι", "είσαι", "είναι", "είμαστε", "είστε", "είναι"][i];
      if (t === "1") {
        r = w.slice(0, -1);
        if (["λέω", "τρώω", "ακούω", "πάω", "κλαίω", "φταίω", "καίω"].indexOf(w) >= 0)
          return w !== "πάω" ? r + ["ω", "ς", "ει", "με", "τε", "νε"][i] : ["πάω", "πας", "πάει", "πάμε", "πάτε", "πάνε"][i];
        return r + ["ω", "εις", "ει", "ουμε", "ετε", "ουν"][i];
      }
      if (t === "A") return w.slice(0, -1) + ["ώ", "άς", "ά", "άμε", "άτε", "ούν"][i];
      if (t === "B") return w.slice(0, -1) + ["ώ", "είς", "εί", "ούμε", "είτε", "ούν"][i];
      if (w.endsWith("άμαι")) return w.slice(0, -4) + ["άμαι", "άσαι", "άται", "όμαστε", "άστε", "ούνται"][i];
      if (fimEm(w, ["ιέμαι", "ούμαι"])) {
        r = w.slice(0, -5);
        if (w.slice(-5) === "ιέμαι") return r + ["ιέμαι", "ιέσαι", "ιέται", "ιόμαστε", "ιέστε", "ιούνται"][i];
        return r + ["ούμαι", "είσαι", "είται", "ούμαστε", "είστε", "ούνται"][i];
      }
      return w.slice(0, -4) + ["ομαι", "εσαι", "εται", "όμαστε", "εστε", "ονται"][i];
    }
    _impf(w, i) {
      var t = this._tipo(w), r, f;
      if (t === "ser") return ["ήμουν", "ήσουν", "ήταν", "ήμασταν", "ήσασταν", "ήταν"][i];
      if (t === "A" || t === "B") return w.slice(0, -1) + ["ούσα", "ούσες", "ούσε", "ούσαμε", "ούσατε", "ούσαν"][i];
      if (t === "med") {
        r = w.slice(0, -4);
        if (fimEm(w, ["ιέμαι", "ούμαι", "άμαι"])) {
          r = fimEm(w, ["ιέμαι", "ούμαι"]) ? w.slice(0, -5) : w.slice(0, -4);
          return r + ["ιόμουν", "ιόσουν", "ιόταν", "ιόμασταν", "ιόσασταν", "ιόνταν"][i];
        }
        r = elSemAcento(r);
        f = r + ["όμουν", "όσουν", "όταν", "όμασταν", "όσασταν", "ονταν"][i];
        return i !== 5 ? f : elAcentuar(f, 3);
      }
      var fins = ["α", "ες", "ε", "αμε", "ατε", "αν"];
      if (has(EL_IMPF, w) && EL_IMPF[w]) {
        f = EL_IMPF[w] + fins[i];
        if (w === "έχω") return f;
        return elAcentuar(f, elSilabas(f).length >= 3 && i !== 3 && i !== 4 ? 3 : (i === 3 || i === 4 ? 3 : 2));
      }
      f = elSemAcento(w.slice(0, -1)) + fins[i];
      var sil = elSilabas(f).length;
      if (i === 3 || i === 4) return sil >= 3 ? elAcentuar(f, 3) : elAcentuar(f, 2);
      if (sil < 3) f = "ε" + f;
      return elAcentuar(f, 3);
    }
    _forma(w, tempo, i, voz) {
      var t;
      if ((voz === "passiva" || voz === "estado") && ["med", "ser"].indexOf(this._tipo(w)) < 0) {
        t = this._tipo(w);
        if (t === "1") w = w.slice(0, -1) + "ομαι";
        else if (t === "A") w = w.slice(0, -1) + "ιέμαι";
        else w = w.slice(0, -1) + "ούμαι";
      }
      if (tempo === "pres" || tempo === "fsubj") return this._pres(w, i);
      if (["impf", "aor", "perf", "mqp"].indexOf(tempo) >= 0) return this._impf(w, i);
      if (tempo === "fut") return "θα " + this._pres(w, i);
      if (tempo === "subj") return "να " + this._pres(w, i);
      if (tempo === "cond") return "θα " + this._impf(w, i);
      if (tempo === "imp") {
        t = this._tipo(w);
        if (t === "1") {
          var f = elSemAcento(w.slice(0, -1)) + (i >= 3 ? "ετε" : "ε");
          return elSilabas(f).length >= 3 ? elAcentuar(f, 3) : elAcentuar(f, 2);
        }
        if (t === "A") return i >= 3 ? w.slice(0, -1) + "άτε" : elAcentuar(w.slice(0, -1) + "α", 2);
        return "να " + this._pres(w, i);
      }
      if (tempo === "inf") return w;
      if (tempo === "ger") {
        t = this._tipo(w);
        if (t === "1") return elAcentuar(w.slice(0, -1) + "οντας", 3);
        if (t === "A" || t === "B") return w.slice(0, -1) + "ώντας";
        return null;
      }
      return null;
    }
    verbo(frase, tempo, pessoa, plural, voz) {
      var partes = this.dividir(frase);
      if (!partes) return null;
      if (!this.eh_verbo(partes[1])) return null;
      var f = this._forma(partes[1], tempo, indicePessoa(pessoa, plural), voz || null);
      return f ? juntar(partes[0], f, partes[2]) : null;
    }
    gerundio(frase) { return this.verbo(frase, "ger", 3, false); }
    tendo(frase) {
      var g = this.verbo(frase, "ger", 3, false);
      var im = this.verbo(frase, "impf", 3, false);
      return !g && im ? "αφού " + im : g;
    }
    part_passivo() { return null; }
    imperativo3(frase, plural, voz) { var s = this.verbo(frase, "pres", 3, plural, voz); return s ? "ας " + s : null; }
    substantivado(frase, tempo, plural, fem, voz) {
      var m = { aor: "aor", perf: "perf", impf: "impf", fut: "fut", mqp: "mqp" };
      var s = this.verbo(frase, has(m, tempo) ? m[tempo] : "pres", 3, plural, voz === "passiva" ? "passiva" : null);
      return s ? "που " + s : null;
    }
    artigo_caso(caso, genero, plural) {
      var t = has(this._ART_CASO, caso) ? this._ART_CASO[caso] : this._ART_CASO.nominative;
      var g = { m: 0, f: 1, n: 2 }[genero || "m"];
      return t[(plural ? 3 : 0) + (g === undefined ? 0 : g)];
    }
    no_caso(frase, genero, caso, plural, adjetivo) {
      if (caso === "nominative" || caso === "vocative" || caso === null || caso === undefined) return frase;
      var c = caso === "dative" ? "accusative" : caso;
      var palavras = frase.split(" "), w = palavras[0], p = elSemAcento(w), novo = w;
      var gNada = genero === null || genero === undefined;
      if (plural) {
        if (c === "genitive" && /(οι|ες|α|ια|εις)$/.test(p))
          novo = !p.endsWith("ια") ? elSemAcento(w).replace(/(οι|ες|α|εις)$/, "ων") : elSemAcento(w).slice(0, -1) + "ών";
        else if (c === "accusative" && p.endsWith("οι")) novo = elTrocaFim(w, 2, "ους");
      } else {
        if (p.endsWith("ος") && (genero === "m" || gNada || adjetivo)) {
          novo = c === "accusative" ? w.slice(0, -1) : w.slice(0, -2) + "ου";
        } else if (fimEm(p, ["ας", "ης"])) novo = w.slice(0, -1);
        else if (fimEm(p, ["α", "η"]) && genero === "f" && c === "genitive") novo = w + "ς";
        else if (p.endsWith("ο") && c === "genitive") novo = w.slice(0, -1) + "ου";
        else if (p.endsWith("ι") && c === "genitive") novo = w.slice(0, -1) + "ιού";
        else if (p.endsWith("μα") && c === "genitive") novo = w + "τος";
      }
      palavras[0] = novo;
      return palavras.join(" ");
    }
    genero(nome) {
      var p = elSemAcento(nome);
      if (fimEm(p, ["ος", "ας", "ης", "ες", "ους"])) return "m";
      if (fimEm(p, ["α", "η", "ου"])) return "f";
      if (fimEm(p, ["ο", "ι", "μα", "ος", "ον", "υ"])) return "n";
      return null;
    }
    comum() { return false; }
    plural_palavra(w) {
      var p = elSemAcento(w), t = elTrocaFim;
      if (p.endsWith("ος")) return t(w, 2, "οι");
      if (fimEm(p, ["ας", "ης"])) return t(w, 2, "ες");
      if (p.endsWith("μα")) return w + "τα";
      if (p.endsWith("α")) return t(w, 1, "ες");
      if (p.endsWith("η")) return fimEm(p, ["ση", "ξη", "ψη", "πολη"]) ? t(w, 1, "εις") : t(w, 1, "ες");
      if (p.endsWith("ο")) return t(w, 1, "α");
      if (p.endsWith("ι")) return t(w, 1, "ια");
      return w;
    }
    plural(frase) {
      var palavras = frase.split(" ");
      for (var k = 0; k < palavras.length; k++) {
        var w = palavras[k];
        if (/(ος|ός)$/.test(w) && k + 1 < palavras.length) { palavras[k] = this.flexionar_adj(w, "m", true); continue; }
        palavras[k] = this.plural_palavra(w);
        break;
      }
      return palavras.join(" ");
    }
    flexionar_adj(frase, genero, plural) {
      var palavras = frase.split(" ");
      for (var k = 0; k < palavras.length; k++) {
        var w = palavras[k];
        if (["δεν", "πολύ", "πιο"].indexOf(w) >= 0) continue;
        var m = /^([\s\S]+?)(ος|ός)$/.exec(w);
        if (!m) break;
        var r = m[1], fim = m[2], ac = fim === "ός";
        var depoisVogal = pin(elSemAcento(r.slice(-1)), "αεηιουω") && r.slice(-1) !== "";
        var g = genero || "m", f;
        if (plural) f = { m: "οί", f: "ές", n: "ά" }[g] || "οί";
        else f = { m: "ός", f: depoisVogal ? "ά" : "ή", n: "ό" }[g] || "ός";
        if (!ac) f = elSemAcento(f);
        palavras[k] = r + f;
        break;
      }
      return palavras.join(" ");
    }
  }
  aplicarAtributos(LinguaEL, "LinguaEL");


  // --- japonês ----------------------------------------------------------------------
  var JA_LINHAS = PYM._JA_LINHAS, JA_ICHIDAN_KANJI = PYM._JA_ICHIDAN_KANJI, JA_I_E = PYM._JA_I_E,
      JA_GODAN_EXC = PYM._JA_GODAN_EXC;
  function fimEmSet(w, s) { var r = false; s.forEach(function (x) { if (w.endsWith(x)) r = true; }); return r; }
  class LinguaJA extends Lingua {
    _tipo(w) {
      if (fimEm(w, ["する", "ずる"])) return "suru";
      if (fimEm(w, ["来る", "くる"]) && (w.length <= 2 || w.endsWith("来る"))) return "kuru";
      if (!w || !has(JA_LINHAS, ultimo(w))) return null;
      if (w.endsWith("る")) {
        if (fimEmSet(w, JA_GODAN_EXC)) return "godan";
        if (fimEmSet(w, JA_ICHIDAN_KANJI) || (w.length >= 2 && JA_I_E.has(w[w.length - 2]))) return "ichidan";
      }
      return "godan";
    }
    _te_ta(w, ta) {
      var t = this._tipo(w);
      if (t === null) return null;
      if (t === "suru") return w.slice(0, -2) + (ta ? "した" : "して");
      if (t === "kuru") return w.endsWith("来る") ? w.slice(0, -1) + (ta ? "た" : "て") : w.slice(0, -2) + (ta ? "きた" : "きて");
      if (t === "ichidan") return w.slice(0, -1) + (ta ? "た" : "て");
      if (fimEm(w, ["行く", "いく"])) return w.slice(0, -1) + (ta ? "った" : "って");
      if (w === "ある" || w.endsWith("ある")) return w.slice(0, -1) + (ta ? "った" : "って");
      var fim = ultimo(w), r = w.slice(0, -1);
      if ("うつる".indexOf(fim) >= 0) return r + (ta ? "った" : "って");
      if ("ぬぶむ".indexOf(fim) >= 0) return r + (ta ? "んだ" : "んで");
      if (fim === "く") return r + (ta ? "いた" : "いて");
      if (fim === "ぐ") return r + (ta ? "いだ" : "いで");
      if (fim === "す") return r + (ta ? "した" : "して");
      return null;
    }
    _linha(w, k) { return w.slice(0, -1) + JA_LINHAS[ultimo(w)][k]; }
    _passivo(w) {
      var t = this._tipo(w);
      if (t === "suru") return w.slice(0, -2) + "される";
      if (t === "kuru") return w.endsWith("来る") ? w.slice(0, -1) + "られる" : w.slice(0, -2) + "こられる";
      if (t === "ichidan") return w.slice(0, -1) + "られる";
      if (t === "godan") return this._linha(w, 0) + "れる";
      return null;
    }
    _masu(w) {
      var t = this._tipo(w);
      if (t === "suru") return w.slice(0, -2) + "し";
      if (t === "kuru") return w.endsWith("来る") ? w.slice(0, -1) : w.slice(0, -2) + "き";
      if (t === "ichidan") return w.slice(0, -1);
      if (t === "godan") return this._linha(w, 1);
      return null;
    }
    _forma(w, tempo, voz) {
      if (this._tipo(w) === null) return null;
      voz = voz || null;
      if (voz === "estado") { var p = this._passivo(w); return p ? this._te_ta(p, false) + "いる" : null; }
      if (voz === "passiva") { w = this._passivo(w); if (!w) return null; }
      if (tempo === "pres" || tempo === "inf" || tempo === "subj") return w;
      if (tempo === "fsubj") return w + "なら";
      if (tempo === "aor" || tempo === "perf") return this._te_ta(w, true);
      if (tempo === "impf" || tempo === "mqp") {
        if (fimEm(w, ["ある", "いる", "居る"]) && voz === null) return this._te_ta(w, true);
        var te = this._te_ta(w, false);
        return te ? te + "いた" : null;
      }
      if (tempo === "fut" || tempo === "cond") return w + "だろう";
      if (tempo === "imp") {
        var t = this._tipo(w);
        if (t === "suru") return w.slice(0, -2) + "せよ";
        if (t === "kuru") return w.endsWith("来る") ? w.slice(0, -1) + "い" : w.slice(0, -2) + "こい";
        if (t === "ichidan") return w.slice(0, -1) + "よ";
        return this._linha(w, 3);
      }
      if (tempo === "ger") { var m = this._masu(w); return m ? m + "ながら" : null; }
      return null;
    }
    verbo(frase, tempo, pessoa, plural, voz) {
      var partes = this.dividir(frase);
      if (!partes) return null;
      var f = this._forma(partes[1], tempo, voz);
      return f ? juntar(partes[0], f) : null;
    }
    gerundio(frase) { return this.verbo(frase, "ger", 3, false); }
    tendo(frase) {
      var partes = this.dividir(frase);
      if (!partes) return null;
      var te = this._te_ta(partes[1], false);
      return te ? juntar(partes[0], te) : null;
    }
    part_passivo(frase) { return this.verbo(frase, "aor", 3, false, "passiva"); }
    imperativo3(frase, plural, voz) { var s = this.verbo(frase, "pres", 3, plural, voz); return s ? s + "ように" : null; }
    substantivado(frase, tempo, plural, fem, voz) {
      var t = ["aor", "perf", "mqp"].indexOf(tempo) >= 0 ? "aor" : "pres";
      var s = this.verbo(frase, t, 3, plural, voz === "passiva" ? "passiva" : null);
      return s ? s + (plural ? "者たち" : "者") : null;
    }
  }
  aplicarAtributos(LinguaJA, "LinguaJA");


  // --- coreano ----------------------------------------------------------------------
  var KO_BASE = 0xAC00, KO_D = PYM._KO_D, KO_B_WA = PYM._KO_B_WA, KO_B = PYM._KO_B, KO_S = PYM._KO_S;
  function koDec(c) {
    if (!c) return null;
    var n = c.charCodeAt(0) - KO_BASE;
    if (!(n >= 0 && n < 11172)) return null;
    return [Math.floor(n / 588), Math.floor((n % 588) / 28), n % 28];
  }
  function koComp(l, v, t) { return String.fromCharCode(KO_BASE + (l * 21 + v) * 28 + t); }
  function koFinal(c, t) { var d = koDec(c); return d ? koComp(d[0], d[1], t) : c; }
  var KO_MUDAR = { 0: 0, 4: 4, 1: 1, 5: 5, 6: 6, 8: 9, 13: 14, 20: 6, 11: 10, 7: 7, 2: 2 };
  class LinguaKO extends Lingua {
    static _a_eo(r) {
      if (r.endsWith("하")) return r.slice(0, -1) + "해";
      var d, claro;
      if (fimEmSet(r, KO_D)) r = r.slice(0, -1) + koFinal(ultimo(r), 8);
      else if (fimEmSet(r, KO_B_WA)) return r.slice(0, -1) + koFinal(ultimo(r), 0) + "와";
      else if (fimEmSet(r, KO_B)) return r.slice(0, -1) + koFinal(ultimo(r), 0) + "워";
      else if (fimEmSet(r, KO_S)) {
        var sem = koFinal(ultimo(r), 0);
        claro = [0, 8].indexOf(koDec(ultimo(r))[1]) >= 0;
        return r.slice(0, -1) + sem + (claro ? "아" : "어");
      }
      if (r.endsWith("르") && r.length >= 2) {
        var ant = r[r.length - 2];
        d = koDec(ant);
        claro = d && [0, 8].indexOf(d[1]) >= 0;
        return r.slice(0, -2) + koFinal(ant, 8) + (claro ? "라" : "러");
      }
      d = koDec(ultimo(r));
      if (!d) return null;
      var l = d[0], v = d[1], t = d[2];
      claro = v === 0 || v === 8;
      if (t) return r + (claro ? "아" : "어");
      if (v === 18) {
        var a2 = r.length >= 2 ? koDec(r[r.length - 2]) : null;
        var nv = a2 && (a2[1] === 0 || a2[1] === 8) ? 0 : 4;
        return r.slice(0, -1) + koComp(l, nv, 0);
      }
      if (has(KO_MUDAR, v)) return r.slice(0, -1) + koComp(l, KO_MUDAR[v], 0);
      return r + "어";
    }
    _passado(r, mais) {
      var ae = LinguaKO._a_eo(r);
      if (!ae) return null;
      return ae.slice(0, -1) + koFinal(ultimo(ae), 20) + (mais ? "었다" : "다");
    }
    _presente(r) {
      if (fimEm(r, ["있", "없"])) return r + "다";
      var d = koDec(ultimo(r));
      if (!d) return null;
      if (d[2] === 0 || d[2] === 8) return r.slice(0, -1) + koFinal(ultimo(r), 4) + "다";
      return r + "는다";
    }
    _adnominal(r, passado) {
      var d = koDec(ultimo(r));
      if (!d) return null;
      if (!passado) {
        if (fimEm(r, ["있", "없"])) return r + "는";
        return (d[2] === 8 ? r.slice(0, -1) + koFinal(ultimo(r), 0) : r) + "는";
      }
      var x = LinguaKO._antes_de_vogal(r), r2 = x[0];
      if (x[1]) return r2 + "은";
      return r2.slice(0, -1) + koFinal(ultimo(r2), 4);
    }
    static _antes_de_vogal(r) {
      if (fimEmSet(r, KO_D)) return [r.slice(0, -1) + koFinal(ultimo(r), 8), true];
      if (fimEmSet(r, KO_B) || fimEmSet(r, KO_B_WA)) return [r.slice(0, -1) + koFinal(ultimo(r), 0) + "우", false];
      if (fimEmSet(r, KO_S)) return [r.slice(0, -1) + koFinal(ultimo(r), 0), true];
      var d = koDec(ultimo(r));
      return [r, !(d && (d[2] === 0 || d[2] === 8))];
    }
    _com_vogal(r, sv, sc) { var x = LinguaKO._antes_de_vogal(r); return x[0] + (x[1] ? sc : sv); }
    _forma(w, tempo, voz) {
      if (!w.endsWith("다") || w.length < 2) return null;
      var r = w.slice(0, -1), ae;
      if (voz === "passiva" || voz === "estado") {
        if (voz === "estado") { ae = LinguaKO._a_eo(r); return ae ? ae + "져 있다" : null; }
        if (r.endsWith("하")) r = r.slice(0, -1) + "되";
        else { ae = LinguaKO._a_eo(r); if (!ae) return null; r = ae + "지"; }
      }
      if (tempo === "pres" || tempo === "inf" || tempo === "subj") return tempo !== "inf" ? this._presente(r) : r + "다";
      if (tempo === "fsubj") return this._com_vogal(r, "면", "으면");
      if (tempo === "aor" || tempo === "perf") return this._passado(r);
      if (tempo === "mqp") return this._passado(r, true);
      if (tempo === "impf") {
        if (fimEm(r, ["있", "없", "이"])) return this._passado(r);
        return r + "고 있었다";
      }
      if (tempo === "fut" || tempo === "cond") {
        var x = LinguaKO._antes_de_vogal(r), r2 = x[0], d = koDec(ultimo(r2));
        if (!d) return null;
        if (x[1]) return r2 + "을 것이다";
        if (d[2] === 8) return r2 + " 것이다";
        return r2.slice(0, -1) + koFinal(ultimo(r2), 8) + " 것이다";
      }
      if (tempo === "imp") { ae = LinguaKO._a_eo(r); return ae ? ae + "라" : null; }
      if (tempo === "ger") return this._com_vogal(r, "면서", "으면서");
      return null;
    }
    verbo(frase, tempo, pessoa, plural, voz) {
      var partes = this.dividir(frase);
      if (!partes) return null;
      var f = this._forma(partes[1], tempo, voz || null);
      return f ? juntar(partes[0], f) : null;
    }
    gerundio(frase) { return this.verbo(frase, "ger", 3, false); }
    tendo(frase) {
      var partes = this.dividir(frase);
      if (!partes || !partes[1].endsWith("다")) return null;
      return juntar(partes[0], partes[1].slice(0, -1) + "고");
    }
    part_passivo(frase) {
      var partes = this.dividir(frase);
      if (!partes || !partes[1].endsWith("다")) return null;
      var r = partes[1].slice(0, -1);
      r = r.endsWith("하") ? r.slice(0, -1) + "되" : (LinguaKO._a_eo(r) || "") + "지";
      var a = this._adnominal(r, true);
      return a ? juntar(partes[0], a) : null;
    }
    imperativo3(frase) {
      var partes = this.dividir(frase);
      if (!partes || !partes[1].endsWith("다")) return null;
      return juntar(partes[0], partes[1].slice(0, -1) + "게 하라");
    }
    substantivado(frase, tempo, plural) {
      var partes = this.dividir(frase);
      if (!partes || !partes[1].endsWith("다")) return null;
      var a = this._adnominal(partes[1].slice(0, -1), ["aor", "perf", "mqp"].indexOf(tempo) >= 0);
      return a ? juntar(partes[0], a) + (plural ? " 자들" : " 자") : null;
    }
  }
  aplicarAtributos(LinguaKO, "LinguaKO");

  // --- chinês -----------------------------------------------------------------------
  class LinguaZH extends Lingua {
    _forma(f, tempo, voz) {
      if (!f || /[A-Za-z]/.test(f)) return null;
      if (voz === "estado") return "已被" + f;
      if (voz === "passiva") {
        if (["aor", "perf", "mqp"].indexOf(tempo) >= 0) return "被" + f + "了";
        if (tempo === "fut" || tempo === "cond") return "将被" + f;
        return "被" + f;
      }
      var estado = iniEm(f, this._ESTADO);
      if (["pres", "inf", "subj", "fsubj", "imp"].indexOf(tempo) >= 0) return f;
      if (tempo === "impf") return estado ? f : "在" + f;
      if (tempo === "aor" || tempo === "perf") return estado ? f : f + "了";
      if (tempo === "mqp") return "已经" + f + (estado ? "" : "了");
      if (tempo === "fut") return "将" + f;
      if (tempo === "cond") return "会" + f;
      if (tempo === "ger") return f + "着";
      return null;
    }
    verbo(frase, tempo, pessoa, plural, voz) { return this._forma(frase, tempo, voz || null); }
    gerundio(frase) { return this._forma(frase, "ger", null); }
    tendo(frase) { var f = this._forma(frase, "aor", null); return f && f.endsWith("了") ? f : (f ? f + "后" : null); }
    part_passivo(frase) { var f = this._forma(frase, "aor", "passiva"); return f ? f + "的" : null; }
    imperativo3(frase, plural, voz) { var f = this._forma(frase, "pres", voz || null); return f ? "愿" + f : null; }
    substantivado(frase, tempo, plural, fem, voz) {
      var t = ["aor", "perf", "mqp"].indexOf(tempo) >= 0 ? "aor" : "pres";
      var f = this._forma(frase, t, voz === "passiva" ? "passiva" : null);
      return f ? f + "的人" : null;
    }
  }
  aplicarAtributos(LinguaZH, "LinguaZH");


  // --- árabe ------------------------------------------------------------------------
  var AR_KAN = PYM._AR_KAN, AR_PASSADOS = PYM._AR_PASSADOS;
  function arSemTashkil(w) { return w.replace(/[ً-ْ]/g, ""); }
  class LinguaAR extends Lingua {
    _raiz(w) {
      w = arSemTashkil(w).split("ّ").join("");
      return w.startsWith("ي") && w.length >= 3 ? w.slice(1) : null;
    }
    _passado3(w) {
      var sem = arSemTashkil(w);
      if (has(AR_PASSADOS, sem)) return AR_PASSADOS[sem];
      var r = this._raiz(w);
      if (!r) return null;
      if (r.length === 3) {
        if ("وي".indexOf(r[1]) >= 0) return r[0] + "ا" + r[2];
        if (r[2] === "ي") return r.slice(0, 2) + "ى";
        if (r[2] === "و") return r.slice(0, 2) + "ا";
        return r;
      }
      if (r.length === 2 && w.endsWith("ّ")) return r + "ّ";
      if (iniEm(r, ["ست", "ن"]) || (r.length === 4 && r[1] === "ت")) return "ا" + r;
      return r;
    }
    _passado(w, i) {
      var p = this._passado3(w);
      if (!p) return null;
      if (i === 2) return p;
      if (i === 5) {
        if (fimEm(p, ["ى", "ا"]) && p.length === 3) return p.slice(0, -1) + "وا";
        return p + "وا";
      }
      var r = p;
      if (p.length === 3 && p[1] === "ا") r = p[0] + p[2];
      else if (p.length === 3 && p.endsWith("ى")) r = p.slice(0, -1) + "ي";
      else if (p.length === 3 && p.endsWith("ا")) r = p.slice(0, -1) + "و";
      return r + ["ت", "ت", "", "نا", "تم", ""][i];
    }
    _presente(w, i) {
      w = arSemTashkil(w);
      if (!w.startsWith("ي") || w.length < 3) return null;
      var r = w.slice(1), pref = ["أ", "ت", "ي", "ن", "ت", "ي"][i];
      if (pref === "أ" && r.startsWith("أ")) return "آ" + r.slice(1);
      if (i === 4 || i === 5) {
        if (fimEm(r, ["ي", "و", "ى"])) r = r.slice(0, -1);
        return pref + r + "ون";
      }
      return pref + r;
    }
    _imperativo(w, plural) {
      var r = this._raiz(w);
      if (!r) return null;
      var esp = { "أخذ": ["خذ", "خذوا"], "أكل": ["كل", "كلوا"], "أمر": ["مر", "مروا"] };
      if (has(esp, r)) return esp[r][plural ? 1 : 0];
      if (r.length === 3 && r[0] === "أ") r = "ئ" + r.slice(1);
      if (r.length === 3) {
        if ("وي".indexOf(r[1]) >= 0) return plural ? r[0] + r[1] + r[2] + "وا" : r[0] + r[2];
        if ("يو".indexOf(r[2]) >= 0) return "ا" + r.slice(0, 2) + (plural ? "وا" : "");
        return "ا" + r + (plural ? "وا" : "");
      }
      if (iniEm(r, ["ست", "ن"]) || (r.length === 4 && r[1] === "ت")) r = "ا" + r;
      return r + (plural ? "وا" : "");
    }
    _maful(w, plural, fem) {
      var r = this._raiz(w);
      if (!r || r.length !== 3 || "وي".indexOf(r[1]) >= 0 || "يو".indexOf(r[2]) >= 0) return null;
      var m = "م" + r[0] + r[1] + "و" + r[2];
      return m + (fem && !plural ? "ة" : "") + (plural && !fem ? "ون" : plural ? "ات" : "");
    }
    _forma(w, tempo, i, voz, fem) {
      var p;
      if (voz === "passiva" || voz === "estado") {
        var m = this._maful(w, i >= 3, !!fem);
        if (!m) return null;
        if (voz === "estado" || ["pres", "fsubj", "subj"].indexOf(tempo) >= 0) return m;
        if (tempo === "fut") return i < 3 ? "سيكون " + m : "سيكونون " + m;
        return AR_KAN[i] + " " + m;
      }
      if (["pres", "fsubj", "subj", "inf"].indexOf(tempo) >= 0) return this._presente(w, i);
      if (tempo === "aor" || tempo === "perf") return this._passado(w, i) || (AR_KAN[i] + " " + (this._presente(w, i) || ""));
      if (tempo === "impf") {
        if (arSemTashkil(w) === "يكون") return AR_KAN[i];
        p = this._presente(w, i);
        return p ? AR_KAN[i] + " " + p : null;
      }
      if (tempo === "mqp") { p = this._passado(w, i); return p ? AR_KAN[i] + " قد " + p : null; }
      if (tempo === "fut") { p = this._presente(w, i); return p ? "س" + p : null; }
      if (tempo === "cond") { p = this._presente(w, i); return p ? "قد " + p : null; }
      if (tempo === "imp") return this._imperativo(w, i >= 3);
      if (tempo === "ger") { p = this._presente(w, i); return p ? "وهو " + p : null; }
      return null;
    }
    verbo(frase, tempo, pessoa, plural, voz, fem) {
      var partes = this.dividir(frase);
      if (!partes) return null;
      var f = this._forma(partes[1], tempo, indicePessoa(pessoa, plural), voz || null, fem);
      return f ? juntar(partes[0], f, partes[2]) : null;
    }
    gerundio(frase) { return this.verbo(frase, "ger", 3, false); }
    tendo(frase) { var p = this.verbo(frase, "aor", 3, false); return p ? "وقد " + p : null; }
    part_passivo(frase, fem, plural) {
      var partes = this.dividir(frase);
      if (!partes) return null;
      var m = this._maful(partes[1], !!plural, !!fem);
      return m ? juntar(partes[0], m, partes[2]) : null;
    }
    imperativo3(frase, plural, voz) {
      if (frase.split(" ")[0] === "يكون") return !plural ? "ليكن" + frase.slice(4) : "ليكونوا" + frase.slice(4);
      var s = this.verbo(frase, "pres", 3, plural, voz);
      return s ? "ل" + s : null;
    }
    substantivado(frase, tempo, plural, fem, voz) {
      var t = ["aor", "perf", "mqp"].indexOf(tempo) >= 0 ? "aor" : "pres";
      var s = this.verbo(frase, t, 3, plural, voz === "passiva" ? "passiva" : null);
      if (!s) return null;
      return (plural ? "الذين" : (fem ? "التي" : "الذي")) + " " + s;
    }
    genero(nome) { return fimEm(nome, ["ة", "اء"]) && !nome.endsWith("ماء") ? "f" : "m"; }
    flexionar_adj(frase, genero) {
      var palavras = frase.split(" "), w = palavras[0];
      if (genero === "f" && !fimEm(w, ["ة", "ى", "اء"])) palavras[0] = w + "ة";
      return palavras.join(" ");
    }
  }
  aplicarAtributos(LinguaAR, "LinguaAR");

  // --- português (usa as funções pt* acima) ----------------------------------------
  class LinguaPT extends Lingua {
    constructor() {
      super();
      this.antepostos = PYM._PT_ANTEPOSTOS;
      this.atonos = PRONOME_ATONO_PT;
      this.adverbiais = ADVERBIAIS_PT;
      this.fixas = FORMAS_FIXAS_PT;
    }
    verbo(frase, tempo, pessoa, plural, voz, fem) {
      var s = ptVerboFrase(frase, tempo === "aor" ? "perf" : tempo, pessoa, plural, voz || null);
      if (s && (voz === "passiva" || voz === "estado") && fem) {
        var palavras = s.split(" ");
        for (var j = 0; j < palavras.length; j++)
          if (palavras[j] !== "não" && j > 0) { palavras[j] = ptFemAdjetivo(palavras[j]); break; }
        s = palavras.join(" ");
      }
      return s;
    }
    gerundio(frase, voz) { return ptVerboFrase(frase, "ger", 3, false, voz || null); }
    tendo(frase) { var s = ptVerboFrase(frase, "part", 3, false); return s ? "tendo " + s : null; }
    part_passivo(frase, fem, plural) {
      var palavras = frase.split(" ");
      var k = palavras[0] === "não" && palavras.length > 1 ? 1 : 0;
      var part = palavras[k].indexOf("-") < 0 ? ptPartPassiva(palavras[k]) : null;
      if (!part) return null;
      var s = palavras.slice(0, k).concat([part], palavras.slice(k + 1)).join(" ");
      return ptFlexionarFrase(s, !!plural, !!fem, true);
    }
    imperativo3(frase, plural, voz) { var s = ptVerboFrase(frase, "subj", 3, plural, voz || null); return s ? "que " + s : null; }
    substantivado(frase, tempo, plural, fem, voz) {
      var m = { pres: "pres", impf: "impf", aor: "perf", perf: "perf", fut: "fut", mqp: "mqp" };
      var t = m[tempo || "pres"] || "pres";
      var s = ptVerboFrase(frase, t, 3, plural, voz === "passiva" ? voz : null);
      return s ? "que " + s : null;
    }
    genero(nome) { return ptFeminino(nome) ? "f" : "m"; }
    comum(nome) { return ptComum(nome); }
    so_plural(nome) { return ptSoPlural(nome); }
    plural(frase) { return ptFlexionarFrase(frase, true); }
    flexionar_adj(frase, genero, plural) { return ptFlexionarFrase(frase, plural, genero === "f", true); }
  }
  aplicarAtributos(LinguaPT, "LinguaPT");


  // --- idiomas e glosa com conjugação/concordância (igual a LINGUAS, glosa_verbo,
  // _glosa_morf e _concordar de ploion.py) --------------------------------------------
  aplicarAtributos(Lingua, "Lingua");
  aplicarAtributos(LinguaRomanica, "LinguaRomanica");
  [[LinguaES, "LinguaES"], [LinguaIT, "LinguaIT"], [LinguaFR, "LinguaFR"], [LinguaEN, "LinguaEN"]].forEach(function (c) {
    aplicarAtributos(c[0], c[1]);
  });
  var LINGUAS = { pt: new LinguaPT(), es: new LinguaES(), it: new LinguaIT(), fr: new LinguaFR(), en: new LinguaEN(),
                  de: new LinguaDE(), ru: new LinguaRU(), el: new LinguaEL(), ja: new LinguaJA(), ko: new LinguaKO(),
                  zh: new LinguaZH(), ar: new LinguaAR() };
  var ARTIGO_GREGO_MODERNO = PYM.ARTIGO_GREGO_MODERNO, CASO_ARTIGO = PYM._CASO_ARTIGO;
  var ELISAO_MARCAS = PYM.ELISAO_MARCAS, ELISOES = PYM.ELISOES, CONTRACAO_PRONOME_PT = PYM.CONTRACAO_PRONOME_PT;
  // dict.get do Python: ausente -> null
  function pg(o, k) { return o && o[k] !== undefined ? o[k] : null; }
  function sigsPt(v) {
    if (v._sigs_pt && v._sigs_pt.length) return v._sigs_pt;
    if (v.significados && v.significados.length) return v.significados;
    return [""];
  }
  var T_IND = { pres: "pres", impf: "impf", aor: "aor", perf: "perf", mqp: "mqp", fut: "fut" };
  function glosaVerbo(L, sig, a) {
    if (!a || !a.modo) return null;
    var modo = a.modo, tempo = pg(a, "tempo"), pessoa = a.pessoa, plural = a.plural, voz = pg(a, "voz");
    if (modo === "indicative") return L.verbo(sig, T_IND[tempo || "pres"] || "pres", pessoa, plural, voz);
    if (modo === "subjunctive") {
      var t = ["ἐάν", "ὅταν", "ἐπάν"].indexOf(pg(a, "conjuncao")) >= 0 ? L.fsubj : "subj";
      return L.verbo(sig, t, pessoa, plural, voz);
    }
    if (modo === "optative") return L.verbo(sig, "cond", pessoa, plural, voz);
    if (modo === "imperative") {
      if (pessoa === 2) return L.verbo(sig, "imp", 2, plural, voz);
      return L.imperativo3(sig, plural, voz);
    }
    if (modo === "infinitive") return voz === "passiva" ? L.verbo(sig, "inf", 3, false, "passiva") : null;
    if (modo === "participle") {
      if (voz === "passiva" || (tempo === "perf" && (voz === "media" || voz === "estado")))
        return L.part_passivo(sig, pg(a, "genero") === "f", plural);
      if (tempo === "aor" || tempo === "perf") return L.tendo(sig);
      return L.gerundio(sig, voz);
    }
    return null;
  }
  function sigsPtClasse(v, td) {
    var c = v.classe || "";
    return c === "adjetivo" || c === td("adjetivo") ? "adjetivo" : c;
  }
  function glosaMorf(L, dic, palavra, v, regente, analise, aposArt, conjuncao, tr, td) {
    var r0 = glosaFlexionada(dic, palavra, v, regente, tr, td), saida = r0[0], novo = r0[1];
    var tipo = tipoGlosa(v, td);
    if ((tipo === null && sigsPtClasse(v, td) === "adjetivo") || POSSESSIVOS_GR.indexOf(v.lema) >= 0 ||
        DEMONSTRATIVOS_GR.indexOf(v.lema) >= 0) tipo = "adj";
    var numeral = tipo === null && ["numeral", td("numeral")].indexOf(sigsPtClasse(v, td)) >= 0;
    if (numeral && L.codigo === "pt") tipo = "adj";  // δύο: concorda e vai antes do substantivo (duas crianças)
    var info = { tipo: tipo };
    if (numeral) info.numeral = true;
    var sigs = v.significados && v.significados.length ? v.significados : [""];
    var forma = formaAguda(palavra);
    var fixa = has(L.fixas, forma) ? L.fixas[forma] : null;
    if (fixa) return [fixa, null, info];
    if (tipo === "pronome" && dic && dic.flexoes) info.caso = dic.tracos(palavra, v)[0];
    if (v.lema === "ὦ" || tipo === "prep" || tipo === "pronome") return [saida, novo, info];
    var a = analise || null;
    if (a === null && dic && dic.flexoes && ["verbo", "nome", "adj"].indexOf(tipo) >= 0) {
      a = escolherAnalise(dic.analisesForma(palavra, v), palavra, v.lema, !!conjuncao);
      if (a !== null) a.conjuncao = conjuncao || null;
    }
    if (tipo === "verbo") {
      if (!a && grSimples(palavra) === grSimples(v.lema))
        a = { modo: "indicative", tempo: "pres", pessoa: 1, plural: false, voz: null, caso: null, genero: "m",
              plural_certo: false, genero_certo: null, caso_certo: null };
      if (!a) return [saida, novo, info];
      var sig = resumirSignificado(sigs[0]), voz = pg(a, "voz");
      if (voz && v.lema.endsWith("ω") && dic._porLema) {
        var depoente = dic._porLema.get(v.lema.slice(0, -1) + "ομαι");
        if (depoente) {
          v = depoente;
          sigs = depoente.significados && depoente.significados.length ? depoente.significados : [""];
          sig = resumirSignificado(sigs[0]);
        }
      }
      if (fimEm(v.lema, ["μαι", "μην"])) voz = null;
      var i = v.i_passiva;
      if (!(typeof i === "number" && i % 1 === 0 && i >= 0 && i < sigs.length))
        i = sentidoMarcado(sigsPt(v), voz === "passiva" ? ["pass."] : ["méd.", "pass."]);
      if (voz && i !== null && i < sigs.length) { sig = resumirSignificado(sigs[i]); voz = null; }
      if (voz === "media" && ["perf", "mqp"].indexOf(pg(a, "tempo")) >= 0 && pg(a, "modo") === "indicative") voz = "estado";
      a = Object.assign({}, a, { voz: voz });
      var g;
      if (a.modo === "participle" && aposArt) {
        g = L.substantivado(sig, pg(a, "tempo"), a.plural, pg(a, "genero") === "f", voz);
        info.subst = !!g;
      } else {
        g = glosaVerbo(L, sig, a);
        info.finito = !!g && ["indicative", "subjunctive", "optative", "imperative"].indexOf(a.modo) >= 0;
        info.analise = a;
        info.sig = sig;
      }
      return g ? [g, null, info] : [saida, novo, info];
    }
    if (tipo === "artigo") {
      var k = has(ARTIGO_FORMAS, forma) ? ARTIGO_FORMAS[forma] : 0;
      info.plural = k >= 2;
      info.fem_gr = k % 2 === 1;
      info.nu = tr(ARTIGOS_GLOSA[k]);
      if (L.codigo === "el" && has(ARTIGO_GREGO_MODERNO, forma)) return [ARTIGO_GREGO_MODERNO[forma], novo, info];
      return [saida, novo, info];
    }
    if (has(L.adverbiais, v.lema) && !aposArt) return [L.adverbiais[v.lema], null, info];
    if (tipo === "nome" || tipo === "adj") {
      var nucleo = resumirSignificado(sigs[0]);
      var iPref = has(SENTIDO_PREFERIDO, v.lema) ? SENTIDO_PREFERIDO[v.lema] : null;
      var escolhido = iPref !== null && iPref < sigs.length ? resumirSignificado(sigs[iPref]) : nucleo;
      var m = L.artigo_inicial ? L.artigo_inicial.exec(escolhido) : null;
      var novoNucleo = m && tipo === "nome" ? escolhido.slice(m[0].length) : escolhido;
      var cabeca = novoNucleo.split(" ")[0];
      var gArt = m && m[1] ? L.genero_do_artigo(m[1]) : null;
      info.genero = gArt ? gArt[0] : L.genero(cabeca);
      if (info.genero === undefined) info.genero = null;
      if (!m && tipo === "nome" && L.comum(cabeca)) info.genero = null;
      info.caso = a ? pg(a, "caso_certo") : (grSimples(palavra) === grSimples(v.lema) ? "nominative" : casoNomeProprio(palavra, v, td));
      info.proprio = ["nome próprio", td("nome próprio")].indexOf(v.classe || "") >= 0;
      info.plural = !!(a && a.plural_certo);
      info.so_plural = tipo === "nome" && !!L.so_plural(cabeca);
      info.gen_gr = a ? pg(a, "genero_certo") : null;
      info.sem_analise = a === null;
      if (numeral) {
        info.numeral = true;
        if (a === null && v.lema !== "εἷς") info.plural = true;  // δύο, τρεῖς: sempre plural
      }
      // Ἀθῆναι, Δελφοί: o lema já é plural ("Atenas"); não pôr no plural de novo
      var lemaPlural = /(^|[ ,])(οἱ|αἱ|τά)$/.test(v.gram || "");
      info.singular = novoNucleo;
      if (tipo === "nome" && info.plural && !lemaPlural) novoNucleo = L.plural_nome(novoNucleo, pg(info, "genero"));
      if (novoNucleo !== nucleo && saida.indexOf(nucleo) >= 0) {
        var p0 = saida.indexOf(nucleo);
        saida = saida.slice(0, p0) + novoNucleo + saida.slice(p0 + nucleo.length);
      }
    }
    return [saida, novo, info];
  }
  function formatar(modelo, x) {
    var k = modelo.indexOf("{}");
    return k < 0 ? modelo : modelo.slice(0, k) + x + modelo.slice(k + 2);
  }
  function ptInfinitivoPassado(g) {  // 'tornar-se' -> 'ter se tornado'; 'ser solto' -> 'ter sido solto'
    var ws = g.split(" ");
    if (ws[0] === "ser" && ws.length > 1) return ["ter", "sido"].concat(ws.slice(1)).join(" ");
    var refl = ws[0].endsWith("-se"), verbo = refl ? ws[0].slice(0, -3) : ws[0];
    var part = fimEm(verbo, ["ar", "er", "ir", "or", "ôr"]) ? ptConjugar(verbo, "part") : null;
    if (!part) return g;
    return ["ter"].concat(refl ? ["se"] : [], [part], ws.slice(1)).join(" ");
  }
  function concordar(L, texto, unidades, infos, tr) {
    tr = tr || idem;
    unidades = unidades.slice().sort(function (a, b) { return a[0] - b[0]; });
    var novas = unidades.slice(), n = novas.length;
    var inf = unidades.map(function (u) { return infos.get(u[0]) || {}; });
    var lema = unidades.map(function (u) { var v = (u[3] || {}).verbete; return v ? pg(v, "lema") : null; });
    function colados(k1, k2) {
      var a = Math.min(k1, k2), b = Math.max(k1, k2);
      for (var j = a; j < b; j++) if (texto.slice(unidades[j][1], unidades[j + 1][0]).trim()) return false;
      return true;
    }
    function troca(k, t) { var u = novas[k]; novas[k] = [u[0], u[1], t, u[3]]; }
    function trocaPar(i, j, ti, tj) {
      var a = novas[i], b = novas[j];
      novas[i] = [a[0], a[1], ti === undefined ? b[2] : ti, b[3]];
      novas[j] = [b[0], b[1], tj === undefined ? a[2] : tj, a[3]];
    }
    var k, j, info, i, d;
    // 0a) nome próprio em aposto, no mesmo caso: Καίσαρος Αὐγούστου -> de César Augusto
    for (k = 1; k < n; k++) {
      var c0 = inf[k].caso;
      if (inf[k].proprio && inf[k - 1].proprio && has(MODELO_CASO, c0) && inf[k - 1].caso === c0 && colados(k - 1, k)) {
        var pref0 = tr(MODELO_CASO[c0]).split("{}")[0];
        if (pref0 && novas[k][2].indexOf(pref0) === 0) troca(k, novas[k][2].slice(pref0.length));
      }
    }
    // 0) substantivo sem análise depois de artigo plural: ταῖς ἀδελφαῖς -> às irmãs
    for (k = 0; k < n; k++) {
      info = inf[k];
      if (info.tipo !== "nome" || !info.sem_analise || info.plural || info.proprio) continue;
      j = k - 1;
      while (j >= 0 && inf[j].tipo === "adj" && colados(j, k)) j--;
      if (j >= 0 && inf[j].tipo === "artigo" && inf[j].plural && colados(j, k)) {
        info.plural = true;
        if (!info.so_plural) troca(k, L.plural_nome(novas[k][2], pg(info, "genero")));
      }
    }
    // 0b) αὐτός junto de artigo + substantivo no mesmo caso: αὐτὴ ἡ γυνή -> a própria mulher (só pt)
    var Ta = PYM.AUTOS_GLOSAS[L.codigo] || null;
    if (Ta)
      for (k = 0; k < n; k++) {
        if (lema[k] !== "αὐτός" || inf[k].tipo === "adj") continue;
        var nome0 = null, art0 = null;
        if (k + 2 < n && inf[k + 1].tipo === "artigo" && inf[k + 2].tipo === "nome" && colados(k, k + 2)) {
          art0 = k + 1; nome0 = k + 2;
        } else if (k >= 2 && inf[k - 1].tipo === "nome" && inf[k - 2].tipo === "artigo" && colados(k - 2, k)) {
          art0 = k - 2; nome0 = k - 1;
        }
        var fA = nfc(nfd(unidades[k][3].grego.toLowerCase()).split(GRAVE).join(AGUDO));
        if (nome0 === null && k + 1 < n && inf[k + 1].tipo === "nome" && inf[k + 1].proprio && colados(k, k + 1) &&
            has(PYM.AUTOS_NOM_PT, fA) && (pg(inf[k + 1], "caso") === null || inf[k + 1].caso === "nominative")) {
          var iA = PYM.AUTOS_NOM_PT[fA];  // καὶ αὐτὸς Ἰησοῦς (sem artigo): o próprio Jesus
          troca(k, "");
          troca(k + 1, Ta.proprio_nome[iA].split("{}").join(novas[k + 1][2]));
          continue;
        }
        if (nome0 === null) continue;
        var la = (PRONOMES_FIXOS["αὐτός"][chaveFlexao(unidades[k][3].grego)] || []).map(chaveL);
        var lb = (ARTIGO_LEITURAS[chaveFlexao(unidades[art0][3].grego)] || []).map(chaveL);
        if (!la.some(function (x) { return lb.indexOf(x) >= 0; })) continue;  // αὐτοῦ ὁ πατήρ: o pai dele
        var g0 = pg(inf[nome0], "genero") || (inf[art0].fem_gr ? "f" : "m");
        var i0 = (inf[nome0].plural ? 2 : 0) + (g0 === "f" ? 1 : 0);
        troca(k, "");
        troca(nome0, Ta.proprio[i0].split("{}").join(novas[nome0][2]));
      }
    // 1) adjetivos
    for (k = 0; k < n; k++) {
      info = inf[k];
      if (info.tipo !== "adj") continue;
      var artigoAntes = k > 0 && inf[k - 1].tipo === "artigo" && colados(k - 1, k);
      if (info.sem_analise && artigoAntes) info.plural = pg(inf[k - 1], "plural");
      if (artigoAntes && !info.caso) {  // οἱ λόγιοι: nominativo (não vai com Φοίνικας)
        var casosA = new Set((ARTIGO_LEITURAS[chaveFlexao(unidades[k - 1][3].grego)] || []).map(function (x) { return x[0]; }));
        if (casosA.size === 1) info.caso = Array.from(casosA)[0];
      }
      var melhor = null, ds = [1, -1, 2, -2, 3, -3];
      for (d = 0; d < ds.length; d++) {
        j = k + ds[d];
        if (!(j >= 0 && j < n) || !colados(k, j)) continue;
        var ij = inf[j];
        if (ij.tipo === "nome" && pg(ij, "plural") === pg(info, "plural") &&
            (!info.caso || !ij.caso || ij.caso === info.caso)) { melhor = ij; break; }
      }
      info.junto_de = melhor;
      var v = (novas[k][3] || {}).verbete || {};
      var sigs = v.significados || [], sp = sigsPt(v), base = novas[k][2];
      if (DEMONSTRATIVOS_GR.indexOf(lema[k]) >= 0) {
        if (melhor === null) {  // sozinho: fica como pronome (deste, a este; ἥδε: esta)
          var gd = pg(info, "gen_gr");
          if ((gd === "m" || gd === "f") && (gd === "f" || info.plural) && novas[k][2]) {
            var wsd = novas[k][2].split(" ");
            wsd[wsd.length - 1] = L.flexionar_adj(wsd[wsd.length - 1], gd, pg(info, "plural"));
            troca(k, wsd.join(" "));
          }
          continue;
        }
        if (sigs.length) base = resumirSignificado(sigs[0]);
      }
      if (melhor === null && artigoAntes) {
        i = sentidoMarcado(sp, ["subst."]);
        if (i !== null && i < sigs.length) {
          base = resumirSignificado(sigs[i]);
          info.tipo = "nome";
          info.genero = L.genero(base.split(" ")[0]);
          if (info.genero === undefined) info.genero = null;
        }
      }
      if (info.plural) {
        i = sentidoMarcado(sp, ["pl."]);
        if (i !== null && i < sigs.length) {
          base = resumirSignificado(sigs[i]);
          troca(k, L.flexionar_adj(base, info.gen_gr || "m", false));
          continue;
        }
      }
      if (info.tipo === "nome") { troca(k, info.plural ? L.plural(base) : base); continue; }
      var g = info.gen_gr || "m";
      if (melhor !== null && pg(melhor, "genero") !== null) g = melhor.genero;
      if (L.codigo === "ar" && POSSESSIVOS_GR.indexOf(lema[k]) >= 0) continue;
      if (g !== "m" || info.plural || base !== novas[k][2]) troca(k, L.flexionar_adj(base, g, pg(info, "plural")));
    }
    // 2) artigos
    var contraste = false;
    for (k = 0; k < n; k++) {
      info = inf[k];
      if (info.tipo !== "artigo") continue;
      var nu = info.nu || "", palavras = novas[k][2].split(" ");
      var prox = k + 1 < n && colados(k, k + 1) ? lema[k + 1] : null;
      var k2 = k + 2;
      while (k2 < n && POSPOSITIVAS_GR.indexOf(lema[k2]) >= 0 && colados(k + 1, k2)) k2++;
      var casosArt = (ARTIGO_LEITURAS[chaveFlexao(unidades[k][3].grego)] || []).map(function (x) { return x[0]; });
      var outroCaso = k2 < n && inf[k2].caso && casosArt.length && casosArt.indexOf(inf[k2].caso) < 0;
      if ((prox === "μέν" || prox === "δέ") && L.uns_outros &&
          (k2 >= n || ["nome", "adj"].indexOf(inf[k2].tipo) < 0 || outroCaso)) {
        var jj = (info.plural ? 2 : 0) + (info.fem_gr ? 1 : 0), nv;
        if (prox === "μέν") { nv = L.uns_outros.uns[jj]; contraste = true; troca(k + 1, ""); }
        else if (contraste) nv = L.uns_outros.outros[jj];
        else nv = L.uns_outros.ele[jj];
        troca(k, nv);
        continue;
      }
      if (k + 1 < n && inf[k + 1].subst && colados(k, k + 1)) {
        if (L.sem_artigo || L.prefixo_artigo) troca(k, "");
        else if (L.artigo_subst && Object.keys(L.artigo_subst).length && has(L.artigo_subst, palavras[palavras.length - 1])) {
          palavras[palavras.length - 1] = L.artigo_subst[palavras[palavras.length - 1]];
          troca(k, palavras.join(" "));
        }
        continue;
      }
      var alvo = null, jAlvo = null;
      for (j = k + 1; j < Math.min(k + 4, n); j++) {
        var ijj = inf[j];
        if (!colados(k, j) || ["adj", "nome"].indexOf(ijj.tipo) < 0) break;
        if (ijj.tipo === "nome") { alvo = ijj; jAlvo = j; break; }
        if (pg(ijj, "junto_de") !== null) {
          alvo = ijj.junto_de;
          jAlvo = null;
          for (var x = j; x < Math.min(j + 4, n); x++) if (inf[x] === alvo) { jAlvo = x; break; }
          break;
        }
      }
      if (L.sem_artigo || L.prefixo_artigo) {
        var alvoK = jAlvo !== null ? jAlvo : (k + 1 < n && colados(k, k + 1) &&
                    ["nome", "adj"].indexOf(inf[k + 1].tipo) >= 0 ? k + 1 : null);
        var modelo = nu && novas[k][2].indexOf(nu) >= 0 ? novas[k][2].replace(nu, function () { return "{}"; }) : "{}";
        if (alvoK === null) continue;
        troca(k, "");
        if (L.prefixo_artigo) {
          var ate = alvoK + 1 + (alvoK + 1 < n && inf[alvoK + 1].tipo === "adj" && colados(alvoK, alvoK + 1) ? 1 : 0);
          for (var y = k + 1; y < ate; y++) {
            var w = novas[y][2];
            if (w && !w.startsWith(L.prefixo_artigo) && ["nome", "adj"].indexOf(inf[y].tipo) >= 0 &&
                !inf[y].proprio && POSSESSIVOS_GR.indexOf(lema[y]) < 0 && lema[y] !== "αὐτός")  // الرجل نفسه
              troca(y, L.prefixo_artigo + w);
          }
        }
        if (modelo !== "{}") troca(alvoK, formatar(modelo, novas[alvoK][2]));
        continue;
      }
      var ultimaP = palavras[palavras.length - 1];
      if (!palavras.length || !L.artigos || L.artigos.indexOf(ultimaP) < 0) continue;
      if (k > 0 && k + 1 < n && inf[k - 1].tipo === "nome" && inf[k + 1].tipo === "adj" &&
          pg(inf[k + 1], "junto_de") === inf[k - 1] && colados(k - 1, k + 1) && palavras.length === 1) {
        troca(k, "");
        continue;
      }
      if (!L.art_com_proprio && alvo !== null && alvo.proprio && jAlvo === k + 1) {
        troca(k, novas[k][2].slice(0, novas[k][2].length - ultimaP.length).replace(/\s+$/, ""));
        continue;
      }
      if (!L.art_com_possessivo && palavras.length === 1) {
        var temPoss = false;
        for (x = k + 1; x < Math.min(k + 4, n); x++) if (colados(k, x) && POSSESSIVOS_GR.indexOf(lema[x]) >= 0) temPoss = true;
        if (temPoss) { troca(k, ""); continue; }
      }
      if (alvo !== null && pg(alvo, "genero") !== null) {
        var art = L.artigo(alvo.genero, info.plural || alvo.so_plural);
        if (art) { palavras[palavras.length - 1] = art; troca(k, palavras.join(" ")); }
      }
    }
    // 2b) ἐκείνῃ τῇ ἡμέρᾳ: o demonstrativo leva a preposição do artigo (àquele dia)
    if (["pt", "es", "it"].indexOf(L.codigo) >= 0)
      for (k = 0; k < n - 2; k++) {
        if (DEMONSTRATIVOS_GR.indexOf(lema[k]) >= 0 && inf[k + 1].tipo === "artigo" &&
            pg(inf[k], "junto_de") === inf[k + 2] && colados(k, k + 2)) {
          var pal2 = novas[k + 1][2].split(" ");
          if (pal2.length && L.artigos && L.artigos.indexOf(pal2[pal2.length - 1]) >= 0) {
            troca(k, pal2.slice(0, -1).concat([novas[k][2]]).join(" ").trim());
            troca(k + 1, "");
          }
        }
      }
    // 3) adjetivo e substantivo na ordem do idioma
    k = 0;
    while (k + 1 < n) {
      var ia = inf[k], ib = inf[k + 1];
      if (L.adj_depois && ia.tipo === "adj" && ib.tipo === "nome" && pg(ia, "junto_de") === ib &&
          (!ia.caso || !ib.caso || ia.caso === ib.caso) && pg(ia, "plural") === pg(ib, "plural") && colados(k, k + 1) &&
          !(L.antepostos || new Set()).has(novas[k][2].split(" ")[0].toLowerCase())) {
        trocaPar(k, k + 1);
        k += 2;
        continue;
      }
      k += 1;
    }
    // 3a) numeral + substantivo em coreano (두 아이), russo (два ребёнка) e árabe (طفلان)
    if (["ko", "ru", "ar"].indexOf(L.codigo) >= 0)
      for (k = 0; k < n; k++) {
        if (!inf[k].numeral || !novas[k][2]) continue;
        j = k + 1 < n && inf[k + 1].tipo === "nome" && colados(k, k + 1) ? k + 1 :
          k > 0 && inf[k - 1].tipo === "nome" && colados(k - 1, k) ? k - 1 : null;
        if (j === null) continue;
        var sgN = inf[j].singular || "", txN = novas[j][2];
        var prefN = L.prefixo_artigo && txN.startsWith(L.prefixo_artigo) ? L.prefixo_artigo : "";
        var restoN = txN.slice(prefN.length);
        if (restoN !== sgN && restoN !== L.plural_nome(sgN, pg(inf[j], "genero"))) continue;
        var rN = numeralENome(L, novas[k][2], prefN ? prefN + sgN : sgN, pg(inf[j], "genero"), pg(inf[j], "plural"));
        if (rN) {
          troca(k, rN[0]);
          if (rN[1] !== null) troca(j, rN[1]);
        }
      }
    // 3b) numeral depois do substantivo vai para antes: παῖδες δύο -> duas crianças
    for (k = 0; k < n - 1; k++)
      if (inf[k].tipo === "nome" && inf[k + 1].numeral && colados(k, k + 1) &&
          (pg(inf[k + 1], "junto_de") === inf[k] || inf[k + 1].tipo === null))
        trocaPar(k, k + 1);
    if (!L.adj_depois) {
      for (k = 1; k + 1 < n; k++)
        if (inf[k].tipo === "artigo" && novas[k][2] === "" && inf[k - 1].tipo === "nome" &&
            inf[k + 1].tipo === "adj" && pg(inf[k + 1], "junto_de") === inf[k - 1]) trocaPar(k - 1, k + 1);
    }
    if (!L.art_com_possessivo && L.adj_depois) {
      for (k = n - 1; k > 0; k--) {
        j = k - 1;
        while (j > 0 && novas[j][2] === "" && colados(j, k)) j--;
        if (POSSESSIVOS_GR.indexOf(lema[k]) >= 0 && inf[j].tipo === "nome" && colados(j, k) &&
            pg(inf[k], "junto_de") === inf[j]) trocaPar(j, k, L.possessivo_curto(novas[k][2]));
      }
    }
    if (L.codigo === "el") {
      for (k = 0; k < n; k++) {
        if (inf[k].tipo !== "artigo") continue;
        var formaA = formaAguda((novas[k][3] || {}).grego || "");
        var caso = has(CASO_ARTIGO, formaA) ? CASO_ARTIGO[formaA] : null, run = [];
        for (j = k + 1; j < Math.min(k + 4, n); j++) {
          if (!colados(k, j) || ["adj", "nome"].indexOf(inf[j].tipo) < 0) break;
          run.push(j);
          if (inf[j].tipo === "nome") break;
        }
        if (!run.length || inf[run[run.length - 1]].tipo !== "nome") continue;
        var nome = inf[run[run.length - 1]];
        if (caso === null) caso = nome.caso || "nominative";
        var gg = nome.genero || (inf[k].fem_gr ? "f" : "m"), pl = !!inf[k].plural;
        if (novas[k][2]) troca(k, L.artigo_caso(caso, gg, pl));
        run.forEach(function (jr) {
          troca(jr, L.no_caso(novas[jr][2], inf[jr].tipo === "adj" ? gg : pg(nome, "genero"), caso, pl, inf[jr].tipo === "adj"));
        });
      }
      for (k = 1; k < n; k++) {
        var wk = novas[k][2], ant = novas[k - 1][2];
        if (inf[k].tipo === "artigo" && colados(k - 1, k) && ant.endsWith("σε") &&
            (ant === "σε" || ant.endsWith(" σε")) && wk) {
          var antes = ant.slice(0, -2).replace(/\s+$/, "");
          var junto = wk.startsWith("στ") ? wk : "σ" + wk;
          novas[k - 1] = [novas[k - 1][0], novas[k - 1][1], antes, novas[k - 1][3]];
          troca(k, junto);
        }
      }
    }
    // 4) εἰσβαίνω εἰς: entrar "no"
    if (L.em_entrar)
      for (k = 1; k < n; k++)
        if (lema[k] === "εἰς" && iniEm(lema[k - 1] || "", ["εἰσ", "ἐμ", "ἐν"]) && inf[k - 1].tipo === "verbo" &&
            colados(k - 1, k)) troca(k, L.em_entrar);
    // 5) εἰμί + lugar: estar
    if (L.estar)
      for (k = 0; k < n - 1; k++) {
        var an = inf[k].analise;
        if (lema[k] === "εἰμί" && an && LUGAR_ESTAR.indexOf(lema[k + 1]) >= 0 && colados(k, k + 1)) {
          var ge = glosaVerbo(L, L.estar, an);
          if (ge) troca(k, ge);
        }
      }
    {
      // 5b) infinitivo aoristo depois de verbo de dizer ou pensar: passado (dizem ter se tornado)
      for (k = 0; k < n; k++) {
        var aI = inf[k].analise;
        if (!aI || aI.modo !== "infinitive" || !novas[k][2]) continue;
        var tI = aI.tempo || (tempoNominal(unidades[k][3].grego, lema[k] || "", "infinitive") === "aorist" ? "aor" : null);
        if (tI !== "aor") continue;
        var dsI = [-1, -2, -3, -4, 1, 2];
        for (d = 0; d < dsI.length; d++) {
          j = k + dsI[d];
          if (!(j >= 0 && j < n) || /[.,;:·!?;\n]/.test(texto.slice(unidades[Math.min(j, k)][1], unidades[Math.max(j, k)][0])))
            continue;
          if (inf[j].finito && PYM.VERBOS_DIZER_GR.indexOf(lema[j]) >= 0) {
            var sujI = null;  // o acusativo antes do infinitivo (Φοίνικας ... γενέσθαι)
            for (var xI = k - 1; xI > Math.max(-1, k - 6); xI--) {
              if (/[.,;:·!?;\n]/.test(texto.slice(unidades[xI][1], unidades[k][0]))) break;
              if (inf[xI].tipo === "nome" && inf[xI].caso === "accusative") {
                sujI = [pg(inf[xI], "genero"), !!inf[xI].plural]; break;
              }
            }
            troca(k, infinitivoPassado(L, novas[k][2], sujI));
            break;
          }
        }
      }
      // 5c) verbo com συν- e o dativo de αὐτός: συνεπορεύετο αὐτοῖς -> viajava junto com eles
      for (k = 1; k < n; k++) {
        var fS = nfc(nfd(((unidades[k][3] || {}).grego || "").toLowerCase()).split(GRAVE).join(AGUDO));
        if (Ta && lema[k] === "αὐτός" && has(AUTOS_FORMAS, fS) && AUTOS_FORMAS[fS][0] === "dative" && inf[k - 1].finito &&
            colados(k - 1, k) && ["συν", "συμ", "συγ", "συλ", "συσ"].some(function (x) { return grSimples(lema[k - 1] || "").startsWith(x); })) {
          var com = Ta.com[AUTOS_FORMAS[fS][1]], vw = novas[k - 1][2].split(" ");
          if (com.split(" ")[0] === vw[vw.length - 1] && com.indexOf(" ") >= 0)
            com = com.slice(com.indexOf(" ") + 1);  // reiste mit + mit ihnen -> reiste mit ihnen
          else if (L.codigo === "ar" && vw[vw.length - 1].startsWith("مع") && vw.length > 1)
            troca(k - 1, vw.slice(0, -1).join(" "));  // كان يسافر معه + معهم
          troca(k, com);
          if (L.objeto_antes || L.codigo === "zh") trocaPar(k - 1, k);  // 彼らと 共に旅していた
          inf[k].caso = null;
        }
      }
    }
    // 6) pronome átono antes do verbo
    for (k = 1; k < n; k++) {
      if (inf[k].tipo !== "pronome" || ["accusative", "dative"].indexOf(inf[k].caso) < 0 ||
          !inf[k - 1].finito || !colados(k - 1, k)) continue;
      if (L.objeto_antes) { trocaPar(k - 1, k); continue; }
      var atono = has(L.atonos, novas[k][2]) ? L.atonos[novas[k][2]] : null;
      if (!atono || iniEm(novas[k - 1][2], ["que ", "qui ", "che "])) continue;
      if (L.atonos_acus.has(atono) && inf[k].caso !== "accusative") continue;
      var a2 = novas[k - 1][2];
      if (L.codigo === "fr" && /^[aeiouhâéèêîôûœ]/.test(a2) && ["me", "te", "le", "la"].indexOf(atono) >= 0) {
        trocaPar(k - 1, k, atono[0] + "'" + a2, "");
        continue;
      }
      trocaPar(k - 1, k, atono);
    }
    // 6b) τε... καί: um "e" só
    for (k = 0; k < n; k++) {
      if (lema[k] !== "τε") continue;
      for (j = k + 1; j < Math.min(k + 9, n); j++) {
        if (/[.,;:·!?;\n]/.test(texto.slice(novas[j - 1][1], novas[j][0]))) break;
        if (lema[j] === "καί") { troca(k, ""); break; }
      }
    }
    // 7) δέ, γάρ, οὖν no começo da oração; depois de artigo, também μέν e δή
    // (ὁ μὲν οὖν πρεσβύτερος -> por um lado então o mais velho)
    for (var s0 = 0; s0 < n - 1; s0++) {
      if (s0 > 0 && !/[.,;:·!?;\n]/.test(texto.slice(novas[s0 - 1][1], novas[s0][0]))) continue;
      var mover = POSPOSITIVAS.concat(inf[s0].tipo === "artigo" ? ["μέν", "δή"] : []);
      j = s0 + 1;
      while (j < n && mover.indexOf(lema[j]) >= 0 && colados(j - 1, j)) j++;
      if (j > s0 + 1) {
        var pares = novas.slice(s0, j).map(function (u) { return [u[2], u[3]]; });
        pares = pares.slice(1).concat(pares.slice(0, 1));
        for (var x = s0; x < j; x++) novas[x] = [novas[x][0], novas[x][1], pares[x - s0][0], pares[x - s0][1]];
      }
    }
    return novas;
  }

  // ---- tradução aproximada (igual a glosa_aproximada e contrair_glosa)
  Dicionario.prototype.analisesForma = function (p, v) {
    if (!this.flexoes || !v) return [];
    var ids = [], outros = [], an = this.flexoes.analises;
    function num(i) { return String(i).split(",").filter(function (x) { return /^\d+$/.test(x); }).map(Number); }
    this.flexionadas(p, true).forEach(function (x) {
      (x[0] === v ? ids : outros).push.apply(x[0] === v ? ids : outros, num(x[2]));
    });
    if (!ids.length && ((v.classe || "") === "verbo" || v.classe === this._td("verbo"))) ids = outros;
    if (!ids.length && grSimples(p) !== grSimples(v.lema || ""))
      this.flexionadas(p, false).forEach(function (x) { if (x[0] === v) ids.push.apply(ids, num(x[2])); });
    return ids.filter(function (i) { return i >= 0 && i < an.length; })
      .map(function (i) { return an[i].split(/\s+/).filter(Boolean); });
  };
  Dicionario.prototype._td = function (t) { return t; };
  function ehMaiusculaInicial(p) { var c = Array.from(p)[0]; return !!c && c !== c.toLowerCase() && c === c.toUpperCase(); }
  function glosaAproximada(texto, dic, indice, tr, td) {
    tr = tr || idem; td = td || idem;
    if (dic) dic._td = td;
    var unidades = [], exprs = indice ? acharExpressoes(texto, indice) : [];
    exprs.forEach(function (m) {
      var e = m.expressao;
      unidades.push([m.inicio, m.fim, e.literal || e.expressao,
                     { grego: texto.slice(m.inicio, m.fim), verbete: null, expressao: e }]);
    });
    var ocupado = exprs.map(function (m) { return [m.inicio, m.fim]; });
    var fimExpr = exprs.map(function (m) { return m.fim; });
    var regente = null;
    var L = dic ? (LINGUAS[dic.idioma || "pt"] || null) : null, morf = L !== null;
    var infos = new Map(), r;
    palavrasComPosicao(texto).forEach(function (p) {
      var ini = p[0], fim = p[1], palavra = p[2];
      if (ocupado.some(function (o) { return o[0] <= ini && ini < o[1]; })) return;
      if (fimExpr.some(function (f) { return f <= ini; })) {
        fimExpr = fimExpr.filter(function (f) { return f > ini; });
        regente = null;
      }
      var busca = palavra, prox = texto.slice(fim, fim + 1);
      if (ELISAO_MARCAS.indexOf(prox) >= 0 && has(ELISOES, palavra.toLowerCase())) {
        busca = ELISOES[palavra.toLowerCase()];
        fim += 1;
      }
      var formaM = palavra;
      var depoisArtigo = morf && unidades.length > 0 &&
                           (infos.get(unidades[unidades.length - 1][0]) || {}).tipo === "artigo";
      var bj = buscaJonica(dic, busca, depoisArtigo);
      busca = bj[0];
      var v = bj[1];
      if (busca !== palavra && ELISAO_MARCAS.indexOf(prox) < 0) formaM = busca;
      v = corrigirVerbete(dic, busca, v, depoisArtigo);
      var aFem = null;  // análise imposta pelo contexto
      if (v && dic.flexoes && genitivoJonico(palavra, busca))
        aFem = escolherAnalise(dic.analisesForma(busca, v).filter(function (x) { return tem(x, "genitive"); }),
                               busca, v.lema);
      var vMai = morf ? maiuscula(dic, palavra, v, texto.slice(0, ini)) : null;
      if (vMai) {  // Φοίνικας: fenícios (a análise vem da forma de φοῖνιξ)
        if (dic.flexoes) aFem = escolherAnalise(dic.analisesForma(busca, v), busca, v.lema);
        v = vMai;
      }
      if (v && morf && v.lema === "αὐτός")
        v = autos(v, L, palavra, texto.slice(0, ini), infos, unidades);
      if (v && morf && has(FEMININO_COMUM, v.lema) && artigoFeminino(infos, unidades)) {
        var fem = dic._porLema.get(FEMININO_COMUM[v.lema]);
        if (fem) {
          if (dic.flexoes) aFem = escolherAnalise(dic.analisesForma(busca, v), busca, v.lema);
          v = Object.assign({}, v, { significados: fem.significados });
        }
      }
      if (!v && morf && dic.flexoes) {
        var pm = participioMorf(dic, palavra);
        if (!pm[0]) pm = infinitivoMorf(dic, palavra);
        if (!pm[0]) pm = compostoMorf(dic, palavra);
        var fsJ = [palavra].concat(atico(palavra));
        for (var q = 0; q < fsJ.length && !pm[0]; q++) pm = lemaProvavelMorf(dic, fsJ[q]);
        if (pm[0]) {
          r = glosaMorf(L, dic, palavra, pm[0], regente, pm[1], aposArtigo(infos, unidades), null, tr, td);
          regente = r[1]; infos.set(ini, r[2]);
          unidades.push([ini, fim, r[0], { grego: palavra, verbete: pm[0], expressao: null }]);
          return;
        }
      }
      if (!v) {
        unidades.push([ini, fim, ehMaiusculaInicial(palavra) ? transliterar(palavra) : "[" + palavra + "]",
                       { grego: palavra, verbete: null, expressao: null }]);
        regente = null;
        return;
      }
      if (morf) {
        var antesRegente = regente;
        r = glosaMorf(L, dic, formaM, v, regente, aFem, aposArtigo(infos, unidades),
                      conjuncaoAntes(texto, unidades, ini), tr, td);
        if (antesRegente === null && genitivoJonico(palavra, busca)) {
          r[0] = tr(MODELO_CASO.genitive).split("{}").join(r[0]);  // ἱστορίης: de investigação
          r[2].caso = "genitive";
        }
        infos.set(ini, r[2]);
      } else r = glosaFlexionada(dic, formaM, v, regente, tr, td);
      regente = r[1];
      unidades.push([ini, fim, r[0], { grego: palavra, verbete: v, expressao: null }]);
    });
    if (morf) unidades = concordar(L, texto, unidades, infos, tr);
    unidades.sort(function (a, b) { return a[0] - b[0]; });
    var seg = [], pos = 0;
    unidades.forEach(function (u) {
      if (u[0] > pos) {
        var entre = texto.slice(pos, u[0]);
        if (!u[2]) entre = entre.replace(/ +$/, "");
        else if (seg.length && seg[seg.length - 1][0] === "" &&
                 (seg.length < 2 || /[ \n]$/.test(seg[seg.length - 2][0]) ||
                  !seg.map(function (s) { return s[0]; }).join(""))) entre = entre.replace(/^ +/, "");
        seg.push([entre, null]);
      }
      seg.push([u[2], u[3]]);
      pos = u[1];
    });
    if (pos < texto.length) seg.push([texto.slice(pos), null]);
    return contrairGlosa(seg, tr, dic ? dic.idioma : "pt");
  }
  // aplica as contrações do idioma às glosas das palavras ("de o" -> "do"); igual a contrair_glosa
  function contrairGlosa(seg, tr, idioma) {
    var regras = regrasContracao(tr || idem);
    if (!regras.length) return seg;
    seg = seg.map(function (s) { return [s[0], s[1]]; });
    var pronomes = (idioma || "pt") === "pt" ? CONTRACAO_PRONOME_PT.split("|").map(function (r) {
      var k = r.indexOf(">");
      return k >= 0 ? [r.slice(0, k), r.slice(k + 1), false] : [r, "", false];
    }) : [];
    seg.forEach(function (s, i) {
      if (!s[1] || !s[1].verbete) return;
      var prox = null;
      if (i + 2 < seg.length && seg[i + 1][1] === null && seg[i + 1][0] === " " && seg[i + 2][1]) prox = seg[i + 2][0];
      var lemaS = s[1].verbete.lema, ehDem = DEMONSTRATIVOS_GR.indexOf(lemaS) >= 0;
      if ((idioma || "pt") === "pt" && ehDem)
        for (var q = 0; q < pronomes.length; q++)
          if (s[0] === pronomes[q][0] || s[0].indexOf(pronomes[q][0] + " ") === 0) {
            s[0] = pronomes[q][1] + s[0].slice(pronomes[q][0].length); break;  // "de este" -> "deste"
          }
      if ((lemaS === "ὁ" || lemaS === "αὐτός" || ehDem) && i >= 2 && seg[i - 1][1] === null && seg[i - 1][0] === " " &&
          seg[i - 2][1] && seg[i - 2][0]) {
        var t2 = seg[i - 2][0], ke = t2.lastIndexOf(" ");
        var antesP = ke >= 0 ? t2.slice(0, ke) : "", ultima = ke >= 0 ? t2.slice(ke + 1) : t2;
        var junto = ultima + " " + s[0], lista = lemaS === "ὁ" ? regras : pronomes, achou = null;
        for (var k = 0; k < lista.length && !achou; k++)
          if (!/ \*$/.test(lista[k][0]) && lista[k][0] === junto && (!lista[k][2] || (prox && ehVogal(prox[0]))))
            achou = lista[k];
        if (achou) {
          seg[i - 2][0] = (antesP ? antesP + " " : "") + achou[1]; seg[i - 1][0] = ""; s[0] = "";
          if (/'$/.test(achou[1]) && prox) seg[i + 1][0] = "";
          return;
        }
      }
      for (var j = 0; j < regras.length; j++) {
        var antes = regras[j][0], depois = regras[j][1], vogal = regras[j][2];
        if (/ \*$/.test(antes)) {
          var pre = antes.slice(0, -1);
          if (s[0].indexOf(pre) !== 0 || s[0].length <= pre.length) continue;
          var resto = s[0].slice(pre.length);
          if (vogal && !ehVogal(resto[0])) continue;
          s[0] = depois.split("*").join(resto);
          break;
        }
        if (s[0] !== antes) continue;
        if (vogal && !(prox && ehVogal(prox[0]))) continue;
        s[0] = depois;
        if (/'$/.test(depois) && prox) seg[i + 1][0] = "";
        break;
      }
    });
    return seg;
  }

  // ------------------------------------------------------------ quadro
  // ==== Análise gramatical (igual a analise_gramatical em ploion.py) ====
  var CLASSES_GRAM = PYM.CLASSES_GRAM, ROTULO_CLASSE_GRAM = PYM.ROTULO_CLASSE_GRAM, CORES_GRAM = PYM.CORES_GRAM;
  var ABREV_CASO = PYM.ABREV_CASO, ABREV_PESSOA = PYM.ABREV_PESSOA, CAMPOS_LEITURA = PYM.CAMPOS_LEITURA;
  var TOKENS_CAMPO = PYM._TOKENS_CAMPO, TEMPO_EN = PYM._TEMPO_EN, DIALETOS_FLEXAO = PYM.DIALETOS_FLEXAO;
  var PREP_CASOS = PYM.PREP_CASOS, ARTIGO_LEITURAS = PYM.ARTIGO_LEITURAS, RELATIVO_LEITURAS = PYM.RELATIVO_LEITURAS;
  var GENERO_ARTIGO = PYM._GENERO_ARTIGO, POSPOSITIVAS_GR = PYM.POSPOSITIVAS_GR, PREVERBIOS_GR = PYM.PREVERBIOS_GR;
  var PRONOMES_FIXOS = PYM.PRONOMES_FIXOS, NAO_COMPOSTOS = PYM.NAO_COMPOSTOS, FIM_PARTICIPIO = PYM._FIM_PARTICIPIO, FIM_NOME = PYM._FIM_NOME;
  var CLASSE_DO_DIC = PYM._CLASSE_DO_DIC, COLS_GENERO = PYM._COLS_GENERO, LINHAS_CASOS = PYM._LINHAS_CASOS;
  var VOGAIS_LISTA = ["α", "ε", "η", "ι", "ο", "υ", "ω"];
  function emLista(x, l) { return l.indexOf(x) >= 0; }
  function grSimplesIota(s, troca) {
    return s.toLowerCase().normalize("NFD").replace(/ͅ/g, troca).replace(/\p{Mn}/gu, "").replace(/ς/g, "σ");
  }
  function ehVogalGr(c) { return emLista(c, VOGAIS_LISTA); }
  function chaveL(l) { return l.map(function (x) { return x === null ? "" : x; }).join("|"); }
  function classeGramatical(v, leituras, td) {
    td = td || idem;
    if (!v) return "outra";
    var c = v.classe || "", i;
    for (i = 0; i < CLASSE_DO_DIC.length; i++)
      if (c === CLASSE_DO_DIC[i][0] || c === td(CLASSE_DO_DIC[i][0])) return CLASSE_DO_DIC[i][1];
    var gram = v.gram || "";
    if (ARTIGO_NA_GRAM.test(gram)) return "substantivo";
    if (/-[οόέ]ν(?=$|[\s,;.)])|-[έε]ς(?=$|[\s,;.)])/.test(gram)) return "adjetivo";
    leituras = leituras || [];
    if (leituras.some(function (l) { return l[5]; })) return "verbo";
    if (leituras.some(function (l) { return l[3] && l[4]; })) return "adjetivo";
    if (leituras.some(function (l) { return l[3]; })) return "substantivo";
    return "outra";
  }
  function leiturasDe(tokens) {
    var t = new Set(tokens);
    function vals(campo) {
      var r = TOKENS_CAMPO[campo].filter(function (x) { return t.has(x); });
      return r.length ? r : [null];
    }
    var voz;
    if (t.has("mediopassive") || (t.has("middle") && t.has("passive"))) voz = "mediopassive";
    else voz = ["active", "middle", "passive"].filter(function (x) { return t.has(x); })[0] || null;
    var tempo = vals("tempo")[0], modo = vals("modo")[0], out = [];
    var pessoas = vals("pessoa"), numeros = vals("numero"), pares = [];
    if (modo === "infinitive" || modo === "participle") {
      pessoas = [null];
      if (modo === "infinitive") return [[tempo, modo, voz, null, null, null, null]];
    }
    if (pessoas.length > 1 && pessoas.length === numeros.length)
      pessoas.forEach(function (p, i) { pares.push([p, numeros[i]]); });
    else pessoas.forEach(function (p) { numeros.forEach(function (n) { pares.push([p, n]); }); });
    vals("caso").forEach(function (c) { vals("genero").forEach(function (g) {
      pares.forEach(function (pn) { out.push([tempo, modo, voz, c, g, pn[0], pn[1]]); });
    }); });
    return out;
  }
  function ordemLeitura(l) {
    return l.map(function (x, i) {
      var k = TOKENS_CAMPO[CAMPOS_LEITURA[i]].indexOf(x);
      return k >= 0 ? k : 99;
    });
  }
  function cmpArr(a, b) {
    for (var i = 0; i < Math.min(a.length, b.length); i++) if (a[i] !== b[i]) return a[i] < b[i] ? -1 : 1;
    return a.length - b.length;
  }
  function unicasLeituras(ls) {
    var vistos = new Set(), out = [];
    ls.forEach(function (l) { var k = chaveL(l); if (!vistos.has(k)) { vistos.add(k); out.push(l); } });
    return out;
  }
  function podarLeituras(ls) {
    var u = unicasLeituras(ls);
    function contida(a, b) {
      if (chaveL(a) === chaveL(b)) return false;
      for (var i = 0; i < a.length; i++) if (!(a[i] === null || a[i] === b[i])) return false;
      return true;
    }
    return u.filter(function (a) { return !u.some(function (b) { return contida(a, b); }); })
      .map(function (l, i) { return [l, i]; })
      .sort(function (x, y) { return cmpArr(ordemLeitura(x[0]), ordemLeitura(y[0])) || x[1] - y[1]; })
      .map(function (x) { return x[0]; });
  }
  function textoLeitura(l) { return l.filter(function (x) { return x; }).join(" "); }
  function generosLexicais(v) {
    var gram = v.gram || "", re = /(?:^|[\s,;(])(ὁ|ἡ|τό|οἱ|αἱ|τά)(?=$|[\s,;)])/g, m, out = [];
    while ((m = re.exec(gram)) !== null) {
      var g = GENERO_ARTIGO[m[1]];
      if (out.indexOf(g) < 0) out.push(g);
    }
    return out;
  }
  function tempoNominal(forma, lema, modo) {
    var f = grSimples(forma), l = grSimples(lema), raiz = grRaizLema(l);
    if (/θησ(ομεν|εσθαι)/.test(f)) return "future";
    if (/θ(εισ|εντ|ηναι)/.test(f)) return "aorist";
    if (/κ(ωσ|οτ|υι|εναι)/.test(f) && !l.endsWith("κω")) return "perfect";
    if (raiz && f.startsWith(raiz)) {
      var resto = f.slice(raiz.length);
      if (["σ", "ξ", "ψ"].indexOf(resto.slice(0, 1)) >= 0 && !/[σξψ]$/.test(raiz))
        return resto.slice(1, 2) === "α" ? "aorist" : "future";
      return "present";
    }
    if (grReduplicacao(f, l)) return "perfect";
    if (/[σξψ]α(σ|ντ|σα|μεν|ι$|σθαι)/.test(f)) return "aorist";
    if (/[σξψ](ων$|οντ|ουσ|ομεν|ειν$|εσθαι)/.test(f)) return "future";
    return null;
  }
  function leiturasParticipio(palavra) {
    var s = grSimplesIota(palavra, "ι");
    for (var i = 0; i < FIM_PARTICIPIO.length; i++) {
      var fim = FIM_PARTICIPIO[i][0];
      if (s.endsWith(fim) && s.length > fim.length + 1) return FIM_PARTICIPIO[i].slice(1);
    }
    return [];
  }
  function leiturasTerminacao(palavra, lema) {
    var f = grSimplesIota(palavra, "!"), l = grSimples(lema);
    if (f.replace(/!/g, "") === l) return [];
    for (var i = 0; i < FIM_NOME.length; i++) {
      var fim = FIM_NOME[i][0];
      if (f.endsWith(fim) && f.length > fim.length + 1 && !l.endsWith(fim.replace(/!/g, "")))
        return FIM_NOME[i].slice(1);
    }
    return [];
  }
  function leiturasAnalises(dic, palavra, v) {
    var as = semDuais(dic && dic.flexoes ? dic.analisesForma(palavra, v) : [])
      .filter(function (a) { return !tem(a, "comparative") && !tem(a, "superlative"); });
    var semDial = as.filter(function (a) { return !DIALETOS_FLEXAO.some(function (d) { return tem(a, d); }); });
    var out = [], lista = semDial.length ? semDial : as;
    var ehTempo = function (t) { return GR_TEMPOS.some(function (x) { return x[0] === t; }); };
    var soTempo = lista.filter(function (a) { return a.length && a.every(ehTempo); });
    if (soTempo.length && soTempo.length < lista.length)  // γενέσθαι: o tempo solto vai para as outras
      lista = lista.filter(function (a) { return soTempo.indexOf(a) < 0 && !soTempo.some(function (b) { return chaveL(b) === chaveL(a); }); })
        .map(function (a) { return a.some(ehTempo) ? a : soTempo[0].slice(0, 1).concat(a); });
    lista.forEach(function (a) { out.push.apply(out, leiturasDe(a)); });
    return out;
  }
  function leiturasPalavra(dic, palavra, v, classe, td) {
    td = td || idem;
    var ls, i;
    if (classe === "artigo") {
      ls = ARTIGO_LEITURAS[chaveFlexao(palavra)] || [];
      return [ls.map(function (x) { return [null, null, null, x[0], x[1], null, x[2]]; }), false];
    }
    if (has(PRONOMES_FIXOS, v.lema)) {
      var fx = PRONOMES_FIXOS[v.lema][chaveFlexao(palavra)];
      if (fx && fx.length) return [fx.map(function (x) { return [null, null, null, x[0], x[1], null, x[2]]; }), false];
    }
    var leituras = leiturasAnalises(dic, palavra, v);
    var igualLema = grSimples(palavra) === grSimples(v.lema || "");
    if (PYM.REFLEXIVOS_GEN.indexOf(v.lema) >= 0 && igualLema)
      return [[[null, null, null, "genitive", "masculine", null, "singular"],
               [null, null, null, "genitive", "feminine", null, "singular"]], false];
    if (classe === "verbo") {
      var novas = [];
      leituras.forEach(function (l) {
        var tempo = l[0], modo = l[1];
        if (tempo === null && modo === "indicative") {
          tempo = TEMPO_EN[tempoVerbo(dic, palavra, v.lema)] || null;
          if (leituras.some(function (x) { return x[0] && x[1] === modo && x[5] === l[5] && x[6] === l[6]; })) return;
        }
        if (tempo === null && (modo === "participle" || modo === "infinitive")) tempo = tempoNominal(palavra, v.lema, modo);
        if (modo === "participle" && l[3] === null) {
          var ps = leiturasParticipio(palavra).filter(function (p) { return l[4] === null || l[4] === p[1]; });
          if (ps.length) {
            ps.forEach(function (p) { novas.push([tempo, modo, l[2], p[0], p[1], null, p[2]]); });
            return;
          }
        }
        novas.push([tempo, modo].concat(l.slice(2)));
      });
      leituras = novas;
      if (!leituras.length && igualLema) {
        var voz = /(μαι|μην)$/.test(v.lema) ? "mediopassive" : "active";
        leituras = [["present", "indicative", voz, null, null, "first-person", "singular"]];
      }
      return [podarLeituras(leituras), false];
    }
    if (classe === "substantivo" || classe === "adjetivo" || classe === "pronome") {
      var generos = classe === "substantivo" ? generosLexicais(v) : [];
      if (!leituras.length && igualLema) {
        var gs = generos.length ? generos : (classe === "adjetivo" ? ["masculine"] : [null]);
        var n = classe === "pronome" ? null : "singular";
        leituras = gs.map(function (x) { return [null, null, null, "nominative", x, null, n]; });
      }
      var indecl = !leituras.length && (v.gram || "").indexOf("indecl") >= 0;
      var term = false;
      if (!leituras.length && !indecl && classe !== "pronome") {
        leituras = leiturasTerminacao(palavra, v.lema).map(function (x) { return [null, null, null, x[0], x[1], null, x[2]]; });
        var cl = v.classe || "";
        if ((cl === "nome próprio" || cl === td("nome próprio")) && !/(οἱ|αἱ|τά)$/.test(v.gram || "") &&
            leituras.some(function (l) { return l[6] === "singular"; }))
          leituras = leituras.filter(function (l) { return l[6] === "singular"; });
        if (leituras.length) term = true;
      }
      if (generos.length) {
        var exp = [];
        leituras.forEach(function (l) {
          (l[4] ? [l[4]] : generos).forEach(function (x) { exp.push(l.slice(0, 4).concat([x], l.slice(5))); });
        });
        leituras = unicasLeituras(exp);
      }
      var neutros = [];
      leituras.forEach(function (l) {
        if (l[4] === "neuter" && (l[3] === "nominative" || l[3] === "accusative"))
          ["nominative", "accusative"].forEach(function (c) { neutros.push(l.slice(0, 3).concat([c], l.slice(4))); });
      });
      leituras = unicasLeituras(leituras.concat(neutros));
      return [term ? leituras : podarLeituras(leituras), indecl, term];
    }
    return [[], false];
  }
  function preverbio(dic, lema, td) {
    if (!dic || NAO_COMPOSTOS.has(lema)) return null;
    if (!dic._raizesVerbais) {
      var raizes = new Map();
      dic.verbetes.forEach(function (v) {
        if (classeGramatical(v, null, td) === "verbo" && ordemFonte(v) <= 1) {
          var k = grSimples(v.lema);
          if (!raizes.has(k)) raizes.set(k, v);
        }
      });
      dic._raizesVerbais = raizes;
    }
    var l = grSimples(lema), cands = [];
    PREVERBIOS_GR.forEach(function (p) {
      [p[1]].concat(p[2], p[3]).forEach(function (vr) { cands.push([p[0], p[1], vr, p[2].indexOf(vr) >= 0]); });
    });
    cands.sort(function (a, b) { return b[2].length - a[2].length || (a[2] < b[2] ? -1 : a[2] > b[2] ? 1 : 0); });
    for (var i = 0; i < cands.length; i++) {
      var prep = cands[i][0], cheia = cands[i][1], vr = cands[i][2], elidida = cands[i][3];
      if (!l.startsWith(vr) || l.length - vr.length < 3) continue;
      var resto = l.slice(vr.length);
      if (elidida && !ehVogalGr(resto[0])) continue;
      if (vr === cheia && ehVogalGr(vr[vr.length - 1]) && ehVogalGr(resto[0]) &&
          ["περί", "πρό", "ἀμφί"].indexOf(prep) < 0) continue;
      var raiz = dic._raizesVerbais.get(resto);
      if (!raiz && resto.endsWith("ομαι")) raiz = dic._raizesVerbais.get(resto.slice(0, -4) + "ω");  // ἐπιλανθάνομαι
      if (raiz && raiz.lema !== lema) return [prep, vr, raiz];
    }
    return null;
  }
  function variantesPrefixo(prep) {
    for (var i = 0; i < PREVERBIOS_GR.length; i++) {
      var p = PREVERBIOS_GR[i];
      if (p[0] === prep)
        return [p[1]].concat(p[2], p[3]).sort(function (a, b) { return b.length - a.length || (a < b ? -1 : a > b ? 1 : 0); });
    }
    return [];
  }
  function aumentoRaiz(f, l) {
    return f.length > 2 && f[0] === "ε" && !ehVogalGr(l.slice(0, 1)) && l.slice(0, 1) !== "" &&
      f.slice(1, 2) === l.slice(0, 1) && grAumento(f, l) < 0;
  }
  function tempoVerbo(dic, palavra, lema) {
    var f = grSimples(palavra), l = grSimples(lema), comp = preverbio(dic, lema, dic ? dic._td : null);
    if (comp) {
      var vr = f.startsWith(comp[1]) ? comp[1] :
        (variantesPrefixo(comp[0]).filter(function (x) { return f.startsWith(x); })[0] || null);
      if (vr && f.length > vr.length) { f = f.slice(vr.length); l = l.slice(comp[1].length); }
    }
    var t = tempoGrego(f, l);
    if ((t === "pres" || t === "fut" || t === "perf") && aumentoRaiz(f, l)) return "aor";
    return t;
  }
  function aumentoSpan(f, l) {
    var p = grAumento(f, l);
    if (p < 0) return aumentoRaiz(f, l) ? [0, 1] : null;
    var k = 0;
    while (k < Math.min(f.length, l.length) && f[k] === l[k]) k++;
    return [k, p];
  }
  function partesVerbo(dic, palavra, v, leituras) {
    var chars = Array.from(palavra), f = "", mapa = [];
    chars.forEach(function (c, i) { var s = grSimples(c); for (var j = 0; j < s.length; j++) { mapa.push(i); f += s[j]; } });
    var comp = preverbio(dic, v.lema, dic ? dic._td : null), l = grSimples(v.lema), iniPref = 0, prep = null, raiz = null;
    if (comp) {
      prep = comp[0]; raiz = comp[2];
      var varLema = comp[1];
      var vr = f.startsWith(varLema) ? varLema :
        (variantesPrefixo(prep).filter(function (x) { return f.startsWith(x); })[0] || null);
      if (vr && f.length > vr.length) { iniPref = vr.length; l = l.slice(varLema.length); }
      else { prep = null; raiz = null; }
    }
    var passado = leituras.some(function (x) { return x[1] === "indicative" && ["imperfect", "aorist", "pluperfect"].indexOf(x[0]) >= 0; });
    if (!leituras.length) passado = ["impf", "aor", "mqp"].indexOf(tempoVerbo(dic, palavra, v.lema)) >= 0;
    var aum = passado ? aumentoSpan(f.slice(iniPref), l) : null;
    var cortes = iniPref ? [[0, iniPref, "prefixo"]] : [], tipo = null;
    if (aum && aum[1] > aum[0]) {
      var a0 = aum[0] + iniPref, a1 = aum[1] + iniPref;
      if (a0 > iniPref) cortes.push([iniPref, a0, ""]);
      cortes.push([a0, a1, "aumento"]);
      tipo = f.slice(a0, a1) === "ε" && !ehVogalGr(l.slice(aum[0], aum[0] + 1)) ? "silabico" : "temporal";
      iniPref = a1;
    }
    cortes.push([iniPref, f.length, ""]);
    function pos(k) { return k < mapa.length ? mapa[k] : chars.length; }
    var partes = [];
    cortes.forEach(function (c) {
      var txt = chars.slice(pos(c[0]), c[1] < f.length ? pos(c[1]) : chars.length).join("");
      if (txt) partes.push([txt, c[2]]);
    });
    return [partes, prep, raiz ? raiz.lema : null, tipo];
  }
  function concordam(a, b) {
    return a[3] !== null && a[3] === b[3] && (a[6] === null || b[6] === null || a[6] === b[6]) &&
      (a[4] === null || b[4] === null || a[4] === b[4]);
  }
  function restringir(item, filtro, contexto) {
    var novas = item._l.filter(filtro);
    if (novas.length && novas.length < item._l.length) {
      item._outras.push.apply(item._outras, item._l.filter(function (l) { return !filtro(l); }));
      item._l = novas;
      if (!item.contexto.some(function (c) { return c[0] === contexto[0] && c[1] === contexto[1]; })) item.contexto.push(contexto);
      return true;
    }
    return novas.length > 0;
  }
  function nominal(item) {
    return ["artigo", "substantivo", "adjetivo", "pronome"].indexOf(item.classe) >= 0 ||
      item._l.some(function (l) { return l[1] === "participle"; });
  }
  // ligações: grupos nominais, preposição e complemento, verbo e sujeito; lugares vazios
  var PESSOAS_GR = { "ἐγώ": ["first-person", "singular"], "ἡμεῖς": ["first-person", "plural"],
                     "σύ": ["second-person", "singular"], "ὑμεῖς": ["second-person", "plural"] };
  function primeiraLeitura(art, cab) {
    for (var i = 0; i < art._l.length; i++) {
      var a = art._l[i];
      if (cab === null || cab._l.some(function (b) { return concordam(a, b); })) return [a[4] || "masculine", a[6] || "singular"];
    }
    return ["masculine", "singular"];
  }
  function ligacoes(itens, texto) {
    var n = itens.length, pai = [], nucleo = new Map(), relacoes = [], vazio = [], i, j, k;
    for (i = 0; i < n; i++) { pai.push(i); relacoes.push([]); vazio.push(null); }
    function raiz(x) { while (pai[x] !== x) { pai[x] = pai[pai[x]]; x = pai[x]; } return x; }
    function unir(x, cab) { var rx = raiz(x), rc = raiz(cab); if (rx !== rc) pai[rx] = rc; nucleo.set(rc, cab); }
    function cabeca(x) { var r = raiz(x); return nucleo.has(r) ? nucleo.get(r) : x; }
    function nucleos() { return Array.from(nucleo.values()); }
    function sep(a, b, virgula) {
      var t = texto.slice(itens[Math.min(a, b)].fim, itens[Math.max(a, b)].ini);
      return (virgula === false ? /[.;·;!?]/ : /[.;·;!?:,]/).test(t);
    }
    function posp(x) { return POSPOSITIVAS_GR.indexOf(itens[x].lema) >= 0; }
    function concorda(a, b) { return itens[a]._l.some(function (l) { return itens[b]._l.some(function (m) { return concordam(l, m); }); }); }
    function ehNucleo(x) { return (itens[x].classe === "substantivo" || itens[x].classe === "pronome") && PYM._ADJ_PRONOMES.indexOf(itens[x].lema) < 0; }
    function adjetival(x) {
      var w = itens[x];
      return w.classe === "adjetivo" || PYM._ADJ_PRONOMES.indexOf(w.lema) >= 0 || w._l.some(function (l) { return l[1] === "participle"; });
    }
    function rel(x, cod, y) { if (!relacoes[x].some(function (r) { return r[0] === cod && r[1] === y; })) relacoes[x].push([cod, y]); }
    // 1) artigo + (adjetivos) + substantivo
    itens.forEach(function (art, i) {
      if (art.classe !== "artigo" || !art._l.length) return;
      var membros = [], cab = null, j = i + 1;
      while (j < n && !sep(j - 1, j)) {
        var w = itens[j];
        if (posp(j)) { j++; continue; }
        if (w.classe === "artigo") {
          // ἡ τοῦ ποιητοῦ ἀδελφή: genitivo com artigo entre o artigo e o substantivo
          if (w._l.length && w._l.every(function (l) { return l[3] === "genitive"; }) &&
              !art._l.some(function (l) { return l[3] === "genitive"; })) {
            var k2 = j + 1;
            while (k2 < n && !sep(k2 - 1, k2) && (posp(k2) || (itens[k2].classe !== "artigo" && nominal(itens[k2]) && concorda(j, k2)))) k2++;
            if (j + 1 < k2 && k2 < n && !sep(k2 - 1, k2) && ehNucleo(k2) && concorda(i, k2)) cab = k2;
          }
          break;
        }
        if (w.classe === "verbo" && w._l.some(function (l) { return l[1] === "infinitive"; })) { cab = j; break; }
        if (!nominal(w) || !concorda(i, j)) break;
        if (ehNucleo(j)) { cab = j; break; }
        membros.push(j); j++;
      }
      if (cab === null && membros.length) {
        var k = i - 1;
        while (k >= 0 && posp(k)) k--;
        if (k >= 0 && !sep(k, i) && ehNucleo(cabeca(k)) && concorda(i, cabeca(k))) cab = cabeca(k);
        else {
          cab = membros[0]; membros = [];
          vazio[i] = { tipo: "substantivando", leitura: primeiraLeitura(itens[i], itens[cab]) };
        }
      }
      if (cab === null) { vazio[i] = { tipo: "substantivando", leitura: primeiraLeitura(itens[i], null) }; return; }
      unir(i, cab); rel(i, "artigo_de", cab);
      membros.forEach(function (m) { unir(m, cab); rel(m, "concorda", cab); });
    });
    // 2) adjetivo ou demonstrativo junto do substantivo, sem artigo
    for (i = 0; i < n; i++) {
      if (!adjetival(i) || itens[i].classe === "verbo" || raiz(i) !== i || nucleos().indexOf(i) >= 0) continue;
      var passos = [1, -1];
      for (var pp = 0; pp < 2; pp++) {
        j = i + passos[pp];
        while (j >= 0 && j < n && posp(j) && !sep(Math.min(i, j), Math.max(i, j))) j += passos[pp];
        if (!(j >= 0 && j < n) || sep(Math.min(i, j), Math.max(i, j))) continue;
        var alvo = cabeca(j), temArt = function (g) {
          for (var x = 0; x < n; x++) if (itens[x].classe === "artigo" && raiz(x) === raiz(g)) return true;
          return false;
        };
        if (PYM._ADJ_PRONOMES.indexOf(itens[i].lema) < 0 && !temArt(i) && temArt(alvo)) continue;  // ὁ Σωκράτης σοφός: predicativa
        if (ehNucleo(alvo) && concorda(i, alvo)) { unir(i, alvo); rel(i, "concorda", alvo); break; }
      }
    }
    // 3) preposição e complemento
    itens.forEach(function (it, i) {
      var casos = it.classe === "preposicao" && has(PREP_CASOS, it.lema) ? PREP_CASOS[it.lema] : null;
      if (!casos) return;
      var j = i + 1;
      while (j < n && posp(j) && !sep(j - 1, j)) j++;
      if (j < n && !sep(i, j) && nominal(itens[j]) &&
          (!itens[j]._l.length || itens[j]._l.some(function (l) { return casos.indexOf(l[3]) >= 0; }))) {
        var cab = cabeca(j); rel(i, "rege", cab); rel(cab, "complemento_de", i);
      } else vazio[i] = { tipo: "sem_complemento", casos: casos.slice() };
    });
    // 4) verbo e sujeito
    var finitos = [];
    itens.forEach(function (it, i) {
      if (it.classe === "verbo" && it._l.some(function (l) { return PYM._MODOS_FINITOS.indexOf(l[1]) >= 0 && l[5]; })) finitos.push(i);
    });
    finitos.forEach(function (i) {
      var pessoas = [];
      itens[i]._l.forEach(function (l) {
        if (PYM._MODOS_FINITOS.indexOf(l[1]) >= 0 && l[5] && !pessoas.some(function (p) { return p[0] === l[5] && p[1] === l[6]; }))
          pessoas.push([l[5], l[6]]);
      });
      var ordem = [];
      for (var x = 0; x < n; x++) ordem.push(x);
      ordem.sort(function (a, b) { return Math.abs(a - i) - Math.abs(b - i) || ((a > i) - (b > i)) || a - b; });
      var melhor = null, casamM = null, casam;
      for (var q = 0; q < ordem.length; q++) {
        var j = ordem[q];
        if (j === i || sep(i, j, false)) continue;
        if (finitos.some(function (f) { return f !== i && Math.min(i, j) < f && f < Math.max(i, j); })) continue;
        var subord = false;  // ἔλεγον ὅτι ταῦτα …: ταῦτα é da outra oração
        for (var xs = Math.min(i, j) + 1; xs < Math.max(i, j); xs++)
          if (PYM.SUBORDINANTES_GR.indexOf(itens[xs].lema) >= 0 && itens[xs].classe === "conjuncao") subord = true;
        if (subord) continue;
        var substArt = vazio[j] !== null && vazio[j].tipo === "substantivando" && cabeca(j) === j;
        var pronomeSo = itens[j].classe === "pronome" && raiz(j) === j && cabeca(j) === j;  // ταῦτα … ἐστιν
        if (!substArt && !pronomeSo && (cabeca(j) !== j || !(ehNucleo(j) || nucleos().indexOf(j) >= 0))) continue;
        if (relacoes[j].some(function (r) { return r[0] === "complemento_de"; })) continue;
        var noms = itens[j]._l.filter(function (l) { return l[3] === "nominative"; });
        var forma = nfc(nfd(itens[j].palavra.toLowerCase()).split(GRAVE).join(AGUDO));
        var pessJ = has(PESSOAS_GR, forma) ? PESSOAS_GR[forma] : null, casam = [];
        noms.forEach(function (l) {
          pessoas.forEach(function (p) {
            var ok = pessJ ? (pessJ[0] === p[0] && pessJ[1] === p[1]) :
              p[0] === "third-person" && (l[6] === null || l[6] === p[1] || (p[1] === "singular" && l[4] === "neuter" && l[6] === "plural"));
            if (ok && !casam.some(function (c) { return c[0] === p[0] && c[1] === p[1]; })) casam.push(p);
          });
        });
        if (casam.length) {
          var soNom = itens[j]._l.every(function (l) { return l[3] === "nominative"; });
          if (melhor === null) { melhor = j; casamM = casam; if (soNom) break; }
          else if (soNom) { melhor = j; casamM = casam; break; }  // ὁ Κῦρος στράτευμα συλλέγει
        }
      }
      if (melhor !== null) {
        casam = casamM;
        rel(i, "sujeito", melhor); rel(melhor, "sujeito_de", i);
        if (casam.length < pessoas.length)  // οἱ … ἀπέβαινον: 3ª pl., não 1ª sg.
          restringir(itens[i], function (l) {
            return PYM._MODOS_FINITOS.indexOf(l[1]) < 0 || !l[5] || casam.some(function (c) { return c[0] === l[5] && c[1] === l[6]; });
          }, ["sujeito", itens[melhor].palavra]);
      }
      else vazio[i] = { tipo: "sujeito_oculto", pessoas: pessoas.filter(function (p) { return p[1] === "singular" || p[1] === "plural"; })
        .map(function (p) { return String(TOKENS_CAMPO.pessoa.indexOf(p[0]) + 1) + p[1][0]; }) };
    });
    var grupos = new Map(), grupo = [];
    for (i = 0; i < n; i++) { var r = raiz(i); if (!grupos.has(r)) grupos.set(r, []); grupos.get(r).push(i); }
    for (i = 0; i < n; i++) grupo.push(grupos.get(raiz(i)));
    return [grupo, relacoes, vazio];
  }
  function rotuloSubstantivando(vz) {
    var g = vz.leitura[0] || "masculine", num = vz.leitura[1] === "dual" ? "plural" : (vz.leitura[1] || "singular");
    var k = g + "," + num;  // (gênero, número) do Python vira "masculine,singular"
    return has(PYM.ROTULO_SUBSTANTIVANDO, k) ? PYM.ROTULO_SUBSTANTIVANDO[k] : "os que…";
  }
  function textoVazio(vz, tr) {
    tr = tr || idem;
    if (!vz) return null;
    if (vz.tipo === "sujeito_oculto")
      return vz.pessoas.length ? "→ " + vz.pessoas.map(function (c) { return tr(PYM.PESSOA_OCULTA[c]); }).join("/") : null;
    if (vz.tipo === "substantivando") return "→ " + tr(rotuloSubstantivando(vz));
    return "→ ?";
  }
  function linhasLigacoes(itens, i, tr) {
    tr = tr || idem;
    var it = itens[i], linhas = [];
    function grupoTxt(j) { return (itens[j].grupo || [j]).map(function (k) { return itens[k].palavra; }).join(" "); }
    (it.relacoes || []).forEach(function (r) {
      var cod = r[0], j = r[1];
      var alvo = ["artigo_de", "concorda", "complemento_de", "sujeito_de"].indexOf(cod) >= 0 ? itens[j].palavra : grupoTxt(j);
      linhas.push(tr(PYM.TEXTOS_LIGACAO[cod]).split("{}").join(alvo));
    });
    var vz = it.vazio;
    if (vz && vz.tipo === "sujeito_oculto" && vz.pessoas.length)
      linhas.push(tr("Sujeito oculto: {} (a oração não diz quem; a pessoa vem da terminação do verbo)")
        .split("{}").join(vz.pessoas.map(function (c) { return tr(PYM.PESSOA_OCULTA[c]); }).join(" / ")));
    else if (vz && vz.tipo === "substantivando") {
      var partes = tr("O artigo transforma em substantivo o que vem depois: {} … = {}").split("{}");
      linhas.push(partes[0] + it.palavra + partes[1] + tr(rotuloSubstantivando(vz)) + (partes[2] || ""));
    } else if (vz && vz.tipo === "sem_complemento")
      linhas.push(tr("Preposição sem complemento no caso que ela pede ({})")
        .split("{}").join(vz.casos.map(function (c) { return tr(ABREV_CASO[c]); }).join("/")));
    return linhas;
  }
  // exercício de casos: só palavras com um único caso possível
  function perguntasDeCaso(itens) {
    var out = [];
    itens.forEach(function (it, i) {
      if (it.etiqueta.length === 1 && CASOS_GLOSA.indexOf(it.etiqueta[0]) >= 0 &&
          ["artigo", "substantivo", "adjetivo", "pronome", "verbo"].indexOf(it.classe) >= 0 &&
          (it.classe !== "verbo" || it.leituras.every(function (l) { return l.indexOf("participle") >= 0; })))
        out.push([i, it.etiqueta[0]]);
    });
    return out;
  }
  // --- frases prontas para treinar os casos (frases_treino.json) ---
  function frasesDoNivel(frases, nivel) {
    var out = [];
    frases.forEach(function (f, i) { if (f.nivel === nivel) out.push(i); });
    return out;
  }
  function proximaFraseTreino(frases, nivel, feitas, atual) {
    var ordem = frasesDoNivel(frases, nivel);
    if (!ordem.length) return null;
    var k = ordem.indexOf(atual) >= 0 ? ordem.indexOf(atual) + 1 : 0;
    var girado = ordem.slice(k).concat(ordem.slice(0, k));
    feitas = feitas || [];
    for (var j = 0; j < girado.length; j++) if (feitas.indexOf(girado[j]) < 0) return girado[j];
    return girado[0];
  }
  function textosFraseTreino(frase, idioma) {
    var ref = frase.ref || {};
    return [ref[idioma] || ref.pt || "", frase.traducao[idioma] || frase.traducao.pt || ""];
  }
  function situacaoTreino(frases, i, feitas, idioma, tr) {
    tr = tr || idem;
    var ordem = frasesDoNivel(frases, frases[i].nivel), ref = textosFraseTreino(frases[i], idioma)[0];
    var partes = [tr("Frase {n} de {t}").replace("{n}", ordem.indexOf(i) + 1).replace("{t}", ordem.length)];
    if (ref) partes.push(ref);
    var f = ordem.filter(function (j) { return (feitas || []).indexOf(j) >= 0; }).length;
    partes.push(tr("feitas: {f} de {t}").replace("{f}", f).replace("{t}", ordem.length));
    return partes.join(" · ");
  }
  // --- exercício de declinação ---
  function nomesDeclinacao(decl, filtro) {
    var out = [];
    decl.nomes.forEach(function (n, i) {
      if (!filtro || n.subtipo === filtro || (decl.subtipos[n.subtipo] || {}).grupo === filtro) out.push(i);
    });
    return out;
  }
  function proximoNomeDeclinacao(decl, filtro, feitos, atual) {
    var ordem = nomesDeclinacao(decl, filtro);
    if (!ordem.length) return null;
    var k = ordem.indexOf(atual) >= 0 ? ordem.indexOf(atual) + 1 : 0;
    var girado = ordem.slice(k).concat(ordem.slice(0, k));
    feitos = feitos || [];
    for (var j = 0; j < girado.length; j++) if (feitos.indexOf(girado[j]) < 0) return girado[j];
    return girado[0];
  }
  function cabecalhoDeclinacao(n, tr) {
    tr = tr || idem;
    if (n.cabecalho) return n.cabecalho + " — " + tr(n.nota);
    return n.artigo + " " + n.lema + ", " + PYM.ARTIGO_GENITIVO[n.genero] + " " + n.genitivo +
      " (" + tr(PYM.GENERO_ABREV[n.genero]) + ")";
  }
  // --- exercício de conjugação ---
  function tabelasConjugacao(conj, grupo, tempo) {
    var out = [];
    conj.tabelas.forEach(function (t, i) {
      if ((!grupo || t.grupo === grupo) && (!tempo || conj.tipos[t.tipo].tempo === tempo)) out.push(i);
    });
    return out;
  }
  function chaveConjugacao(t) { return t.verbo + "|" + t.tipo; }
  function chaveDeclinacao(n) { return n.cabecalho ? n.cabecalho + "|" + n.nota : n.lema; }
  function casasAtivas(formas) { var out = []; formas.forEach(function (f, k) { if (f && f.length) out.push(k); }); return out; }
  function proximaTabelaConjugacao(conj, grupo, tempo, feitos, atual) {
    var ordem = tabelasConjugacao(conj, grupo, tempo);
    if (!ordem.length) return null;
    var k = ordem.indexOf(atual) >= 0 ? ordem.indexOf(atual) + 1 : 0;
    var girado = ordem.slice(k).concat(ordem.slice(0, k));
    feitos = feitos || [];
    for (var j = 0; j < girado.length; j++) if (feitos.indexOf(girado[j]) < 0) return girado[j];
    return girado[0];
  }
  function cabecalhoConjugacao(t, conj, tr) {
    tr = tr || idem;
    return t.verbo + " — " + tr(conj.tipos[t.tipo].rotulo);
  }
  // --- identificar a forma (espelho de formas_para_identificar, campos_forma, corrigir_forma) ---
  var PESSOAS_TOKENS = ["first-person", "second-person", "third-person"];
  function igualJSON(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
  function formasParaIdentificar(decl, conj, filtro) {
    filtro = filtro || "";
    var itens = [], idx = {};
    function add(forma, leitura) {
      forma = nfc(forma.replace("(ν)", "ν"));
      if (!(forma in idx)) { idx[forma] = itens.length; itens.push({ forma: forma, leituras: [] }); }
      var lst = itens[idx[forma]].leituras;
      if (!lst.some(function (x) { return igualJSON(x, leitura); })) lst.push(leitura);
    }
    if (filtro === "" || filtro === "nome") {
      (decl.nomes || []).forEach(function (n, i) {
        if (PYM.GRUPOS_SUBSTANTIVOS.indexOf((decl.subtipos[n.subtipo] || {}).grupo) < 0) return;
        n.formas.forEach(function (cel, k) {
          if (!cel.length) return;
          add(cel[0], { tipo: "nome", lema: n.lema, caso: PYM._LINHAS_CASOS[k % 5], numero: k < 5 ? "singular" : "plural", origem: ["decl", i] });
        });
      });
    }
    if (filtro === "" || filtro === "verbo") {
      (conj.tabelas || []).forEach(function (t, i) {
        var fx = conj.tipos[t.tipo].flexao;
        if (!fx) return;  // infinitivos: sem pessoa
        t.formas.forEach(function (cel, k) {
          cel.forEach(function (f) {
            add(f, { tipo: "verbo", lema: t.verbo, pessoa: PESSOAS_TOKENS[k % 3], numero: k < 3 ? "singular" : "plural",
                     tempo: fx.tempo, modo: fx.modo, voz: fx.voz, origem: ["conj", i] });
          });
        });
      });
    }
    return itens;
  }
  function camposForma(item) {
    if (item.leituras[0].tipo === "nome") return ["lema", "caso", "numero"];
    var campos = ["lema", "pessoa", "numero", "tempo", "modo", "voz"];
    if (item.leituras.every(function (l) { return l.voz === null || l.voz === undefined; })) campos.pop();
    return campos;
  }
  function descreverLeitura(l, tr) {
    tr = tr || idem;
    var campos = l.tipo === "nome" ? ["caso", "numero"] : ["pessoa", "numero", "tempo", "modo", "voz"];
    var partes = campos.filter(function (c) { return l[c]; }).map(function (c) { return tr(ROTULO_FLEXAO[l[c]]); }).join(" ");
    return tr("{analise} de {lema}").replace("{analise}", partes).replace("{lema}", l.lema);
  }
  function corrigirForma(item, respostas, tr) {
    tr = tr || idem;
    var campos = camposForma(item), melhor = null;
    item.leituras.forEach(function (l, j) {
      var res = {}, n = 0;
      campos.forEach(function (c) {
        if (c === "lema") {
          var r = conferirForma(respostas.lema || "", lemasAceitos(l.lema));
          res[c] = [valeComoCerto(r), l.lema, r];
        } else {
          var v = l[c], a = respostas[c];
          res[c] = [a === v || (c === "voz" && v === "mediopassive" && (a === "middle" || a === "passive")), v, null];
        }
        if (res[c][0]) n++;
      });
      if (melhor === null || n > melhor[0]) melhor = [n, j, res];
    });
    var j = melhor[1], res = melhor[2], l = item.leituras[j], out = {}, notas = [];
    Object.keys(res).forEach(function (c) { out[c] = [res[c][0], c === "lema" ? res[c][1] : tr(ROTULO_FLEXAO[res[c][1]])]; });
    if (res.lema && res.lema[2] === "quase") notas.push(tr("Lema: só o acento ou o espírito está diferente; vale como certo."));
    else if (res.lema && res.lema[2] === "acento") notas.push(tr("Lema: as letras estão certas; confira acento e espírito."));
    if (l.voz === "mediopassive" && (l.tempo === "present" || l.tempo === "imperfect"))
      notas.push(tr("Médio-passivo: no presente e no imperfeito a mesma forma serve para a voz média e a passiva."));
    else if (l.voz === "mediopassive")
      notas.push(tr("Médio-passivo: no perfeito a mesma forma serve para a voz média e a passiva."));
    var outras = item.leituras.filter(function (x, i) { return i !== j; }).map(function (x) { return descreverLeitura(x, tr); });
    return { campos: out, leitura: j, outras: outras, notas: notas };
  }
  // --- vocabulário com revisão espaçada (espelho de cartoes_do_dia, responder_vocab, resumo_vocab) ---
  function cartoesDoDia(lemas, estado, hoje, novasRestantes) {
    if (novasRestantes === undefined) novasRestantes = PYM.NOVAS_POR_DIA;
    var pos = {};
    lemas.forEach(function (l, i) { pos[l] = i; });
    var vencidas = lemas.filter(function (l) { return estado[l] && estado[l].proxima <= hoje; });
    vencidas.sort(function (a, b) {
      return estado[a].proxima < estado[b].proxima ? -1 : estado[a].proxima > estado[b].proxima ? 1 : pos[a] - pos[b];
    });
    var novas = lemas.filter(function (l) { return !estado[l]; }).slice(0, Math.max(0, novasRestantes));
    return vencidas.concat(novas);
  }
  function responderVocab(e, lembrou, hoje) {
    e = e ? { caixa: e.caixa, proxima: e.proxima, vistas: e.vistas, acertos: e.acertos }
          : { caixa: 0, proxima: hoje, vistas: 0, acertos: 0 };
    e.vistas += 1;
    if (lembrou) { e.acertos += 1; e.caixa = Math.min(e.caixa + 1, PYM.INTERVALOS_VOCAB.length - 1); }
    else e.caixa = 0;
    e.proxima = diasAntes(hoje, -PYM.INTERVALOS_VOCAB[e.caixa]);
    return e;
  }
  function resumoVocab(lemas, estado, hoje) {
    var vistas = lemas.filter(function (l) { return estado[l]; });
    return { hoje: vistas.filter(function (l) { return estado[l].proxima <= hoje; }).length,
             novas: lemas.length - vistas.length,
             aprendidas: vistas.filter(function (l) { return estado[l].caixa >= PYM.CAIXA_APRENDIDA; }).length,
             vistas: vistas.length, total: lemas.length };
  }
  // --- lista de vocabulário do texto (espelho de lista_vocabulario) ---
  function listaVocabulario(itens, ordem, semComuns) {
    var comuns = PYM.PALAVRAS_COMUNS.map(semGrave), grupos = {}, chaves = [];
    itens.forEach(function (it) {
      var v = it.verbete, lema = v ? nfc(v.lema) : "";
      if (semComuns && lema && comuns.indexOf(semGrave(lema)) >= 0) return;
      var chave = lema || "?" + nfc(it.palavra).toLowerCase(), g = grupos[chave];
      if (!g) {
        g = grupos[chave] = { lema: lema || nfc(it.palavra), achado: !!v, gram: (v && v.gram) || "", classe: (v && v.classe) || "",
                              significados: ((v && v.significados) || []).slice(0, 3), formas: [], vezes: 0 };
        chaves.push(chave);
      }
      var forma = nfc(it.palavra);
      if (g.formas.indexOf(forma) < 0) g.formas.push(forma);
      g.vezes += 1;
    });
    var lista = chaves.map(function (k) { return grupos[k]; });
    if (ordem === "alfabetica") {
      lista.sort(function (a, b) {
        var ka = chaveGrega(a.lema), kb = chaveGrega(b.lema);
        return ka < kb ? -1 : ka > kb ? 1 : a.lema < b.lema ? -1 : a.lema > b.lema ? 1 : 0;
      });
    }
    return lista;
  }
  function textoListaVocabulario(lista, tr) {
    tr = tr || idem;
    return lista.map(function (g) {
      var cab = g.lema + (g.gram ? ", " + g.gram : "");
      var sig = g.achado ? g.significados.join("; ") : tr("(não está no dicionário)");
      var formas = g.formas.filter(function (f) { return semGrave(f) !== semGrave(g.lema); });
      return cab + " — " + sig + (formas.length ? "  (" + formas.join(", ") + ")" : "");
    }).join("\n");
  }
  // --- histórico de progresso (como no aplicativo) ---
  function hojeIso() {
    var d = new Date(), z = function (n) { return (n < 10 ? "0" : "") + n; };
    return d.getFullYear() + "-" + z(d.getMonth() + 1) + "-" + z(d.getDate());
  }
  function diasAntes(data, n) {
    var p = data.split("-").map(Number), d = new Date(Date.UTC(p[0], p[1] - 1, p[2]) - n * 86400000);
    var z = function (x) { return (x < 10 ? "0" : "") + x; };
    return d.getUTCFullYear() + "-" + z(d.getUTCMonth() + 1) + "-" + z(d.getUTCDate());
  }
  function registrarHistorico(hist, entrada, limite) {
    limite = limite || PYM.LIMITE_HISTORICO;
    hist = (hist || []).slice();
    var e = {};
    Object.keys(entrada).forEach(function (k) { e[k] = entrada[k]; });
    if (!e.d) e.d = hojeIso();
    if (e.id !== undefined && e.id !== null) hist = hist.filter(function (h) { return h.id !== e.id; });
    hist.push(e);
    return hist.slice(-limite);
  }
  function resumoHistorico(hist, hoje, dias, minimo, maxFracos) {
    hoje = hoje || hojeIso(); dias = dias || 14; minimo = minimo || 5; maxFracos = maxFracos || 5;
    var semana = diasAntes(hoje, 6), tipos = PYM.TIPOS_HISTORICO.map(function (t) { return t[0]; });
    var tot = {}, sem = {}, porDia = {}, datas = [], grupos = {}, ordemGrupos = [];
    tipos.forEach(function (t) { tot[t] = { c: 0, n: 0, vezes: 0 }; sem[t] = { c: 0, n: 0, vezes: 0 }; });
    for (var k = dias - 1; k >= 0; k--) { var dd = diasAntes(hoje, k); datas.push(dd); porDia[dd] = [0, 0]; }
    function soma(cat, chave, c, n) {
      var id = cat + "\u0000" + chave;
      if (!grupos[id]) { grupos[id] = { cat: cat, chave: chave, c: 0, n: 0 }; ordemGrupos.push(id); }
      grupos[id].c += c; grupos[id].n += n;
    }
    (hist || []).forEach(function (h) {
      var t = h.t;
      if (!tot[t]) return;
      var c = parseInt(h.c || 0, 10), n = parseInt(h.n || 0, 10);
      [tot[t]].concat((h.d || "") >= semana ? [sem[t]] : []).forEach(function (a) { a.c += c; a.n += n; a.vezes += 1; });
      if (porDia[h.d]) { porDia[h.d][0] += c; porDia[h.d][1] += n; }
      if (t === "caso" || t === "vocab") soma(t, h.i || "", c, n);
      else if (t === "decl" || t === "conj") {
        soma(t, h.s || "", c, n);
        (h.e || []).forEach(function (x) { soma(t + "_casa", String(x), 0, 1); });
        (h.ok || []).forEach(function (x) { soma(t + "_casa", String(x), 1, 1); });
      } else if (t === "prova" || t === "forma") {
        Object.keys(h.f || {}).sort().forEach(function (campo) { soma(t, campo, h.f[campo][0], h.f[campo][1]); });
      }
    });
    var fracos = ordemGrupos.map(function (id) { return grupos[id]; })
      .filter(function (g) { return g.n >= minimo && g.c < g.n; });
    var cmp = function (a, b) { return a < b ? -1 : a > b ? 1 : 0; };
    fracos.sort(function (a, b) {
      return cmp(a.c / a.n, b.c / b.n) || cmp(b.n, a.n) || cmp(a.cat, b.cat) || cmp(a.chave, b.chave);
    });
    return { total: tot, semana: sem, dias: datas.map(function (d) { return [d, porDia[d][0], porDia[d][1]]; }),
             fracos: fracos.slice(0, maxFracos), recentes: (hist || []).slice(-10).reverse() };
  }
  // --- mensagem especial (“Douglasploion”) ---
  var RE_ESPECIAL = new RegExp("(?<!\\p{L})" + PYM.ALVO_ESPECIAL[0] + " *" + PYM.ALVO_ESPECIAL[1] + "(?!\\p{L})", "gu");
  function acharEspecial(texto) {
    var normal = [], origem = [], letras = Array.from(texto), m, out = [];
    letras.forEach(function (c, i) {
      Array.from(semDiacriticos(c).replace(/ς/g, "σ")).forEach(function (b) { normal.push(BETA_LETRAS[b] || b); origem.push(i); });
    });
    var s = normal.join("");  // só letras do plano básico: índice do RegExp = posição
    RE_ESPECIAL.lastIndex = 0;
    while ((m = RE_ESPECIAL.exec(s)) !== null) {
      out.push([origem[m.index], origem[m.index + m[0].length - 1] + 1]);
    }
    return out;
  }
  function chaveResposta(t) { return t.normalize("NFC").trim().toLowerCase().replace(/σ(?=$|[^\p{L}\p{N}_])/gu, "ς"); }
  function grafemas(t) {
    var out = [];
    Array.from(nfd(t)).forEach(function (c) { if (out.length && combinante(c)) out[out.length - 1] += c; else out.push(c); });
    return out.map(nfc);
  }
  function compararGrafemas(a, c) {
    var chave = function (g) { return chaveGrega(g) || g.toLowerCase(); };
    var sinais = function (g) { return Array.from(nfd(g.toLowerCase())).slice(1).sort().join(""); };
    var ka = a.map(chave), kc = c.map(chave), sa = a.map(sinais), sc = c.map(sinais);
    var n = a.length, m = c.length, L = [], i, j;
    for (i = 0; i <= n; i++) { L.push([]); for (j = 0; j <= m; j++) L[i].push(0); }
    for (i = n - 1; i >= 0; i--)
      for (j = m - 1; j >= 0; j--)
        L[i][j] = ka[i] === kc[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    var ma = a.map(function () { return false; }), mc = c.map(function () { return false; });
    i = 0; j = 0;
    while (i < n && j < m) {
      if (ka[i] === kc[j] && L[i][j] === L[i + 1][j + 1] + 1) { ma[i] = mc[j] = sa[i] === sc[j]; i++; j++; }
      else if (L[i + 1][j] >= L[i][j + 1]) i++;
      else j++;
    }
    return [a.map(function (g, k) { return [g, ma[k]]; }), c.map(function (g, k) { return [g, mc[k]]; })];
  }
  function diferencaForma(resposta, certas) {
    var r = chaveResposta(resposta), cands = [], melhor = null;
    certas.forEach(function (c) { if (c.indexOf("(ν)") >= 0) cands.push(c.replace("(ν)", ""), c.replace("(ν)", "ν")); else cands.push(c); });
    cands.forEach(function (c) {
      var d = compararGrafemas(grafemas(r), grafemas(nfc(c)));
      var erros = d[0].concat(d[1]).filter(function (x) { return !x[1]; }).length;
      if (melhor === null || erros < melhor[0]) melhor = [erros, c, d[1], d[0]];
    });
    return [melhor[1], melhor[2], melhor[3]];
  }
  function faltamLetras(resposta, certas) {
    var d = diferencaForma(resposta, certas);
    var letras = function (gs) { return gs.map(function (x) { return chaveGrega(x[0]) || x[0].toLowerCase(); }); };
    var a = letras(d[2]), c = letras(d[1]), L = [], i, j;
    for (i = 0; i <= a.length; i++) { L.push([]); for (j = 0; j <= c.length; j++) L[i].push(0); }
    for (i = a.length - 1; i >= 0; i--)
      for (j = c.length - 1; j >= 0; j--) L[i][j] = a[i] === c[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    return L[0][0] < c.length && a.length < c.length;  // πολιτας: letra trocada, não faltando
  }
  function conferirForma(resposta, certas) {
    var r = chaveResposta(resposta);
    if (!r) return "vazio";
    var aceitas = [];
    certas.forEach(function (c) { [c, c.replace("(ν)", ""), c.replace("(ν)", "ν")].forEach(function (x) { aceitas.push(chaveResposta(x)); }); });
    if (aceitas.indexOf(r) >= 0) return "certo";
    var ki = chaveIota(r), iguais = aceitas.filter(function (c) { return chaveIota(c) === ki; });
    if (iguais.length) {
      var sentido = PYM.DISTINGUE_PELO_ACENTO.map(semGrave);
      return iguais.some(function (c) { return sentido.indexOf(semGrave(c)) >= 0; }) ? "acento" : "quase";
    }
    var kr = chaveGrega(r);
    if (aceitas.some(function (c) { return chaveGrega(c) === kr; })) return "acento";
    return "errado";
  }
  function chaveIota(t) {  // sem acentos, espíritos e diérese, com o iota subscrito: λόγῳ -> λογωι
    return Array.from(nfd(t.toLowerCase())).map(function (c) { return c === "\u0345" ? "ι" : combinante(c) ? "" : c; })
      .join("").replace(/ς/g, "σ");
  }
  function valeComoCerto(res) { return res === "certo" || res === "quase"; }
  // --- modo prova (espelho de funcao_sintatica, montar_prova, corrigir_pergunta) ---
  function oracoes(itens, texto) {
    var ora = [], k = 0;
    itens.forEach(function (it, i) {
      if (i) {
        var trecho = texto.slice(itens[i - 1].fim, it.ini);
        if (Array.from(trecho).some(function (c) { return PYM._PONTUACAO_ORACAO.indexOf(c) >= 0; }) ||
            (PYM.SUBORDINANTES_GR.indexOf(it.lema) >= 0 && it.classe === "conjuncao")) k++;
      }
      ora.push(k);
    });
    return ora;
  }
  function finito(it) {
    return it.classe === "verbo" && it.leituras.length > 0 &&
      it.leituras.every(function (l) { return PYM._MODOS_FINITOS.indexOf(leituraDeTexto(l)[1]) >= 0; });
  }
  function soEtiqueta(it, caso) { return it.etiqueta.length === 1 && it.etiqueta[0] === caso; }
  function funcaoSintatica(itens, texto, i, ora) {
    var it = itens[i];
    ora = ora || oracoes(itens, texto);
    var temSubst = function (g) { return g.some(function (j) { return itens[j].classe === "substantivo"; }); };
    var nucleo = it.classe === "substantivo" || it.classe === "pronome" || (it.classe === "adjetivo" && !temSubst(it.grupo));
    if (!nucleo || it.etiqueta.length !== 1 || CASOS_GLOSA.indexOf(it.etiqueta[0]) < 0) return null;
    var caso = it.etiqueta[0], grupo = it.grupo.slice().sort(function (a, b) { return a - b; }), expr = grupo.slice();
    var mesmos = [], j, x;
    for (j = 0; j < itens.length; j++) if (ora[j] === ora[i]) mesmos.push(j);
    var finitos = mesmos.filter(function (j) { return finito(itens[j]); });
    var rels = {};
    it.relacoes.forEach(function (r) { rels[r[0]] = r[1]; });
    if (caso === "vocative") {
      var a = grupo[0], b = grupo[grupo.length - 1];
      while (a > 0 && ora[a - 1] === ora[i] && (soEtiqueta(itens[a - 1], "vocative") || ["ὦ", "ὤ"].indexOf(itens[a - 1].palavra) >= 0)) a--;
      while (b + 1 < itens.length && ora[b + 1] === ora[i] && soEtiqueta(itens[b + 1], "vocative")) b++;
      var ev = [];
      for (x = a; x <= b; x++) ev.push(x);
      return ["vocativo", ev, {}];
    }
    var prep = null;
    grupo.some(function (g) { return itens[g].relacoes.some(function (r) { if (r[0] === "complemento_de") { prep = r[1]; return true; } return false; }); });
    if (prep !== null) {
      var antes = prep - 1;
      while (antes >= 0 && PYM.POSPOSITIVAS_GR.indexOf(itens[antes].lema) >= 0) antes--;
      if (antes >= 0 && itens[antes].classe === "artigo" && ora[antes] === ora[prep]) return null;
      expr = [];
      for (x = prep; x <= grupo[grupo.length - 1]; x++) expr.push(x);
      if (itens[prep].lema === "ὑπό" && caso === "genitive" && finitos.length === 1) {
        var vv = itens[finitos[0]];
        if (/ω$/.test(vv.lema) && vv.leituras.some(function (l) { var v2 = leituraDeTexto(l)[2]; return v2 === "passive" || v2 === "mediopassive"; }))
          return ["agente_passiva", expr, { v: vv.palavra }];
        return null;
      }
      return ["adjunto_adverbial", expr, { p: itens[prep].palavra }];
    }
    var comArtigo = function (g) { return itens[g].grupo.some(function (x) { return itens[x].classe === "artigo"; }); };
    var v;
    if (caso === "nominative" && finitos.length === 1 && PYM.VERBOS_LIGACAO.indexOf(itens[finitos[0]].lema) >= 0) {
      v = itens[finitos[0]];
      var porMin = new Map();
      mesmos.forEach(function (j) {
        var w = itens[j];
        if (j === finitos[0] || !soEtiqueta(w, "nominative") || ["substantivo", "pronome", "adjetivo"].indexOf(w.classe) < 0) return;
        if (w.classe === "adjetivo" && w.grupo.some(function (x) { return itens[x].classe === "substantivo" && x !== j; })) return;
        porMin.set(Math.min.apply(null, w.grupo), j);
      });
      var noms = Array.from(porMin.values()).sort(function (a, b) { return a - b; }).filter(function (j) {
        return !(itens[j].classe === "adjetivo" && itens[j].grupo.some(function (x) { return itens[x].classe === "substantivo" || itens[x].classe === "pronome"; }));
      });
      if (noms.length === 1) return noms[0] === i ? ["sujeito", expr, { v: v.palavra }] : null;
      if (noms.length !== 2 || noms.indexOf(i) < 0) return null;
      var outro = noms[1 - noms.indexOf(i)];
      for (x = Math.min(noms[0], noms[1]); x < Math.max(noms[0], noms[1]); x++) if (itens[x].classe === "conjuncao") return null;
      var pess = noms.filter(function (j) { return PYM.PRONOMES_PESSOAIS_NOM.indexOf(itens[j].lema) >= 0; });
      var art = noms.filter(comArtigo);
      var suj = pess.length === 1 ? pess[0] : (art.length === 1 ? art[0] : null);
      if (suj === null) return null;
      if (suj === i) return ["sujeito", expr, { v: v.palavra }];
      if (comArtigo(i) && PYM.PRONOMES_PESSOAIS_NOM.indexOf(itens[suj].lema) < 0) return null;
      return ["predicativo", expr, { v: v.palavra, s: itens[outro].palavra }];
    }
    if (("sujeito_de" in rels) && caso === "nominative") {
      var outros = mesmos.filter(function (j) { return grupo.indexOf(j) < 0 && soEtiqueta(itens[j], "nominative") && (itens[j].classe === "substantivo" || itens[j].classe === "pronome"); });
      if (outros.length) return null;
      return ["sujeito", expr, { v: itens[rels.sujeito_de].palavra }];
    }
    if (finitos.length !== 1 || it.classe === "adjetivo") return null;
    v = itens[finitos[0]];
    if (caso === "nominative") return null;
    if (caso === "genitive") {
      j = grupo[0] - 1;
      if (j >= 0 && ora[j] === ora[i] && itens[j].classe === "substantivo" && !/\S/.test(texto.slice(itens[j].fim, itens[grupo[0]].ini)))
        return ["adjunto_adnominal", expr, { n: itens[j].palavra }];
      return null;
    }
    if (caso === "dative" && PYM.VERBOS_OBJ_INDIRETO.indexOf(v.lema) >= 0) return ["objeto_indireto", expr, { v: v.palavra }];
    if (caso === "accusative" && PYM.VERBOS_LIGACAO.indexOf(v.lema) < 0 &&
        v.leituras.every(function (l) { return leituraDeTexto(l)[2] === "active"; }) &&
        !mesmos.some(function (j) { return itens[j].classe === "verbo" && itens[j].leituras.some(function (l) { return l.indexOf("infinitive") >= 0 || l.indexOf("participle") >= 0; }); })) {
      var acus = {};
      mesmos.forEach(function (j) {
        var w = itens[j];
        if ((w.classe === "substantivo" || w.classe === "pronome") && w.etiqueta.indexOf("accusative") >= 0 &&
            !w.relacoes.some(function (r) { return r[0] === "complemento_de" || r[0] === "sujeito_de"; }))
          acus[w.grupo.slice().sort(function (a, b) { return a - b; }).join(",")] = 1;
      });
      if (Object.keys(acus).length === 1) return ["objeto_direto", expr, { v: v.palavra }];
    }
    return null;
  }
  function formaDaPalavra(it, itens) {
    var campos;
    if (it.classe === "verbo") { if (!finito(it)) return null; campos = PYM.CAMPOS_VERBAIS; }
    else if (["substantivo", "adjetivo", "pronome", "artigo"].indexOf(it.classe) >= 0) campos = PYM.CAMPOS_NOMINAIS;
    else return null;
    var formas = {};
    it.leituras.forEach(function (s) {
      var l = leituraDeTexto(s);
      formas[JSON.stringify(campos.map(function (c) { return l[PYM._POS_LEITURA[c]]; }))] = 1;
    });
    var ks = Object.keys(formas);
    if (ks.length !== 1) return null;
    var vals = JSON.parse(ks[0]), f = {};
    campos.forEach(function (c, k) { f[c] = vals[k]; });
    if (it.lema === "εἰμί") delete f.voz;
    if (it.classe === "adjetivo" && itens) {  // ἀθάνατος: o gênero vem do substantivo
      var gens = {};
      it.grupo.forEach(function (x) {
        if (itens[x].classe === "substantivo") itens[x].leituras.forEach(function (l) { gens[String(leituraDeTexto(l)[4])] = leituraDeTexto(l)[4]; });
      });
      var gk = Object.keys(gens);
      if (gk.length === 1 && gens[gk[0]] !== null) f.genero = gens[gk[0]]; else delete f.genero;
    }
    for (var c in f) if (PYM.OPCOES_CAMPO[c].indexOf(f[c]) < 0) return null;
    return f;
  }
  function semGrave(t) { return nfc(nfd(t.toLowerCase()).split("\u0300").join("\u0301")); }
  function lemasAceitos(lema) {
    var out = [lema], m = nfc(lema).match(/^(.*)([άέό])ω$/);
    if (m) out.push(m[1] + "ῶ");
    return out;
  }
  function montarProva(itens, texto, nGram, nMorf) {
    nGram = nGram === undefined ? 3 : nGram; nMorf = nMorf === undefined ? 2 : nMorf;
    var ora = oracoes(itens, texto), gram = [], usados = {};
    itens.forEach(function (it, i) {
      var f = formaDaPalavra(it, itens);
      var fn = f && it.classe !== "verbo" ? funcaoSintatica(itens, texto, i, ora) : null;
      if (f && (fn || it.classe === "verbo")) gram.push([i, f, fn]);
    });
    var escolhidas = [], funcs = [];
    [0, 1].forEach(function (rodada) {
      gram.forEach(function (g) {
        var i = g[0], fn = g[2], chave = fn ? fn[0] : "verbo";
        if (escolhidas.length >= nGram || usados[i]) return;
        if (rodada === 0 && funcs.indexOf(chave) >= 0) return;
        if (chave === "verbo" && funcs.indexOf("verbo") >= 0) return;
        if (fn && fn[1].some(function (j) { return usados[j]; })) return;
        escolhidas.push(g); funcs.push(chave);
        (fn ? fn[1] : [i]).forEach(function (j) { usados[j] = true; });
      });
    });
    var morf = [], lemas = {};
    escolhidas.forEach(function (g) { lemas[itens[g[0]].lema] = true; });
    for (var i = 0; i < itens.length; i++) {
      var it = itens[i];
      if (morf.length >= nMorf) break;
      if (usados[i] || !it.verbete || PYM.CLASSES_PROVA.indexOf(it.classe) < 0 || it.classe === "artigo" ||
          lemas[it.verbete.lema] || semGrave(it.palavra) === semGrave(it.verbete.lema)) continue;
      if (["substantivo", "adjetivo", "verbo", "pronome", "adverbio"].indexOf(it.classe) >= 0) {
        morf.push(i); usados[i] = true; lemas[it.verbete.lema] = true;
      }
    }
    var agentes = {}, passivas = {};
    gram.forEach(function (g) { if (g[2] && g[2][0] === "agente_passiva") agentes[ora[g[0]]] = true; });
    escolhidas.forEach(function (g) { if (g[1].voz === "mediopassive" && agentes[ora[g[0]]]) { g[1].voz = "passive"; passivas[g[0]] = true; } });
    var perg = escolhidas.map(function (g) {
      return { tipo: "gram", i: g[0], forma: g[1], passiva: !!passivas[g[0]], funcao: g[2] ? g[2][0] : null,
               expr: g[2] ? g[2][1] : [g[0]], porque: g[2] ? g[2][2] : {} };
    });
    morf.forEach(function (i) {
      var it = itens[i];
      var sozinho = it.classe === "adjetivo" && !it.grupo.some(function (j) { return itens[j].classe === "substantivo"; });
      perg.push({ tipo: "morf", i: i, classe: it.classe, classes: sozinho ? [it.classe, "substantivo"] : [it.classe],
                  lema: it.verbete.lema, expr: [i] });
    });
    perg.sort(function (a, b) { return a.i - b.i; });
    perg.forEach(function (p, k) {
      p.numero = k + 1;
      p.alvo = p.expr.map(function (j) { return itens[j].palavra; }).join(" ");
    });
    return perg;
  }
  function corrigirPergunta(p, itens, resp, tr) {
    tr = tr || idem;
    var out = {}, linhas = [], it = itens[p.i];
    var fmt = function (s, o) { return s.replace(/\{(\w+)\}/g, function (m, k) { return o[k] !== undefined ? o[k] : m; }); };
    if (p.tipo === "morf") {
      out.classe = [(p.classes || [p.classe]).indexOf(resp.classe) >= 0, tr(ROTULO_CLASSE_GRAM[p.classe])];
      if ((p.classes || []).length > 1) linhas.push(tr("Adjetivo usado como substantivo: as duas respostas valem."));
      var res = conferirForma(resp.lema || "", lemasAceitos(p.lema));
      out.lema = [valeComoCerto(res), p.lema];
      if (res === "quase") linhas.push(tr("Lema: só o acento ou o espírito está diferente; vale como certo."));
      else if (res === "acento") linhas.push(tr("Lema: as letras estão certas; confira acento e espírito."));
      linhas.push(fmt(tr("{palavra} é forma de {lema}."), { palavra: it.palavra, lema: p.lema }));
      return [out, linhas];
    }
    Object.keys(p.forma).forEach(function (c) {
      var v = p.forma[c], r = resp[c];
      var ok = r === v || (c === "voz" && v === "mediopassive" && (r === "middle" || r === "passive")) ||
        (c === "voz" && p.passiva && r === "mediopassive");
      out[c] = [ok, tr(ROTULO_FLEXAO[v])];
    });
    if (p.passiva) linhas.push(tr("Voz passiva: o agente vem com ὑπό + genitivo."));
    else if (p.forma.voz === "mediopassive") linhas.push(tr("Médio-passivo: no presente e no imperfeito a mesma forma serve para a voz média e a passiva."));
    if (p.funcao) {
      out.funcao = [resp.funcao === p.funcao, tr(PYM.ROTULO_FUNCAO[p.funcao])];
      linhas.push(fmt(tr(PYM.PORQUE_FUNCAO[p.funcao]), p.porque));
    } else {
      it.relacoes.forEach(function (r) {
        if (r[0] === "sujeito") linhas.push(tr(PYM.TEXTOS_LIGACAO.sujeito).split("{}").join(itens[r[1]].palavra) + ".");
      });
    }
    return [out, linhas];
  }
  function explicarCaso(itens, i, tr) {
    tr = tr || idem;
    var amb = tr("A forma é ambígua: o contexto decide entre as leituras abaixo.");
    var linhas = explicarAnalise(itens[i], tr).filter(function (l) { return l !== amb; });
    (itens[i].relacoes || []).forEach(function (r) {  // ἐκ τῆς πόλεως: ἐκ só rege o genitivo
      var prep = itens[r[1]], frase = fmtN(tr("Caso definido pela preposição {p}."), { p: prep.palavra });
      if (r[0] === "complemento_de" && (PREP_CASOS[prep.lema] || []).length === 1 && linhas.indexOf(frase) < 0)
        linhas.unshift(frase);
    });
    var todas = linhasLigacoes(itens, i, tr), cods = ["complemento_de", "artigo_de", "concorda", "sujeito_de"];
    (itens[i].relacoes || []).forEach(function (r, k) {
      if (cods.indexOf(r[0]) >= 0 && k < todas.length) linhas.push(todas[k] + ".");
    });
    return linhas;
  }
  function analiseGramatical(texto, dic, td) {
    td = td || idem;
    if (dic) dic._td = td;
    var itens = [];
    palavrasComPosicao(texto).forEach(function (p) {
      var ini = p[0], fim = p[1], palavra = p[2], busca = palavra;
      if (ELISAO_MARCAS.indexOf(texto.slice(fim, fim + 1)) >= 0 && has(ELISOES, palavra.toLowerCase())) {
        busca = ELISOES[palavra.toLowerCase()];
        fim += 1;
      }
      var aposArtA = itens.length > 0 && itens[itens.length - 1].classe === "artigo" &&
        !texto.slice(itens[itens.length - 1].fim, ini).trim();
      var bj = buscaJonica(dic, busca, aposArtA);  // jônico: ἱστορίης -> ἱστορίας; τοῖσι -> τοῖς
      busca = bj[0];
      var v = bj[1], genJonico = genitivoJonico(palavra, busca);
      v = corrigirVerbete(dic, busca, v, aposArtA);
      var vLei = v, vMaiA = maiuscula(dic, palavra, v, texto.slice(0, ini));
      if (vMaiA) v = vMaiA;
      var classe = classeGramatical(v, null, td), chave = chaveFlexao(busca);
      var relativo = has(RELATIVO_LEITURAS, chave) && !has(ARTIGO_LEITURAS, chave) &&
        (!v || v.lema === "ὅς" || classe === "artigo" || classe === "pronome");
      if (relativo) {
        v = (dic ? dic._porLema.get("ὅς") : null) || v;
        classe = "pronome";
      }
      var r = v ? leiturasPalavra(dic, busca, vLei, classe, td) : [[], false];
      var leituras = r[0], indecl = r[1], term = !!r[2];
      if (relativo) {
        leituras = RELATIVO_LEITURAS[chave].map(function (x) { return [null, null, null, x[0], x[1], null, x[2]]; });
        term = false;
      }
      if (!v && ehMaiusculaInicial(palavra)) {
        classe = "substantivo";
        var lsT = leiturasTerminacao(busca, "");
        if (lsT.length === 1 && /(ου|ωι|ηι|αι|οισ|αισ)$/.test(grSimplesIota(busca, "ι")) &&
            (lsT[0][0] === "genitive" || lsT[0][0] === "dative")) {
          leituras = lsT.map(function (x) { return [null, null, null, x[0], x[1], null, x[2]]; });
          term = true;
        }
      }
      if (!v && dic && dic.flexoes) {
        var pm = participioMorf(dic, busca);
        if (pm[0]) {
          v = pm[0]; var ap = pm[1];
          classe = "verbo";
          var voz = ap.voz === "passiva" ? "passive" : ap.voz === "media" ? "middle" : "active";
          var ps = leiturasParticipio(busca);
          if (!ps.length) ps = [[ap.caso === undefined ? null : ap.caso, null, ap.plural ? "plural" : "singular"]];
          var tempoP = TEMPO_EN[ap.tempo] || tempoNominal(busca, v.lema, "participle");
          leituras = podarLeituras(ps.map(function (x) {
            return [tempoP, "participle", voz, x[0], x[1], null, x[2]];
          }));
          term = false;
        } else {
          var pi = infinitivoMorf(dic, busca);
          if (pi[0]) {
            v = pi[0]; classe = "verbo";
            var vozI = pi[1].voz === "passiva" ? "passive" : pi[1].voz === "media" ? "middle" : "active";
            leituras = [[TEMPO_EN[pi[1].tempo] || null, "infinitive", vozI, null, null, null, null]];
            term = false;
          }
        }
        if (!v) {  // composto que o banco não traz: ἐπελαθόμην (ἐπιλανθάνομαι)
          var cd = compostoDesconhecido(dic, busca);
          if (cd[0]) {
            v = cd[0]; classe = "verbo";
            leituras = leiturasPalavra(dic, cd[1], cd[3], "verbo", td)[0];
            term = false;
          }
        }
        var fsL = [busca].concat(atico(busca));
        for (var q = 0; q < fsL.length && !v; q++) {  // o lema pela terminação: ἐξίτηλα (ἐξίτηλος)
          var lp = lemaProvavel(dic, fsL[q], td);
          if (lp[0]) {
            v = lp[0]; classe = classeGramatical(v, null, td);
            leituras = podarLeituras(lp[1].map(function (x) { return [null, null, null, x[0], x[1], null, x[2]]; }));
            term = false;
          }
        }
      }
      if (v && !leituras.length && classe === "substantivo") {
        var casoNp = casoNomeProprio(busca, v, td);  // Παρυσάτιδος: genitivo
        if (casoNp) leituras = [[null, null, null, casoNp, null, null, "singular"]];
      }
      if (genJonico) {  // ἱστορίης: só genitivo singular
        var soG = leituras.filter(function (l) { return l[3] === "genitive"; });
        if (soG.length) leituras = soG;
      }
      if (v && classe === "outra") {
        classe = classeGramatical(v, leiturasAnalises(dic, busca, v), td);
        if (classe !== "outra") { r = leiturasPalavra(dic, busca, v, classe, td); leituras = r[0]; indecl = r[1]; term = !!r[2]; }
      }
      var contexto = [];
      if (term) { leituras = podarLeituras(leituras); contexto = [["terminacao", palavra]]; }
      var item = { ini: ini, fim: fim, palavra: palavra, lema: v ? v.lema : null, classe: classe, _l: leituras,
                   _outras: [], contexto: contexto, partes: [[palavra, ""]], prefixo: null, raiz: null,
                   aumento: null, indecl: indecl, _v: v };
      if (classe === "verbo") {
        var pv = partesVerbo(dic, palavra, v, leituras);
        item.partes = pv[0]; item.prefixo = pv[1]; item.raiz = pv[2]; item.aumento = pv[3];
      }
      itens.push(item);
    });
    function fronteira(i, j) { return texto.slice(itens[i].fim, itens[j].ini).trim() !== ""; }
    function pospositiva(it) { return POSPOSITIVAS_GR.indexOf(it.lema) >= 0; }
    var n = itens.length;
    itens.forEach(function (it, i) {
      var casos = it.classe === "preposicao" ? (PREP_CASOS[it.lema] || null) : null;
      if (it.lema === "ὦ") casos = ["vocative"];
      if (!casos || !casos.length) return;
      var vocativo = it.lema === "ὦ";
      var motivo = vocativo ? ["vocativo", it.palavra] : ["prep", it.palavra];
      for (var j = i + 1; j < n && !fronteira(j - 1, j); j++) {
        var w = itens[j];
        if (pospositiva(w)) continue;
        if (!nominal(w)) break;
        if (vocativo && !w._l.some(function (l) { return l[3] === "vocative"; }) &&
            w._l.some(function (l) { return l[3] === "nominative"; })) {
          // ὦ Φαίδων: depois de ὦ, a forma igual à do nominativo é vocativo
          w._outras.push.apply(w._outras, w._l.filter(function (l) { return l[3] !== "nominative"; }));
          w._l = w._l.filter(function (l) { return l[3] === "nominative"; })
            .map(function (l) { return l.slice(0, 3).concat(["vocative"], l.slice(4)); });
          if (!w.contexto.some(function (c) { return c[0] === motivo[0] && c[1] === motivo[1]; })) w.contexto.push(motivo);
        }
        restringir(w, function (l) { return casos.indexOf(l[3]) >= 0; }, motivo);
        var dePassagem = !w._l.length || (w._l.every(function (l) { return l[3] === "genitive"; }) &&
                                          casos.indexOf("genitive") < 0);
        if ((w.classe === "substantivo" || w.classe === "pronome") && !vocativo && !dePassagem) break;
      }
    });
    itens.forEach(function (art, i) {
      if (art.classe !== "artigo" || !art._l.length) return;
      for (var j = i + 1; j < n && !fronteira(j - 1, j); j++) {
        var w = itens[j];
        if (pospositiva(w)) continue;
        if (w.classe === "artigo") break;
        if (w.classe === "verbo" && w._l.some(function (l) { return l[1] === "infinitive"; })) {
          restringir(art, function (l) { return l[4] === "neuter" && l[6] === "singular"; }, ["infinitivo", w.palavra]);
          break;
        }
        if (!nominal(w)) break;
        if (w.classe === "substantivo" && !w._l.length && !w._v) {
          var semN = art._l.filter(function (a) { return a[4] !== "neuter"; });
          w._l = semN.length ? semN : art._l.slice();
          w.contexto.push(["artigo", art.palavra]);
          break;
        }
        if (!w._l.some(function (l) { return art._l.some(function (a) { return concordam(l, a); }); })) break;
        var la = art._l.slice();
        restringir(w, function (l) { return la.some(function (a) { return concordam(l, a); }); }, ["artigo", art.palavra]);
        var lw = w._l.slice();
        restringir(art, function (a) { return lw.some(function (l) { return concordam(l, a); }); }, ["concorda", w.palavra]);
        if (w.classe === "substantivo" || w.classe === "pronome") break;
      }
    });
    var lig = ligacoes(itens, texto), grupoL = lig[0], relacoesL = lig[1], vazioL = lig[2];
    return itens.map(function (it, iL) {
      var ls = it._l, casos = new Set(ls.filter(function (l) { return l[3]; }).map(function (l) { return l[3]; }));
      if (casos.has("vocative") && casos.size > 1 && !it.contexto.some(function (c) { return c[0] === "vocativo"; })) {
        it._outras.push.apply(it._outras, ls.filter(function (l) { return l[3] === "vocative"; }));
        ls = it._l = ls.filter(function (l) { return l[3] !== "vocative"; });
      }
      var etiqueta = [];
      if (it.indecl) etiqueta = ["indecl"];
      else if (it.classe === "preposicao" && has(PREP_CASOS, it.lema))
        etiqueta = PREP_CASOS[it.lema].map(function (c) { return "+" + c; });
      else if (ls.some(function (l) { return l[3]; }))
        etiqueta = CASOS_GLOSA.filter(function (c) { return ls.some(function (l) { return l[3] === c; }); });
      else if (ls.some(function (l) { return l[5]; }))
        ls.forEach(function (l) {
          if (l[5] && (l[6] === "singular" || l[6] === "plural")) {
            var cod = String(TOKENS_CAMPO.pessoa.indexOf(l[5]) + 1) + l[6][0];
            if (etiqueta.indexOf(cod) < 0) etiqueta.push(cod);
          }
        });
      else if (ls.some(function (l) { return l[1] === "infinitive"; })) etiqueta = ["inf"];
      else if (ls.some(function (l) { return l[1] === "participle"; })) etiqueta = ["part"];
      var lsK = new Set(ls.map(chaveL));
      return { ini: it.ini, fim: it.fim, palavra: it.palavra, lema: it.lema, classe: it.classe,
               leituras: ls.map(textoLeitura),
               outras: podarLeituras(it._outras).filter(function (l) { return !lsK.has(chaveL(l)); }).map(textoLeitura),
               contexto: it.contexto, partes: it.partes, prefixo: it.prefixo, raiz: it.raiz,
               aumento: it.aumento, etiqueta: etiqueta,
               grupo: grupoL[iL], relacoes: relacoesL[iL], vazio: vazioL[iL],
               ligado: Array.from(new Set(grupoL[iL].concat.apply(grupoL[iL], relacoesL[iL].map(function (r) { return grupoL[r[1]]; }))))
                 .sort(function (a, b) { return a - b; }),
               verbete: it._v };
    });
  }
  function textoEtiqueta(etiqueta, tr) {
    tr = tr || idem;
    if (etiqueta.length && etiqueta.every(function (c) { return c[0] === "+"; }))
      return "+ " + etiqueta.map(function (c) { return tr(ABREV_CASO[c.slice(1)]); }).join("/");
    return etiqueta.map(function (c) { return has(ABREV_CASO, c) ? tr(ABREV_CASO[c]) : tr(ABREV_PESSOA[c] || c); }).join("/");
  }
  function fmtN(s, d) { return s.replace(/\{(\w+)\}/g, function (m, k) { return has(d, k) ? d[k] : m; }); }
  function explicarAnalise(it, tr) {
    tr = tr || idem;
    var linhas = [];
    function casosTxt(cs) { return cs.map(function (c) { return tr(ROTULO_FLEXAO[c]); }).join(", "); }
    if (it.prefixo) {
      var pre = (it.partes.filter(function (p) { return p[1] === "prefixo"; })[0] || [""])[0];
      linhas.push(fmtN(tr("Prefixo {pre}-: é a preposição {prep} unida ao verbo {raiz}."), { pre: pre, prep: it.prefixo, raiz: it.raiz || "" }));
    }
    if (it.aumento) {
      var aum = (it.partes.filter(function (p) { return p[1] === "aumento"; })[0] || [""])[0];
      linhas.push(fmtN(it.aumento === "silabico" ?
        tr("Aumento silábico {a}: marca o passado no indicativo (imperfeito, aoristo, mais-que-perfeito).") :
        tr("Aumento temporal {a}: a vogal inicial fica longa para marcar o passado no indicativo."), { a: aum }));
    }
    if (it.classe === "preposicao" && has(PREP_CASOS, it.lema))
      linhas.push(fmtN(tr("Preposição: rege {casos}."), { casos: casosTxt(PREP_CASOS[it.lema]) }));
    if (POSPOSITIVAS_GR.indexOf(it.lema) >= 0) linhas.push(tr("Pospositiva: nunca abre a frase; vem depois da primeira palavra."));
    if (!it.verbete && it.classe === "substantivo") linhas.push(tr("Provável nome próprio (começa com maiúscula)."));
    (it.contexto || []).forEach(function (c) {
      var m = c[0], w = c[1];
      if (m === "prep") linhas.push(fmtN(tr("Caso definido pela preposição {p}."), { p: w }));
      else if (m === "artigo") linhas.push(fmtN(tr("Caso, gênero e número definidos pelo artigo {a}."), { a: w }));
      else if (m === "concorda") linhas.push(fmtN(tr("O artigo concorda com {w}."), { w: w }));
      else if (m === "vocativo") linhas.push(fmtN(tr("Vocativo: depois de {w}, chama alguém."), { w: w }));
      else if (m === "infinitivo") linhas.push(fmtN(tr("Artigo neutro singular com o infinitivo {w}: o infinitivo vira substantivo."), { w: w }));
      else if (m === "terminacao") linhas.push(tr("Caso provável, deduzido da terminação (a forma não está no banco de formas)."));
      else if (m === "sujeito") linhas.push(fmtN(tr("Pessoa e número definidos pelo sujeito {w}."), { w: w }));
    });
    if ((it.leituras || []).length > 1) linhas.push(tr("A forma é ambígua: o contexto decide entre as leituras abaixo."));
    return linhas;
  }
  function tituloParadigma(tab, tr) {
    tr = tr || idem;
    if (tab.tipo === "artigo") return tr("Declinação do artigo");
    if (tab.tipo === "verbo") return fmtN(tr("Conjugação: {tempo}"), { tempo: descreverAnalise(tab.titulo, tr) });
    if (tab.tipo === "participle") return tr("Particípios (nominativo masculino singular)");
    if (tab.tipo === "infinitive") return tr("Infinitivos");
    return tr("Declinação");
  }
  // --- tabelas (paradigmas) ---
  function grupoVoz(tempo, voz) {
    if (["present", "imperfect", "perfect", "pluperfect"].indexOf(tempo) >= 0 &&
        ["middle", "passive", "mediopassive"].indexOf(voz) >= 0) return "mediopassive";
    return voz;
  }
  function formasDoLema(flexoes, lema) {
    if (!flexoes) return [];
    if (!flexoes._cacheLemas) {
      flexoes._cacheLemas = new Map(); flexoes._idxLema = new Map();
      flexoes._lemas.forEach(function (nome, i) {
        if (!flexoes._idxLema.has(nome)) flexoes._idxLema.set(nome, []);
        flexoes._idxLema.get(nome).push(i);
      });
    }
    var cache = flexoes._cacheLemas;
    if (cache.has(lema)) return cache.get(lema);
    var idx = flexoes._idxLema.get(lema) || [], saida = [];
    if (idx.length) {
      var re = new RegExp("^([^\\t\\n]+)\\t(?:[^\\n]*?;)?(?:" + idx.join("|") + "):([0-9,]+)", "gm"), m;
      while ((m = re.exec(flexoes._texto)) !== null) {
        m[2].split(",").forEach(function (i) {
          if (/^\d+$/.test(i) && +i < flexoes.analises.length) saida.push([m[1], flexoes.analises[+i].split(/\s+/).filter(Boolean)]);
        });
      }
    }
    if (cache.size > 50) cache.clear();
    cache.set(lema, saida);
    return saida;
  }
  function leituraDeTexto(s) { return leiturasDe(s.split(" "))[0] || [null, null, null, null, null, null, null]; }
  var DIALETAL_RE = /εε|εσσι|οισι|αισι|ησι|αων|οιο|ηοσ|ιεσ|ιοσ/g;
  function encher(formas, linhas, colunas, pos, lema, palavra) {
    var cand = linhas.map(function () { return colunas.map(function () { return []; }); });
    var ls = grSimples(lema || ""), ps = grSimples(palavra || ""), freq = new Map();
    formas.forEach(function (x) { freq.set(x[0], (freq.get(x[0]) || 0) + 1); });
    formas.forEach(function (x, k) {
      var forma = x[0], l = x[1], grupo = x[2], p = pos(l), fs = grSimples(forma), comum = 0, comumP = 0;
      while (comum < Math.min(fs.length, ls.length) && fs[comum] === ls[comum]) comum++;
      while (comumP < Math.min(fs.length, ps.length) && fs[comumP] === ps[comumP]) comumP++;
      var suspeita = (fs.match(DIALETAL_RE) || []).length;
      var lista = Array.isArray(p) && Array.isArray(p[0]) ? p : (p ? [p] : []);
      lista.forEach(function (rc) {
        cand[rc[0]][rc[1]].push([[k === 0 ? 0 : 1, grupo[0] ? 1 : 0, grupo[1] ? 1 : 0, suspeita, -comum, -comumP,
                                  -freq.get(forma), k], forma]);
      });
    });
    return cand.map(function (linha) {
      return linha.map(function (xs) {
        xs.sort(function (a, b) { return cmpArr(a[0], b[0]); });
        var out = [];
        xs.forEach(function (x) {
          if (cmpArr(x[0].slice(0, 7), xs[0][0].slice(0, 7)) === 0 && out.indexOf(x[1]) < 0 && out.length < 2) out.push(x[1]);
        });
        return out;
      });
    });
  }
  function fecharTabela(tipo, titulo, linhas, colunas, cel, item, leituras, posLeitura) {
    var cheias = 0;
    cel.forEach(function (l) { l.forEach(function (x) { if (x.length) cheias++; }); });
    if (cheias < 2) return null;
    var alvo = chaveFlexao(item.palavra), destaque = [];
    for (var r = 0; r < linhas.length; r++)
      for (var c = 0; c < colunas.length; c++)
        if (cel[r][c].some(function (f) { return chaveFlexao(f) === alvo; })) destaque.push([r, c]);
    var pelas = [];
    function tem2(lista, p) { return lista.some(function (d) { return d[0] === p[0] && d[1] === p[1]; }); }
    if (posLeitura)
      leituras.forEach(function (l) {
        posLeitura(l).forEach(function (p) { if (!tem2(pelas, p)) pelas.push([p[0], p[1]]); });
      });
    if (!destaque.length) destaque = pelas;
    else if (destaque.some(function (d) { return tem2(pelas, d); }))
      destaque = destaque.filter(function (d) { return tem2(pelas, d); });
    return { tipo: tipo, titulo: titulo, linhas: linhas.slice(), colunas: colunas.slice(), celulas: cel, destaque: destaque };
  }
  function paradigma(dic, item) {
    var v = item.verbete, classe = item.classe;
    if (!v) return null;
    var leituras = item.leituras.map(leituraDeTexto), linhas, colunas, cel, pos;
    if (classe === "artigo" || has(PRONOMES_FIXOS, v.lema)) {
      linhas = LINHAS_CASOS.slice(0, 4); colunas = COLS_GENERO;
      cel = linhas.map(function () { return colunas.map(function () { return []; }); });
      var tabela = classe === "artigo" ? ARTIGO_LEITURAS : PRONOMES_FIXOS[v.lema];
      Object.keys(tabela).forEach(function (forma) {
        tabela[forma].forEach(function (x) {
          cel[linhas.indexOf(x[0])][colunas.indexOf(x[1] + " " + x[2])].push(forma);
        });
      });
      return fecharTabela(classe === "artigo" ? "artigo" : "pronome", "", linhas, colunas, cel, item, leituras);
    }
    var formas = [], todas = formasDoLema(dic ? dic.flexoes : null, v.lema);
    var dialetais = new Set();
    todas.forEach(function (x) { if (DIALETOS_FLEXAO.some(function (d) { return tem(x[1], d); })) dialetais.add(x[0]); });
    if (classe === "verbo") {
      formas.push([v.lema, ["present", "indicative", /(μαι|μην)$/.test(v.lema) ? "mediopassive" : "active", null, null,
                            "first-person", "singular"], [false, false]]);
    } else if (classe === "substantivo" || classe === "adjetivo" || classe === "pronome") {
      var temGenero = todas.some(function (x) { return ["masculine", "feminine", "neuter"].some(function (g) { return tem(x[1], g); }); });
      var g = classe === "adjetivo" || (classe === "pronome" && temGenero) ? "masculine" : null;
      var nn = ["ἡμεῖς", "ὑμεῖς", "σφεῖς"].indexOf(v.lema) >= 0 ? "plural" : "singular";
      formas.push([v.lema, [null, null, null, "nominative", g, null, nn], [false, false]]);
    }
    todas.forEach(function (x) {
      var forma = x[0], tokens = x[1];
      if (tem(tokens, "comparative") || tem(tokens, "superlative")) return;
      var dialeto = dialetais.has(forma);
      leiturasDe(tokens).forEach(function (l) {
        var inferido = false;
        if (l[0] === null && l[1] === "indicative" && classe === "verbo") {
          l = [TEMPO_EN[tempoVerbo(dic, forma, v.lema)] || null].concat(l.slice(1));
          inferido = true;
        } else if (l[0] === null && (l[1] === "participle" || l[1] === "infinitive") && classe === "verbo") {
          l = [tempoNominal(forma, v.lema, l[1])].concat(l.slice(1));
          inferido = true;
        }
        formas.push([forma, l, [dialeto, inferido]]);
      });
    });
    if (classe === "substantivo" || classe === "adjetivo" || classe === "pronome") {
      linhas = LINHAS_CASOS;
      var semGen = classe === "substantivo" || (classe === "pronome" && !formas.some(function (x) { return x[1][4]; }));
      if (semGen) {
        colunas = ["singular", "plural"];
        pos = function (l) { return linhas.indexOf(l[3]) >= 0 && colunas.indexOf(l[6]) >= 0 ? [linhas.indexOf(l[3]), colunas.indexOf(l[6])] : null; };
      } else {
        colunas = COLS_GENERO;
        pos = function (l) {
          var k = l[4] + " " + l[6];
          return linhas.indexOf(l[3]) >= 0 && colunas.indexOf(k) >= 0 ? [linhas.indexOf(l[3]), colunas.indexOf(k)] : null;
        };
      }
      cel = encher(formas, linhas, colunas, pos, v.lema, item.palavra);
      if (!semGen)
        formas.forEach(function (x) {
          var forma = x[0], l = x[1];
          if (linhas.indexOf(l[3]) >= 0 && l[4] === null && (l[6] === "singular" || l[6] === "plural"))
            ["masculine", "feminine", "neuter"].forEach(function (gg) {
              var c = colunas.indexOf(gg + " " + l[6]), r = linhas.indexOf(l[3]);
              if (!cel[r][c].length) cel[r][c] = [forma];
            });
        });
      return fecharTabela(classe, "", linhas, colunas, cel, item, leituras, function (l) { var p = pos(l); return p ? [p] : []; });
    }
    if (classe !== "verbo") return null;
    var modos = new Set(leituras.map(function (l) { return l[1]; }));
    if (modos.has("participle") || modos.has("infinitive")) {
      var modo = modos.has("participle") ? "participle" : "infinitive";
      linhas = ["present", "future", "aorist", "perfect"]; colunas = ["active", "middle", "passive"];
      pos = function (l) {
        if (l[1] !== modo || linhas.indexOf(l[0]) < 0) return null;
        if (modo === "participle" && ((l[3] !== null && l[3] !== "nominative") || (l[4] !== null && l[4] !== "masculine"))) return null;
        var vozes = colunas.indexOf(l[2]) >= 0 ? [l[2]] : (l[2] === "mediopassive" ? ["middle", "passive"] : []);
        if (!vozes.length) return null;
        return vozes.map(function (x) { return [linhas.indexOf(l[0]), colunas.indexOf(x)]; });
      };
      cel = encher(formas, linhas, colunas, pos, v.lema, item.palavra);
      var cheiasR = [];
      for (var r = 0; r < linhas.length; r++) if (cel[r].some(function (x) { return x.length; })) cheiasR.push(r);
      var linhas2 = cheiasR.map(function (r) { return linhas[r]; });
      cel = cheiasR.map(function (r) { return cel[r]; });
      return fecharTabela(modo, modo, linhas2, colunas, cel, item, leituras, function (l) {
        var out = [];
        (colunas.indexOf(l[2]) >= 0 ? [l[2]] : ["middle", "passive"]).forEach(function (x) {
          if (linhas2.indexOf(l[0]) >= 0) out.push([linhas2.indexOf(l[0]), colunas.indexOf(x)]);
        });
        return out;
      });
    }
    var alvo = leituras.filter(function (l) { return l[0] && l[1] && l[2] && l[5]; })[0];
    if (!alvo) return null;
    var tempo = alvo[0], modoV = alvo[1], grupo = grupoVoz(alvo[0], alvo[2]);
    linhas = ["first-person", "second-person", "third-person"]; colunas = ["singular", "plural"];
    pos = function (l) {
      return l[0] === tempo && l[1] === modoV && grupoVoz(l[0], l[2]) === grupo && linhas.indexOf(l[5]) >= 0 &&
        colunas.indexOf(l[6]) >= 0 ? [linhas.indexOf(l[5]), colunas.indexOf(l[6])] : null;
    };
    cel = encher(formas, linhas, colunas, pos, v.lema, item.palavra);
    return fecharTabela("verbo", tempo + " " + modoV + " " + grupo, linhas, colunas, cel, item, leituras,
                        function (l) { var p = pos(l); return p ? [p] : []; });
  }
  var COLUNAS_VOGAIS = [[], [AGUDO], [GRAVE], [CIRC], [SUAVE], [ASPERO], [SUAVE, AGUDO],
    [ASPERO, AGUDO], [SUAVE, GRAVE], [ASPERO, GRAVE], [SUAVE, CIRC], [ASPERO, CIRC],
    [DIERESE], [DIERESE, AGUDO], [DIERESE, GRAVE], [DIERESE, CIRC], [MACRON], [BRAQUIA]];
  function formaDoQuadro(base, marcas, maiusculas) {
    if (maiusculas) { if (base === "ς") return null; base = base.toUpperCase(); }
    var r = compor(base, marcas);
    return r.erro ? null : r.texto;
  }

  var nucleo = {
    BARRA_ACENTOS: BARRA_ACENTOS, estadoBarra: estadoBarra, alternarNaBarra: alternarNaBarra,
    SUAVE: SUAVE, ASPERO: ASPERO, AGUDO: AGUDO, GRAVE: GRAVE, CIRC: CIRC, IOTA_SUB: IOTA_SUB,
    DIERESE: DIERESE, MACRON: MACRON, BRAQUIA: BRAQUIA, ORDEM: ORDEM, QUANTIDADE: QUANTIDADE,
    BETA_LETRAS: BETA_LETRAS, BETA_DIAC: BETA_DIAC, BETA_PONTUACAO: BETA_PONTUACAO,
    ACENTOS_SOLTOS: ACENTOS_SOLTOS, LETRAS_GREGAS: LETRAS_GREGAS, COLUNAS_VOGAIS: COLUNAS_VOGAIS,
    nfc: nfc, alternar: alternar, compor: compor, decompor: decompor, ultimoGrafema: ultimoGrafema,
    aplicarSigmaFinal: aplicarSigmaFinal, aplicarDiacritico: aplicarDiacritico,
    transliterar: transliterar, betaParaGrego: betaParaGrego, temGrego: temGrego,
    chaveGrega: chaveGrega, chaveLatina: chaveLatina, latimParaGrego: latimParaGrego,
    normalizarPt: normalizarPt, segmentosPt: segmentosPt, SequenceMatcher: SequenceMatcher,
    getCloseMatches: getCloseMatches, prepararVerbete: prepararVerbete, ehMeu: ehMeu,
    Dicionario: Dicionario, palavrasComPosicao: palavrasComPosicao, IndiceExpressoes: IndiceExpressoes,
    acharExpressoes: acharExpressoes, filtrarExpressoes: filtrarExpressoes,
    resumirSignificado: resumirSignificado, glosaAproximada: glosaAproximada, contrairGlosa: contrairGlosa,
    LINGUAS: LINGUAS,
    formaDoQuadro: formaDoQuadro, Flexoes: Flexoes, ROTULO_FLEXAO: ROTULO_FLEXAO,
    chaveFlexao: chaveFlexao, descreverAnalise: descreverAnalise,
    analiseGramatical: analiseGramatical, paradigma: paradigma, textoEtiqueta: textoEtiqueta, textoVazio: textoVazio, linhasLigacoes: linhasLigacoes,
    perguntasDeCaso: perguntasDeCaso, explicarCaso: explicarCaso,
    frasesDoNivel: frasesDoNivel, proximaFraseTreino: proximaFraseTreino, textosFraseTreino: textosFraseTreino,
    situacaoTreino: situacaoTreino,
    LEGENDA_FEIJOADA: PYM.LEGENDA_FEIJOADA,
    montarProva: montarProva, corrigirPergunta: corrigirPergunta, funcaoSintatica: funcaoSintatica,
    ROTULO_FUNCAO: PYM.ROTULO_FUNCAO, OPCOES_CAMPO: PYM.OPCOES_CAMPO, ROTULO_CAMPO: PYM.ROTULO_CAMPO,
    CLASSES_PROVA: PYM.CLASSES_PROVA,
    listaVocabulario: listaVocabulario, textoListaVocabulario: textoListaVocabulario,
    cartoesDoDia: cartoesDoDia, responderVocab: responderVocab, resumoVocab: resumoVocab,
    NOVAS_POR_DIA: PYM.NOVAS_POR_DIA, CAIXA_APRENDIDA: PYM.CAIXA_APRENDIDA,
    formasParaIdentificar: formasParaIdentificar, camposForma: camposForma, corrigirForma: corrigirForma,
    descreverLeitura: descreverLeitura, FILTROS_FORMAS: PYM.FILTROS_FORMAS,
    tabelasConjugacao: tabelasConjugacao, chaveConjugacao: chaveConjugacao,
    chaveDeclinacao: chaveDeclinacao, casasAtivas: casasAtivas,
    proximaTabelaConjugacao: proximaTabelaConjugacao, cabecalhoConjugacao: cabecalhoConjugacao,
    GRUPOS_CONJUGACAO: PYM.GRUPOS_CONJUGACAO, TEMPOS_CONJUGACAO: PYM.TEMPOS_CONJUGACAO,
    PESSOAS_CONJUGACAO: PYM.PESSOAS_CONJUGACAO, TIPOS_HISTORICO: PYM.TIPOS_HISTORICO,
    registrarHistorico: registrarHistorico, resumoHistorico: resumoHistorico, hojeIso: hojeIso,
    acharEspecial: acharEspecial, TEXTO_ESPECIAL: PYM.TEXTO_ESPECIAL, ASSINATURA_ESPECIAL: PYM.ASSINATURA_ESPECIAL,
    nomesDeclinacao: nomesDeclinacao, proximoNomeDeclinacao: proximoNomeDeclinacao,
    cabecalhoDeclinacao: cabecalhoDeclinacao, conferirForma: conferirForma, valeComoCerto: valeComoCerto, diferencaForma: diferencaForma, lemasAceitos: lemasAceitos, faltamLetras: faltamLetras, LINHAS_CASOS: PYM._LINHAS_CASOS,
    GRUPOS_DECLINACAO: PYM.GRUPOS_DECLINACAO, ROTULOS_NIVEIS_TREINO: PYM.ROTULOS_NIVEIS_TREINO,
    TABELAS_TERMINACOES: PYM.TABELAS_TERMINACOES, NOTA_TERMINACOES: PYM.NOTA_TERMINACOES,
    AJUDA_EXERCICIOS: PYM.AJUDA_EXERCICIOS,
    explicarAnalise: explicarAnalise, tituloParadigma: tituloParadigma, CORES_GRAM: CORES_GRAM,
    CLASSES_GRAM: CLASSES_GRAM, ROTULO_CLASSE_GRAM: ROTULO_CLASSE_GRAM, ABREV_CASO: ABREV_CASO,
    CASOS_GLOSA: CASOS_GLOSA, PREP_CASOS: PREP_CASOS
  };
  if (typeof module !== "undefined" && module.exports) module.exports = nucleo;
  else raiz.PloionNucleo = nucleo;
})(typeof globalThis !== "undefined" ? globalThis : this);
