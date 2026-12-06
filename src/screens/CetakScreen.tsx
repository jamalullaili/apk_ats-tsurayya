import React,{useCallback,useMemo,useState} from 'react';
import {Alert,ScrollView,Text,TouchableOpacity,View,StyleSheet} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import {db,money,todayISO} from '../db/database';
import {recalculatePerson} from '../domain/paymentRepository';
import {Page,Card,Field,Action} from '../components/UI';
import {colors} from '../theme';

type DirectRow={description:string;qty:string;price:string};
type BillRow={key:string;date:string;description:string;qty:string;price:number;total:number;discount?:number};
type FooterRow={label:string;value:string;red?:boolean;small?:boolean;bold?:boolean};
type PersonOption={nama:string};
type PRow={id:number;tanggal:string;barang:string;qty:number;harga:number;total:number};
type DRow={id:number;tanggal:string;items_json:string;mode:string;nominal:number;total:number};
const BUSINESS={name:'ATS-TSURAYYA',tagline:'Supplier dan Distributor Hasil Bumi',block:'BLOK H NO.54',address1:'Pasar Induk Sayur Mayur Kramat Jati',address2:'Jakarta Timur',phone:'081285633799',bank:'(BCA) 6825012501 • Rud Bati Kamaruddin',contacts:['081217931081','089525786091','087810254999']};
const dateText=(value:string)=>{if(!value)return '';const p=value.split('-');return p.length===3?[p[2],p[1],p[0]].join('/'):value;};
const numberText=(value:number)=>Number(value||0).toLocaleString('id-ID',{maximumFractionDigits:3});
const rp=(value:number)=>'Rp '+Math.round(value||0).toLocaleString('id-ID');
const parseItems=(raw:string):Array<{nama?:string;berat?:number;harga?:number}>=>{try{const v=JSON.parse(raw||'[]');return Array.isArray(v)?v:[];}catch{return [];}};
const esc=(value:unknown)=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]||c));

