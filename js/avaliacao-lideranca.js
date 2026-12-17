const liderancaEstado = {
    perfil: null,
    funcionarios: [],
    historico: [],
    avaliacaoId: null
};

const criteriosLideranca = [
    "execucao_funcao",
    "organizacao_controle",
    "apoio_operacao",
    "comunicacao_retorno",
    "responsabilidade_postura"
];

const descricoesFuncao = {
    arao: "Tratamento de faltas, sobras e avarias; contato com fabricantes; acompanhamento das pendências e apoio direto à condução da equipe.",
    naelson: "Orientação dos conferentes, suporte em sistemas e mercadorias, acompanhamento da equipe e incentivo à produtividade com qualidade.",
    antonio: "Recebimento na doca, organização cronológica das cargas, manutenção do fluxo do galpão e apoio à liderança dos conferentes.",
    helena: "Agendamentos, entrada das mercadorias, geração dos bônus, posicionamento de notas e atendimento às solicitações da matriz."
};

document.addEventListener("DOMContentLoaded", iniciarAvaliacaoLideranca);

async function iniciarAvaliacaoLideranca() {
    const { data: sessao } = await supabaseClient.auth.getSession();
    const usuario = sessao?.session?.user;
    if (!usuario) return window.location.replace("index.html");

    const { data: perfil, error } = await supabaseClient
        .from("perfis_usuario")
        .select("id, papel, ativo")
        .eq("auth_user_id", usuario.id)
        .maybeSingle();

    const admin = ["admin", "administrador"].includes(String(perfil?.papel || "").toLowerCase());
    if (error || !perfil || perfil.ativo === false || !admin) {
        alert("Esta área é exclusiva do administrador.");
        return window.location.replace("dashboard.html");
    }

    liderancaEstado.perfil = perfil;
    document.getElementById("liderancaCompetencia").value = new Date().toISOString().slice(0, 7);
    configurarEventosLideranca();
    await carregarPessoasLideranca();
    await carregarHistoricoLideranca();
}

function configurarEventosLideranca() {
    document.querySelectorAll(".lideranca-niveis button").forEach(botao => {
        botao.addEventListener("click", () => {
            const grupo = botao.closest(".lideranca-niveis");
            const campo = document.getElementById(grupo.dataset.criterio);
            campo.value = botao.dataset.valor;
            campo.dataset.nivel = botao.dataset.nivel;
            grupo.querySelectorAll("button").forEach(item => item.classList.toggle("ativo", item === botao));
            atualizarResultadoLideranca();
        });
    });

    document.getElementById("liderancaFuncionario").addEventListener("change", atualizarContextoLideranca);
    document.getElementById("liderancaCompetencia").addEventListener("change", atualizarContextoLideranca);
    document.getElementById("btnSalvarLideranca").addEventListener("click", salvarAvaliacaoLideranca);
}

async function carregarPessoasLideranca() {
    const { data, error } = await supabaseClient
        .from("funcionarios")
        .select("id, nome, matricula, cargo, status")
        .eq("status", "Ativo")
        .order("nome");

    if (error) return avisoLideranca(error.message, true);

    liderancaEstado.funcionarios = (data || []).filter(item =>
        ["arao", "naelson", "antonio", "helena"].includes(codigoPessoa(item.nome))
    );

    const select = document.getElementById("liderancaFuncionario");
    select.innerHTML = '<option value="">Selecione...</option>' + liderancaEstado.funcionarios
        .map(item => `<option value="${item.id}">${escaparLideranca(item.nome)}</option>`)
        .join("");
}

async function atualizarContextoLideranca() {
    const pessoa = pessoaSelecionada();
    document.getElementById("descricaoExecucao").textContent = pessoa
        ? descricoesFuncao[codigoPessoa(pessoa.nome)]
        : "Selecione a pessoa avaliada para visualizar suas responsabilidades.";

    await carregarAvaliacaoExistenteLideranca();
    await carregarFeedbacksLideranca();
}

async function carregarAvaliacaoExistenteLideranca() {
    const funcionarioId = document.getElementById("liderancaFuncionario").value;
    const competencia = competenciaSelecionada();
    limparFormularioLideranca(false);
    if (!funcionarioId || !competencia) return;

    const { data, error } = await supabaseClient
        .from("avaliacoes_lideranca_mensais")
        .select("*")
        .eq("funcionario_id", funcionarioId)
        .eq("competencia", competencia)
        .maybeSingle();

    if (error) return avisoLideranca(error.message, true);
    if (!data) return;

    liderancaEstado.avaliacaoId = data.id;
    criteriosLideranca.forEach(criterio => definirNivelLideranca(criterio, data[criterio]));
    document.getElementById("liderancaObservacoes").value = data.observacoes || "";
    document.getElementById("btnSalvarLideranca").textContent = "Atualizar avaliação";
    atualizarResultadoLideranca();
}

