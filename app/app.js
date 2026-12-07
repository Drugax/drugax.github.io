/* Ploion — versão web (interface). A lógica do grego está em nucleo.js. */
(function () {
  "use strict";
  var N = window.PloionNucleo;
  var VERSAO = "3.2.0";
  var IDIOMAS = [["pt", "Português"], ["en", "English"], ["es", "Español"], ["fr", "Français"],
    ["de", "Deutsch"], ["it", "Italiano"], ["ru", "Русский"], ["zh", "中文"], ["ar", "العربية"],
    ["el", "Ελληνικά"], ["ja", "日本語"], ["ko", "한국어"]];
  var PIX = "00020126770014br.gov.bcb.pix01365ed9d39b-e7fe-4647-b178-70e0762ee59d0215Ploion_(doacao)5204000053039865802BR5920DOUGLAS_SANI_PIMENTA6005COTIA62070503***63043CDC";
  var TEXTO_APOIO = [
    "O autor deste aplicativo funciona à base de curiosidade, empolgação e feijoada.",
    "Idealizei o Ploion porque queria um aplicativo fácil de usar nos meus estudos de grego antigo na faculdade. Por isso, é difícil descrever a alegria de vê-lo tomar forma diante dos meus olhos e poder oferecê-lo para que todos o usem de forma totalmente gratuita.",
    "Se você também gostou de usá-lo, recomende-o a todos que possam se interessar: seria uma honra saber que ele ajudou, nem que fosse um pouquinho.",
    "E, se quiser contribuir para alimentar este autor apaixonado por feijoada, é só escolher uma das formas de doação ao lado. Ficarei muitíssimo grato, e isso vai me motivar ainda mais a criar novos aplicativos gratuitos que possam ser úteis."
  ];
  var NOME_DIAC = {};
  NOME_DIAC[N.SUAVE] = "espírito suave"; NOME_DIAC[N.ASPERO] = "espírito áspero";
  NOME_DIAC[N.AGUDO] = "agudo"; NOME_DIAC[N.GRAVE] = "grave"; NOME_DIAC[N.CIRC] = "circunflexo";
  NOME_DIAC[N.IOTA_SUB] = "iota subscrito"; NOME_DIAC[N.DIERESE] = "diérese";
  NOME_DIAC[N.MACRON] = "mácron"; NOME_DIAC[N.BRAQUIA] = "bráquia";

  // ------------------------------------------------------------ estado
  var $ = function (id) { return document.getElementById(id); };
  var ta = $("texto");
  var toque = window.matchMedia("(pointer: coarse)").matches;
  var cfg = lerCfg();
  var trad = { interface: {}, dados: {} };
  var base = [], exprBruta = [], dic = null, indice = null;
  var shift = 0;              // 0 = minúsculas, 1 = próxima maiúscula, 2 = travado
  var anterior = "";          // valor do texto antes da última mudança (para o Beta Code no celular)
  var editando = false;       // mudanças feitas pelo próprio Ploion
  var compondo = false, antesDaComposicao = "";
  var selecionado = null;     // verbete aberto no dicionário

  function lerCfg() {
    var c = {};
    try { c = JSON.parse(localStorage.getItem("ploion_cfg") || "{}"); } catch (e) { c = {}; }
    var padrao = { idioma: "", tema: "", sigma: true, teclado: true, beta: true, acentos: true, aba: "translit", tam: 22 };
    Object.keys(padrao).forEach(function (k) { if (c[k] === undefined) c[k] = padrao[k]; });
    return c;
  }
  function salvarCfg() { try { localStorage.setItem("ploion_cfg", JSON.stringify(cfg)); } catch (e) {} }
  function meusVerbetes() {
    try { var l = JSON.parse(localStorage.getItem("ploion_meus_verbetes") || "[]"); return Array.isArray(l) ? l : []; }
    catch (e) { return []; }
  }
  function gravarMeus() {
    try { localStorage.setItem("ploion_meus_verbetes", JSON.stringify(dic.pessoais)); } catch (e) {}
  }

  // ------------------------------------------------------------ idioma
  function _(t) { var r = trad.interface[t]; return typeof r === "string" && r ? r : t; }
  function td(t) { var r = t && trad.dados[t]; return typeof r === "string" && r ? r : t; }
  function fmt(s, o) { return s.replace(/\{(\w+)\}/g, function (m, k) { return o[k] !== undefined ? o[k] : m; }); }

  function idiomaInicial() {
    if (cfg.idioma) return cfg.idioma;
    var nav = (navigator.languages || [navigator.language || "pt"]).map(function (l) { return l.slice(0, 2).toLowerCase(); });
    for (var i = 0; i < nav.length; i++)
      if (IDIOMAS.some(function (x) { return x[0] === nav[i]; })) return nav[i];
    return "en";
  }
  function carregarIdioma(cod) {
    if (cod === "pt") { trad = { interface: {}, dados: {} }; return Promise.resolve(); }
    // dicionario_<cod>.json: significados do dicionário grande traduzidos (só o do idioma escolhido
    // é baixado); se não existir, esses significados aparecem no inglês original
    // (o inglês não precisa: o original fica em significados_en)
    var extra = cod === "en" ? Promise.resolve({}) : fetch("dados/idiomas/dicionario_" + cod + ".json")
      .then(function (r) { return r.ok ? r.json() : {}; }).catch(function () { return {}; });
    return fetch("dados/idiomas/" + cod + ".json").then(function (r) { return r.json(); })
      .then(function (d) {
        trad = { interface: d.interface || {}, dados: d.dados || {} };
        return extra.then(function (x) {
          for (var k in x) if (typeof x[k] === "string" && x[k] && !trad.dados[k]) trad.dados[k] = x[k];
        });
      })
      .catch(function () { trad = { interface: {}, dados: {} }; });
  }
  function traduzirVerbete(v) {
    var n = Object.assign({}, v), cod = cfg.idioma;
    if (Array.isArray(v.significados)) {
      // verbetes do Middle Liddell/Dodson guardam o inglês: sem tradução, mostra o inglês
      var en = v.significados_en || [], emIngles = !!v.traducao_pendente;
      n.significados = v.significados.map(function (s, i) {
        var t = td(s);
        // sem tradução (não "tradução igual ao português": santificar, inocente)
        if (!trad.dados[s] && en.length && cod !== "pt" && i < en.length) { emIngles = true; return en[i]; }
        return t;
      });
      if (cod !== "pt") n._sigs_pt = v.significados;  // as marcas "(pass.)", "(subst.)" ficam no português
      delete n.significados_en; delete n.traducao_pendente;
      if (emIngles && cod !== "en") n.em_ingles = true;
    }
    ["classe", "gram", "exemplo"].forEach(function (c) { if (typeof v[c] === "string") n[c] = td(v[c]); });
    if (typeof v.fonte === "string" && v.fonte.indexOf("meu") !== 0) n.fonte = td(v.fonte);
    return n;
  }
  function traduzirExpressao(e) {
    var n = Object.assign({}, e);
    ["literal", "sentido", "categoria", "uso", "exemplo", "fonte"].forEach(function (c) {
      if (typeof e[c] === "string") n[c] = td(e[c]);
    });
    return n;
  }
  var flexoes = null;  // formas flexionadas (ἔλυσα -> λύω), carregadas depois do resto
  function montarDados() {
    dic = new N.Dicionario(base.map(traduzirVerbete), meusVerbetes(), cfg.idioma, flexoes);
    indice = new N.IndiceExpressoes(exprBruta.map(traduzirExpressao));
  }
  function aplicarTextos() {
    if ($("legenda-anal")) { montarLegenda(); $("det-legenda").open = cfg.legenda !== false; }
    var cod = cfg.idioma;
    document.documentElement.lang = cod === "pt" ? "pt-BR" : cod;
    document.documentElement.dir = cod === "ar" ? "rtl" : "ltr";
    document.querySelectorAll("[data-t]").forEach(function (el) { el.textContent = _(el.getAttribute("data-t")); });
    document.querySelectorAll(".t-sobre").forEach(function (el) { el.textContent = fmt(_("Sobre o {NOME_APP}"), { NOME_APP: "Ploion" }); });
    document.querySelectorAll(".t-sig").forEach(function (el) { el.textContent = _("Significados\n(um por linha):").replace("\n", " "); });
    document.querySelectorAll(".t-ex").forEach(function (el) { el.textContent = _("Exemplo\n(opcional):").replace("\n", " "); });
    $("b-teclado").title = _("Teclado virtual");
    $("versao").textContent = fmt(_("πλοῖον, “navio”  ·  versão {VERSAO}"), { VERSAO: VERSAO }) + " · " + _("Versão web");
    $("sobre-descricao").textContent = fmt(_("{NOME_APP} (do grego πλοῖον, “navio”) é uma ferramenta gratuita para escrever e ler grego antigo. Ele permite digitar o grego politônico com todos os acentos, espíritos e iota subscrito, seja pelo teclado na tela, seja pelo teclado do computador no sistema Beta Code. Enquanto você escreve, mostra a transliteração, uma tradução aproximada palavra por palavra e as expressões comuns do grego antigo, e basta um clique numa palavra para consultá-la no dicionário. Funciona sem internet e está disponível em {n} idiomas."), { NOME_APP: "Ploion", n: 12 });
    $("sobre-navio").textContent = fmt(_("Por que um navio? Um navio leva o que carrega de uma margem à outra; o {NOME_APP} leva o texto do grego para a sua língua."), { NOME_APP: "Ploion" });
    $("sobre-autor").textContent = fmt(_("Idealizado por {AUTOR}"), { AUTOR: "Douglas Sani Pimenta" });
    $("sobre-copy").textContent = "© 2026 Douglas Sani Pimenta";
    var ap = $("texto-apoio"); ap.textContent = "";
    TEXTO_APOIO.forEach(function (p) { var e = document.createElement("p"); e.textContent = _(p); ap.appendChild(e); });
    $("busca").placeholder = "λόγος · lo/gos · logos";
    $("filtro-expr").placeholder = _("Filtrar:").replace(":", "") + "…";
    var sel = $("sel-idioma");
    if (!sel.options.length) IDIOMAS.forEach(function (i) { var o = document.createElement("option"); o.value = i[0]; o.textContent = i[1]; sel.appendChild(o); });
    sel.value = cod;
  }

  // ------------------------------------------------------------ avisos
  var tempoAviso = null;
  function avisar(msg, erro, ms) {
    var a = $("aviso");
    a.textContent = msg; a.className = "aviso ver" + (erro ? " erro" : "");
    a.onclick = null;
    clearTimeout(tempoAviso);
    tempoAviso = setTimeout(function () { a.className = "aviso"; }, ms || 3200);
    return a;
  }
  function mensagemErro(r, base) {
    if (r.erro === "nao_letra") return fmt(_("“{base}” não é uma letra grega."), { base: base });
    if (r.erro === "quantidade") return _("Mácron e bráquia só se usam em α, ι, υ (as outras vogais já indicam se são longas ou breves).");
    if (r.erro === "nao_existe") {
      var nomes = r.sinais.map(function (m) { return _(NOME_DIAC[m]); }).join(" + ");
      return fmt(_("A combinação {base} + {sinais} não existe no grego politônico."), { base: base, sinais: nomes });
    }
    return "";
  }

  // ------------------------------------------------------------ edição do texto
  function substituir(ini, fim, novo) {
    editando = true;
    ta.focus({ preventScroll: true });
    ta.setSelectionRange(ini, fim);
    var ok = false;
    try { ok = document.execCommand("insertText", false, novo); } catch (e) { ok = false; }
    if (!ok || ta.value.slice(ini, ini + novo.length) !== novo) {
      ta.setRangeText(novo, ini, fim, "end");
    }
    editando = false;
    aoMudar();
  }
  function selecao() { return [ta.selectionStart, ta.selectionEnd]; }
  var RE_LETRA = /[\p{L}\p{N}_]/u;
  function terminaEmSigmaMedio(antes) { return antes.length >= 2 && antes.slice(-1) === "σ" && RE_LETRA.test(antes.slice(-2, -1)); }

  /* Ações de digitação, todas sobre o texto antes do cursor ("antes"): devolvem o
     novo "antes" ou {erro}. Servem ao teclado virtual, ao teclado físico e ao celular. */
  function acaoLetra(antes, l) {
    if (cfg.sigma && antes.slice(-1) === "ς") antes = antes.slice(0, -1) + "σ";
    return antes + l;
  }
  function acaoOutro(antes, c) {
    if (cfg.sigma && terminaEmSigmaMedio(antes)) antes = antes.slice(0, -1) + "ς";
    return antes + c;
  }
  function acaoMarcas(antes, marcas) {
    var t = antes;
    for (var i = 0; i < marcas.length; i++) {
      var seg = N.ultimoGrafema(t);
      if (!seg) return { erro: "sem_letra" };
      var r = N.aplicarDiacritico(t, marcas[i]);
      if (r.erro) { r.base = N.decompor(seg).base; return r; }
      t = r.texto;
    }
    return t;
  }
  /* Aplica uma ação no cursor, trocando só o trecho final que mudou (mantém o Ctrl+Z). */
  function executar(fn) {
    var s = selecao(), antes = ta.value.slice(0, s[0]);
    var r = fn(antes);
    if (typeof r !== "string") {
      if (r && r.erro && r.erro !== "sem_letra") avisar(mensagemErro(r, r.base), true);
      return false;
    }
    var comum = 0, lim = Math.min(antes.length, r.length);
    while (comum < lim && antes[comum] === r[comum]) comum++;
    // não corta no meio de um par substituto
    if (comum > 0 && /[\uDC00-\uDFFF]/.test(antes[comum] || "")) comum--;
    substituir(comum, s[1], r.slice(comum));
    return true;
  }
  function digitarLetra(l) {
    if (shift) { l = l.toUpperCase(); if (shift === 1) { shift = 0; desenharTeclado(); } }
    executar(function (a) { return acaoLetra(a, l); });
  }

  // Beta Code e acentos vindos de qualquer teclado -> ação
  var ACENTO_LATINO = { "́": N.AGUDO, "̀": N.GRAVE, "̃": N.CIRC, "̂": N.CIRC, "̈": N.DIERESE };
  function converter(c) {
    if (N.BETA_LETRAS[c]) return { letra: N.BETA_LETRAS[c] };
    var lo = c.toLowerCase();
    if (N.BETA_LETRAS[lo]) return { letra: N.BETA_LETRAS[lo].toUpperCase() };
    if (N.BETA_DIAC[c]) return { marcas: [N.BETA_DIAC[c]] };
    if (N.ACENTOS_SOLTOS[c]) return { marcas: N.ACENTOS_SOLTOS[c] };
    if (N.BETA_PONTUACAO[c]) return { outro: N.BETA_PONTUACAO[c] };
    if (N.LETRAS_GREGAS.has(c) || c === "ς") return { letra: c };
    var d = Array.from(c.normalize("NFD"));
    if (d.length > 1) {
      var b = d[0], lb = b.toLowerCase(), letra = N.BETA_LETRAS[lb] || (N.LETRAS_GREGAS.has(lb) ? lb : null);
      var marcas = d.slice(1).map(function (m) { return ACENTO_LATINO[m] || (N.ORDEM.indexOf(m) >= 0 || N.QUANTIDADE.indexOf(m) >= 0 ? m : null); });
      if (letra && marcas.every(Boolean)) return { letra: b === lb ? letra : letra.toUpperCase(), marcas: marcas };
    }
    if (/^[\s.,;!?·’"()\-—«»\d]$/u.test(c)) return { outro: c };
    return null;
  }
  function aplicarConvertido(antes, c) {
    var a = converter(c);
    if (!a) return antes + c;
    if (a.letra) {
      var t = acaoLetra(antes, a.letra);
      if (a.marcas) { var r = acaoMarcas(t, a.marcas); return typeof r === "string" ? r : t; }
      return t;
    }
    if (a.marcas) { var r2 = acaoMarcas(antes, a.marcas); return typeof r2 === "string" ? r2 : r2; }
    return acaoOutro(antes, a.outro);
  }

  // ------------------------------------------- barra de acentos pelos números
  /* Ao digitar uma vogal (ou ρ) num teclado de computador, aparece acima dela uma
     barrinha com os sinais numerados (1 suave, 2 áspero, 3 agudo, 4 grave,
     5 circunflexo, 6 iota subscrito, 7 diérese). As teclas 1–7 (linha de cima ou
     teclado numérico) ligam/desligam o sinal; Shift + número escreve o número; Esc
     fecha. Ela some ao passar para outra letra, dar espaço ou apagar, e volta ao
     chegar na letra com as setas ou com um clique. */
  var barra = null, barraVisivel = false, barraJob = 0, barraPendente = false;
  var temMouse = window.matchMedia ? window.matchMedia("(hover: hover) and (pointer: fine)") : { matches: true };
  var TECLAS_NEUTRAS = /^(Shift|Control|Alt|AltGraph|Meta|CapsLock|NumLock|OS|Fn|Hyper|Super|Dead|Unidentified|Process)$/;
  var TECLAS_QUE_FECHAM = /^(Backspace|Delete|Enter|Tab|Escape|PageUp|PageDown| )$/;
  var TECLAS_NAVEGAR = /^(ArrowLeft|ArrowRight|ArrowUp|ArrowDown|Home|End)$/;
  function montarBarra() {
    barra = document.createElement("div");
    barra.className = "barra-acentos";
    barra.setAttribute("aria-hidden", "true");
    N.BARRA_ACENTOS.forEach(function (m, i) {
      var b = document.createElement("button");
      b.type = "button"; b.tabIndex = -1;
      b.innerHTML = '<span class="n">' + (i + 1) + '</span><span class="s">◌' + m + '</span>';
      b.addEventListener("mousedown", function (e) { e.preventDefault(); });  // o texto não perde o foco
      b.addEventListener("click", function () { alternarBarra(i + 1); });
      barra.appendChild(b);
    });
    document.body.appendChild(barra);
  }
  function esconderBarra() {
    clearTimeout(barraJob); barraPendente = false;
    if (barra && barraVisivel) barra.classList.remove("visivel");
    barraVisivel = false;
  }
  function agendarBarra() { clearTimeout(barraJob); barraPendente = true; barraJob = setTimeout(atualizarBarra, 0); }
  // posição de um trecho do texto (ini..fim) na tela, com um espelho invisível do textarea
  var espelho = null;
  function caixaDoTrecho(ini, fim) {
    var cs = getComputedStyle(ta);
    if (!espelho) { espelho = document.createElement("div"); document.body.appendChild(espelho); }
    ["fontFamily", "fontSize", "fontWeight", "fontStyle", "letterSpacing", "lineHeight", "textTransform",
     "wordSpacing", "textIndent", "paddingTop", "paddingRight", "paddingBottom", "paddingLeft",
     "borderTopWidth", "borderRightWidth", "borderBottomWidth", "borderLeftWidth", "boxSizing",
     "tabSize", "direction"].forEach(function (k) { espelho.style[k] = cs[k]; });
    var st = espelho.style;
    st.position = "absolute"; st.visibility = "hidden"; st.top = "0"; st.left = "-9999px";
    st.whiteSpace = "pre-wrap"; st.overflowWrap = "break-word"; st.wordWrap = "break-word";
    st.borderStyle = "solid"; st.overflow = "hidden";
    st.width = ta.offsetWidth + "px"; st.height = "auto";
    espelho.textContent = ta.value.slice(0, ini);
    var marca = document.createElement("span");
    marca.textContent = ta.value.slice(ini, fim) || ".";
    espelho.appendChild(marca);
    espelho.appendChild(document.createTextNode(ta.value.slice(fim) || " "));
    var r = ta.getBoundingClientRect();
    return { x: r.left + marca.offsetLeft - ta.scrollLeft, y: r.top + marca.offsetTop - ta.scrollTop,
             w: marca.offsetWidth, h: marca.offsetHeight, caixa: r };
  }
  function atualizarBarra() {
    clearTimeout(barraJob); barraPendente = false;
    if (!cfg.acentos || document.activeElement !== ta || ta.selectionStart !== ta.selectionEnd) { esconderBarra(); return; }
    var fim = ta.selectionStart, seg = N.ultimoGrafema(ta.value.slice(0, fim)), est = N.estadoBarra(seg);
    if (!est) { esconderBarra(); return; }
    if (!barra) montarBarra();
    Array.prototype.forEach.call(barra.children, function (b, i) {
      b.classList.toggle("ligado", est[i][0]);
      b.classList.toggle("impossivel", !est[i][1]);
    });
    var p = caixaDoTrecho(fim - seg.length, fim);
    if (p.y + p.h < p.caixa.top || p.y > p.caixa.bottom) { esconderBarra(); return; }  // letra fora da vista
    barra.classList.add("visivel");
    var lb = barra.offsetWidth, ab = barra.offsetHeight;
    var x = Math.max(4, Math.min(p.x + p.w / 2 - lb / 2, window.innerWidth - lb - 4));
    var y = p.y - ab - 3;
    if (y < 4) y = p.y + p.h + 3;  // sem espaço em cima: embaixo da letra
    barra.style.left = Math.round(x) + "px"; barra.style.top = Math.round(y) + "px";
    barraVisivel = true;
  }
  function alternarBarra(n) {
    var fim = ta.selectionStart, seg = N.ultimoGrafema(ta.value.slice(0, fim));
    var novo = N.alternarNaBarra(seg, n);
    if (novo === null) return;
    executar(function (a) { return a.slice(0, a.length - seg.length) + novo; });
    atualizarBarra();
  }
  function numeroDaTecla(e) {
    var m = /^(Digit|Numpad)([1-7])$/.exec(e.code || "");
    if (m) return m[1] === "Numpad" && !/^\d$/.test(e.key) ? 0 : +m[2];  // numérico sem NumLock: setas
    return /^[1-7]$/.test(e.key) ? +e.key : 0;
  }
  // devolve true se a tecla foi usada pela barra
  function teclaNaBarra(e) {
    if (barraPendente) atualizarBarra();  // a letra anterior acabou de entrar (digitação rápida)
    if (!barraVisivel || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return false;
    var n = numeroDaTecla(e);
    if (n) {
      e.preventDefault();
      if (e.shiftKey) {  // Shift + número: escreve o número
        esconderBarra();
        executar(function (a) { return acaoOutro(a, String(n)); });
      } else alternarBarra(n);
      return true;
    }
    if (e.key === "Escape") { e.preventDefault(); esconderBarra(); return true; }
    return false;
  }
  function barraDepoisDaTecla(e) {
    if (TECLAS_NEUTRAS.test(e.key)) return;  // Shift sozinho não mexe na barra
    if (TECLAS_QUE_FECHAM.test(e.key) || e.ctrlKey || e.metaKey) { esconderBarra(); return; }
    if (temMouse.matches && (e.key.length === 1 || TECLAS_NAVEGAR.test(e.key) || Array.from(e.key).length === 1)) agendarBarra();
    else esconderBarra();
  }
  ta.addEventListener("pointerup", function (e) { if (e.pointerType === "mouse") agendarBarra(); });
  ta.addEventListener("blur", esconderBarra);
  document.addEventListener("pointerdown", function (e) {
    if (barraVisivel && e.target !== ta && !(barra && barra.contains(e.target))) esconderBarra();
  }, true);
  ta.addEventListener("scroll", esconderBarra);
  window.addEventListener("resize", esconderBarra);

  // teclado físico (computador): troca a tecla antes de ela entrar no texto
  ta.addEventListener("keydown", function (e) {
    if (teclaNaBarra(e)) return;
    barraDepoisDaTecla(e);
    if (e.key === "Enter" && !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.isComposing && cfg.sigma) {
      e.preventDefault(); executar(function (a) { return acaoOutro(a, "\n"); }); return;
    }
    if (!cfg.beta || e.ctrlKey || e.metaKey || e.altKey || e.isComposing || e.key.length !== 1) return;
    if (!converter(e.key)) return;
    e.preventDefault();
    executar(function (a) {
      var r = aplicarConvertido(a, e.key);
      return r;
    });
  });
  // celulares (teclados que não informam a tecla): converte o que acabou de entrar
  ta.addEventListener("compositionstart", function () { compondo = true; antesDaComposicao = anterior; });
  ta.addEventListener("compositionend", function () { compondo = false; converterDiferenca(antesDaComposicao); });
  ta.addEventListener("input", function (e) {
    if (editando) return;
    if (compondo || e.isComposing) return;
    // colar ou apagar não converte nada (um texto em português colado fica como está)
    if (e.inputType && !/^insert(Text|CompositionText|ReplacementText)$/.test(e.inputType)) { aoMudar(); return; }
    converterDiferenca(anterior);
  });
  function converterDiferenca(velho) {
    var novo = ta.value;
    if (!cfg.beta || novo === velho) { aoMudar(); return; }
    var p = 0, s = 0;
    while (p < velho.length && p < novo.length && velho[p] === novo[p]) p++;
    while (s < velho.length - p && s < novo.length - p && velho[velho.length - 1 - s] === novo[novo.length - 1 - s]) s++;
    var inserido = novo.slice(p, novo.length - s);
    if (!inserido || !Array.from(inserido).some(function (c) { return converter(c) && !N.LETRAS_GREGAS.has(c); })) { aoMudar(); return; }
    var antes = novo.slice(0, p);
    Array.from(inserido).forEach(function (c) { antes = aplicarConvertido(antes, c); });
    ta.value = antes + novo.slice(novo.length - s);
    ta.setSelectionRange(antes.length, antes.length);
    aoMudar();
  }

  // ------------------------------------------------------------ teclado virtual
  var FILAS = [["ς", "ε", "ρ", "τ", "υ", "θ", "ι", "ο", "π"],
               ["α", "σ", "δ", "φ", "γ", "η", "ξ", "κ", "λ"],
               ["⇧", "ζ", "χ", "ψ", "ω", "β", "ν", "μ", "⌫"]];
  var DIACS = [N.SUAVE, N.ASPERO, N.AGUDO, N.GRAVE, N.CIRC, N.IOTA_SUB, N.DIERESE, N.MACRON, N.BRAQUIA];
  function tecla(rotulo, classe, acao, titulo) {
    var b = document.createElement("button");
    b.type = "button"; b.className = "tecla" + (classe ? " " + classe : "");
    b.textContent = rotulo; if (titulo) b.title = titulo;
    // pointerdown: não tira o foco do texto e responde na hora
    b.addEventListener("pointerdown", function (e) { e.preventDefault(); acao(); });
    b.addEventListener("click", function (e) { e.preventDefault(); });
    return b;
  }
  // tecla do teclado físico no canto da tecla virtual (a, q, :, / 3...), discreta,
  // para quem usa o teclado virtual ir aprendendo o teclado real; só com mouse/teclado
  var BETA_INV = {}, BETA_DIAC_INV = {};
  Object.keys(N.BETA_LETRAS).forEach(function (k) { BETA_INV[N.BETA_LETRAS[k]] = k; });
  BETA_INV["ς"] = "s"; BETA_INV["·"] = ":"; BETA_INV["’"] = "'"; BETA_INV[";"] = ";";
  Object.keys(N.BETA_DIAC).forEach(function (k) { BETA_DIAC_INV[N.BETA_DIAC[k]] = k; });
  function canto(b, texto) {
    if (!texto || !temMouse.matches) return b;
    var c = document.createElement("span");
    c.className = "canto"; c.textContent = texto;
    b.appendChild(c);
    return b;
  }
  function cantoLetra(l) { return cfg.beta ? BETA_INV[l] || "" : ""; }
  function cantoDiac(m) {
    var p = cfg.beta && BETA_DIAC_INV[m] ? [BETA_DIAC_INV[m]] : [], i = N.BARRA_ACENTOS.indexOf(m);
    if (cfg.acentos && i >= 0) p.push(String(i + 1));
    return p.join(" ");
  }
  function fila(itens) { var f = document.createElement("div"); f.className = "fila"; itens.forEach(function (i) { f.appendChild(i); }); return f; }
  function desenharTeclado() {
    var k = $("teclado"); k.textContent = "";
    k.appendChild(fila(DIACS.map(function (m) {
      return canto(tecla(("◌" + m).normalize("NFC"), "diac", function () {
        executar(function (a) { return acaoMarcas(a, [m]); });
      }, _(NOME_DIAC[m])), cantoDiac(m));
    })));
    FILAS.forEach(function (linha) {
      k.appendChild(fila(linha.map(function (l) {
        if (l === "⇧") return tecla("⇧", "esp" + (shift === 1 ? " ligada" : shift === 2 ? " travada" : ""), function () {
          var agora = Date.now();
          shift = shift === 0 ? 1 : (shift === 1 && agora - (desenharTeclado.ultimoShift || 0) < 400) ? 2 : 0;
          desenharTeclado.ultimoShift = agora; desenharTeclado();
        }, _("Próxima letra maiúscula"));
        if (l === "⌫") return tecla("⌫", "esp", apagar);
        var mostra = shift && l !== "ς" ? l.toUpperCase() : l;
        return canto(tecla(mostra, "", function () { digitarLetra(l === "ς" && shift ? "σ" : l); }), cantoLetra(l));
      })));
    });
    k.appendChild(fila([
      canto(tecla(";", "", function () { executar(function (a) { return acaoOutro(a, ";"); }); }), cantoLetra(";")),
      canto(tecla("·", "", function () { executar(function (a) { return acaoOutro(a, "·"); }); }), cantoLetra("·")),
      canto(tecla("’", "", function () { executar(function (a) { return acaoOutro(a, "’"); }); }), cantoLetra("’")),
      tecla(",", "", function () { executar(function (a) { return acaoOutro(a, ","); }); }),
      tecla(_("espaço"), "barra", function () { executar(function (a) { return acaoOutro(a, " "); }); }),
      tecla(".", "", function () { executar(function (a) { return acaoOutro(a, "."); }); }),
      tecla("↵", "esp", function () { executar(function (a) { return acaoOutro(a, "\n"); }); })
    ]));
  }
  function apagar() {
    var s = selecao();
    if (s[0] !== s[1]) { substituir(s[0], s[1], ""); return; }
    if (!s[0]) return;
    var antes = ta.value.slice(0, s[0]), seg = N.ultimoGrafema(antes) || antes.slice(-1);
    // apaga a letra inteira (com os sinais); se for só um sinal solto, só ele
    substituir(s[0] - seg.length, s[0], "");
  }
  // segurar ⌫ apaga em sequência
  (function () {
    var t1 = null, t2 = null;
    $("teclado").addEventListener("pointerdown", function (e) {
      if (e.target.textContent !== "⌫") return;
      t1 = setTimeout(function () { t2 = setInterval(apagar, 70); }, 450);
    });
    ["pointerup", "pointerleave", "pointercancel"].forEach(function (ev) {
      $("teclado").addEventListener(ev, function () { clearTimeout(t1); clearInterval(t2); });
    });
  })();

  function aplicarModoTeclado() {
    $("teclado").hidden = !cfg.teclado;
    $("b-teclado").setAttribute("aria-pressed", cfg.teclado ? "true" : "false");
    // no celular, com o teclado virtual ligado, o teclado do aparelho não aparece
    ta.setAttribute("inputmode", toque && cfg.teclado ? "none" : "text");
  }

  // ------------------------------------------------------------ painéis
  var tempoPainel = null;
  function aoMudar() {
    anterior = ta.value;
    try { localStorage.setItem("ploion_texto", ta.value); } catch (e) {}
    clearTimeout(tempoPainel);
    tempoPainel = setTimeout(atualizarPaineis, 90);
    atualizarRapido();
  }
  function atualizarPaineis() {
    var t = ta.value;
    if (cfg.aba === "analise") atualizarAnalise();
    var tl = $("saida-translit");
    if (!t.trim()) { tl.innerHTML = ""; tl.appendChild(vazio()); }
    else tl.textContent = t.split("\n").map(N.transliterar).join("\n");
    var g = $("saida-glosa"); g.textContent = "";
    if (!t.trim()) { g.appendChild(vazio()); return; }
    N.glosaAproximada(t, dic, indice, _, td).forEach(function (par) {
      var s = par[0], o = par[1];
      if (!o) { g.appendChild(document.createTextNode(s)); return; }
      var sp = document.createElement("span");
      sp.textContent = s;
      if (o.expressao) { sp.className = "expr"; sp.title = o.grego; sp.onclick = function () { abrirExpressao(o.expressao); }; }
      else if (o.verbete) {
        var an = dic.analise(o.grego, o.verbete, _);
        sp.className = "pal"; sp.title = o.grego + (an ? " → " + o.verbete.lema + ": " + an : "");
        sp.onclick = function () { abrirVerbete(o.verbete, o.grego); };
      }
      else sp.className = "desc";
      g.appendChild(sp);
    });
  }
  // --- análise gramatical ---
  function resumoItem(it) {
    var linhas = [it.palavra + " — " + _(N.ROTULO_CLASSE_GRAM[it.classe])], v = it.verbete;
    if (v) {
      var sig = N.resumirSignificado((v.significados || [""])[0] || "");
      linhas.push(sig ? v.lema + ": " + sig : v.lema);
    }
    it.leituras.slice(0, 4).forEach(function (l) { linhas.push("• " + N.descreverAnalise(l, _)); });
    return linhas.join("\n");
  }
  function classeSelo(et) { return et.length === 1 && N.CASOS_GLOSA.indexOf(et[0]) >= 0 ? " s-" + et[0] : ""; }
  function atualizarAnalise() {
    var t = ta.value, saida = $("saida-analise");
    saida.textContent = "";
    if (!t.trim() || !dic) { saida.appendChild(vazio()); return; }
    var pos = 0;
    N.analiseGramatical(t, dic, td).forEach(function (it) {
      if (it.ini > pos) saida.appendChild(document.createTextNode(t.slice(pos, it.ini)));
      var sp = document.createElement("span");
      sp.className = "pa"; sp.tabIndex = 0; sp.title = resumoItem(it);
      it.partes.forEach(function (p) {
        var e = document.createElement("span");
        e.className = "g-" + (p[1] || it.classe); e.textContent = p[0];
        sp.appendChild(e);
      });
      var resto = t.slice(it.ini + it.palavra.length, it.fim);
      if (resto) { var r = document.createElement("span"); r.className = "g-" + it.classe; r.textContent = resto; sp.appendChild(r); }
      if (it.etiqueta.length) {
        var s = document.createElement("span");
        s.className = "selo" + classeSelo(it.etiqueta); s.textContent = N.textoEtiqueta(it.etiqueta, _);
        sp.appendChild(s);
      }
      sp.onclick = function () { abrirFicha(it); };
      sp.onkeydown = function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); abrirFicha(it); } };
      saida.appendChild(sp);
      pos = it.fim;
    });
    if (pos < t.length) saida.appendChild(document.createTextNode(t.slice(pos)));
  }
  function montarLegenda() {
    var lg = $("legenda-anal"); lg.textContent = "";
    N.CLASSES_GRAM.slice(0, -1).concat(["aumento"]).forEach(function (c) {
      var e = document.createElement("span"); e.className = "item g-" + c;
      e.textContent = "■ " + _(N.ROTULO_CLASSE_GRAM[c]); lg.appendChild(e);
    });
    var q = document.createElement("span"); q.className = "quebra"; lg.appendChild(q);
    N.CASOS_GLOSA.forEach(function (c) {
      var e = document.createElement("span"); e.className = "item";
      var s = document.createElement("span"); s.className = "selo s-" + c; s.textContent = _(N.ABREV_CASO[c]);
      e.appendChild(s); e.appendChild(document.createTextNode(" " + _(N.ROTULO_FLEXAO[c]))); lg.appendChild(e);
    });
  }
  var itemFicha = null;
  function abrirFicha(it) {
    itemFicha = it;
    var tit = $("ficha-titulo"), corpo = $("ficha-corpo"), v = it.verbete;
    tit.textContent = "";
    it.partes.forEach(function (p) {
      var e = document.createElement("span"); e.className = "g-" + (p[1] || it.classe); e.textContent = p[0]; tit.appendChild(e);
    });
    var cl = document.createElement("span"); cl.className = "classe g-" + it.classe; cl.lang = cfg.idioma;
    cl.textContent = _(N.ROTULO_CLASSE_GRAM[it.classe]); tit.appendChild(cl);
    corpo.textContent = "";
    function p(txt, classe) { var e = document.createElement("p"); if (classe) e.className = classe; e.textContent = txt; corpo.appendChild(e); return e; }
    function h(txt) { var e = document.createElement("h3"); e.textContent = txt; corpo.appendChild(e); }
    function lista(ls) {
      var ul = document.createElement("ul");
      ls.forEach(function (l) { var li = document.createElement("li"); li.textContent = N.descreverAnalise(l, _); ul.appendChild(li); });
      corpo.appendChild(ul);
    }
    if (v) {
      var e = p(_("Lema:") + " ");
      var g = document.createElement("span"); g.className = "grego"; g.lang = "grc";
      g.textContent = v.lema + (v.gram ? ", " + v.gram : ""); e.appendChild(g);
      if ((v.significados || []).length) e.appendChild(document.createTextNode(" — " + v.significados.slice(0, 2).join("; ")));
    } else p(_("Palavra sem verbete no dicionário."));
    N.explicarAnalise(it, _).forEach(function (l) { p(l); });
    if (it.leituras.length) { h(_("Análise")); lista(it.leituras); }
    else if (["adverbio", "preposicao", "conjuncao", "particula", "interjeicao"].indexOf(it.classe) >= 0)
      p(_("Palavra invariável: não tem caso nem conjugação."), "nota");
    else if (v) p(_("A forma não está no banco de formas flexionadas."), "nota");
    if (it.outras.length) { h(_("Outras leituras da forma, descartadas pelo contexto:")); lista(it.outras); }
    var tab = N.paradigma(dic, it);
    if (tab) {
      h(N.tituloParadigma(tab, _));
      // com masculino/feminino/neutro, singular e plural em duas tabelas (seis colunas não cabem)
      var todas = tab.colunas.map(function (c, i) { return i; });
      var blocos = todas.length === 6 ? [todas.slice(0, 3), todas.slice(3)] : [todas];
      blocos.forEach(function (bloco) {
        var caixa = document.createElement("div"); caixa.className = "tabela-rolagem";
        var tb = document.createElement("table"); tb.className = "paradigma";
        var tr0 = document.createElement("tr"); tr0.appendChild(document.createElement("th"));
        bloco.forEach(function (c) { var th = document.createElement("th"); th.textContent = N.descreverAnalise(tab.colunas[c], _); tr0.appendChild(th); });
        tb.appendChild(tr0);
        tab.linhas.forEach(function (l, r) {
          var tr = document.createElement("tr"), th = document.createElement("th");
          th.textContent = N.descreverAnalise(l, _); tr.appendChild(th);
          bloco.forEach(function (c) {
            var formas = tab.celulas[r][c], td2 = document.createElement("td"); td2.lang = "grc";
            td2.textContent = formas.join(" / ") || "—";
            if (!formas.length) td2.className = "vazio";
            if (tab.destaque.some(function (d) { return d[0] === r && d[1] === c; })) td2.className = "marcado";
            tr.appendChild(td2);
          });
          tb.appendChild(tr);
        });
        caixa.appendChild(tb); corpo.appendChild(caixa);
      });
      p(_("Tabela montada com as formas do Wiktionary; algumas podem ser de outros dialetos."), "nota");
    }
    $("d-ficha").showModal();
  }
  $("b-ficha-dic").onclick = function () {
    $("d-ficha").close();
    if (itemFicha && itemFicha.verbete) abrirVerbete(itemFicha.verbete, itemFicha.palavra);
  };
  $("det-legenda").addEventListener("toggle", function () { cfg.legenda = $("det-legenda").open; salvarCfg(); });

  function vazio() {
    var p = document.createElement("p"); p.className = "vazio";
    p.textContent = _("Escreva algo em grego para ver aqui.");
    return p;
  }
  function palavraNoCursor() {
    var t = ta.value, pos = ta.selectionStart;
    var pals = N.palavrasComPosicao(t);
    for (var i = 0; i < pals.length; i++) if (pals[i][0] <= pos && pos <= pals[i][1]) return pals[i][2];
    return "";
  }
  var rapidoVerbete = null, rapidoPalavra = "";
  function atualizarRapido() {
    if (!dic) return;
    var p = ta.selectionStart === ta.selectionEnd ? palavraNoCursor() : "";
    var v = p && N.temGrego(p) ? dic.glosar(p) : null;
    var r = $("rapido");
    if (!v) { r.hidden = true; rapidoVerbete = null; return; }
    rapidoVerbete = v; rapidoPalavra = p;
    r.querySelector(".r-lema").textContent = v.lema;
    r.querySelector(".r-translit").textContent = N.transliterar(v.lema);
    var an = N.chaveGrega(p) !== N.chaveGrega(v.lema) ? dic.analise(p, v, _) : "";
    r.querySelector(".r-sig").textContent = "— " + (an ? "(" + p + ": " + an + ") " : "") + v.significados.join("; ");
    r.hidden = false;
  }
  ["click", "keyup", "select"].forEach(function (ev) { ta.addEventListener(ev, atualizarRapido); });
  document.addEventListener("selectionchange", function () { if (document.activeElement === ta) atualizarRapido(); });
  $("b-rapido-ver").onclick = function () { if (rapidoVerbete) abrirVerbete(rapidoVerbete, rapidoPalavra); };

  function mostrarAba(nome) {
    cfg.aba = nome; salvarCfg();
    document.querySelectorAll(".abas button").forEach(function (b) {
      b.setAttribute("aria-selected", b.getAttribute("data-aba") === nome ? "true" : "false");
    });
    document.querySelectorAll(".painel").forEach(function (p) { p.hidden = p.id !== "p-" + nome; });
    if (nome === "quadro" && !$("quadro").firstChild) desenharQuadro();
    if (nome === "expressoes") filtrarExpr();
    if (nome === "analise") atualizarAnalise();
  }
  document.querySelectorAll(".abas button").forEach(function (b) {
    b.onclick = function () { mostrarAba(b.getAttribute("data-aba")); };
  });

  // --- dicionário ---
  function buscar() {
    var q = $("busca").value, lista = $("resultados"); lista.textContent = "";
    if (!q.trim()) { $("status-dic").textContent = fmt(_("{v0} verbetes. Digite para buscar."), { v0: dic.tamanho }); return; }
    var r = dic.buscar(q);
    var st = r.resultados.length ? fmt(_("{v0} resultado(s) para “{consulta}”."), { v0: r.resultados.length, consulta: q })
      : r.sugestoes.length ? fmt(_("Nada encontrado para “{consulta}”. Você quis dizer…"), { consulta: q })
      : fmt(_("Nada encontrado para “{consulta}”. Você pode incluí-lo com “Adicionar verbete”."), { consulta: q });
    $("status-dic").textContent = st;
    r.resultados.forEach(function (x) { lista.appendChild(itemLista(x[0], x[1])); });
    if (r.sugestoes.length) {
      if (r.resultados.length) { var sep = document.createElement("li"); sep.className = "sep"; sep.textContent = _("— Você quis dizer… —"); lista.appendChild(sep); }
      r.sugestoes.forEach(function (v) { lista.appendChild(itemLista(v, "")); });
    }
    var primeiro = r.resultados.length ? r.resultados[0][0] : null;
    if (primeiro) mostrarVerbete(primeiro, q);
  }
  function itemLista(v, nota) {
    var li = document.createElement("li");
    li.textContent = v.lema;
    var sm = document.createElement("small");
    var pre = "";
    if (nota && nota.forma_de) pre = fmt(_("(forma de {lema})"), { lema: nota.forma_de }) + " ";
    else if (nota && nota.forma) {
      var an = flexoes ? flexoes.descrever(nota.ids, _) : "";
      pre = "(" + nota.forma + (an ? ": " + an : "") + ") ";
    }
    sm.textContent = pre + v.significados[0];
    li.appendChild(sm);
    li.onclick = function () { mostrarVerbete(v, $("busca").value); };
    li._v = v;
    return li;
  }
  function mostrarVerbete(v, consulta) {
    selecionado = v;
    $("b-editar").disabled = false;
    document.querySelectorAll("#resultados li").forEach(function (li) { li.classList.toggle("sel", li._v === v); });
    var a = $("verbete"); a.textContent = "";
    function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; a.appendChild(e); return e; }
    var cab = el("div");
    var l = document.createElement("span"); l.className = "lema"; l.textContent = v.lema; cab.appendChild(l);
    if (v.gram) { var g = document.createElement("span"); g.className = "gram"; g.textContent = ", " + v.gram; cab.appendChild(g); }
    if (N.ehMeu(v)) { var m = document.createElement("span"); m.className = "meu"; m.textContent = "meu"; cab.appendChild(m); }
    el("div", "info", v.classe + "  ·  " + N.transliterar(v.lema));
    // forma flexionada que trouxe até aqui (ἐποίησεν -> ποιέω), com a análise
    var c = (consulta || "").trim();
    var an = c && N.temGrego(c) && N.chaveGrega(c) !== N.chaveGrega(v.lema) ? dic.analise(c, v, _) : "";
    if (an) {
      var pf = el("p", "consultada"), rf = document.createElement("span");
      rf.className = "rot"; rf.textContent = _("Forma consultada:") + " "; pf.appendChild(rf);
      var gf = document.createElement("span"); gf.className = "grego"; gf.textContent = c; pf.appendChild(gf);
      pf.appendChild(document.createTextNode(" — " + an));
    }
    var ol = el("ol"); v.significados.forEach(function (s) { var li = document.createElement("li"); li.textContent = s; ol.appendChild(li); });
    if (v.exemplo) { var p = el("p"); p.innerHTML = ""; var r = document.createElement("span"); r.className = "rot"; r.textContent = _("\nExemplo: ").trim() + " "; p.appendChild(r); var gg = document.createElement("span"); gg.className = "grego"; gg.textContent = v.exemplo; p.appendChild(gg); }
    if (v.formas && v.formas.length) { var p2 = el("p"); var r2 = document.createElement("span"); r2.className = "rot"; r2.textContent = _("\nFormas que levam a este verbete: ").trim() + " "; p2.appendChild(r2); var g2 = document.createElement("span"); g2.className = "grego"; g2.textContent = v.formas.join(", "); p2.appendChild(g2); }
    if (v.em_ingles) el("div", "fonte", _("\nSignificados em inglês (tradução em andamento).").trim());
    el("div", "fonte", fmt(_("\nFonte: {fonte}"), { fonte: v.fonte }).trim());
  }
  function abrirVerbete(v, forma) {
    // aberto a partir de uma forma (ἐποίησεν): busca a própria forma, para a lista e o
    // verbete mostrarem de onde veio; senão, busca o lema
    mostrarAba("dicionario");
    var f = forma && N.chaveGrega(forma) !== N.chaveGrega(v.lema) && dic.analise(forma, v, _) ? forma : v.lema;
    $("busca").value = f;
    buscar();
    mostrarVerbete(v, f);
  }
  var tempoBusca = null;
  $("busca").addEventListener("input", function () { clearTimeout(tempoBusca); tempoBusca = setTimeout(buscar, 120); });

  // --- verbete pessoal ---
  var lemaEditado = null;
  function abrirFormulario(v) {
    lemaEditado = v ? v.lema : null;
    $("t-verbete").textContent = v ? _("Editar verbete") : _("Adicionar verbete");
    $("v-lema").value = v ? v.lema : ($("busca").value && N.temGrego($("busca").value) ? $("busca").value : "");
    $("v-gram").value = v ? v.gram : "";
    $("v-classe").value = v ? v.classe : "";
    $("v-sig").value = v ? v.significados.join("\n") : "";
    $("v-ex").value = v ? v.exemplo : "";
    $("b-v-excluir").hidden = !(v && N.ehMeu(v));
    $("d-verbete").showModal();
  }
  $("b-novo").onclick = function () { abrirFormulario(null); };
  $("b-editar").onclick = function () { if (selecionado) abrirFormulario(selecionado); };
  $("b-v-beta").onclick = function () {
    try { $("v-lema").value = N.betaParaGrego($("v-lema").value); }
    catch (e) { avisar(_("O lema precisa estar em grego.\nDigite em Beta Code e use “Beta Code → grego”."), true); }
  };
  $("f-verbete").addEventListener("submit", function (e) {
    e.preventDefault();
    var lema = N.nfc($("v-lema").value.trim());
    if (!N.temGrego(lema)) { avisar(_("O lema precisa estar em grego.\nDigite em Beta Code e use “Beta Code → grego”."), true); return; }
    var sigs = $("v-sig").value.split("\n").map(function (s) { return s.trim(); }).filter(Boolean);
    if (!sigs.length) { avisar(_("Escreva pelo menos um significado."), true); return; }
    var v = N.prepararVerbete({ lema: lema, gram: $("v-gram").value.trim(), classe: $("v-classe").value.trim() || _("não informada"),
                                significados: sigs, exemplo: $("v-ex").value.trim(), fonte: "meu" }, "meu");
    dic.salvarPessoal(v, lemaEditado);
    gravarMeus();
    $("d-verbete").close();
    avisar(fmt(_("Verbete “{lema}” salvo no seu dicionário."), { lema: lema }));
    abrirVerbete(dic.glosar(lema) || v);
    atualizarPaineis();
  });
  $("b-v-excluir").onclick = function () {
    if (!lemaEditado || !confirm(fmt(_("Excluir “{lema}” do seu dicionário?"), { lema: lemaEditado }))) return;
    dic.excluirPessoal(lemaEditado); gravarMeus();
    $("d-verbete").close(); $("verbete").textContent = ""; selecionado = null; $("b-editar").disabled = true;
    buscar(); atualizarPaineis();
  };

  // --- expressões ---
  function filtrarExpr() {
    var lista = N.filtrarExpressoes(indice.expressoes, $("filtro-expr").value, cfg.idioma), caixa = $("lista-expr");
    caixa.textContent = "";
    $("status-expr").textContent = lista.length ? fmt(_("{v0} expressão(ões)"), { v0: lista.length }) : _("Nada encontrado para este filtro.");
    lista.forEach(function (e) { caixa.appendChild(cartaoExpr(e)); });
  }
  function cartaoExpr(e) {
    var c = document.createElement("div"); c.className = "cartao";
    var cab = document.createElement("div"); cab.className = "cab";
    var gr = document.createElement("span"); gr.className = "gr"; gr.textContent = e.expressao; gr.dir = "ltr";
    var cat = document.createElement("span"); cat.className = "cat"; cat.textContent = e.categoria;
    cab.appendChild(gr); cab.appendChild(cat); c.appendChild(cab);
    function linha(rot, txt) { if (!txt) return; var p = document.createElement("p"); var b = document.createElement("b"); b.textContent = rot + ": "; p.appendChild(b); p.appendChild(document.createTextNode(txt)); c.appendChild(p); }
    linha(_("Tradução literal"), e.literal);
    linha(_("Sentido para um grego antigo"), e.sentido);
    linha(_("Uso"), e.uso);
    var b = document.createElement("button"); b.type = "button"; b.textContent = _("Inserir no texto");
    b.onclick = function () {
      var s = selecao(), antes = ta.value.slice(0, s[0]);
      var sep = antes && !/\s$/.test(antes) ? " " : "";
      substituir(s[0], s[1], sep + e.expressao);
      avisar(fmt(_("Inserido: {expressao}"), { expressao: e.expressao }));
    };
    c.appendChild(b);
    c._e = e;
    return c;
  }
  function abrirExpressao(e) {
    mostrarAba("expressoes");
    $("filtro-expr").value = e.expressao; filtrarExpr();
  }
  $("filtro-expr").addEventListener("input", function () { clearTimeout(tempoBusca); tempoBusca = setTimeout(filtrarExpr, 120); });

  // --- quadro de caracteres ---
  function desenharQuadro() {
    var q = $("quadro"); q.textContent = "";
    function grade(titulo, linhas, colunas) {
      var h = document.createElement("h4"); h.textContent = titulo; q.appendChild(h);
      var g = document.createElement("div"); g.className = "grade"; g.dir = "ltr";
      g.style.gridTemplateColumns = "repeat(" + colunas.length + ", minmax(38px, 1fr))";
      linhas.forEach(function (base) {
        colunas.forEach(function (marcas) {
          var c = N.formaDoQuadro(base, marcas, false), b = document.createElement("button");
          b.type = "button";
          if (!c) { b.className = "vazia"; b.disabled = true; }
          else {
            b.textContent = c;
            b.addEventListener("pointerdown", function (e) { e.preventDefault(); });
            b.onclick = function () { executar(function (a) { return /^\p{L}/u.test(c) ? acaoLetra(a, c) : acaoOutro(a, c); }); };
          }
          g.appendChild(b);
        });
      });
      q.appendChild(g);
    }
    grade(_("Vogais e ρ"), ["α", "ε", "η", "ι", "ο", "υ", "ω", "ρ"], N.COLUNAS_VOGAIS);
    grade(_("Iota subscrito"), ["α", "η", "ω"], N.COLUNAS_VOGAIS.slice(0, 12).map(function (m) { return m.concat([N.IOTA_SUB]); }));
    grade(_("Maiúsculas"), ["Α", "Ε", "Η", "Ι", "Ο", "Υ", "Ω", "Ρ"], N.COLUNAS_VOGAIS.slice(0, 12));
    var cons = "βγδζθκλμνξπρσςτφχψ·;’".split("");
    grade(_("Consoantes e pontuação"), cons, [[]]);
    q.lastChild.style.gridTemplateColumns = "repeat(auto-fill, minmax(42px, 1fr))";
  }

  // ------------------------------------------------------------ barra e menus
  $("b-copiar").onclick = function () {
    var t = ta.value;
    (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () {
      avisar(_("Texto copiado para a área de transferência."));
    }, function () { ta.select(); document.execCommand("copy"); avisar(_("Texto copiado para a área de transferência.")); });
  };
  $("b-limpar").onclick = function () {
    if (!ta.value) return;
    substituir(0, ta.value.length, "");
    avisar(_("Texto apagado (Ctrl+Z desfaz).").replace(/\s*\(.*\)/, ""));
  };
  $("b-teclado").onclick = function () { cfg.teclado = !cfg.teclado; salvarCfg(); aplicarModoTeclado(); $("op-teclado").checked = cfg.teclado; ta.focus(); };
  function abrir(id) { var d = $(id); if (!d.open) d.showModal(); }
  document.querySelectorAll("dialog").forEach(function (d) {
    d.addEventListener("click", function (e) { if (e.target === d) d.close(); });
    d.querySelectorAll("[data-fechar]").forEach(function (b) { b.onclick = function () { d.close(); }; });
  });
  $("b-menu").onclick = function () { abrir("d-menu"); };
  $("b-apoio").onclick = function () { abrir("d-apoio"); };
  $("b-apoio2").onclick = function () { $("d-menu").close(); abrir("d-apoio"); };
  $("b-sobre").onclick = function () { $("d-menu").close(); abrir("d-sobre"); };
  $("b-pix").onclick = function () {
    (navigator.clipboard ? navigator.clipboard.writeText(PIX) : Promise.reject()).then(function () {
      avisar(_("Código Pix copiado. Cole no app do seu banco."));
    }, function () { prompt("Pix", PIX); });
  };
  function ligar(id, chave, depois) {
    var c = $(id); c.checked = !!cfg[chave];
    c.onchange = function () { cfg[chave] = c.checked; salvarCfg(); if (depois) depois(); };
  }
  ligar("op-teclado", "teclado", aplicarModoTeclado);
  ligar("op-beta", "beta", desenharTeclado);
  ligar("op-sigma", "sigma");
  ligar("op-acentos", "acentos", function () { esconderBarra(); desenharTeclado(); });
  if (temMouse.addEventListener) temMouse.addEventListener("change", desenharTeclado);
  $("op-escuro").checked = cfg.tema === "escuro";
  $("op-escuro").onchange = function () { cfg.tema = this.checked ? "escuro" : "claro"; salvarCfg(); aplicarTema(); };
  function aplicarTema() {
    var escuro = cfg.tema ? cfg.tema === "escuro" : window.matchMedia("(prefers-color-scheme: dark)").matches;
    document.documentElement.setAttribute("data-tema", escuro ? "escuro" : "claro");
    $("op-escuro").checked = escuro;
    document.querySelector('meta[name="theme-color"]').content = escuro ? "#121a24" : "#1b3a5c";
    var cores = N.CORES_GRAM[escuro ? "escuro" : "claro"], raiz = document.documentElement.style;
    Object.keys(cores).forEach(function (k) {
      if (k === "selos") Object.keys(cores.selos).forEach(function (c) {
        raiz.setProperty("--s-" + c + "-bg", cores.selos[c][0]); raiz.setProperty("--s-" + c + "-fg", cores.selos[c][1]);
      });
      else raiz.setProperty("--g-" + k, cores[k]);
    });
  }
  function aplicarTamanho() { document.documentElement.style.setProperty("--tam", cfg.tam + "px"); }
  $("b-menor").onclick = function () { cfg.tam = Math.max(14, cfg.tam - 2); salvarCfg(); aplicarTamanho(); };
  $("b-maior").onclick = function () { cfg.tam = Math.min(44, cfg.tam + 2); salvarCfg(); aplicarTamanho(); };
  $("sel-idioma").onchange = function () { mudarIdioma(this.value); };
  function mudarIdioma(cod) {
    cfg.idioma = cod; salvarCfg();
    return carregarIdioma(cod).then(function () {
      montarDados(); aplicarTextos(); desenharTeclado(); $("quadro").textContent = "";
      atualizarPaineis(); buscar(); filtrarExpr(); mostrarAba(cfg.aba);
    });
  }

  // instalar
  var pedidoInstalar = null;
  var instalado = window.matchMedia("(display-mode: standalone)").matches || navigator.standalone;
  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault(); pedidoInstalar = e; $("b-instalar").hidden = false; $("dica-instalar").hidden = true;
  });
  $("b-instalar").onclick = function () {
    if (!pedidoInstalar) return;
    pedidoInstalar.prompt();
    pedidoInstalar.userChoice.then(function () { pedidoInstalar = null; $("b-instalar").hidden = true; });
  };
  if (!instalado) setTimeout(function () { if (!pedidoInstalar) $("dica-instalar").hidden = false; }, 1500);

  // service worker (funcionar sem internet e se atualizar sozinho)
  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    navigator.serviceWorker.register("sw.js").then(function (reg) {
      function oferecer(w) {
        var a = avisar(_("Nova versão disponível. Toque para atualizar."), false, 20000);
        a.onclick = function () { w.postMessage("atualizar"); };
      }
      if (reg.waiting && navigator.serviceWorker.controller) oferecer(reg.waiting);
      reg.addEventListener("updatefound", function () {
        var w = reg.installing;
        w.addEventListener("statechange", function () {
          if (w.state === "installed" && navigator.serviceWorker.controller) oferecer(w);
        });
      });
    }).catch(function () {});
    var recarregou = false;
    navigator.serviceWorker.addEventListener("controllerchange", function () {
      if (!recarregou) { recarregou = true; location.reload(); }
    });
  }

  function carregarFlexoes() {  // arquivo opcional: sem ele, o app funciona como antes
    fetch("dados/formas_flexionadas.txt").then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.text();
    }).then(function (t) {
      var f = new N.Flexoes(t);
      if (!f.tamanho()) return;  // arquivo vazio: ainda não gerado
      flexoes = f;
      if (dic) dic.flexoes = flexoes;
      $("credito-formas").hidden = false;
      aoMudar();
    }).catch(function () {});
  }

  // ------------------------------------------------------------ início
  cfg.idioma = idiomaInicial();
  aplicarTema(); aplicarTamanho(); aplicarModoTeclado();
  try { ta.value = localStorage.getItem("ploion_texto") || ""; } catch (e) {}
  Promise.all([
    fetch("dados/dicionario_grego.json").then(function (r) { return r.json(); }),
    fetch("dados/expressoes_gregas.json").then(function (r) { return r.json(); }),
    carregarIdioma(cfg.idioma)
  ]).then(function (res) {
    base = res[0]; exprBruta = res[1];
    montarDados(); aplicarTextos(); desenharTeclado();
    aoMudar(); atualizarPaineis(); buscar(); mostrarAba(cfg.aba);
    if (!toque) ta.focus();
    document.documentElement.classList.add("pronto");
    carregarFlexoes();
  }).catch(function (e) {
    avisar("Não consegui carregar os dados do Ploion. Verifique a conexão e recarregue a página.", true, 15000);
    console.error(e);
  });
  window.Ploion = { cfg: cfg, get dic() { return dic; }, get indice() { return indice; }, mudarIdioma: mudarIdioma,
                    digitarLetra: digitarLetra, executar: executar, acaoMarcas: acaoMarcas, acaoOutro: acaoOutro };
})();
