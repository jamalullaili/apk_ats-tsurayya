import React,{useCallback,useMemo,useState} from 'react';
import {Alert,ScrollView,Text,TouchableOpacity,View,StyleSheet} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import {db,money,todayISO} from '../db/database';
import {recalculatePerson} from '../domain/paymentRepository';
import {Page,Card,Field,Action} from '../components/UI';
import {colors} from '../theme';

type ReceiptRow={date:string;description:string;qty:string;price:number;total:number};
type PersonOption={nama:string};
const fmtDate=(value:string)=>{if(!value)return '-';const p=value.split('-');return p.length===3?[p[2],p[1],p[0]].join('/'):value;};
const esc=(value:unknown)=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]||c));
const rp=(value:number)=>'Rp '+Math.round(value||0).toLocaleString('id-ID');

export function CetakScreen(){
 const [refresh,setRefresh]=useState(0),[name,setName]=useState(''),[showSuggestions,setShowSuggestions]=useState(false);
 const [directOpen,setDirectOpen]=useState(false),[directName,setDirectName]=useState(''),[directDate,setDirectDate]=useState(todayISO());
 const [directRows,setDirectRows]=useState([{description:'',qty:'',price:''}]);
 const [busy,setBusy]=useState(false);
 useFocusEffect(useCallback(()=>{setRefresh(v=>v+1);},[]));
 const people=db.getAllSync<PersonOption>(`SELECT DISTINCT nama FROM (
   SELECT TRIM(pengecer) nama FROM transaksi WHERE pengecer IS NOT NULL AND TRIM(pengecer)<>''
     AND COALESCE(jenis,'') NOT LIKE 'Lapak%'
   UNION SELECT TRIM(nama) nama FROM diluar WHERE nama IS NOT NULL AND TRIM(nama)<>''
 ) ORDER BY nama COLLATE NOCASE`);
 const suggestions=people.filter(p=>p.nama.toLowerCase().includes(name.trim().toLowerCase())).slice(0,8);
 const result=useMemo(()=>name.trim()?recalculatePerson(name.trim()):null,[name,refresh]);
 const openRows:ReceiptRow[]=result?.transactions.filter(t=>!t.lunas).map(t=>({
   date:t.hari,description:t.barang|| (t.side==='D'?'Diluar':'-'),qty:'',price:0,total:Number(t.total)||0
 }))||[];
 const total=openRows.reduce((s,r)=>s+r.total,0);
 const paid=result?.transactions.filter(t=>!t.lunas).reduce((s,t)=>s+Number(t.alloc||0),0)||0;
 const discount=result?.transactions.filter(t=>!t.lunas).reduce((s,t)=>s+Number(t.potongan||0),0)||0;
 const remaining=Math.max(0,total-paid-discount);
 const openIds=new Set((result?.transactions||[]).filter(t=>!t.lunas).map(t=>String(t.id)));
 const historyRows=(result?.payments||[]).filter(p=>Number(p.jumlah)>0&&(
   (p.ids||[]).some(id=>openIds.has(String(id)))||((p.ids||[]).length===0&&p.niat==='TU')
 )).map(p=>({date:p.tgl,amount:Number(p.jumlah),method:p.metode==='Tf'?'TF':'CASH'}));
 const directValid=directRows.map(r=>({...r,q:Number(String(r.qty).replace(',','.'))||0,p:Number(r.price.replace(/[^0-9]/g,''))||0})).filter(r=>r.description.trim()&&r.q>0&&r.p>0);
 const directTotal=directValid.reduce((s,r)=>s+r.q*r.p,0);
 const isDirect=directOpen;
 const receiptName=isDirect?directName.trim():name.trim();
 const receiptDate=isDirect?directDate:'';
 const rows=isDirect?directValid.map(r=>({date:receiptDate,description:r.description,qty:String(r.q),price:r.p,total:r.q*r.p})):openRows;
 const receiptTotal=isDirect?directTotal:total;
 const html=()=>{
   const bodyRows=rows.map((r,i)=>`<tr><td>${i+1}</td><td>${esc(isDirect?fmtDate(r.date):fmtDate(r.date))}</td><td>${esc(r.description)}</td><td class="num">${esc(r.qty||'-')}</td><td class="num">${r.price?rp(r.price):'-'}</td><td class="num">${rp(r.total)}</td></tr>`).join('');
   const paymentRows=!isDirect?historyRows.map(p=>`<tr><td colspan="4">${esc(p.method)} · ${esc(fmtDate(p.date))}</td><td colspan="2" class="num">- ${rp(p.amount)}</td></tr>`).join(''):'';
   const summary=!isDirect?`<tr><td colspan="4">TOTAL TAGIHAN</td><td colspan="2" class="num">${rp(total)}</td></tr>
     <tr><td colspan="4">TOTAL PEMBAYARAN</td><td colspan="2" class="num">- ${rp(paid)}</td></tr>
     ${discount>0?`<tr><td colspan="4">POTONGAN</td><td colspan="2" class="num">- ${rp(discount)}</td></tr>`:''}
     <tr class="grand"><td colspan="4">SISA TAGIHAN</td><td colspan="2" class="num">${rp(remaining)}</td></tr>`:
     `<tr class="grand"><td colspan="4">TOTAL</td><td colspan="2" class="num">${rp(directTotal)}</td></tr>`;
   return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>
   @page{size:A5;margin:12mm}*{box-sizing:border-box}body{font-family:Arial,sans-serif;color:#172033;margin:0;font-size:10px}
   .brand{font-size:19px;font-weight:900;letter-spacing:1px}.sub{font-size:9px;color:#64748b;margin-top:3px}
   .line{border-top:2px solid #172033;margin:12px 0}.to{font-size:12px;font-weight:700;margin:8px 0 12px}
   table{width:100%;border-collapse:collapse}th{background:#f1f5f9;text-align:left;font-size:9px}
   th,td{padding:7px 5px;border-bottom:1px solid #dbe1e8;vertical-align:top}.num{text-align:right;white-space:nowrap}
   .grand td{font-weight:900;font-size:12px;border-top:2px solid #172033}.foot{margin-top:32px;text-align:right;color:#64748b;font-size:9px}
   </style></head><body><div class="brand">ATS TSURAYYA</div><div class="sub">CATATAN DAGANG</div><div class="line"></div>
   <div class="to">Kepada Yth: ${esc(receiptName)}</div>
   <table><thead><tr><th>No</th><th>Tanggal</th><th>Nama Barang</th><th class="num">Qty</th><th class="num">Harga</th><th class="num">Jumlah</th></tr></thead>
   <tbody>${bodyRows||'<tr><td colspan="6" style="text-align:center;padding:18px">Tidak ada rincian transaksi</td></tr>'}
   ${paymentRows}</tbody><tfoot>${summary}</tfoot></table><div class="foot">Terima kasih</div></body></html>`;
 };
 const makePdf=async()=>{
   if(!receiptName){Alert.alert('Nama belum diisi','Isi nama pelanggan atau nama pembeli terlebih dahulu.');return;}
   if(!rows.length){Alert.alert('Belum ada rincian','Tidak ada transaksi yang dapat dicetak.');return;}
   setBusy(true);
   try{const file=await Print.printToFileAsync({html:html(),base64:false});const available=await Sharing.isAvailableAsync();if(available)await Sharing.shareAsync(file.uri,{mimeType:'application/pdf',dialogTitle:'Bagikan Bon ATS TSURAYYA'});else Alert.alert('PDF dibuat',file.uri);}
   catch(e){Alert.alert('Gagal membuat PDF',e instanceof Error?e.message:'Terjadi kesalahan saat membuat bon.');}
   finally{setBusy(false);}
 };
 const addDirectRow=()=>setDirectRows(old=>[...old,{description:'',qty:'',price:''}]);
 const updateDirect=(index:number,key:'description'|'qty'|'price',value:string)=>setDirectRows(old=>old.map((r,i)=>i===index?{...r,[key]:value}:r));
 return <Page title="Cetak Bon" subtitle="Pratinjau dan bagikan bukti tagihan">
 <ScrollView contentContainerStyle={{gap:12,paddingBottom:32}}>
  <Card>
   <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}><Text style={s.heading}>Cetak bon tagihan</Text><TouchableOpacity onPress={()=>{setDirectOpen(v=>!v);setName('');}}><Text style={s.link}>{directOpen?'Tutup':'＋ Buat Bon'}</Text></TouchableOpacity></View>
   {!directOpen?<>
    <Field label="Kepada Yth" value={name} onChangeText={v=>{setName(v);setShowSuggestions(true);}} onFocus={()=>setShowSuggestions(true)} placeholder="Ketik nama pembeli"/>
    {showSuggestions&&name.trim().length>0&&suggestions.length>0&&<View style={s.suggestions}>{suggestions.map(p=><TouchableOpacity key={p.nama} onPress={()=>{setName(p.nama);setShowSuggestions(false);}} style={s.suggestion}><Text style={{color:colors.text,fontWeight:'600'}}>{p.nama}</Text></TouchableOpacity>)}</View>}
    <Text style={s.hint}>Tagihan yang belum lunas akan muncul otomatis.</Text>
    {result&&result.transactions.length>0&&openRows.length===0&&<Text style={s.success}>Semua transaksi sudah lunas.</Text>}
   </>:<>
    <Text style={s.subheading}>Buat Bon Pembelian Langsung</Text>
    <Field label="Nama pembeli" value={directName} onChangeText={setDirectName} placeholder="Nama pembeli"/>
    <Field label="Tanggal" value={directDate} onChangeText={setDirectDate} placeholder="YYYY-MM-DD"/>
    {directRows.map((r,i)=><View key={i} style={s.directRow}>
      <View style={{flex:1.35}}><Field label={i===0?'Nama barang':'Barang'} value={r.description} onChangeText={v=>updateDirect(i,'description',v)} placeholder="Nama barang"/></View>
      <View style={{flex:.7}}><Field label={i===0?'Qty':'Qty'} value={r.qty} onChangeText={v=>updateDirect(i,'qty',v)} keyboardType="decimal-pad" placeholder="Kg"/></View>
      <View style={{flex:1}}><Field label="Harga" value={r.price} onChangeText={v=>updateDirect(i,'price',v)} keyboardType="numeric" placeholder="Rp"/></View>
      {directRows.length>1&&<TouchableOpacity onPress={()=>setDirectRows(old=>old.filter((_,j)=>j!==i))}><Text style={s.remove}>×</Text></TouchableOpacity>}
    </View>)}
    <Action title="+ Tambah Barang" secondary onPress={addDirectRow}/>
    <Text style={s.hint}>Bon langsung hanya menjadi bukti cetak/kirim. Tidak menambah tagihan atau mengubah status pembayaran.</Text>
   </>}
  </Card>
  {(name.trim()&&!directOpen)||directOpen?<Card style={{padding:0,overflow:'hidden'}}>
    <View style={s.paper}>
     <Text style={s.brand}>ATS TSURAYYA</Text><Text style={s.brandSub}>CATATAN DAGANG</Text><View style={s.rule}/>
     <Text style={s.to}>Kepada Yth: {receiptName||'—'}</Text>
     <View style={s.tableHead}><Text style={[s.cell,{flex:.5}]}>No</Text><Text style={[s.cell,{flex:1.2}]}>Tanggal</Text><Text style={[s.cell,{flex:2.4}]}>Barang</Text><Text style={[s.cell,{flex:1.2,textAlign:'right'}]}>Jumlah</Text></View>
     {rows.map((r,i)=><View key={i} style={s.tableRow}><Text style={[s.cell,{flex:.5}]}>{i+1}</Text><Text style={[s.cell,{flex:1.2}]}>{fmtDate(r.date)}</Text><Text style={[s.cell,{flex:2.4}]}>{r.description}{r.qty?' · '+r.qty+' × '+money(r.price):''}</Text><Text style={[s.cell,{flex:1.2,textAlign:'right'}]}>{money(r.total)}</Text></View>)}
     {rows.length===0&&<Text style={s.empty}>Tidak ada transaksi yang belum lunas.</Text>}
     <View style={s.rule}/>
     <View style={s.totalRow}><Text style={s.totalLabel}>{isDirect?'TOTAL':'Total tagihan'}</Text><Text style={s.totalValue}>{money(receiptTotal)}</Text></View>
     {!isDirect&&<>
      <View style={s.totalRow}><Text style={s.totalLabel}>Pembayaran</Text><Text style={s.totalValue}>- {money(paid)}</Text></View>
      {discount>0&&<View style={s.totalRow}><Text style={s.totalLabel}>Potongan</Text><Text style={s.totalValue}>- {money(discount)}</Text></View>}
      <View style={[s.totalRow,{marginTop:6,paddingTop:8,borderTopWidth:1,borderColor:colors.text}]}><Text style={s.balanceLabel}>SISA</Text><Text style={s.balanceValue}>{money(remaining)}</Text></View>
     </>}
     {!isDirect&&historyRows.length>0&&<View style={{marginTop:12,gap:4}}><Text style={s.totalLabel}>RIWAYAT PEMBAYARAN</Text>{historyRows.map((p,i)=><Text key={i} style={s.paymentLine}>{fmtDate(p.date)} · {p.method} · {money(p.amount)}</Text>)}</View>}
     <Text style={s.thanks}>Terima kasih</Text>
    </View>
   </Card>:null}
  {(name.trim()&&!directOpen)||directOpen?<Action title={busy?'Menyiapkan PDF...':'Cetak / Bagikan PDF'} onPress={makePdf}/>:null}
  <Text style={s.hint}>Pratinjau ini mengikuti data transaksi dan alokasi pembayaran yang tersimpan di perangkat.</Text>
 </ScrollView></Page>;
}
const s=StyleSheet.create({
 heading:{fontSize:16,fontWeight:'800',color:colors.text},link:{fontSize:13,fontWeight:'800',color:colors.green},
 hint:{fontSize:11,color:colors.muted,lineHeight:16},success:{fontSize:12,fontWeight:'800',color:colors.green,backgroundColor:'#ECFDF5',padding:10,borderRadius:8},
 suggestions:{borderWidth:1,borderColor:colors.line,borderRadius:9,overflow:'hidden'},suggestion:{padding:10,borderBottomWidth:1,borderBottomColor:colors.line},
 subheading:{fontWeight:'800',color:colors.text},directRow:{flexDirection:'row',alignItems:'flex-end',gap:6},remove:{fontSize:24,color:colors.red,fontWeight:'800',paddingHorizontal:4,paddingBottom:8},
 paper:{backgroundColor:'#FFFFFF',padding:18,gap:7},brand:{fontSize:20,fontWeight:'900',letterSpacing:1,color:'#172033'},brandSub:{fontSize:9,color:'#64748B',letterSpacing:1},rule:{height:2,backgroundColor:'#172033',marginVertical:7},
 to:{fontSize:13,fontWeight:'800',color:'#172033',marginBottom:5},tableHead:{flexDirection:'row',backgroundColor:'#F1F5F9',paddingVertical:8,paddingHorizontal:3},tableRow:{flexDirection:'row',paddingVertical:9,paddingHorizontal:3,borderBottomWidth:1,borderColor:'#E2E8F0'},cell:{fontSize:10,color:'#172033'},empty:{fontSize:11,color:'#64748B',textAlign:'center',padding:14},
 totalRow:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',paddingVertical:4},totalLabel:{fontSize:11,fontWeight:'700',color:'#475569'},totalValue:{fontSize:11,fontWeight:'700',color:'#172033'},balanceLabel:{fontSize:13,fontWeight:'900',color:'#172033'},balanceValue:{fontSize:14,fontWeight:'900',color:'#172033'},paymentLine:{fontSize:10,color:'#475569'},thanks:{fontSize:10,color:'#64748B',textAlign:'right',marginTop:25}
});
