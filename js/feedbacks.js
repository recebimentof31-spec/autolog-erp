const feedbackEstado = { perfil: null, admin: false, lider: false, codigoLider: "", itens: [] };
const nomesDestinatarios = {
    derick: "Derick Bryan",
    arao: "Arão Alves",
    naelson: "Naelson Melo",
    antonio: "Antonio Carlos"
};

document.addEventListener("DOMContentLoaded", iniciarFeedbacks);

async function iniciarFeedbacks() {
    const { data: sessao } = await supabaseClient.auth.getSession();
    const usuario = sessao?.session?.user;
    if (!usuario) return window.location.replace("index.html");

    const { data: perfil, error } = await supabaseClient
        .from("perfis_usuario")
        .select("id, nome_exibicao, papel, ativo")
        .eq("auth_user_id", usuario.id)
        .maybeSingle();

    if (error || !perfil || perfil.ativo === false) {
        return mostrarAviso("Não foi possível identificar seu perfil.", true);
    }

    feedbackEstado.perfil = perfil;
    feedbackEstado.admin = ["admin", "administrador"].includes(
        String(perfil.papel || "").toLowerCase()
    );
    feedbackEstado.lider = String(perfil.papel || "").toLowerCase() === "lider";
    feedbackEstado.codigoLider = obterCodigoLider(perfil.nome_exibicao);

    document.getElementById("areaEnviarFeedback").hidden = feedbackEstado.admin;
    document.getElementById("areaFeedbacksRecebidos").hidden = !(feedbackEstado.admin || feedbackEstado.lider);
    document.getElementById("feedbackSubtitulo").textContent = feedbackEstado.admin
        ? "Consulte as percepções enviadas pela equipe para a liderança."
        : "Um espaço seguro para contribuir com a melhoria da liderança.";

    if (feedbackEstado.lider && feedbackEstado.codigoLider) {
        const opcaoPropria = document.querySelector(
            `#feedbackDestinatario option[value="${feedbackEstado.codigoLider}"]`
        );
        opcaoPropria?.remove();
        document.getElementById("feedbackListaDescricao").textContent =
            "Feedbacks confidenciais enviados diretamente para você.";
        document.getElementById("feedbackListaLabel").textContent = "SEUS FEEDBACKS";
    }

    if (feedbackEstado.admin) {
        document.getElementById("feedbackFiltroBox").hidden = false;
        document.getElementById("feedbackFiltroDestinatario")
            .addEventListener("change", renderizarFeedbacks);
    }

    document.getElementById("feedbackForm")?.addEventListener("submit", enviarFeedback);

    if (feedbackEstado.admin || feedbackEstado.lider) await carregarFeedbacks();
}

async function enviarFeedback(evento) {
    evento.preventDefault();
    const anonimo = document.getElementById("feedbackAnonimo").checked;
    const payload = {
        p_destinatario: document.getElementById("feedbackDestinatario").value,
        p_categoria: document.getElementById("feedbackCategoria").value,
        p_ponto_positivo: document.getElementById("feedbackPositivo").value.trim() || null,
        p_melhoria: document.getElementById("feedbackMelhoria").value.trim(),
        p_sugestao: document.getElementById("feedbackSugestao").value.trim(),
        p_anonimo: anonimo
    };

    if (!payload.p_destinatario || !payload.p_categoria || !payload.p_melhoria || !payload.p_sugestao) {
        return mostrarAviso("Preencha o destinatário, o assunto, o ponto de melhoria e a sugestão.", true);
    }

    const botao = document.getElementById("btnEnviarFeedback");
    botao.disabled = true;
    botao.textContent = "Enviando...";

    const { error } = await supabaseClient.rpc("enviar_feedback_lideranca", payload);

    botao.disabled = false;
    botao.textContent = "Enviar feedback";

    if (error) return mostrarAviso(error.message, true);

    evento.target.reset();
    document.getElementById("feedbackAnonimo").checked = true;
    mostrarAviso("Feedback enviado. Obrigado por contribuir.");
}

