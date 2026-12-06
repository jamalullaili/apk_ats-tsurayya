import { db } from '../db/database';
import { recalculatePerson } from './paymentRepository';

type Sale={id:number;tanggal:string;pengecer:string|null;jenis:string|null;total:number;};
type Goods={tanggal:string;qty:number;modal:number;pieces_json:string;};
type Supplier={tanggal:string;jenis:string;ongkos:number;};
type Meal={tanggal:string;jumlah:number;};
export type ProfitDay={date:string;sales:number;modal:number;cost:number;paid:number;unpaid:number;profit:number;};
export function getProfitReport(){
 const sales=db.getAllSync<Sale>(`SELECT id,tanggal,pengecer,jenis,total FROM transaksi WHERE COALESCE(jenis,'') NOT LIKE 'Lapak%' ORDER BY tanggal,id`);
 const goods=db.getAllSync<Goods>('SELECT tanggal,qty,modal,pieces_json FROM barang');
 const suppliers=db.getAllSync<Supplier>('SELECT tanggal,jenis,ongkos FROM pengirim');
 const meals=db.getAllSync<Meal>('SELECT tanggal,jumlah FROM uang_makan');
 const paidById=new Map<string,{paid:number;remaining:number;closed:boolean}>();
 const names=[...new Set(sales.map(s=>(s.pengecer||'').trim()).filter(Boolean))];
 names.forEach(name=>{const result=recalculatePerson(name);result.transactions.filter(t=>t.side==='P').forEach(t=>paidById.set(String(t.id).replace(/^P/,''),{paid:Number(t.bayar)||0,remaining:Math.max(0,t.total-(Number(t.bayar)||0)-t.potongan),closed:t.lunas}));});
 const dates=[...new Set([...sales.map(x=>x.tanggal),...goods.map(x=>x.tanggal),...suppliers.map(x=>x.tanggal),...meals.map(x=>x.tanggal)].filter(Boolean))].sort();
 const rows:ProfitDay[]=dates.map(date=>{
  const daySales=sales.filter(x=>x.tanggal===date);
  const jual=daySales.reduce((s,x)=>s+(Number(x.total)||0),0);
  const paid=daySales.reduce((s,x)=>s+(paidById.get(String(x.id))?.paid||0),0);
  const kurang=daySales.reduce((s,x)=>s+(paidById.get(String(x.id))?.remaining??(Number(x.total)||0)),0);
  const allClosed=daySales.length>0&&daySales.every(x=>paidById.get(String(x.id))?.closed===true);
  const modal=goods.filter(x=>x.tanggal===date).reduce((s,x)=>{let pieces:any[]=[];try{pieces=JSON.parse(x.pieces_json||'[]')}catch{};return s+(pieces.length?pieces.reduce((a,p)=>a+(Number(p.qty)||0)*(Number(p.modal)||0),0):(Number(x.qty)||0)*(Number(x.modal)||0));},0);
  const cost=suppliers.filter(x=>x.tanggal===date&&x.jenis!=='Centengan').reduce((s,x)=>s+(Number(x.ongkos)||0),0);
  const meal=meals.filter(x=>x.tanggal===date).reduce((s,x)=>s+(Number(x.jumlah)||0),0);
  return {date,sales:jual,modal,cost,paid,unpaid:kurang,profit:(allClosed?paid:jual)-modal-cost-meal};
 });
 const monthMap=new Map<string,ProfitDay[]>();
 rows.forEach(r=>{const key=r.date.slice(0,7);monthMap.set(key,[...(monthMap.get(key)||[]),r]);});
 const months=[...monthMap.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([month,items])=>({month,days:items.length,profit:items.reduce((s,x)=>s+x.profit,0)}));
 return {rows,months};
}
