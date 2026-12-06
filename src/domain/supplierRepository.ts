import { db } from '../db/database';
import { allocatePerson, normalizePersonName, type AllocationPayment, type AllocationTransaction, type PaymentIntent } from './allocation';
type Goods={id:number;tanggal:string;pengirim:string;nama:string;qty:number;modal:number;pieces_json:string};
type Pay={id:number;tanggal:string;supplier:string;jumlah:number;metode:string;ket:string;niat:PaymentIntent;target_ids_json:string;potongan:number};
const arr=(s:string)=>{try{const x=JSON.parse(s||'[]');return Array.isArray(x)?x:[];}catch{return [];}};
export const listSupplierRecords=()=>db.getAllSync<any>('SELECT * FROM pengirim ORDER BY tanggal DESC,id DESC');
export const listSupplierGoods=()=>db.getAllSync<Goods>('SELECT * FROM barang ORDER BY tanggal DESC,id DESC');
export function addSupplier(x:{date:string;name:string;type:string;fee:number}){if(!x.date||!x.name.trim())throw Error('Tanggal dan nama pengirim wajib diisi.');db.runSync('INSERT INTO pengirim(tanggal,nama,jenis,ongkos) VALUES(?,?,?,?)',[x.date,x.name.trim(),x.type,x.fee||0]);}
export function addSupplierGoods(x:{date:string;supplier:string;name:string;qty:number;cost:number;boxes:number}){if(!x.name.trim()||x.qty<=0||x.cost<0)throw Error('Nama barang dan qty wajib diisi. Modal tidak boleh negatif.');db.runSync('INSERT INTO barang(tanggal,pengirim,nama,dus,qty,modal,pieces_json) VALUES(?,?,?,?,?,?,?)',[x.date,x.supplier,x.name.trim(),x.boxes||0,x.qty,x.cost,'[]']);}
export function updateSupplierGoods(id:number,x:{name:string;qty:number;cost:number;boxes:number}){if(!x.name.trim()||x.qty<=0||x.cost<0)throw Error('Nama barang dan qty wajib diisi.');db.runSync('UPDATE barang SET nama=?,qty=?,modal=?,dus=?,pieces_json=? WHERE id=?',[x.name.trim(),x.qty,x.cost,x.boxes||0,'[]',id]);}
export const deleteSupplierGoods=(id:number)=>db.runSync('DELETE FROM barang WHERE id=?',[id]);
export function updateSupplier(id:number,oldName:string,date:string,x:{name:string;type:string;fee:number}){if(!x.name.trim())throw Error('Nama pengirim wajib diisi.');db.withTransactionSync(()=>{db.runSync('UPDATE pengirim SET nama=?,jenis=?,ongkos=? WHERE id=?',[x.name.trim(),x.type,x.fee||0,id]);if(oldName.trim().toLowerCase()!==x.name.trim().toLowerCase()){db.runSync('UPDATE barang SET pengirim=? WHERE LOWER(TRIM(pengirim))=? AND tanggal=?',[x.name.trim(),oldName.trim().toLowerCase(),date]);db.runSync('UPDATE pembayaran_pengirim SET supplier=? WHERE LOWER(TRIM(supplier))=?',[x.name.trim(),oldName.trim().toLowerCase()]);}});}
export function deleteSupplierRecord(id:number,name:string,date:string){db.withTransactionSync(()=>{db.runSync('DELETE FROM pengirim WHERE id=?',[id]);db.runSync('DELETE FROM barang WHERE LOWER(TRIM(pengirim))=? AND tanggal=?',[name.trim().toLowerCase(),date]);db.runSync('DELETE FROM transaksi WHERE LOWER(TRIM(COALESCE(pengirim,\u0027\u0027)))=? AND tanggal=?',[name.trim().toLowerCase(),date]);});}
export function supplierAllocation(name:string,excludePaymentId?:number){
 const key=normalizePersonName(name);
 const goods=db.getAllSync<Goods>('SELECT * FROM barang WHERE LOWER(TRIM(pengirim))=? ORDER BY tanggal,id',[key]);
 const map=new Map<string,{id:string;hari:string;total:number;barang:string}>();
 goods.forEach(g=>{const ps=arr(g.pieces_json);const total=ps.length?ps.reduce((s:number,p:any)=>s+(Number(p.qty)||0)*(Number(p.modal)||0),0):(Number(g.qty)||0)*(Number(g.modal)||0);const u=map.get(g.tanggal)||{id:g.tanggal,hari:g.tanggal,total:0,barang:''};u.total+=total;u.barang+=(u.barang?', ':'')+g.nama;map.set(g.tanggal,u);});
 const transactions:AllocationTransaction[]=[...map.values()].filter(x=>x.total>0).map(x=>({...x,side:'P' as const}));
 const payRows=excludePaymentId?db.getAllSync<Pay>('SELECT * FROM pembayaran_pengirim WHERE LOWER(TRIM(supplier))=? AND id<>? ORDER BY tanggal,id',[key,excludePaymentId]):db.getAllSync<Pay>('SELECT * FROM pembayaran_pengirim WHERE LOWER(TRIM(supplier))=? ORDER BY tanggal,id',[key]);
 const payments:AllocationPayment[]=payRows.map(p=>({id:p.id,nama:p.supplier,kind:'P' as const,tgl:p.tanggal,jumlah:Number(p.jumlah)||0,metode:p.metode||'Cash',niat:p.niat||'TU',jenis:p.niat||'TU',potongan:!!p.potongan,targetIds:arr(p.target_ids_json),selectedScope:p.niat==='Lunas'}));
 return {...allocatePerson(transactions,payments),goods,payRows};
}
export function saveSupplierPayment(x:{supplier:string;date:string;amount:number;method:'Cash'|'Tf';intent:PaymentIntent;targetDates:string[];discount:boolean;editId?:number}){
 const name=x.supplier.trim(),amount=Math.round(Number(x.amount)||0);if(!name||!x.date)throw Error('Pengirim dan tanggal pembayaran wajib diisi.');
 const oldPayment=x.editId?db.getFirstSync<Pay>('SELECT * FROM pembayaran_pengirim WHERE id=?',[x.editId]):null;const before=supplierAllocation(name,x.editId),selected=before.transactions.filter(t=>!t.lunas&&(x.intent==='Lunas'?x.targetDates.includes(String(t.id)):true));
 if(!selected.length)throw Error('Belum ada tagihan barang untuk pengirim ini.');
 const need=selected.reduce((s,t)=>s+Math.max(0,t.total-t.alloc),0),tu=before.payments.reduce((s,p)=>s+(Number(p.sisaTU)||0),0);
 if(x.intent==='TU'){const open=before.transactions.filter(t=>!t.lunas).reduce((s,t)=>s+Math.max(0,t.total-t.alloc),0);if(amount<=0)throw Error('Pembayaran TU harus lebih dari nol.');if(amount>open)throw Error('Pembayaran TU melebihi sisa tagihan pengirim.');}
 else{const gap=need-tu-amount;if(gap>0&&(gap>=50000||!x.discount))throw Error(gap>=50000?'Nominal belum cukup untuk Lunas.':'Centang potongan untuk selisih di bawah Rp50.000.');if(gap<0)throw Error('Nominal melebihi sisa tagihan dan saldo TU.');}
 const values=[x.date,name,amount,x.method,x.method==='Tf'?'TF':'Cash',x.intent,JSON.stringify(x.intent==='Lunas'?x.targetDates:[]),x.intent==='Lunas'&&x.discount?1:0];if(x.editId)db.runSync('UPDATE pembayaran_pengirim SET tanggal=?,supplier=?,jumlah=?,metode=?,ket=?,niat=?,target_ids_json=?,potongan=? WHERE id=?',[...values,x.editId]);else db.runSync('INSERT INTO pembayaran_pengirim(tanggal,supplier,jumlah,metode,ket,niat,target_ids_json,potongan) VALUES(?,?,?,?,?,?,?,?)',values);
 const after=supplierAllocation(name);
 if(x.intent==='Lunas'&&after.transactions.filter(t=>x.targetDates.includes(String(t.id))).some(t=>!t.lunas)){if(oldPayment)db.runSync('UPDATE pembayaran_pengirim SET tanggal=?,supplier=?,jumlah=?,metode=?,ket=?,niat=?,target_ids_json=?,potongan=? WHERE id=?',[oldPayment.tanggal,oldPayment.supplier,oldPayment.jumlah,oldPayment.metode,oldPayment.ket,oldPayment.niat,oldPayment.target_ids_json,oldPayment.potongan,x.editId??0]);else db.runSync('DELETE FROM pembayaran_pengirim WHERE id=(SELECT MAX(id) FROM pembayaran_pengirim)');throw Error('Pelunasan belum menutup semua tanggal yang dipilih. Pembayaran dibatalkan.');}
 return after;
}
export function deleteSupplierPayment(id:number,name:string){db.runSync('DELETE FROM pembayaran_pengirim WHERE id=?',[id]);return supplierAllocation(name);}
