import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { Wallet, TrendingUp, TrendingDown, Bell, Plus, CalendarDays, Target, Home, ListChecks, Settings, CheckCircle2, Trash2, BrainCircuit, AlertTriangle, Lightbulb, Sparkles } from "lucide-react";
import "./style.css";

const money = value => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value || 0);
const today = new Date().toISOString().slice(0, 10);
const monthKey = date => String(date || "").slice(0, 7);
const categories = ["Alimentação", "Moradia", "Transporte", "Saúde", "Lazer", "Compras", "Educação", "Assinaturas", "Outros"];

function App() {
  const [data, setData] = useState(() => {
    try { return { transactions: [], bills: [], goals: [], budgets: {}, ...JSON.parse(localStorage.getItem("meu-financeiro-data") || "{}") }; }
    catch { return { transactions: [], bills: [], goals: [], budgets: {} }; }
  });
  const [tab, setTab] = useState("inicio");
  const [showForm, setShowForm] = useState(false);
  const [notice, setNotice] = useState("");
  const [form, setForm] = useState({ description: "", amount: "", type: "despesa", date: today, category: "Alimentação" });
  const [billForm, setBillForm] = useState({ description: "", amount: "", dueDate: today });
  const [budgetForm, setBudgetForm] = useState({ category: "Alimentação", amount: "" });

  useEffect(() => { localStorage.setItem("meu-financeiro-data", JSON.stringify(data)); }, [data]);
  useEffect(() => { if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {}); }, []);

  const currentMonth = monthKey(today);
  const monthTransactions = data.transactions.filter(t => monthKey(t.date) === currentMonth);
  const totals = useMemo(() => {
    const income = monthTransactions.filter(t => t.type === "receita").reduce((s,t) => s + Number(t.amount), 0);
    const expenses = monthTransactions.filter(t => t.type === "despesa").reduce((s,t) => s + Number(t.amount), 0);
    return { income, expenses, balance: income - expenses };
  }, [data.transactions, currentMonth]);

  const categoryTotals = useMemo(() => {
    const result = {};
    monthTransactions.filter(t => t.type === "despesa").forEach(t => { result[t.category || "Outros"] = (result[t.category || "Outros"] || 0) + Number(t.amount); });
    return result;
  }, [data.transactions, currentMonth]);

  const insights = useMemo(() => {
    const items = [];
    Object.entries(categoryTotals).forEach(([category, amount]) => {
      const limit = Number(data.budgets?.[category] || 0);
      if (limit > 0 && amount > limit) items.push({ level: "warning", title: "Limite ultrapassado em " + category, detail: "Você gastou " + money(amount) + " e seu limite definido é " + money(limit) + ". Tente pausar gastos não essenciais nessa categoria." });
      else if (limit > 0 && amount >= limit * 0.8) items.push({ level: "attention", title: category + " está perto do limite", detail: "Você já usou " + Math.round(amount / limit * 100) + "% do limite de " + money(limit) + "." });
    });
    const previousMonth = new Date(new Date(today + "T12:00:00").getFullYear(), new Date(today + "T12:00:00").getMonth() - 1, 1).toISOString().slice(0,7);
    const previousByCategory = {};
    data.transactions.filter(t => t.type === "despesa" && monthKey(t.date) === previousMonth).forEach(t => { const c = t.category || "Outros"; previousByCategory[c] = (previousByCategory[c] || 0) + Number(t.amount); });
    Object.entries(categoryTotals).forEach(([category, amount]) => {
      const before = previousByCategory[category] || 0;
      if (before >= 50 && amount > before * 1.3 && amount - before >= 50) items.push({ level: "attention", title: "Aumento em " + category, detail: "Seus gastos nesta categoria estão " + Math.round((amount / before - 1) * 100) + "% acima do mês passado. Vale revisar as compras recentes." });
    });
    if (totals.income > 0 && totals.expenses > totals.income) items.push({ level: "warning", title: "Despesas acima das receitas", detail: "Neste mês, suas despesas superam suas receitas em " + money(totals.expenses - totals.income) + ". Evite assumir novos compromissos até reorganizar o orçamento." });
    if (!items.length) items.push({ level: "good", title: "Tudo tranquilo por enquanto", detail: data.transactions.length < 3 ? "Registre suas receitas e despesas e defina limites por categoria. Com mais dados, a análise fica mais útil." : "Não encontramos excessos com os limites configurados. Continue registrando seus gastos para acompanhar sua evolução." });
    return items;
  }, [categoryTotals, data.budgets, data.transactions, totals]);

  const pendingBills = data.bills.filter(b => !b.paid).sort((a,b) => a.dueDate.localeCompare(b.dueDate));
  const notifyBills = async () => {
    if (!("Notification" in window)) { setNotice("Este navegador não oferece notificações."); return; }
    const permission = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
    if (permission !== "granted") { setNotice("Permita notificações nas configurações do navegador."); return; }
    const dueSoon = pendingBills.filter(b => { const days = Math.ceil((new Date(b.dueDate + "T12:00:00") - new Date(today + "T12:00:00")) / 86400000); return days >= 0 && days <= 7; });
    if (dueSoon.length) { dueSoon.forEach(b => new Notification("Conta próxima do vencimento", { body: b.description + " • " + money(Number(b.amount)) + " • " + b.dueDate })); setNotice(dueSoon.length + " lembrete(s) enviado(s) para este dispositivo."); }
    else setNotice("Notificações ativadas. Não há contas vencendo nos próximos 7 dias.");
  };

  const addTransaction = event => {
    event.preventDefault();
    if (!form.description.trim() || Number(form.amount) <= 0) return;
    setData(d => ({ ...d, transactions: [{ ...form, id: crypto.randomUUID(), amount: Number(form.amount) }, ...d.transactions] }));
    setForm({ description: "", amount: "", type: "despesa", date: today, category: "Alimentação" });
    setShowForm(false); setNotice("Lançamento adicionado. A análise financeira foi atualizada.");
  };
  const addBill = event => {
    event.preventDefault();
    if (!billForm.description.trim() || Number(billForm.amount) <= 0) return;
    setData(d => ({ ...d, bills: [...d.bills, { ...billForm, id: crypto.randomUUID(), amount: Number(billForm.amount), paid: false }] }));
    setBillForm({ description: "", amount: "", dueDate: today }); setNotice("Conta cadastrada.");
  };
  const saveBudget = event => {
    event.preventDefault();
    if (Number(budgetForm.amount) <= 0) return;
    setData(d => ({ ...d, budgets: { ...d.budgets, [budgetForm.category]: Number(budgetForm.amount) } }));
    setBudgetForm({ category: "Alimentação", amount: "" }); setNotice("Limite mensal salvo. A IA vai acompanhar essa categoria.");
  };
  const removeTransaction = id => setData(d => ({ ...d, transactions: d.transactions.filter(t => t.id !== id) }));
  const toggleBill = id => setData(d => ({ ...d, bills: d.bills.map(b => b.id === id ? { ...b, paid: !b.paid } : b) }));

  return <div className="app-shell">
    <header className="topbar"><div className="brand-mark"><Wallet size={21}/></div><div><strong>Meu Financeiro</strong><small>Seu dinheiro sob controle</small></div><button className="icon-btn" onClick={notifyBills} aria-label="Ativar notificações"><Bell size={20}/></button></header>
    <main>
      {tab === "inicio" && <><section className="welcome"><div><span className="eyebrow">VISÃO GERAL</span><h1>Olá! 👋</h1><p>Veja como está sua vida financeira.</p></div></section>
        <section className="balance-card"><span>Saldo do mês registrado</span><strong>{money(totals.balance)}</strong><div className="balance-foot"><span><TrendingUp size={15}/> {money(totals.income)} recebidos</span><span><TrendingDown size={15}/> {money(totals.expenses)} gastos</span></div></section>
        <section className="metric-grid"><article className="metric"><div className="metric-icon income"><TrendingUp size={18}/></div><span>Receitas do mês</span><b>{money(totals.income)}</b></article><article className="metric"><div className="metric-icon expense"><TrendingDown size={18}/></div><span>Despesas do mês</span><b>{money(totals.expenses)}</b></article></section>
        <section className="ai-preview" onClick={() => setTab("ia")}><div className="ai-icon"><BrainCircuit size={21}/></div><div><b>Assistente financeiro</b><small>{insights[0].title} · Toque para analisar</small></div><Sparkles size={18}/></section>
        <section className="section-heading"><div><h2>Contas a pagar</h2><p>{pendingBills.length} pendente(s)</p></div><button className="text-btn" onClick={() => setTab("contas")}>Ver todas</button></section>
        {pendingBills.length ? pendingBills.slice(0,3).map(b => <BillRow key={b.id} bill={b} onToggle={toggleBill}/>) : <div className="empty"><CheckCircle2 size={23}/><span>Nenhuma conta pendente cadastrada.</span></div>}
        <section className="section-heading"><div><h2>Últimos lançamentos</h2><p>Movimentações recentes</p></div><button className="text-btn" onClick={() => setTab("movimentos")}>Ver todos</button></section>
        {data.transactions.length ? data.transactions.slice(0,4).map(t => <TransactionRow key={t.id} item={t} onDelete={removeTransaction}/>) : <div className="empty"><ListChecks size={23}/><span>Adicione sua primeira receita ou despesa.</span></div>}
      </>}
      {tab === "movimentos" && <><PageTitle title="Movimentações" subtitle="Registre e acompanhe suas entradas e saídas."/><button className="primary-btn full" onClick={() => setShowForm(true)}><Plus size={18}/> Novo lançamento</button>{data.transactions.length ? data.transactions.map(t => <TransactionRow key={t.id} item={t} onDelete={removeTransaction}/>) : <div className="empty">Nenhum lançamento ainda.</div>}</>}
      {tab === "contas" && <><PageTitle title="Contas a pagar" subtitle="Organize vencimentos e marque o que já foi pago."/><form className="form-card" onSubmit={addBill}><label>Nome da conta<input required value={billForm.description} onChange={e=>setBillForm({...billForm,description:e.target.value})} placeholder="Ex.: Conta de luz"/></label><label>Valor (R$)<input required type="number" min="0.01" step="0.01" value={billForm.amount} onChange={e=>setBillForm({...billForm,amount:e.target.value})} placeholder="0,00"/></label><label>Vencimento<input required type="date" value={billForm.dueDate} onChange={e=>setBillForm({...billForm,dueDate:e.target.value})}/></label><button className="primary-btn full" type="submit"><Plus size={18}/> Adicionar conta</button></form><button className="secondary-btn full" onClick={notifyBills}><Bell size={17}/> Ativar / testar notificações</button>{data.bills.map(b=><BillRow key={b.id} bill={b} onToggle={toggleBill}/>)}</>}
      {tab === "ia" && <><PageTitle title="Assistente financeiro" subtitle="Análises automáticas dos seus lançamentos e dicas para economizar."/><div className="ai-hero"><div className="ai-icon large"><BrainCircuit size={28}/></div><div><b>Análise do seu mês</b><small>Baseada nos dados registrados neste aparelho</small></div><Sparkles size={20}/></div>
        {insights.map((item,i)=><article className={"insight "+item.level} key={i}><div className="insight-symbol">{item.level==="warning"?<AlertTriangle size={20}/>:item.level==="good"?<CheckCircle2 size={20}/>:<Lightbulb size={20}/>}</div><div><b>{item.title}</b><p>{item.detail}</p></div></article>)}
        <section className="section-heading"><div><h2>Gastos por categoria</h2><p>Valores registrados neste mês</p></div></section>
        {Object.entries(categoryTotals).length ? Object.entries(categoryTotals).sort((a,b)=>b[1]-a[1]).map(([category,amount])=>{const limit=Number(data.budgets?.[category]||0);const pct=limit?Math.min(100,amount/limit*100):0;return <div className="category-spend" key={category}><div><b>{category}</b><span>{money(amount)}{limit?" / "+money(limit):" · limite não definido"}</span></div>{limit>0&&<div className="progress"><i style={{width:pct+"%"}}/></div>}</div>;}) : <div className="empty">Ainda não há despesas para analisar. Registre seus gastos com categorias.</div>}
        <section className="section-heading"><div><h2>Definir limite mensal</h2><p>A IA alerta quando atingir 80% e quando ultrapassar.</p></div></section>
        <form className="form-card" onSubmit={saveBudget}><label>Categoria<select value={budgetForm.category} onChange={e=>setBudgetForm({...budgetForm,category:e.target.value})}>{categories.map(c=><option key={c}>{c}</option>)}</select></label><label>Limite mensal (R$)<input required type="number" min="1" step="0.01" value={budgetForm.amount} onChange={e=>setBudgetForm({...budgetForm,amount:e.target.value})} placeholder="Ex.: 500"/></label><button className="primary-btn full" type="submit">Salvar limite</button></form>
        {Object.entries(data.budgets||{}).map(([category,amount])=><div className="budget-row" key={category}><span>{category}: {money(amount)}</span><button className="text-btn" onClick={()=>setData(d=>{const budgets={...d.budgets};delete budgets[category];return {...d,budgets};})}>Remover</button></div>)}
        <p className="disclaimer">Esta versão usa regras automáticas locais, não um modelo de IA generativa. As análises são orientativas e dependem dos lançamentos e limites que você cadastrar.</p>
      </>}
      {tab === "planejamento" && <><PageTitle title="Planejamento" subtitle="Acompanhe seu orçamento e suas metas."/><div className="feature-card"><Target size={24}/><h3>Metas financeiras</h3><p>Vamos adicionar metas de economia e acompanhamento de progresso na próxima etapa.</p></div><div className="feature-card"><CalendarDays size={24}/><h3>Calendário financeiro</h3><p>Visualização dos vencimentos e compromissos do mês.</p></div></>}
      {tab === "config" && <><PageTitle title="Configurações" subtitle="Preferências do seu aplicativo."/><div className="feature-card"><Bell size={24}/><h3>Notificações de contas</h3><p>Os avisos desta versão são disparados quando você abre o app ou solicita a verificação. Para alertas automáticos com o app fechado, ainda será preciso integrar um serviço de notificações.</p><button className="secondary-btn full" onClick={notifyBills}>Permitir notificações</button></div><div className="feature-card"><Settings size={24}/><h3>Privacidade dos dados</h3><p>Nesta primeira versão, os dados ficam salvos neste navegador/dispositivo. Ainda não há sincronização em nuvem.</p></div></>}
    </main>
    <nav className="bottom-nav"><NavItem icon={<Home/>} label="Início" active={tab==="inicio"} onClick={()=>setTab("inicio")}/><NavItem icon={<ListChecks/>} label="Movimentos" active={tab==="movimentos"} onClick={()=>setTab("movimentos")}/><NavItem icon={<CalendarDays/>} label="Contas" active={tab==="contas"} onClick={()=>setTab("contas")}/><NavItem icon={<BrainCircuit/>} label="IA" active={tab==="ia"} onClick={()=>setTab("ia")}/><NavItem icon={<Settings/>} label="Ajustes" active={tab==="config"} onClick={()=>setTab("config")}/></nav>
    {showForm && <div className="modal-backdrop" onClick={()=>setShowForm(false)}><form className="form-card modal" onSubmit={addTransaction} onClick={e=>e.stopPropagation()}><div className="modal-head"><h2>Novo lançamento</h2><button type="button" className="icon-btn" onClick={()=>setShowForm(false)}>×</button></div><label>Descrição<input required value={form.description} onChange={e=>setForm({...form,description:e.target.value})} placeholder="Ex.: Mercado"/></label><label>Valor (R$)<input required type="number" min="0.01" step="0.01" value={form.amount} onChange={e=>setForm({...form,amount:e.target.value})} placeholder="0,00"/></label><label>Tipo<select value={form.type} onChange={e=>setForm({...form,type:e.target.value})}><option value="despesa">Despesa</option><option value="receita">Receita</option></select></label>{form.type==="despesa"&&<label>Categoria<select value={form.category} onChange={e=>setForm({...form,category:e.target.value})}>{categories.map(c=><option key={c}>{c}</option>)}</select></label>}<label>Data<input type="date" value={form.date} onChange={e=>setForm({...form,date:e.target.value})}/></label><button className="primary-btn full" type="submit">Salvar lançamento</button></form></div>}
    {notice && <button className="toast" onClick={()=>setNotice("")}>{notice} <span>×</span></button>}
    <button className="fab" onClick={()=>{setTab("movimentos");setShowForm(true)}} aria-label="Adicionar lançamento"><Plus/></button>
  </div>;
}

