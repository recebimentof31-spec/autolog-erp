document.addEventListener("DOMContentLoaded", iniciarTrofeus);

async function iniciarTrofeus() {
    const { data: sessao } = await supabaseClient.auth.getSession();
    const usuario = sessao?.session?.user;
    if (!usuario) return window.location.replace("index.html");
    let funcionarioId = new URLSearchParams(location.search).get("id");
    if (!funcionarioId) {
        const { data: perfil } = await supabaseClient.from("perfis_usuario").select("funcionario_id,papel").eq("auth_user_id", usuario.id).maybeSingle();
        const papel = String(perfil?.papel || "").trim().toLowerCase();
        if (papel === "admin" || papel === "administrador") {
            return window.location.replace("equipe.html");
        }
        funcionarioId = perfil?.funcionario_id;
    }
    if (!funcionarioId) return avisoTrofeus("Selecione um colaborador na página Equipe.", true);
    const { data, error } = await supabaseClient.rpc("obter_perfil_publico_equipe", { p_funcionario_id: funcionarioId });
    if (error || !data?.funcionario) return avisoTrofeus("Não foi possível carregar esta Sala de Troféus. Execute novamente o SQL atualizado.", true);
    renderizarSala(data);
}

function renderizarSala(dados) {
    const pessoa = dados.funcionario;
    const trilha = identificarTrilhaTrofeus(pessoa);
    const resultado = trilha === "lideranca" ? montarTrilhaLideranca(dados) : trilha === "agendamento" ? montarTrilhaAgendamento(dados) : montarTrilhaConferente(dados);
    const { conquistas, kpis, titulo } = resultado;
    const liberadas = conquistas.filter(c => c.ok).length;
    const nivel = Math.min(5, 1 + Math.floor(liberadas / 2));
    document.getElementById("trofeusTipo").textContent = titulo;
    document.getElementById("trofeusNome").textContent = pessoa.nome;
    document.getElementById("trofeusCargo").textContent = `${pessoa.cargo || "Colaborador"} · ${pessoa.turno || "Horário não informado"}`;
    document.getElementById("trofeusNivel").textContent = `Nível ${nivel}`;
    document.getElementById("trofeusResumo").textContent = `${liberadas} de ${conquistas.length} conquistas`;
    document.getElementById("trofeusBarra").style.width = `${Math.round(liberadas / conquistas.length * 100)}%`;
    kpis.forEach((kpi, i) => { document.getElementById(`trofeusKpiLabel${i+1}`).textContent = kpi.label; document.getElementById(`trofeusKpi${i+1}`).textContent = kpi.valor; });
    preencherAvatarTrofeus(pessoa);
    document.getElementById("trofeusGrid").innerHTML = conquistas.map(cardTrofeu).join("");
    document.getElementById("trofeusHero").hidden = false;
    document.getElementById("trofeusKpis").hidden = false;
}

