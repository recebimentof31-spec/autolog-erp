document.addEventListener("DOMContentLoaded", iniciarTrofeus);

async function iniciarTrofeus() {
    const { data: sessao } = await supabaseClient.auth.getSession();
    const usuario = sessao?.session?.user;
    if (!usuario) return window.location.replace("index.html");

    let funcionarioId = new URLSearchParams(location.search).get("id");
    if (!funcionarioId) {
        const { data: perfil } = await supabaseClient.from("perfis_usuario").select("funcionario_id").eq("auth_user_id", usuario.id).maybeSingle();
        funcionarioId = perfil?.funcionario_id;
    }

    if (!funcionarioId) return avisoTrofeus("Selecione um colaborador na página Equipe.", true);

    const { data, error } = await supabaseClient.rpc("obter_perfil_publico_equipe", { p_funcionario_id: funcionarioId });
    if (error || !data?.funcionario) return avisoTrofeus("Não foi possível carregar esta Sala de Troféus.", true);
    renderizarSala(data);
}

function renderizarSala(dados) {
    const pessoa = dados.funcionario;
    const produtividade = dados.produtividade || [];
    const avaliacoes = dados.avaliacoes || [];
    const podios = dados.podios || [];
    const diasMeta = produtividade.filter(i => Number(i.skus) >= 120).length;
    const totalSkus = produtividade.reduce((s, i) => s + Number(i.skus || 0), 0);
    const notas = avaliacoes.map(i => Number(i.nota_final || 0));
    const media = notas.length ? notas.reduce((a, b) => a + b, 0) / notas.length : 0;
    const melhorNota = notas.length ? Math.max(...notas) : 0;
    const consistencia = temSequenciaBoa(avaliacoes);
    const ritmoForte = temSemanaForte(produtividade);

    const ultimaPosicao = podios[0];
    const conquistas = [
        { nome: "Primeiro passo", icone: "◈", cor: "bronze", ok: diasMeta >= 1, detalhe: diasMeta >= 1 ? "Primeiro dia com 120 SKUs" : "Alcance 120 SKUs em um dia" },
        { nome: "Meta alcançada", icone: "◎", cor: "prata", ok: diasMeta >= 5, detalhe: `${Math.min(diasMeta, 5)} de 5 metas diárias` },
        { nome: "Ritmo forte", icone: "ϟ", cor: "azul", ok: ritmoForte, detalhe: ritmoForte ? "Média semanal de 150 SKUs/dia" : "Faça média semanal de 150 SKUs/dia" },
        { nome: "Alta produtividade", icone: "↗", cor: "ouro", ok: diasMeta >= 10, detalhe: `${Math.min(diasMeta, 10)} de 10 metas diárias` },
        { nome: "Desempenho excelente", icone: "★", cor: "esmeralda", ok: melhorNota >= 90, detalhe: melhorNota >= 90 ? `Melhor avaliação: ${melhorNota}` : "Receba uma avaliação acima de 90" },
        { nome: "Consistência", icone: "▣", cor: "prata", ok: consistencia, detalhe: consistencia ? "4 avaliações seguidas acima de 80" : "Mantenha 4 avaliações acima de 80" },
        { nome: "Pódio do mês", icone: "♜", cor: "ouro", ok: podios.length > 0, detalhe: ultimaPosicao ? `${ultimaPosicao.posicao}º lugar em ${mesAnoTrofeus(ultimaPosicao.competencia)}` : "Termine o mês entre os três primeiros" }
    ];

    const liberadas = conquistas.filter(c => c.ok).length;
    const nivel = Math.min(5, 1 + Math.floor(liberadas / 2));
    const percentual = Math.round((liberadas / conquistas.length) * 100);

    document.getElementById("trofeusNome").textContent = pessoa.nome;
    document.getElementById("trofeusCargo").textContent = `${pessoa.cargo || "Colaborador"} · ${pessoa.turno || "Horário não informado"}`;
    document.getElementById("trofeusNivel").textContent = `Nível ${nivel}`;
    document.getElementById("trofeusResumo").textContent = `${liberadas} de ${conquistas.length} conquistas`;
    document.getElementById("trofeusBarra").style.width = `${percentual}%`;
    document.getElementById("trofeusMedia").textContent = media.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    document.getElementById("trofeusSkus").textContent = totalSkus.toLocaleString("pt-BR");
    document.getElementById("trofeusMetas").textContent = diasMeta.toLocaleString("pt-BR");
    document.getElementById("trofeusPodios").textContent = podios.length.toLocaleString("pt-BR");
    preencherAvatarTrofeus(pessoa);

    document.getElementById("trofeusGrid").innerHTML = conquistas.map(c => `<article class="v2-card trofeu-card ${c.ok ? `liberado ${c.cor}` : "bloqueado"}">
        <div class="trofeu-medalha"><span>${c.ok ? c.icone : "▢"}</span></div>
        <h2>${escaparTrofeus(c.nome)}</h2>
        <p>${escaparTrofeus(c.detalhe)}</p>
        <small>${c.ok ? "Conquista desbloqueada" : "Ainda bloqueada"}</small>
    </article>`).join("");

    document.getElementById("trofeusHero").hidden = false;
    document.getElementById("trofeusKpis").hidden = false;
}

function temSequenciaBoa(avaliacoes) {
    const ordenadas = [...avaliacoes].sort((a, b) => String(a.periodo_inicio).localeCompare(String(b.periodo_inicio)));
    let sequencia = 0;
    for (const item of ordenadas) { sequencia = Number(item.nota_final) >= 80 ? sequencia + 1 : 0; if (sequencia >= 4) return true; }
    return false;
}

function temSemanaForte(itens) {
    const semanas = new Map();
    itens.forEach(i => { const chave = inicioSemana(i.data); const atual = semanas.get(chave) || { soma: 0, dias: 0 }; atual.soma += Number(i.skus || 0); atual.dias += 1; semanas.set(chave, atual); });
    return [...semanas.values()].some(s => s.dias >= 3 && s.soma / s.dias >= 150);
}

function inicioSemana(valor) { const d = new Date(`${valor}T12:00:00`); const dia = (d.getDay() + 6) % 7; d.setDate(d.getDate() - dia); return d.toISOString().slice(0, 10); }
function mesAnoTrofeus(valor) { const [ano, mes] = String(valor).slice(0, 7).split("-"); return `${mes}/${ano}`; }
function preencherAvatarTrofeus(p) { const el = document.getElementById("trofeusAvatar"); if (p.avatar_url) el.innerHTML = `<img src="${escaparTrofeus(p.avatar_url)}" alt="Foto de ${escaparTrofeus(p.nome)}">`; else el.textContent = iniciaisTrofeus(p.nome); }
function iniciaisTrofeus(nome = "") { const p = String(nome).trim().split(/\s+/).filter(Boolean); return ((p[0]?.[0] || "-") + (p.length > 1 ? p[p.length - 1][0] : "")).toUpperCase(); }
function avisoTrofeus(texto, erro = false) { const el = document.getElementById("trofeusAviso"); if (!el) return; el.textContent = texto; el.className = `feedback-alert${erro ? " erro" : ""}`; el.hidden = false; }
function escaparTrofeus(valor) { return String(valor ?? "").replace(/[&<>'"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;","'":"&#39;",'"':"&quot;"})[c]); }
