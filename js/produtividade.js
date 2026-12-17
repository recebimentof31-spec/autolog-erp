const estadoProdutividade = { funcionarios: [], lancamentos: [] };
const equipeRecebimento = ["bruno victor", "carlos henrique", "lucas pereira de almeida", "wellington da silva", "denis claudio", "cristian ryan", "wilson martins", "derick bryan", "arao alves", "naelson melo", "antonio carlos"];
const $ = (id) => document.getElementById(id);
const numero = (valor) => new Intl.NumberFormat("pt-BR").format(Number(valor) || 0);

document.addEventListener("DOMContentLoaded", iniciarProdutividade);

async function iniciarProdutividade() {
    $("produtividadeData").value = new Date().toISOString().slice(0, 10);
    $("produtividadeData").addEventListener("change", carregarLancamentos);
    $("produtividadeForm").addEventListener("submit", salvarLancamento);
    $("btnCancelarEdicao").addEventListener("click", limparFormulario);
    $("btnImprimir").addEventListener("click", () => window.print());
    $("btnBaixarImagem").addEventListener("click", baixarImagem);
    await carregarFuncionarios();
    await carregarLancamentos();
}

async function carregarFuncionarios() {
    const { data, error } = await supabaseClient.from("funcionarios").select("id,nome,setor,status").order("nome");
    if (error) return exibirAviso(`Não foi possível carregar os colaboradores: ${error.message}`, true);
    estadoProdutividade.funcionarios = (data || []).filter((f) => {
        const nome = normalizar(f.nome);
        return String(f.status || "Ativo").toLowerCase() === "ativo" && equipeRecebimento.some((permitido) => nome.includes(permitido));
    });
    const select = $("funcionarioId");
    select.innerHTML = '<option value="">Selecione...</option>' + estadoProdutividade.funcionarios.map((f) => `<option value="${f.id}">${escapar(f.nome)}</option>`).join("");
}

async function carregarLancamentos() {
    ocultarAviso();
    const dataSelecionada = $("produtividadeData").value;
    const { data, error } = await supabaseClient.from("lancamentos_produtividade").select("id,funcionario_id,data,skus,bonus,itens").eq("data", dataSelecionada);
    if (error) {
        estadoProdutividade.lancamentos = [];
        renderizar();
        return exibirAviso("A tabela de produtividade ainda não está disponível. Execute o arquivo supabase/produtividade.sql no SQL Editor.", true);
    }
    estadoProdutividade.lancamentos = (data || []).map((l) => ({ ...l, funcionario: estadoProdutividade.funcionarios.find((f) => f.id === l.funcionario_id) }));
    renderizar();
}

function renderizar() {
    const linhas = [...estadoProdutividade.lancamentos].sort((a, b) => Number(b.skus) - Number(a.skus) || Number(b.itens) - Number(a.itens));
    const total = (campo) => linhas.reduce((soma, item) => soma + (Number(item[campo]) || 0), 0);
    $("totalSkus").textContent = numero(total("skus"));
    $("totalBonus").textContent = numero(total("bonus"));
    $("totalItens").textContent = numero(total("itens"));
    $("produtividadeContagem").textContent = `${linhas.length} ${linhas.length === 1 ? "colaborador" : "colaboradores"}`;

    const data = new Date(`${$("produtividadeData").value}T12:00:00`);
    $("produtividadeResumoData").textContent = `${data.toLocaleDateString("pt-BR")} • ${linhas.length} ${linhas.length === 1 ? "colaborador" : "colaboradores"}`;
    atualizarDestaque("destaqueSkus", linhas, "skus");
    atualizarDestaque("destaqueBonus", linhas, "bonus");
    atualizarDestaque("destaqueItens", linhas, "itens");

    const maior = Math.max(...linhas.map((l) => Number(l.skus) || 0), 1);
    $("produtividadeRanking").innerHTML = linhas.length ? linhas.map((l, i) => {
        const nome = l.funcionario?.nome || "Colaborador não encontrado";
        const largura = Math.max(1.5, ((Number(l.skus) || 0) / maior) * 100);
        return `<tr><td class="produtividade-position">${i + 1}º</td><td class="produtividade-name">${escapar(nome)}</td><td><div class="produtividade-track"><span style="width:${largura}%"></span></div></td><td class="produtividade-number">${numero(l.skus)}</td><td>${numero(l.bonus)}</td><td>${numero(l.itens)}</td><td class="produtividade-row-actions no-print"><button type="button" onclick="editarLancamento('${l.id}')">Editar</button><button type="button" onclick="excluirLancamento('${l.id}')">Excluir</button></td></tr>`;
    }).join("") : '<tr><td colspan="7" class="produtividade-empty">Nenhum lançamento nesta data.</td></tr>';
}

