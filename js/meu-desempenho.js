document.addEventListener("DOMContentLoaded", iniciarMeuDesempenho);

async function iniciarMeuDesempenho() {
    const { data: sessao } = await supabaseClient.auth.getSession();
    const usuario = sessao?.session?.user;
    if (!usuario) return window.location.replace("index.html");

    const { data: perfil, error } = await supabaseClient.from("perfis_usuario")
        .select("funcionario_id, nome_exibicao, papel, ativo")
        .eq("auth_user_id", usuario.id).maybeSingle();

    if (error || !perfil || perfil.ativo === false || !perfil.funcionario_id) {
        return avisoMeuDesempenho("Seu login ainda não está vinculado a um funcionário.", true);
    }

    document.getElementById("meuDesempenhoNome").textContent = `${perfil.nome_exibicao} · resultados individuais`;
    await Promise.all([
        carregarMinhasAvaliacoes(perfil.funcionario_id),
        carregarMinhaProdutividade(perfil.funcionario_id)
    ]);
}

async function carregarMinhasAvaliacoes(funcionarioId) {
    const { data, error } = await supabaseClient.from("avaliacoes_semanais")
        .select("id, semana, periodo_inicio, periodo_fim, nota_final, classificacao")
        .eq("funcionario_id", funcionarioId).order("periodo_inicio", { ascending: false });
    if (error) return avisoMeuDesempenho(error.message, true);
    const itens = data || [];
    const media = itens.length ? itens.reduce((s, i) => s + Number(i.nota_final || 0), 0) / itens.length : 0;
    document.getElementById("mdMedia").textContent = media.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    document.getElementById("mdClassificacao").textContent = classificarMedia(media, itens.length);
    document.getElementById("mdAvaliacoesContagem").textContent = `${itens.length} avaliações`;
    document.getElementById("mdAvaliacoes").innerHTML = itens.length ? itens.map(i => `<tr><td>${dataBR(i.periodo_inicio)} a ${dataBR(i.periodo_fim)}</td><td>Semana ${i.semana}</td><td><strong>${Number(i.nota_final)}</strong></td><td>${escaparMD(i.classificacao || "-")}</td></tr>`).join("") : '<tr><td colspan="4" class="produtividade-empty">Nenhuma avaliação registrada.</td></tr>';
}

async function carregarMinhaProdutividade(funcionarioId) {
    const { data, error } = await supabaseClient.from("lancamentos_produtividade")
        .select("id, data, skus, bonus, itens").eq("funcionario_id", funcionarioId).order("data", { ascending: false });
    if (error) return avisoMeuDesempenho(error.message, true);
    const itens = data || [];
    const soma = campo => itens.reduce((s, i) => s + Number(i[campo] || 0), 0);
    document.getElementById("mdSkus").textContent = soma("skus").toLocaleString("pt-BR");
    document.getElementById("mdBonus").textContent = soma("bonus").toLocaleString("pt-BR");
    document.getElementById("mdItens").textContent = soma("itens").toLocaleString("pt-BR");
    document.getElementById("mdDiasProdutivos").textContent = `${itens.length} dias registrados`;
    document.getElementById("mdProdutividadeContagem").textContent = `${itens.length} lançamentos`;
    document.getElementById("mdProdutividade").innerHTML = itens.length ? itens.map(i => `<tr><td>${dataBR(i.data)}</td><td><strong>${Number(i.skus).toLocaleString("pt-BR")}</strong></td><td>${Number(i.bonus).toLocaleString("pt-BR")}</td><td>${Number(i.itens).toLocaleString("pt-BR")}</td></tr>`).join("") : '<tr><td colspan="4" class="produtividade-empty">Nenhum lançamento registrado.</td></tr>';
}

function classificarMedia(media, quantidade) { if (!quantidade) return "Sem avaliações"; if (media >= 90) return "Excelente"; if (media >= 80) return "Muito bom"; if (media >= 70) return "Adequado"; if (media >= 60) return "Atenção"; return "Crítico"; }
function dataBR(valor) { if (!valor) return "-"; const [a,m,d] = valor.slice(0,10).split("-"); return `${d}/${m}/${a}`; }
function avisoMeuDesempenho(texto, erro=false) { const el=document.getElementById("meuDesempenhoAviso"); el.textContent=texto; el.className=`feedback-alert${erro?" erro":""}`; el.hidden=false; }
function escaparMD(valor) { return String(valor??"").replace(/[&<>'"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;","'":"&#39;",'"':"&quot;"})[c]); }