export function CetakScreen(){
 const [refresh,setRefresh]=useState(0),[name,setName]=useState(''),[showSuggestions,setShowSuggestions]=useState(false);
 const [directOpen,setDirectOpen]=useState(false),[directMode,setDirectMode]=useState(false),[directName,setDirectName]=useState(''),[directDate,setDirectDate]=useState(todayISO());
 const [directRows,setDirectRows]=useState<DirectRow[]>([{description:'',qty:'',price:''}]),[busy,setBusy]=useState(false),[excluded,setExcluded]=useState<string[]>([]);
 useFocusEffect(useCallback(()=>{setRefresh(v=>v+1);},[]));
 const people=db.getAllSync<PersonOption>(`SELECT DISTINCT nama FROM (
   SELECT TRIM(pengecer) nama FROM transaksi WHERE pengecer IS NOT NULL AND TRIM(pengecer)<>''
     AND COALESCE(jenis,'') NOT LIKE 'Lapak%'
   UNION SELECT TRIM(nama) nama FROM diluar WHERE nama IS NOT NULL AND TRIM(nama)<>''
 ) ORDER BY nama COLLATE NOCASE`);
 const suggestions=people.filter(p=>p.nama.toLowerCase().includes(name.trim().toLowerCase())).slice(0,8);
 const data=useMemo(()=>{
   if(!name.trim())return null;
   const allocation=recalculatePerson(name.trim());
   const pRows=db.getAllSync<PRow>("SELECT id,tanggal,barang,qty,harga,total FROM transaksi WHERE LOWER(TRIM(COALESCE(pengecer,'')))=? AND COALESCE(jenis,'') NOT LIKE 'Lapak%' ORDER BY tanggal,id",[name.trim().toLowerCase()]);
   const dRows=db.getAllSync<DRow>("SELECT id,tanggal,items_json,mode,nominal,total FROM diluar WHERE LOWER(TRIM(nama))=? ORDER BY tanggal,id",[name.trim().toLowerCase()]);
   const pById=new Map(pRows.map(r=>[String(r.id),r])),dById=new Map(dRows.map(r=>[String(r.id),r]));
   const openItems=allocation.transactions.filter(t=>!t.lunas);
   const includedKeys=new Set(openItems.map(t=>t.side+':'+String(t.id).slice(1)));
   const includedPayments=new Set<string>();
   let changed=true;
   while(changed){
     changed=false;
     allocation.payments.forEach(p=>{
       const payKey=String(p.id);
       if(includedPayments.has(payKey))return;
       const ids=p.ids||[];
       const touches=ids.length===0||ids.some(id=>includedKeys.has((p.kind||'P')+':'+String(id).replace(/^[PD]/,'')));
       if(touches){
         includedPayments.add(payKey);changed=true;
         ids.forEach(id=>includedKeys.add((p.kind||'P')+':'+String(id).replace(/^[PD]/,'')));
       }
     });
   }
   const active=allocation.transactions.filter(t=>includedKeys.has(t.side+':'+String(t.id).slice(1))&&!(t.side==='P'&&t.lunas));
   const rows:BillRow[]=active.flatMap(t=>{
     if(t.side==='P'){
       const r=pById.get(String(t.id).slice(1));
       return [{key:'P:'+String(t.id),date:t.hari,description:r?.barang||t.barang||'-',qty:r?.qty?numberText(r.qty):'',price:Number(r?.harga)||0,total:Number(t.total)||0,discount:Number(t.potongan)||0}];
     }
     const r=dById.get(String(t.id).slice(1));
     if(!r||r.mode==='nominal')return [{key:'D:'+String(t.id),date:t.hari,description:'',qty:'',price:0,total:Number(t.total)||0,discount:Number(t.potongan)||0}];
     return parseItems(r.items_json).map((item,index)=>({key:'D:'+String(t.id)+':'+index,date:t.hari,description:item.nama||'',qty:item.berat?numberText(Number(item.berat)):'',price:Number(item.harga)||0,total:(Number(item.berat)||0)*(Number(item.harga)||0),discount:index===0?Number(t.potongan)||0:0}));
   });
   const openPIds=new Set(openItems.filter(t=>t.side==='P').map(t=>String(t.id)));
   const payOpen=allocation.payments.filter(p=>includedPayments.has(String(p.id))&&(p.kind==='D'||(p.ids||[]).some(id=>openPIds.has(String(id)))));
   const paymentGroups=new Map<string,{date:string;method:string;amount:number}>();
   payOpen.filter(p=>Number(p.jumlah)>0).forEach(p=>{
     const method=String(p.metode||'').toLowerCase()==='tf'?'TF':'TU';
     const key=method+'|'+p.tgl;
     const current=paymentGroups.get(key)||{date:p.tgl,method,amount:0};
     current.amount+=Number(p.jumlah)||0;paymentGroups.set(key,current);
   });
   const payments=[...paymentGroups.values()].sort((a,b)=>a.date.localeCompare(b.date)||a.method.localeCompare(b.method));
   return {allocation,rows,payments};
 },[name,refresh]);
 const directValid=directRows.map(r=>({...r,q:Number(String(r.qty).replace(',','.'))||0,p:Number(r.price.replace(/[^0-9]/g,''))||0})).filter(r=>r.description.trim()&&(r.q>0||r.p>0));
 const directTotal=directValid.reduce((sum,r)=>sum+r.q*r.p,0);
 const isDirect=directMode,receiptName=isDirect?directName.trim():name.trim();
 const allRows:BillRow[]=isDirect?directValid.map((r,i)=>({key:'DIRECT:'+i,date:directDate,description:r.description.trim(),qty:r.q?numberText(r.q):'',price:r.p,total:r.q*r.p})):data?.rows||[];
 const rows=allRows.filter(r=>!excluded.includes(r.key));
 const total=rows.reduce((sum,r)=>sum+r.total,0);
 const payments=isDirect?[]:data?.payments||[];
 const paid=payments.reduce((sum,p)=>sum+p.amount,0);
 const discount=rows.reduce((sum,r)=>sum+(Number(r.discount)||0),0);
 const remaining=Math.max(0,total-paid-discount);
 const footer:FooterRow[]=(()=>{const out:FooterRow[]=[];if(rows.length>1)out.push({label:'JUMLAH',value:rp(total),bold:true});payments.forEach(p=>out.push({label:p.method+'-'+dateText(p.date),value:'- '+rp(p.amount),red:true,small:true}));if(payments.length)out.push({label:'SISA',value:rp(remaining),bold:true});for(let i=rows.length+out.length;i<13;i++)out.push({label:'',value:''});return out;})();
 const fmtDateRow=(index:number)=>index>0&&rows[index-1].date===rows[index].date?'':dateText(rows[index].date);
 const html=()=>{
   const body=rows.map((r,i)=>`<tr><td>${esc(fmtDateRow(i))}</td><td class="desc">${esc(r.description)}</td><td>${esc(r.qty)}</td><td class="right">${r.price?numberText(r.price):''}</td><td class="right">${r.total?numberText(r.total):''}</td></tr>`).join('');
   const foot=footer.map(f=>`<tr class="${f.red?'red':''} ${f.bold?'bold':''}"><td></td><td></td><td></td><td class="${f.small?'small':''}">${esc(f.label)}</td><td class="right">${esc(f.value)}</td></tr>`).join('');
   return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>
   @page{size:105mm 148mm;margin:0}*{box-sizing:border-box}body{margin:0;background:#fff;color:#0b2f5b;font-family:Arial,sans-serif}
   .paper{width:105mm;min-height:148mm;padding:5mm 5mm 4mm;margin:0 auto}.head{display:flex;align-items:center;justify-content:center;gap:3mm;text-align:center}
   .mark{width:24mm;height:24mm;border:2px solid #0b2f5b;border-radius:50%;display:flex;align-items:center;justify-content:center;font:bold 15pt Georgia,serif;flex:none}
   .biz{line-height:1.08;min-width:0}.biz strong{font:900 19pt Georgia,serif;display:block}.biz p{font-size:7.5pt;font-weight:bold;margin:1px 0}
   .bank{font-size:7pt!important;white-space:nowrap}.line{border-top:3px solid #0b2f5b;margin:3mm 0}
   .to{display:flex;gap:2mm;font-size:9pt;margin-bottom:3mm}.to strong{font-weight:800}
   table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:7.4pt;color:#111}
   col:nth-child(1){width:19%}col:nth-child(2){width:17.8%}col:nth-child(3){width:15.8%}col:nth-child(4){width:19.5%}col:nth-child(5){width:27.9%}
   th{background:#4a6a92;color:white;font-weight:bold;border:1px solid #475569;padding:2mm 1mm;text-align:center}
   td{border:1px solid #94a3b8;padding:1.5mm 1mm;text-align:center;white-space:nowrap;overflow:hidden}
   td.desc{text-align:left;white-space:normal;overflow-wrap:anywhere}td.right{text-align:right}
   tr.red td{color:#be123c}tr.bold td{font-weight:bold}td.small{font-size:6.5pt;font-weight:normal}
   .foot{display:flex;justify-content:space-between;align-items:flex-end;margin-top:3mm;color:#0b2f5b}
   .contacts{font-size:7.5pt;font-weight:bold;line-height:1.25}.sign{text-align:center;font-size:9pt;font-weight:bold;padding-right:6mm}
   </style></head><body><div class="paper"><div class="head"><div class="mark">ATS</div><div class="biz"><strong>${esc(BUSINESS.name)}</strong><p>${esc(BUSINESS.tagline)}</p><p>${esc(BUSINESS.block)}</p><p>${esc(BUSINESS.address1)}</p><p>${esc(BUSINESS.address2)} | Tlp. ${esc(BUSINESS.phone)}</p><p class="bank">${esc(BUSINESS.bank)}</p></div></div>
   <div class="line"></div><div class="to"><span>Kepada Yth :</span><strong>${esc(receiptName)}</strong></div>
   <table><colgroup><col><col><col><col><col></colgroup><thead><tr><th>TANGGAL</th><th>DESKRIPSI</th><th>QTY</th><th>HARGA</th><th>TOTAL HARGA</th></tr></thead><tbody>${body}</tbody><tfoot>${foot}</tfoot></table>
   <div class="foot"><div class="contacts">${BUSINESS.contacts.map(esc).join('<br>')}</div><div class="sign">Hormat Kami<br><br>Rudi</div></div></div></body></html>`;
 };
 const makePdf=async()=>{
   if(!receiptName){Alert.alert('Nama belum diisi','Isi nama pelanggan atau nama pembeli terlebih dahulu.');return;}
   if(!rows.length){Alert.alert('Belum ada rincian','Tidak ada transaksi yang dapat dicetak.');return;}
   setBusy(true);try{const file=await Print.printToFileAsync({html:html(),base64:false});if(await Sharing.isAvailableAsync())await Sharing.shareAsync(file.uri,{mimeType:'application/pdf',dialogTitle:'Bagikan Bon ATS TSURAYYA'});else Alert.alert('PDF dibuat',file.uri);}
   catch(e){Alert.alert('Gagal membuat PDF',e instanceof Error?e.message:'Terjadi kesalahan saat membuat bon.');}finally{setBusy(false);}
 };
 const updateDirect=(index:number,key:keyof DirectRow,value:string)=>setDirectRows(old=>old.map((r,i)=>i===index?{...r,[key]:value}:r));
 return <Page title="Cetak Bon" subtitle="Pratinjau dan bagikan bon tagihan">
 <ScrollView contentContainerStyle={{gap:12,paddingBottom:32}}>
  <Card>
   <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}><Text style={s.heading}>Cetak Bon</Text><TouchableOpacity onPress={()=>{if(directOpen||directMode){setDirectOpen(false);setDirectMode(false);}else{setDirectOpen(true);setName('');}}}><Text style={s.link}>{directOpen?'Tutup':'＋ Buat Bon'}</Text></TouchableOpacity></View>
   {!directOpen&&!directMode?<><Field label="Kepada Yth" value={name} onChangeText={v=>{setName(v);setExcluded([]);setShowSuggestions(true);}} onFocus={()=>setShowSuggestions(true)} placeholder="Ketik nama pembeli"/>
    {showSuggestions&&name.trim().length>0&&suggestions.length>0&&<View style={s.suggestions}>{suggestions.map(p=><TouchableOpacity key={p.nama} onPress={()=>{setName(p.nama);setExcluded([]);setShowSuggestions(false);}} style={s.suggestion}><Text style={{color:colors.text,fontWeight:'600'}}>{p.nama}</Text></TouchableOpacity>)}</View>}
    <Text style={s.hint}>Tagihan belum lunas muncul otomatis. Untuk pembelian langsung, gunakan tombol Buat Bon.</Text>
    {data&&data.allocation.transactions.length>0&&data.rows.length===0&&<Text style={s.success}>Semua transaksi sudah lunas.</Text>}
    {!!data?.rows.length&&<View style={s.transactionList}><View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center'}}><Text style={s.hint}>Transaksi yang dicetak</Text><TouchableOpacity onPress={()=>setExcluded([])}><Text style={s.link}>Reset</Text></TouchableOpacity></View>{data.rows.map(r=><TouchableOpacity key={r.key} onPress={()=>setExcluded(old=>old.includes(r.key)?old.filter(k=>k!==r.key):[...old,r.key])} style={[s.transactionChip,excluded.includes(r.key)&&s.transactionExcluded]}><Text numberOfLines={1} style={[s.transactionText,excluded.includes(r.key)&&{textDecorationLine:'line-through',color:'#94A3B8'}]}>{dateText(r.date)} · {r.description||'Pembelian'} · {rp(r.total)}</Text><Text style={{fontWeight:'900',color:excluded.includes(r.key)?colors.green:colors.red}}>{excluded.includes(r.key)?'+':'×'}</Text></TouchableOpacity>)}</View>}
   </>:directOpen?<View style={s.directPanel}>
    <Text style={s.subheading}>Buat Bon Pembelian Langsung</Text><Field label="Nama Pembeli" value={directName} onChangeText={setDirectName} placeholder="Nama pembeli"/>
    <Field label="Tanggal" value={directDate} onChangeText={setDirectDate} placeholder="YYYY-MM-DD"/>
    {directRows.map((r,i)=><View key={i} style={s.directRow}>
      <View style={{flex:1.3}}><Field label={i===0?'Nama Barang':''} value={r.description} onChangeText={v=>updateDirect(i,'description',v)} placeholder="Nama barang"/></View>
      <View style={{flex:.65}}><Field label={i===0?'Qty':''} value={r.qty} onChangeText={v=>updateDirect(i,'qty',v)} keyboardType="decimal-pad" placeholder="Qty"/></View>
      <View style={{flex:1}}><Field label={i===0?'Harga':''} value={r.price} onChangeText={v=>updateDirect(i,'price',v)} keyboardType="numeric" placeholder="Harga"/></View>
      {directRows.length>1&&<TouchableOpacity onPress={()=>setDirectRows(old=>old.filter((_,j)=>j!==i))}><Text style={s.remove}>×</Text></TouchableOpacity>}
    </View>)}
    <View style={{flexDirection:'row',gap:8}}><Action title="+ Tambah Barang" secondary onPress={()=>setDirectRows(old=>[...old,{description:'',qty:'',price:''}])}/><Action title="Buat Bon" onPress={()=>{if(!directName.trim()||!directValid.length){Alert.alert('Data belum lengkap','Isi nama pembeli dan minimal satu barang.');return;}setDirectMode(true);setDirectOpen(false);}}/></View>
    <Text style={s.hint}>Bukti ini hanya untuk dicetak/dikirim. Tidak membuat tagihan atau mengubah status pembayaran.</Text>
   </View>:null}
  </Card>
  {((name.trim()&&!directOpen&&!directMode)||directMode)&&<Card style={{padding:0,overflow:'hidden'}}>
   <View style={s.paper}>
    <View style={s.header}><View style={s.logo}><Text style={s.logoText}>ATS</Text></View><View style={s.business}><Text style={s.bizName}>{BUSINESS.name}</Text><Text style={s.bizLine}>{BUSINESS.tagline}</Text><Text style={s.bizLine}>{BUSINESS.block}</Text><Text style={s.bizLine}>{BUSINESS.address1}</Text><Text style={s.bizLine}>{BUSINESS.address2} | Tlp. {BUSINESS.phone}</Text><Text style={s.bizBank}>{BUSINESS.bank}</Text></View></View>
    <View style={s.rule}/><View style={s.toLine}><Text style={s.toLabel}>Kepada Yth :</Text><Text style={s.toName}>{receiptName}</Text></View>
    <View style={s.tableHeader}><Text style={[s.th,{flex:1.1}]}>TANGGAL</Text><Text style={[s.th,{flex:1.05}]}>DESKRIPSI</Text><Text style={[s.th,{flex:.85}]}>QTY</Text><Text style={[s.th,{flex:1.05}]}>HARGA</Text><Text style={[s.th,{flex:1.5}]}>TOTAL HARGA</Text></View>
    {rows.map((r,i)=><View key={i} style={s.tableRow}><Text style={[s.td,{flex:1.1}]}>{fmtDateRow(i)}</Text><Text style={[s.td,{flex:1.05,textAlign:'left'}]}>{r.description}</Text><Text style={[s.td,{flex:.85}]}>{r.qty}</Text><Text style={[s.td,{flex:1.05,textAlign:'right'}]}>{r.price?numberText(r.price):''}</Text><Text style={[s.td,{flex:1.5,textAlign:'right'}]}>{r.total?numberText(r.total):''}</Text></View>)}
    {footer.map((f,i)=><View key={i} style={[s.tableRow,f.red&&{backgroundColor:'#FFF1F2'}]}><Text style={[s.td,{flex:1.1}]}/><Text style={[s.td,{flex:1.05}]}/><Text style={[s.td,{flex:.85}]}/><Text style={[s.td,{flex:1.05,textAlign:'right'},f.small&&{fontSize:8},f.red&&{color:'#BE123C'},f.bold&&{fontWeight:'900'}]}>{f.label}</Text><Text style={[s.td,{flex:1.5,textAlign:'right'},f.red&&{color:'#BE123C'},f.bold&&{fontWeight:'900'}]}>{f.value}</Text></View>)}
    <View style={s.bottom}><View style={s.contacts}>{BUSINESS.contacts.map((n,i)=><Text key={i} style={s.contact}>{n}</Text>)}</View><Text style={s.signature}>Hormat Kami{"\n\n"}Rudi</Text></View>
   </View>
  </Card>}
  {((name.trim()&&!directOpen&&!directMode)||directMode)&&<Action title={busy?'Menyiapkan PDF...':'Cetak / Bagikan PDF'} onPress={makePdf}/>}
 </ScrollView></Page>;
}
const s=StyleSheet.create({
 heading:{fontSize:16,fontWeight:'800',color:colors.text},link:{fontSize:13,fontWeight:'800',color:colors.green},hint:{fontSize:11,color:colors.muted,lineHeight:16},
 success:{fontSize:12,fontWeight:'800',color:colors.green,backgroundColor:'#ECFDF5',padding:10,borderRadius:8},transactionList:{gap:6,marginTop:10},transactionChip:{flexDirection:'row',alignItems:'center',gap:8,padding:8,borderRadius:9,borderWidth:1,borderColor:colors.line,backgroundColor:'rgba(255,255,255,0.65)'},transactionExcluded:{borderStyle:'dashed',backgroundColor:'rgba(255,255,255,0.3)'},transactionText:{flex:1,fontSize:10,color:colors.ink,fontWeight:'700'},suggestions:{borderWidth:1,borderColor:colors.line,borderRadius:9,overflow:'hidden'},
 suggestion:{padding:10,borderBottomWidth:1,borderBottomColor:colors.line},subheading:{fontWeight:'800',color:'#065F46'},directPanel:{padding:10,borderRadius:12,borderWidth:1,borderColor:'#A7F3D0',backgroundColor:'#ECFDF5',gap:10},
 directRow:{flexDirection:'row',alignItems:'flex-end',gap:6},remove:{fontSize:24,color:colors.red,fontWeight:'800',paddingHorizontal:4,paddingBottom:8},
 paper:{backgroundColor:'#FFFFFF',padding:12,gap:0},header:{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8},logo:{width:68,height:68,borderWidth:2,borderColor:'#0B2F5B',borderRadius:40,alignItems:'center',justifyContent:'center'},logoText:{fontSize:23,fontWeight:'900',fontFamily:'Georgia',color:'#0B2F5B'},
 business:{alignItems:'center',flex:1},bizName:{fontSize:20,fontWeight:'900',fontFamily:'Georgia',color:'#0B2F5B'},bizLine:{fontSize:8,fontWeight:'800',color:'#0B2F5B',textAlign:'center'},bizBank:{fontSize:7,fontWeight:'900',color:'#0B2F5B',textAlign:'center'},
 rule:{height:3,backgroundColor:'#0B2F5B',marginVertical:10},toLine:{flexDirection:'row',gap:7,marginBottom:8},toLabel:{fontSize:11,color:'#0B2F5B'},toName:{fontSize:11,fontWeight:'900',color:'#0B2F5B'},
 tableHeader:{flexDirection:'row',backgroundColor:'#4A6A92'},th:{fontSize:8,fontWeight:'900',color:'#FFFFFF',textAlign:'center',paddingVertical:7,paddingHorizontal:2,borderWidth:1,borderColor:'#475569'},
 tableRow:{flexDirection:'row',minHeight:23},td:{fontSize:8,color:'#111827',paddingVertical:5,paddingHorizontal:2,textAlign:'center',borderWidth:StyleSheet.hairlineWidth,borderColor:'#94A3B8'},
 bottom:{flexDirection:'row',justifyContent:'space-between',alignItems:'flex-end',marginTop:14},contacts:{paddingLeft:8},contact:{fontSize:9,fontWeight:'800',color:'#0B2F5B',lineHeight:13},signature:{fontSize:11,fontWeight:'800',color:'#0B2F5B',textAlign:'center',paddingHorizontal:14}
});