function PageTitle({title,subtitle}) { return <section className="page-title"><span className="eyebrow">MEU FINANCEIRO</span><h1>{title}</h1><p>{subtitle}</p></section>; }
function BillRow({bill,onToggle}) { return <article className={"list-row "+(bill.paid?"is-paid":"")}><button className="check-btn" onClick={()=>onToggle(bill.id)} aria-label="Marcar conta como paga"><CheckCircle2 size={21}/></button><div className="row-main"><b>{bill.description}</b><small>Vencimento: {new Date(bill.dueDate+"T12:00:00").toLocaleDateString("pt-BR")}</small></div><strong>{money(bill.amount)}</strong></article>; }
function TransactionRow({item,onDelete}) { return <article className="list-row"><div className={"metric-icon "+(item.type==="receita"?"income":"expense")}>{item.type==="receita"?<TrendingUp size={17}/>:<TrendingDown size={17}/>}</div><div className="row-main"><b>{item.description}</b><small>{item.category} • {new Date(item.date+"T12:00:00").toLocaleDateString("pt-BR")}</small></div><strong className={item.type==="receita"?"positive":"negative"}>{item.type==="receita"?"+":"−"} {money(item.amount)}</strong><button className="delete-btn" onClick={()=>onDelete(item.id)} aria-label="Excluir lançamento"><Trash2 size={16}/></button></article>; }
function NavItem({icon,label,active,onClick}) { return <button className={"nav-item "+(active?"active":"")} onClick={onClick}>{icon}<span>{label}</span></button>; }

createRoot(document.getElementById("root")).render(<App/>);