async function carregarFeedbacks() {
    const campos = feedbackEstado.admin
        ? "id, destinatario, categoria, ponto_positivo, melhoria, sugestao, anonimo, created_at, autor_perfil_id, autor:perfis_usuario!feedbacks_lideranca_autor_perfil_id_fkey(nome_exibicao)"
        : "id, destinatario, categoria, ponto_positivo, melhoria, sugestao, anonimo, created_at, autor_nome";

    const { data, error } = await supabaseClient
        .from(feedbackEstado.admin ? "feedbacks_lideranca" : "feedbacks_lideranca_visiveis")
        .select(campos)
        .order("created_at", { ascending: false });

    if (error) return mostrarAviso(error.message, true);

    const itens = data || [];
    feedbackEstado.itens = itens;
    renderizarFeedbacks();
}

function renderizarFeedbacks() {
    const lista = document.getElementById("feedbackLista");
    const filtro = feedbackEstado.admin
        ? document.getElementById("feedbackFiltroDestinatario")?.value || ""
        : "";
    const itens = feedbackEstado.itens.filter(item => !filtro || item.destinatario === filtro);
    document.getElementById("feedbackContagem").textContent = `${itens.length} feedback${itens.length === 1 ? "" : "s"}`;

    if (!itens.length) {
        lista.innerHTML = '<div class="feedback-empty">Nenhum feedback recebido até o momento.</div>';
        return;
    }

    lista.innerHTML = itens.map(item => `
        <article class="feedback-item">
            <div class="feedback-item-head">
                <span id="feedbackAutor-${item.id}">${escaparFeedback(item.anonimo ? "Identificação confidencial" : item.autor?.nome_exibicao || item.autor_nome || "Usuário identificado")}</span>
                <span>${new Date(item.created_at).toLocaleString("pt-BR")}</span>
            </div>
            <h3>${escaparFeedback(nomesDestinatarios[item.destinatario] || item.destinatario)} · ${escaparFeedback(item.categoria)}</h3>
            ${item.ponto_positivo ? `<p><strong>O que está funcionando:</strong> ${escaparFeedback(item.ponto_positivo)}</p>` : ""}
            <p><strong>O que precisa melhorar:</strong> ${escaparFeedback(item.melhoria)}</p>
            <p><strong>Sugestão:</strong> ${escaparFeedback(item.sugestao)}</p>
            ${item.anonimo && feedbackEstado.admin ? `<button type="button" class="v2-btn produtividade-btn-secondary feedback-revelar" data-feedback-id="${item.id}">Revelar identificação</button>` : ""}
        </article>
    `).join("");

    lista.querySelectorAll(".feedback-revelar").forEach(botao => {
        botao.addEventListener("click", () => revelarAutorFeedback(botao));
    });
}

function revelarAutorFeedback(botao) {
    const item = feedbackEstado.itens.find(feedback => feedback.id === botao.dataset.feedbackId);
    if (!item) return;

    const confirmar = window.confirm(
        "A identificação confidencial deve ser consultada somente em caso de uso indevido. Deseja revelar o autor?"
    );

    if (!confirmar) return;

    const autor = item.autor?.nome_exibicao || "Usuário não identificado";
    document.getElementById(`feedbackAutor-${item.id}`).textContent = autor;
    botao.remove();
}

function mostrarAviso(texto, erro = false) {
    const aviso = document.getElementById("feedbackAviso");
    aviso.textContent = texto;
    aviso.className = `feedback-alert${erro ? " erro" : ""}`;
    aviso.hidden = false;
}

function escaparFeedback(valor) {
    return String(valor ?? "").replace(/[&<>'"]/g, caractere => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;"
    })[caractere]);
}

function obterCodigoLider(nome) {
    const valor = String(nome || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase();
    if (valor.includes("arao")) return "arao";
    if (valor.includes("naelson")) return "naelson";
    if (valor.includes("antonio")) return "antonio";
    return "";
}
