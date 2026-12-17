const rec = { notas: [], papel: "", podeEditar: false, admin: false, aba: "agenda" };
const el = (id) => document.getElementById(id);
const hoje = () => new Date().toISOString().slice(0, 10);
const moeda = (v) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(Number(v) || 0);
const dataBR = (v) => v ? new Date(`${v}T12:00:00`).toLocaleDateString("pt-BR") : "-";
const seguro = (v) => { const d = document.createElement("div"); d.textContent = v || ""; return d.innerHTML; };

document.addEventListener("DOMContentLoaded", iniciarRecebimento);
async function iniciarRecebimento() {
  el("agendaData").value = hoje(); el("valoresData").value = hoje(); el("notaDataPrevista").value = hoje();
  document.querySelectorAll(".recebimento-tabs button").forEach((b) => b.addEventListener("click", () => abrirAba(b.dataset.tab)));
  el("btnNovaNota").addEventListener("click", novaNota); el("btnCancelarNota").addEventListener("click", fecharForm); el("recebimentoForm").addEventListener("submit", salvarNota);
  ["agendaData", "agendaStatus"].forEach((id) => el(id).addEventListener("change", renderAgenda));
  el("valoresData").addEventListener("change", renderValores); el("posicaoBusca").addEventListener("input", renderPosicoes); el("posicaoStatus").addEventListener("change", renderPosicoes);
  el("btnAgendaAmanha").addEventListener("click", () => { const d = new Date(); d.setDate(d.getDate() + 1); el("agendaData").value = d.toISOString().slice(0,10); renderAgenda(); });
  el("btnImprimirAgenda").addEventListener("click", () => imprimir("agenda")); el("btnImprimirValores").addEventListener("click", () => imprimir("valores")); el("btnImprimirPosicoes").addEventListener("click", () => imprimir("posicoes"));
  el("btnGerarResumoTexto").addEventListener("click", gerarResumoTexto);
  el("btnCopiarResumoTexto").addEventListener("click", copiarResumoTexto);
  el("btnFecharResumoTexto").addEventListener("click", () => { el("resumoTextoCard").hidden = true; });
  await carregarPermissao(); await carregarNotas();
}
async function carregarPermissao() {
  const { data: s } = await supabaseClient.auth.getSession(); const uid = s?.session?.user?.id; if (!uid) return;
  const { data } = await supabaseClient.from("perfis_usuario").select("papel").eq("auth_user_id", uid).maybeSingle();
  rec.papel = String(data?.papel || "").trim().toLowerCase(); rec.admin = ["admin","administrador"].includes(rec.papel); rec.podeEditar = rec.admin || ["apoio","agendamento"].includes(rec.papel);
  el("btnNovaNota").hidden = !rec.podeEditar;
}
async function carregarNotas() {
  const { data, error } = await supabaseClient.from("recebimentos_operacionais").select("*").order("data_prevista", { ascending: false }).order("created_at", { ascending: false });
  if (error) return aviso("Execute primeiro o arquivo supabase/recebimento_operacional.sql no SQL Editor.", true);
  rec.notas = data || []; renderTudo();
}
function abrirAba(aba) { rec.aba = aba; document.querySelectorAll(".recebimento-tabs button").forEach((b) => b.classList.toggle("active", b.dataset.tab === aba)); document.querySelectorAll(".recebimento-tab-panel").forEach((p) => p.classList.remove("active")); el(`tab${aba[0].toUpperCase()+aba.slice(1)}`).classList.add("active"); }
function renderTudo() { renderAgenda(); renderValores(); renderPosicoes(); }
function renderAgenda() {
  const dia = el("agendaData").value, status = el("agendaStatus").value; const linhas = rec.notas.filter((n) => n.data_prevista === dia && (!status || n.status === status));
  el("agendaTitulo").textContent = `Cargas previstas para ${dataBR(dia)}`; el("agendaTotalCargas").textContent = linhas.length; el("agendaTotalVolumes").textContent = somarVolumes(linhas);
  el("agendaTabela").innerHTML = linhas.length ? linhas.map((n) => `<tr><td>${seguro(n.nf)}</td><td>${seguro(n.fornecedor)}</td><td>${seguro(n.transportadora)}</td><td>${seguro(n.volumes)}</td><td><span class="recebimento-status">${seguro(n.status)}</span></td><td>${seguro(n.observacoes || n.posicao)}</td><td class="no-print">${acoes(n)}</td></tr>`).join("") : vazio(7,"Nenhuma carga nesta data.");
}
function renderValores() {
  const dia = el("valoresData").value; const linhas = rec.notas.filter((n) => n.data_recebimento === dia && n.valor !== null && n.valor !== "" && Number(n.valor) >= 0); const compras = linhas.filter((n) => n.origem === "Compra"), trans = linhas.filter((n) => n.origem === "Transferência");
  const soma = (a) => a.reduce((s,n) => s + Number(n.valor || 0),0); el("totalCompras").textContent = moeda(soma(compras)); el("totalTransferencias").textContent = moeda(soma(trans)); el("totalRecebido").textContent = moeda(soma(linhas)); el("qtdCompras").textContent = `${compras.length} notas`; el("qtdTransferencias").textContent = `${trans.length} notas`; el("qtdNotasRecebidas").textContent = `${linhas.length} notas`; el("valoresTitulo").textContent = `Recebimento de ${dataBR(dia)}`;
  el("valoresTabela").innerHTML = linhas.length ? linhas.map((n) => `<tr><td>${seguro(n.nf)}</td><td>${seguro(n.fornecedor)}</td><td>${seguro(n.origem)}</td><td>${seguro(n.volumes)}</td><td class="recebimento-money">${moeda(n.valor)}</td><td class="no-print">${acoes(n)}</td></tr>`).join("") : vazio(6,"Nenhum valor registrado nesta data.");
}
function renderPosicoes() {
  const busca = normalizar(el("posicaoBusca").value), status = el("posicaoStatus").value; const linhas = rec.notas.filter((n) => (!status || n.status === status) && (!busca || normalizar(`${n.nf} ${n.fornecedor}`).includes(busca)));
  el("posicaoContagem").textContent = `${linhas.length} notas`; el("posicoesTabela").innerHTML = linhas.length ? linhas.map((n) => `<tr><td>${seguro(n.nf)}</td><td>${seguro(n.fornecedor)}</td><td>${dataBR(n.vencimento)}</td><td><span class="recebimento-status">${seguro(n.status)}</span></td><td>${seguro(n.posicao || n.observacoes)}</td><td class="no-print">${acoes(n)}</td></tr>`).join("") : vazio(6,"Nenhuma nota encontrada.");
}
function acoes(n) { if (!rec.podeEditar) return ""; return `<button class="recebimento-link" onclick="editarNota('${n.id}')">Editar</button>${rec.admin ? `<button class="recebimento-link danger" onclick="excluirNota('${n.id}')">Excluir</button>` : ""}`; }
function novoRegistro() { return { id:"", data_prevista:hoje(), data_recebimento:"", nf:"", fornecedor:"", transportadora:"", volumes:"", origem:"Compra", filial_origem:"", valor:"", status:"Agendada", vencimento:"", conhecimento:"", posicao:"", observacoes:"" }; }
function novaNota() { preencherForm(novoRegistro()); el("tituloFormNota").textContent = "Nova nota"; el("recebimentoFormCard").hidden = false; el("recebimentoFormCard").scrollIntoView({behavior:"smooth"}); }
function editarNota(id) { const n = rec.notas.find((x) => x.id === id); if (!n || !rec.podeEditar) return; preencherForm(n); el("tituloFormNota").textContent = `Editar NF ${n.nf}`; el("recebimentoFormCard").hidden = false; el("recebimentoFormCard").scrollIntoView({behavior:"smooth"}); }
function preencherForm(n) { el("notaId").value=n.id||""; el("notaDataPrevista").value=n.data_prevista||""; el("notaDataRecebimento").value=n.data_recebimento||""; el("notaNumero").value=n.nf||""; el("notaFornecedor").value=n.fornecedor||""; el("notaTransportadora").value=n.transportadora||""; el("notaVolumes").value=n.volumes||""; el("notaOrigem").value=n.origem||"Compra"; el("notaFilialOrigem").value=n.filial_origem||""; el("notaValor").value=n.valor ?? ""; el("notaStatus").value=n.status||"Agendada"; el("notaVencimento").value=n.vencimento||""; el("notaConhecimento").value=n.conhecimento||""; el("notaPosicao").value=n.posicao||""; el("notaObservacoes").value=n.observacoes||""; }
async function salvarNota(e) { e.preventDefault(); if (!rec.podeEditar) return; const id=el("notaId").value; const v=(id) => el(id).value || null; const nota={data_prevista:v("notaDataPrevista"),data_recebimento:v("notaDataRecebimento"),nf:v("notaNumero"),fornecedor:v("notaFornecedor"),transportadora:v("notaTransportadora"),volumes:v("notaVolumes"),origem:v("notaOrigem"),filial_origem:v("notaFilialOrigem"),valor:v("notaValor") === null ? null : Number(el("notaValor").value),status:v("notaStatus"),vencimento:v("notaVencimento"),conhecimento:v("notaConhecimento"),posicao:v("notaPosicao"),observacoes:v("notaObservacoes"),updated_at:new Date().toISOString()}; const q=id?supabaseClient.from("recebimentos_operacionais").update(nota).eq("id",id):supabaseClient.from("recebimentos_operacionais").insert(nota); const {error}=await q; if(error)return aviso(error.message,true); fecharForm(); await carregarNotas(); aviso("Nota salva com sucesso."); }
async function excluirNota(id) { if(!rec.admin||!confirm("Deseja excluir esta nota?"))return; const {error}=await supabaseClient.from("recebimentos_operacionais").delete().eq("id",id); if(error)return aviso(error.message,true); await carregarNotas(); }
function fecharForm(){el("recebimentoFormCard").hidden=true;el("recebimentoForm").reset();}
function gerarResumoTexto() {
  const dia = el("valoresData").value;
  const linhas = rec.notas.filter((n) => n.data_recebimento === dia && n.valor !== null && n.valor !== "" && Number(n.valor) >= 0);
  const totalTransferencias = linhas.filter((n) => n.origem === "Transferência").reduce((soma, n) => soma + Number(n.valor || 0), 0);
  const totalCompras = linhas.filter((n) => n.origem === "Compra").reduce((soma, n) => soma + Number(n.valor || 0), 0);
  const totalGeral = totalTransferencias + totalCompras;
  const valorTexto = (valor) => moeda(valor).replace(/\u00a0/g, " ");
  el("resumoTexto").value = `Boa tarde,\n\nSegue a soma dos valores das mercadorias recebidas hoje, data: ${dataBR(dia)}\n\nTransferências: ${valorTexto(totalTransferencias)}\nCompras: ${valorTexto(totalCompras)}\nTotal: ${valorTexto(totalGeral)}`;
  el("resumoTextoCard").hidden = false;
  el("resumoTextoCard").scrollIntoView({ behavior: "smooth", block: "center" });
}
async function copiarResumoTexto() {
  const campo = el("resumoTexto");
  try {
    await navigator.clipboard.writeText(campo.value);
  } catch (_) {
    campo.focus();
    campo.select();
    document.execCommand("copy");
  }
  aviso("Resumo copiado. Agora é só colar na mensagem.");
}
function imprimir(tipo) {
  const area = document.createElement("div");
  let titulo = "Relatório de recebimento";
  let orientacao = "portrait";

  if (tipo === "agenda") {
    titulo = `Programação de recebimento - ${dataBR(el("agendaData").value)}`;
    area.appendChild(el("agendaImpressao").cloneNode(true));
  }

  if (tipo === "valores") {
    titulo = `Valores recebidos - ${dataBR(el("valoresData").value)}`;
    orientacao = "landscape";
    area.innerHTML = cabecalhoImpressao("RELATÓRIO DE VALORES RECEBIDOS", titulo);
    area.appendChild(document.querySelector("#tabValores .recebimento-kpis").cloneNode(true));
    area.appendChild(document.querySelector("#tabValores .recebimento-report").cloneNode(true));
  }

  if (tipo === "posicoes") {
    titulo = "Posição das notas fiscais";
    orientacao = "landscape";
    area.innerHTML = cabecalhoImpressao("POSIÇÃO DAS NOTAS FISCAIS", "Relatório de acompanhamento");
    area.appendChild(document.querySelector("#tabPosicoes .recebimento-report").cloneNode(true));
  }

  area.querySelectorAll(".no-print").forEach((item) => item.remove());
  area.querySelectorAll("[id]").forEach((item) => item.removeAttribute("id"));
  area.querySelectorAll("img[src]").forEach((imagem) => {
    imagem.src = new URL(imagem.getAttribute("src"), window.location.href).href;
  });

  const iframe = document.createElement("iframe");
  iframe.setAttribute("aria-hidden", "true");
  iframe.style.position = "fixed";
  iframe.style.left = "-10000px";
  iframe.style.top = "0";
  iframe.style.width = "1200px";
  iframe.style.height = "800px";
  iframe.style.border = "0";
  document.body.appendChild(iframe);

  const documento = iframe.contentDocument;
  documento.open();
  documento.write(`<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"><title>${seguro(titulo)}</title><style>
    @page{size:A4 ${orientacao};margin:0}
    *{box-sizing:border-box}
    html,body{margin:0;background:#fff!important;color:#13233b!important;font-family:Arial,sans-serif;font-size:11px;-webkit-print-color-adjust:exact;print-color-adjust:exact}
    body{padding:12mm}
    .recebimento-report{padding:0;background:#fff!important;border:0!important}
    .recebimento-print-header{display:flex!important;align-items:center;gap:18px;padding-bottom:12px;margin-bottom:18px;border-bottom:3px solid #f57621}
    .recebimento-print-header img{width:145px;height:auto;object-fit:contain}
    .recebimento-print-header div{display:grid;gap:4px}
    .recebimento-print-header strong{font-size:22px;color:#102a52}
    .recebimento-print-header span{font-size:12px;color:#546174}
    .recebimento-report-heading{display:flex;align-items:center;justify-content:space-between;gap:20px;margin:0 0 14px}
    .recebimento-report-heading h2{margin:4px 0 0;color:#13233b;font-size:20px}
    .v2-label{color:#f57621;font-size:10px;font-weight:800;letter-spacing:.08em}
    .recebimento-summary{display:flex;gap:8px}.recebimento-summary span{padding:8px 11px;border:1px solid #aebdce;border-radius:6px}.recebimento-summary b{color:#102a52}
    table{width:100%;border-collapse:collapse;table-layout:auto}
    th{padding:9px 8px;background:#12345d!important;color:#fff!important;text-align:left;font-size:10px;text-transform:uppercase}
    td{padding:9px 8px;color:#13233b!important;border:1px solid #cbd5e1;vertical-align:top;background:#fff!important}
    tr:nth-child(even) td{background:#f3f6fa!important}
    .recebimento-status{display:inline-block;padding:3px 7px;border-radius:10px;background:#e8f0fa!important;color:#12345d!important;font-weight:700}
    .recebimento-money{font-weight:800;color:#087f6d!important}
    .produtividade-empty{text-align:center;padding:22px;color:#64748b!important}
    .recebimento-print-notes{display:block!important;margin-top:18px;border:1px solid #23466e;border-radius:6px;overflow:hidden}
    .recebimento-print-notes strong{display:block;padding:9px 12px;color:#fff;background:#12345d!important}
    .recebimento-print-notes div{height:31px;border-top:1px solid #b7c6d8}
    .produtividade-kpis{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:0 0 16px}
    .produtividade-kpi{padding:14px;border:1px solid #cbd5e1;border-radius:7px;background:#fff!important}
    .produtividade-kpi small{display:block;color:#64748b;text-transform:uppercase;font-weight:700}
    .produtividade-kpi strong{display:block;margin:6px 0;color:#102a52;font-size:20px}
    .produtividade-kpi p{margin:0;color:#64748b}
    .no-print,.recebimento-tabs,.recebimento-toolbar{display:none!important}
  </style></head><body>${area.innerHTML}</body></html>`);
  documento.close();

  const janela = iframe.contentWindow;
  janela.onafterprint = () => iframe.remove();
  setTimeout(() => {
    janela.focus();
    janela.print();
  }, 700);
}

function cabecalhoImpressao(titulo, subtitulo) {
  const logo = new URL("img/logo-appc.webp", window.location.href).href;
  return `<header class="recebimento-print-header"><img src="${logo}" alt="Padre Cícero Auto Peças"><div><strong>${seguro(titulo)}</strong><span>${seguro(subtitulo)} • Filial 31 - Recife</span></div></header>`;
}
function aviso(t,erro=false){const a=el("recebimentoAviso");a.textContent=t;a.classList.toggle("error",erro);a.hidden=false;setTimeout(()=>a.hidden=true,5000);}
function vazio(c,t){return `<tr><td colspan="${c}" class="produtividade-empty">${t}</td></tr>`;} function somarVolumes(a){return a.reduce((s,n)=>s+(parseInt(String(n.volumes||"").replace(/\D/g,""),10)||0),0);} function normalizar(v){return String(v||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();}