function identificarTrilhaTrofeus(pessoa = {}) {
    const cargo = String(pessoa.cargo || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    if (cargo.includes("agendamento")) return "agendamento";
    if (cargo.includes("lider") || cargo.includes("encarregado") || cargo.includes("supervisor")) return "lideranca";
    return pessoa.trilha || "conferente";
}

function montarTrilhaConferente(dados) {
    const produtividade = dados.produtividade || [], avaliacoes = dados.avaliacoes || [], podios = dados.podios || [];
    const diasMeta = produtividade.filter(i => Number(i.skus) >= 120).length;
    const totalSkus = produtividade.reduce((s,i) => s + Number(i.skus||0), 0);
    const notas = avaliacoes.map(i => Number(i.nota_final||0));
    const media = mediaTrofeus(notas), melhor = notas.length ? Math.max(...notas) : 0, ultimo = podios[0];
    return { titulo:"CONQUISTAS DE PRODUTIVIDADE", kpis:[
        {label:"Média das avaliações",valor:formatarTrofeus(media,1)}, {label:"SKUs acumulados",valor:formatarTrofeus(totalSkus)},
        {label:"Metas alcançadas",valor:formatarTrofeus(diasMeta)}, {label:"Pódios mensais",valor:formatarTrofeus(podios.length)}
    ], conquistas:[
        {nome:"Primeiro passo",icone:"◈",cor:"bronze",ok:diasMeta>=1,detalhe:diasMeta>=1?"Primeiro dia com 120 SKUs":"Alcance 120 SKUs em um dia"},
        {nome:"Meta alcançada",icone:"◎",cor:"prata",ok:diasMeta>=5,detalhe:`${Math.min(diasMeta,5)} de 5 metas diárias`},
        {nome:"Ritmo forte",icone:"ϟ",cor:"azul",ok:temSemanaForte(produtividade),detalhe:"Faça média semanal de 150 SKUs/dia"},
        {nome:"Alta produtividade",icone:"↗",cor:"ouro",ok:diasMeta>=10,detalhe:`${Math.min(diasMeta,10)} de 10 metas diárias`},
        {nome:"Desempenho excelente",icone:"★",cor:"esmeralda",ok:melhor>=90,detalhe:melhor>=90?`Melhor avaliação: ${melhor}`:"Receba uma avaliação acima de 90"},
        {nome:"Consistência",icone:"▣",cor:"prata",ok:temSequencia(avaliacoes,"periodo_inicio","nota_final",4,80),detalhe:"Mantenha 4 avaliações seguidas acima de 80"},
        {nome:"Pódio do mês",icone:"♜",cor:"ouro",ok:podios.length>0,detalhe:ultimo?`${ultimo.posicao}º lugar em ${mesAnoTrofeus(ultimo.competencia)}`:"Termine o mês entre os três primeiros"}
    ]};
}

function montarTrilhaLideranca(dados) {
    const avaliacoes = dados.avaliacoes_lideranca || [], podios = dados.podios_lideranca || [];
    const notas = avaliacoes.map(i=>Number(i.nota_final||0)), media=mediaTrofeus(notas), melhor=notas.length?Math.max(...notas):0;
    const apoio=avaliacoes.some(i=>Number(i.apoio_operacao)>=16), comunicacao=avaliacoes.some(i=>Number(i.comunicacao_retorno)>=12);
    const ultimo=podios[0];
    return { titulo:"DESENVOLVIMENTO DA LIDERANÇA", kpis:[
        {label:"Média da liderança",valor:formatarTrofeus(media,1)}, {label:"Ciclos avaliados",valor:formatarTrofeus(avaliacoes.length)},
        {label:"Melhor nota",valor:formatarTrofeus(melhor)}, {label:"Destaques mensais",valor:formatarTrofeus(podios.length)}
    ], conquistas:[
        {nome:"Primeiro ciclo",icone:"◈",cor:"bronze",ok:avaliacoes.length>=1,detalhe:"Receba a primeira avaliação mensal"},
        {nome:"Liderança de referência",icone:"★",cor:"ouro",ok:melhor>=90,detalhe:melhor>=90?`Melhor avaliação: ${melhor}`:"Alcance nota igual ou superior a 90"},
        {nome:"Apoio à operação",icone:"◆",cor:"azul",ok:apoio,detalhe:"Alcance destaque em apoio e solução de problemas"},
        {nome:"Comunicação eficiente",icone:"◎",cor:"esmeralda",ok:comunicacao,detalhe:"Alcance destaque em comunicação e retorno"},
        {nome:"Equipe bem conduzida",icone:"♟",cor:"prata",ok:apoio&&comunicacao,detalhe:"Combine apoio à equipe e boa comunicação"},
        {nome:"Evolução contínua",icone:"↗",cor:"azul",ok:temEvolucao(avaliacoes),detalhe:"Evolua pelo menos 5 pontos entre dois ciclos"},
        {nome:"Consistência na liderança",icone:"▣",cor:"prata",ok:temSequencia(avaliacoes,"competencia","nota_final",3,80),detalhe:"Mantenha 3 avaliações seguidas acima de 80"},
        {nome:"Destaque da liderança",icone:"♜",cor:"ouro",ok:podios.length>0,detalhe:ultimo?`${ultimo.posicao}º lugar em ${mesAnoTrofeus(ultimo.competencia)}`:"Obtenha a melhor avaliação do mês"}
    ]};
}

function montarTrilhaAgendamento(dados) {
    const o=dados.operacao_agendamento||{}, total=Number(o.agendamentos||0), recebidas=Number(o.recebidas||0), valores=Number(o.valores_lancados||0), posicoes=Number(o.posicoes||0), concluidas=Number(o.posicoes_concluidas||0), meses=Number(o.meses_atividade||0);
    return { titulo:"EXCELÊNCIA EM AGENDAMENTO", kpis:[
        {label:"Agendamentos",valor:formatarTrofeus(total)}, {label:"Recebimentos registrados",valor:formatarTrofeus(recebidas)},
        {label:"Valores lançados",valor:formatarTrofeus(valores)}, {label:"Retornos à matriz",valor:formatarTrofeus(concluidas)}
    ], conquistas:[
        {nome:"Primeiro agendamento",icone:"◈",cor:"bronze",ok:total>=1,detalhe:"Registre o primeiro agendamento"},
        {nome:"Agenda organizada",icone:"▣",cor:"prata",ok:total>=10,detalhe:`${Math.min(total,10)} de 10 agendamentos`},
        {nome:"Fluxo constante",icone:"ϟ",cor:"azul",ok:total>=30,detalhe:`${Math.min(total,30)} de 30 agendamentos`},
        {nome:"Recebimento registrado",icone:"◆",cor:"esmeralda",ok:recebidas>=10,detalhe:`${Math.min(recebidas,10)} de 10 recebimentos`},
        {nome:"Controle de valores",icone:"◎",cor:"ouro",ok:valores>=10,detalhe:`${Math.min(valores,10)} de 10 valores registrados`},
        {nome:"Retorno à matriz",icone:"↗",cor:"azul",ok:concluidas>=5,detalhe:`${Math.min(concluidas,5)} de 5 posições concluídas`},
        {nome:"Consistência operacional",icone:"★",cor:"ouro",ok:meses>=3,detalhe:`${Math.min(meses,3)} de 3 meses com atividade`},
        {nome:"Carteira acompanhada",icone:"♜",cor:"prata",ok:posicoes>=20,detalhe:`${Math.min(posicoes,20)} de 20 notas acompanhadas`}
    ]};
}

function cardTrofeu(c){return `<article class="v2-card trofeu-card ${c.ok?`liberado ${c.cor}`:`bloqueado ${c.cor}`}"><div class="trofeu-medalha-wrap" aria-hidden="true"><span class="trofeu-fita trofeu-fita-esquerda"></span><span class="trofeu-fita trofeu-fita-direita"></span><div class="trofeu-medalha"><span class="trofeu-aro"></span><span class="trofeu-icone">${c.icone}</span></div>${c.ok?"":'<span class="trofeu-cadeado"></span>'}</div><h2>${escaparTrofeus(c.nome)}</h2><p>${escaparTrofeus(c.detalhe)}</p><small>${c.ok?"Conquista desbloqueada":"Ainda bloqueada"}</small></article>`;}
function temSequencia(lista,campoData,campoNota,qtd,min){const ord=[...lista].sort((a,b)=>String(a[campoData]).localeCompare(String(b[campoData])));let n=0;for(const i of ord){n=Number(i[campoNota])>=min?n+1:0;if(n>=qtd)return true;}return false;}
function temEvolucao(lista){const o=[...lista].sort((a,b)=>String(a.competencia).localeCompare(String(b.competencia)));return o.some((i,n)=>n>0&&Number(i.nota_final)-Number(o[n-1].nota_final)>=5);}
function temSemanaForte(itens){const s=new Map();itens.forEach(i=>{const k=inicioSemana(i.data),a=s.get(k)||{soma:0,dias:0};a.soma+=Number(i.skus||0);a.dias++;s.set(k,a);});return[...s.values()].some(i=>i.dias>=3&&i.soma/i.dias>=150);}
function inicioSemana(v){const d=new Date(`${v}T12:00:00`),dia=(d.getDay()+6)%7;d.setDate(d.getDate()-dia);return d.toISOString().slice(0,10);}
function mediaTrofeus(n){return n.length?n.reduce((a,b)=>a+b,0)/n.length:0;}
function formatarTrofeus(v,c=0){return Number(v||0).toLocaleString("pt-BR",{minimumFractionDigits:c,maximumFractionDigits:c});}
function mesAnoTrofeus(v){const[a,m]=String(v).slice(0,7).split("-");return`${m}/${a}`;}
function preencherAvatarTrofeus(p){const e=document.getElementById("trofeusAvatar");if(p.avatar_url)e.innerHTML=`<img src="${escaparTrofeus(p.avatar_url)}" alt="Foto de ${escaparTrofeus(p.nome)}">`;else e.textContent=iniciaisTrofeus(p.nome);}
function iniciaisTrofeus(n=""){const p=String(n).trim().split(/\s+/).filter(Boolean);return((p[0]?.[0]||"-")+(p.length>1?p[p.length-1][0]:"")).toUpperCase();}
function avisoTrofeus(t,e=false){const a=document.getElementById("trofeusAviso");if(!a)return;a.textContent=t;a.className=`feedback-alert${e?" erro":""}`;a.hidden=false;}
function escaparTrofeus(v){return String(v??"").replace(/[&<>'"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;","'":"&#39;",'"':"&quot;"})[c]);}
