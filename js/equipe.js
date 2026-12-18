document.addEventListener("DOMContentLoaded", iniciarEquipe);

let equipeCompleta = [];

async function iniciarEquipe() {
    const { data: sessao } = await supabaseClient.auth.getSession();
    if (!sessao?.session?.user) return window.location.replace("index.html");

    const { data, error } = await supabaseClient.rpc("listar_equipe_publica");
    if (error) return avisoEquipe("Não foi possível carregar os perfis. Execute o SQL da Sala de Troféus no Supabase.", true);

    equipeCompleta = data || [];
    renderizarEquipe(equipeCompleta);
    document.getElementById("equipeBusca")?.addEventListener("input", filtrarEquipe);
}

function filtrarEquipe(evento) {
    const termo = normalizarEquipe(evento.target.value);
    renderizarEquipe(equipeCompleta.filter(item => normalizarEquipe(item.nome).includes(termo)));
}

function renderizarEquipe(lista) {
    const grid = document.getElementById("equipeGrid");
    const contagem = document.getElementById("equipeContagem");
    if (contagem) contagem.textContent = `${lista.length} ${lista.length === 1 ? "colaborador" : "colaboradores"}`;
    if (!grid) return;

    if (!lista.length) {
        grid.innerHTML = '<div class="v2-card equipe-vazio">Nenhum colaborador encontrado.</div>';
        return;
    }

    grid.innerHTML = lista.map(item => {
        const nome = escaparEquipe(item.nome || "Colaborador");
        const avatar = item.avatar_url
            ? `<img src="${escaparEquipe(item.avatar_url)}" alt="Foto de ${nome}">`
            : escaparEquipe(iniciaisEquipe(item.nome));
        return `<article class="v2-card equipe-card">
            <div class="equipe-card-avatar">${avatar}</div>
            <div class="equipe-card-info">
                <h2>${nome}</h2>
                <p>${escaparEquipe(item.cargo || "Colaborador")} · ${escaparEquipe(item.turno || "Horário não informado")}</p>
            </div>
            <div class="equipe-card-numeros">
                <span><small>Média</small><strong>${numeroEquipe(item.media_avaliacoes, 1)}</strong></span>
                <span><small>SKUs</small><strong>${numeroEquipe(item.total_skus)}</strong></span>
                <span><small>Metas</small><strong>${numeroEquipe(item.dias_meta)}</strong></span>
            </div>
            <a class="v2-btn-primary equipe-ver-perfil" href="trofeus.html?id=${encodeURIComponent(item.id)}">Ver conquistas</a>
        </article>`;
    }).join("");
}

function avisoEquipe(texto, erro = false) { const el = document.getElementById("equipeAviso"); if (!el) return; el.textContent = texto; el.className = `feedback-alert${erro ? " erro" : ""}`; el.hidden = false; }
function numeroEquipe(valor, casas = 0) { return Number(valor || 0).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas }); }
function iniciaisEquipe(nome = "") { const p = String(nome).trim().split(/\s+/).filter(Boolean); return ((p[0]?.[0] || "-") + (p.length > 1 ? p[p.length - 1][0] : "")).toUpperCase(); }
function normalizarEquipe(valor) { return String(valor || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(); }
function escaparEquipe(valor) { return String(valor ?? "").replace(/[&<>'"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;","'":"&#39;",'"':"&quot;"})[c]); }