function definirNivelLideranca(criterio, valor) {
    const campo = document.getElementById(criterio);
    const botoes = [...document.querySelectorAll(`.lideranca-niveis[data-criterio="${criterio}"] button`)];
    const botao = botoes.find(item => Number(item.dataset.valor) === Number(valor));
    campo.value = valor ?? "";
    campo.dataset.nivel = botao?.dataset.nivel || "";
    botoes.forEach(item => item.classList.toggle("ativo", item === botao));
}

function atualizarResultadoLideranca() {
    const valores = criteriosLideranca.map(criterio => Number(document.getElementById(criterio).value || 0));
    const nota = valores.reduce((total, valor) => total + valor, 0);
    document.getElementById("liderancaNota").textContent = nota;
    const classificacao = classificarLideranca(nota, valores.every(Boolean));
    const elemento = document.getElementById("liderancaClassificacao");
    elemento.textContent = classificacao.texto;
    elemento.className = `avaliacao-classificacao ${classificacao.classe}`;
}

function classificarLideranca(nota, completa = true) {
    if (!completa) return { texto: "Aguardando avaliação", classe: "" };
    if (nota >= 90) return { texto: "Excelente", classe: "excelente" };
    if (nota >= 80) return { texto: "Muito bom", classe: "muito-bom" };
    if (nota >= 70) return { texto: "Adequado", classe: "bom" };
    if (nota >= 60) return { texto: "Atenção", classe: "atencao" };
    return { texto: "Crítico", classe: "critico" };
}

async function salvarAvaliacaoLideranca() {
    const funcionarioId = document.getElementById("liderancaFuncionario").value;
    const competencia = competenciaSelecionada();
    if (!funcionarioId || !competencia) return avisoLideranca("Selecione a pessoa e a competência.", true);

    const valores = {};
    let precisaJustificativa = false;
    for (const criterio of criteriosLideranca) {
        const campo = document.getElementById(criterio);
        if (!campo.value) return avisoLideranca("Escolha um nível para todos os critérios.", true);
        valores[criterio] = Number(campo.value);
        if (["1", "2", "5"].includes(campo.dataset.nivel)) precisaJustificativa = true;
    }

    const observacoes = document.getElementById("liderancaObservacoes").value.trim();
    if (precisaJustificativa && !observacoes) {
        return avisoLideranca("Registre uma justificativa para níveis Crítico, Precisa melhorar ou Excelente.", true);
    }

    const nota = Object.values(valores).reduce((total, valor) => total + valor, 0);
    const payload = {
        funcionario_id: funcionarioId,
        avaliador_id: liderancaEstado.perfil.id,
        competencia,
        ...valores,
        nota_final: nota,
        classificacao: classificarLideranca(nota).texto,
        observacoes: observacoes || null,
        updated_at: new Date().toISOString()
    };

    const botao = document.getElementById("btnSalvarLideranca");
    botao.disabled = true;
    const consulta = liderancaEstado.avaliacaoId
        ? supabaseClient.from("avaliacoes_lideranca_mensais").update(payload).eq("id", liderancaEstado.avaliacaoId)
        : supabaseClient.from("avaliacoes_lideranca_mensais").insert(payload);
    const { error } = await consulta;
    botao.disabled = false;

    if (error) return avisoLideranca(error.message, true);
    avisoLideranca(liderancaEstado.avaliacaoId ? "Avaliação atualizada com sucesso." : "Avaliação salva com sucesso.");
    await carregarAvaliacaoExistenteLideranca();
    await carregarHistoricoLideranca();
}

async function carregarHistoricoLideranca() {
    const { data, error } = await supabaseClient
        .from("avaliacoes_lideranca_mensais")
        .select("id, funcionario_id, competencia, nota_final, classificacao, funcionario:funcionarios!avaliacoes_lideranca_mensais_funcionario_id_fkey(nome)")
        .order("competencia", { ascending: false });
    if (error) return avisoLideranca(error.message, true);

    liderancaEstado.historico = data || [];
    const tbody = document.getElementById("liderancaHistorico");
    document.getElementById("liderancaHistoricoContagem").textContent = `${liderancaEstado.historico.length} avaliações`;
    if (!liderancaEstado.historico.length) {
        tbody.innerHTML = '<tr><td colspan="5" class="produtividade-empty">Nenhuma avaliação realizada.</td></tr>';
        return;
    }

    tbody.innerHTML = liderancaEstado.historico.map(item => `
        <tr>
            <td>${formatarCompetencia(item.competencia)}</td>
            <td>${escaparLideranca(item.funcionario?.nome || "-")}</td>
            <td><strong>${item.nota_final}</strong></td>
            <td>${escaparLideranca(item.classificacao)}</td>
            <td><button type="button" class="produtividade-link" onclick="editarAvaliacaoLideranca('${item.id}')">Editar</button> <button type="button" class="produtividade-link" onclick="excluirAvaliacaoLideranca('${item.id}')">Excluir</button></td>
        </tr>
    `).join("");
}