function atualizarDestaque(elemento, linhas, campo) {
    if (!linhas.length) return $(elemento).textContent = "Sem lançamentos";
    const melhor = [...linhas].sort((a, b) => Number(b[campo]) - Number(a[campo]))[0];
    $(elemento).textContent = `${melhor.funcionario?.nome || "Colaborador"} · ${numero(melhor[campo])}`;
}

async function salvarLancamento(evento) {
    evento.preventDefault();
    const id = $("lancamentoId").value;
    const registro = { funcionario_id: $("funcionarioId").value, data: $("produtividadeData").value, skus: Number($("campoSkus").value), bonus: Number($("campoBonus").value), itens: Number($("campoItens").value) };
    const consulta = id ? supabaseClient.from("lancamentos_produtividade").update(registro).eq("id", id) : supabaseClient.from("lancamentos_produtividade").upsert(registro, { onConflict: "funcionario_id,data" });
    const { error } = await consulta;
    if (error) return exibirAviso(`Não foi possível salvar: ${error.message}`, true);
    limparFormulario(); await carregarLancamentos(); exibirAviso("Lançamento salvo com sucesso.");
}

function editarLancamento(id) {
    const l = estadoProdutividade.lancamentos.find((item) => String(item.id) === String(id)); if (!l) return;
    $("lancamentoId").value = l.id; $("funcionarioId").value = l.funcionario_id; $("campoSkus").value = l.skus; $("campoBonus").value = l.bonus; $("campoItens").value = l.itens;
    $("btnSalvarProdutividade").textContent = "Atualizar lançamento"; $("btnCancelarEdicao").hidden = false; $("produtividadeFormCard").scrollIntoView({ behavior: "smooth" });
}

async function excluirLancamento(id) {
    if (!confirm("Deseja excluir este lançamento?")) return;
    const { error } = await supabaseClient.from("lancamentos_produtividade").delete().eq("id", id);
    if (error) return exibirAviso(`Não foi possível excluir: ${error.message}`, true);
    await carregarLancamentos();
}

function limparFormulario() { $("produtividadeForm").reset(); $("lancamentoId").value = ""; $("campoBonus").value = 0; $("campoItens").value = 0; $("btnSalvarProdutividade").textContent = "Salvar lançamento"; $("btnCancelarEdicao").hidden = true; }
async function baixarImagem() { const area = $("produtividadeRelatorio"); const canvas = await html2canvas(area, { backgroundColor: "#080b0f", scale: 2 }); const link = document.createElement("a"); link.download = `relatorio-produtividade-${$("produtividadeData").value}.png`; link.href = canvas.toDataURL("image/png"); link.click(); }
function exibirAviso(texto, erro = false) { const el = $("produtividadeAviso"); el.textContent = texto; el.classList.toggle("error", erro); el.hidden = false; }
function ocultarAviso() { $("produtividadeAviso").hidden = true; }
function escapar(texto) { const div = document.createElement("div"); div.textContent = texto || ""; return div.innerHTML; }
function normalizar(texto) { return String(texto || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim(); }
