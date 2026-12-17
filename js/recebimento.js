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
function imprimir(tipo){document.body.dataset.print=tipo;window.print();delete document.body.dataset.print;}
function aviso(t,erro=false){const a=el("recebimentoAviso");a.textContent=t;a.classList.toggle("error",erro);a.hidden=false;setTimeout(()=>a.hidden=true,5000);}
function vazio(c,t){return `<tr><td colspan="${c}" class="produtividade-empty">${t}</td></tr>`;} function somarVolumes(a){return a.reduce((s,n)=>s+(parseInt(String(n.volumes||"").replace(/\D/g,""),10)||0),0);} function normalizar(v){return String(v||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();}