window.editarAvaliacaoLideranca = async function(id) {
    const item = liderancaEstado.historico.find(avaliacao => avaliacao.id === id);
    if (!item) return;
    document.getElementById("liderancaFuncionario").value = item.funcionario_id;
    document.getElementById("liderancaCompetencia").value = item.competencia.slice(0, 7);
    await atualizarContextoLideranca();
    window.scrollTo({ top: 0, behavior: "smooth" });
};

window.excluirAvaliacaoLideranca = async function(id) {
    if (!window.confirm("Deseja excluir esta avaliação mensal?")) return;
    const { error } = await supabaseClient.from("avaliacoes_lideranca_mensais").delete().eq("id", id);
    if (error) return avisoLideranca(error.message, true);
    if (liderancaEstado.avaliacaoId === id) limparFormularioLideranca();
    await carregarHistoricoLideranca();
    avisoLideranca("Avaliação excluída.");
};

async function carregarFeedbacksLideranca() {
    const pessoa = pessoaSelecionada();
    const mes = document.getElementById("liderancaCompetencia").value;
    const lista = document.getElementById("liderancaFeedbackLista");
    if (!pessoa || !mes) {
        document.getElementById("liderancaFeedbackResumo").textContent = "Selecione a pessoa e a competência.";
        lista.innerHTML = "";
        return;
    }

    const codigo = codigoPessoa(pessoa.nome);
    if (codigo === "helena") {
        document.getElementById("liderancaFeedbackResumo").textContent = "Helena não recebe feedbacks nesta área.";
        lista.innerHTML = "";
        return;
    }

    const inicio = `${mes}-01T00:00:00`;
    const fimData = new Date(`${mes}-01T00:00:00`);
    fimData.setMonth(fimData.getMonth() + 1);
    const fim = fimData.toISOString();
    const { data, error } = await supabaseClient
        .from("feedbacks_lideranca")
        .select("id, categoria, ponto_positivo, melhoria, sugestao, anonimo, created_at")
        .eq("destinatario", codigo)
        .gte("created_at", inicio)
        .lt("created_at", fim)
        .order("created_at", { ascending: false });

    if (error) {
        document.getElementById("liderancaFeedbackResumo").textContent = "Não foi possível carregar os feedbacks.";
        lista.innerHTML = "";
        return;
    }

    const itens = data || [];
    document.getElementById("liderancaFeedbackResumo").textContent = `${itens.length} feedback${itens.length === 1 ? "" : "s"} no período.`;
    lista.innerHTML = itens.length ? itens.map(item => `
        <div class="lideranca-feedback-item">
            <strong>${escaparLideranca(item.categoria)}</strong>
            <p>${escaparLideranca(item.melhoria)}</p>
            <small>Sugestão: ${escaparLideranca(item.sugestao)}</small>
        </div>
    `).join("") : '<div class="feedback-empty">Nenhum feedback neste mês.</div>';
}

function limparFormularioLideranca(limparObservacao = true) {
    liderancaEstado.avaliacaoId = null;
    criteriosLideranca.forEach(criterio => {
        const campo = document.getElementById(criterio);
        campo.value = "";
        campo.dataset.nivel = "";
        document.querySelectorAll(`.lideranca-niveis[data-criterio="${criterio}"] button`).forEach(botao => botao.classList.remove("ativo"));
    });
    if (limparObservacao) document.getElementById("liderancaObservacoes").value = "";
    else document.getElementById("liderancaObservacoes").value = "";
    document.getElementById("btnSalvarLideranca").textContent = "Salvar avaliação";
    atualizarResultadoLideranca();
}

function pessoaSelecionada() {
    const id = document.getElementById("liderancaFuncionario").value;
    return liderancaEstado.funcionarios.find(item => item.id === id);
}

function competenciaSelecionada() {
    const valor = document.getElementById("liderancaCompetencia").value;
    return valor ? `${valor}-01` : "";
}

function codigoPessoa(nome) {
    const valor = String(nome || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    if (valor.includes("arao")) return "arao";
    if (valor.includes("naelson")) return "naelson";
    if (valor.includes("antonio")) return "antonio";
    if (valor.includes("helena")) return "helena";
    return "";
}

function formatarCompetencia(valor) {
    if (!valor) return "-";
    const [ano, mes] = valor.split("-");
    return `${mes}/${ano}`;
}

function avisoLideranca(texto, erro = false) {
    const aviso = document.getElementById("liderancaAviso");
    aviso.textContent = texto;
    aviso.className = `feedback-alert${erro ? " erro" : ""}`;
    aviso.hidden = false;
}

function escaparLideranca(valor) {
    return String(valor ?? "").replace(/[&<>'"]/g, caractere => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;"
    })[caractere]);
}
