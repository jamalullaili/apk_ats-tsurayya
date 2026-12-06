import { db } from '../db/database';
import { recalculatePerson } from './paymentRepository';

type Sale={id:number;tanggal:string;pengecer:string|null;jenis:string|null;total:number;};
type Goods={tanggal:string;qty:number;modal:number;pieces_json:string;};
type Supplier={tanggal:string;jenis:string;ongkos:number;};
type MealPayment={id:string;anak_id:string;tanggal:string;jumlah:number;};
type Attendance={hari:string;anak_id:string;};
export type ProfitDay={date:string;sales:number;modal:number;cost:number;paid:number;unpaid:number;profit:number;};

function mealByDate():Map<string,number>{
 const payments=db.getAllSync<MealPayment>('SELECT * FROM bayar_makan ORDER BY anak_id,tanggal,id');
 const days=db.getAllSync<{tanggal:string}>('SELECT tanggal FROM makan_days').map(x=>x.tanggal);
 const absences=db.getAllSync<Attendance>('SELECT hari,anak_id FROM absen_makan');
 const absent=new Set(absences.map(x=>x.hari+'|'+x.anak_id));
 const map=new Map<string,number>();
 const today=new Date();const todayISO=[today.getFullYear(),String(today.getMonth()+1).padStart(2,'0'),String(today.getDate()).padStart(2,'0')].join('-');
 const byWorker=new Map<string,MealPayment[]>();
 payments.forEach(p=>byWorker.set(p.anak_id,[...(byWorker.get(p.anak_id)||[]),p]));
 byWorker.forEach(list=>{
  list.sort((a,b)=>a.tanggal.localeCompare(b.tanggal));
  list.forEach((payment,index)=>{
   const prev=list.slice(0,index).filter(x=>x.tanggal<payment.tanggal).slice(-1)[0];
   const from=prev?.tanggal||'';
   const period=days.filter(d=>d>from&&d<=payment.tanggal&&d<=todayISO).sort();
   const attended=period.filter(d=>!absent.has(d+'|'+payment.anak_id));
   if(!attended.length)return;
   const perDay=Math.round((Number(payment.jumlah)||0)/attended.length);
   attended.forEach(d=>map.set(d,(map.get(d)||0)+perDay));
  });
 });
 return map;
}

export function getProfitReport(){
 const sales=db.getAllSync<Sale>(`SELECT id,tanggal,pengecer,jenis,total FROM transaksi WHERE COALESCE(jenis,'') NOT LIKE 'Lapak%' ORDER BY tanggal,id`);
 const goods=db.getAllSync<Goods>('SELECT tanggal,qty,modal,pieces_json FROM barang');
 const suppliers=db.getAllSync<Supplier>('SELECT tanggal,jenis,ongkos FROM pengirim');
 const paidById=new Map<string,{paid:number;remaining:number;closed:boolean}>();
 const names=[...new Set(sales.map(s=>(s.pengecer||'').trim()).filter(Boolean))];
 names.forEach(name=>{const result=recalculatePerson(name);result.transactions.filter(t=>t.side==='P').forEach(t=>paidById.set(String(t.id).replace(/^P/,''),{paid:Number(t.bayar)||0,remaining:Math.max(0,t.total-(Number(t.bayar)||0)-t.potongan),closed:t.lunas}));});
 const mealMap=mealByDate();
 const dates=[...new Set([...sales.map(x=>x.tanggal),...goods.map(x=>x.tanggal),...suppliers.map(x=>x.tanggal),...mealMap.keys()].filter(Boolean))].sort();
 const rows:ProfitDay[]=dates.map(date=>{
  const daySales=sales.filter(x=>x.tanggal===date);
  const jual=daySales.reduce((s,x)=>s+(Number(x.total)||0),0);
  const paid=daySales.reduce((s,x)=>s+(paidById.get(String(x.id))?.paid||0),0);
  const kurang=daySales.reduce((s,x)=>s+(paidById.get(String(x.id))?.remaining??(Number(x.total)||0)),0);
  const allClosed=daySales.length>0&&daySales.every(x=>paidById.get(String(x.id))?.closed===true);
  const modal=goods.filter(x=>x.tanggal===date).reduce((s,x)=>{let pieces:any[]=[];try{pieces=JSON.parse(x.pieces_json||'[]')}catch{};return s+(pieces.length?pieces.reduce((a,p)=>a+(Number(p.qty)||0)*(Number(p.modal)||0),0):(Number(x.qty)||0)*(Number(x.modal)||0));},0);
  const cost=suppliers.filter(x=>x.tanggal===date&&x.jenis!=='Centengan').reduce((s,x)=>s+(Number(x.ongkos)||0),0);
  const meal=mealMap.get(date)||0;
  return {date,sales:jual,modal,cost,paid,unpaid:kurang,profit:(allClosed?paid:jual)-modal-cost-meal};
 });
 const monthMap=new Map<string,ProfitDay[]>();
 rows.forEach(r=>{const key=r.date.slice(0,7);monthMap.set(key,[...(monthMap.get(key)||[]),r]);});
 const months=[...monthMap.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([month,items])=>({month,days:items.length,profit:items.reduce((s,x)=>s+x.profit,0)}));
 return {rows,months};
}
