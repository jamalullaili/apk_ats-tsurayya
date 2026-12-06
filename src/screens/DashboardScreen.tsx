import React,{useCallback,useMemo,useState} from 'react';
import {ScrollView,Text,View,TouchableOpacity} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import {db,todayISO,money} from '../db/database';
import {recalculatePerson} from '../domain/paymentRepository';
import {Page,Card,Stat} from '../components/UI';
import {colors} from '../theme';

const shortcuts=[
 {name:'Penjualan',icon:'🛒',desc:'Catatan barang dan pengecer'},
 {name:'Nota',icon:'📦',desc:'Barang masuk dan setoran pengirim'},
 {name:'Laba',icon:'📈',desc:'Rekap laba bulanan dan harian'},
 {name:'Bon',icon:'🧾',desc:'Tagihan Pengecer dan Diluar'},
 {name:'Cetak',icon:'🖨️',desc:'Buat dan bagikan bon'},
 {name:'Uang Makan',icon:'🍱',desc:'Catatan uang makan harian'},
 {name:'Pengaturan',icon:'⚙️',desc:'Backup dan penyimpanan data'},
] as const;
const monthTitle=(d:Date)=>d.toLocaleDateString('id-ID',{month:'long',year:'numeric'});
const iso=(y:number,m:number,d:number)=>y+'-'+String(m+1).padStart(2,'0')+'-'+String(d).padStart(2,'0');

export function DashboardScreen({navigation}:any){
 const [summary,setSummary]=useState({trx:0,total:0,unpaid:0,paid:0});
 const [month,setMonth]=useState(()=>{const d=new Date();return new Date(d.getFullYear(),d.getMonth(),1);});
 const [activeDay,setActiveDay]=useState(todayISO());
 const [daysWithData,setDaysWithData]=useState<string[]>([]);
 const load=()=>{
  const d=todayISO();
  const p=db.getAllSync<{id:number;pengecer:string|null;total:number}>(`SELECT id,pengecer,total FROM transaksi WHERE tanggal=? AND COALESCE(jenis,'') NOT LIKE 'Lapak%'`,[d]);
  const outside=db.getAllSync<{id:number;nama:string;total:number}>(`SELECT id,nama,total FROM diluar WHERE tanggal=?`,[d]);
  const names=[...new Set([...p.map(x=>(x.pengecer||'').trim()),...outside.map(x=>(x.nama||'').trim())].filter(Boolean))];
  const allocated=new Map<string,{alloc:number;potongan:number}>();
  names.forEach(name=>recalculatePerson(name).transactions.forEach(t=>allocated.set(String(t.id),{alloc:Number(t.alloc)||0,potongan:Number(t.potongan)||0})));
  const dayRows=[...p.map(x=>({id:'P'+x.id,total:Number(x.total)||0})),...outside.map(x=>({id:'D'+x.id,total:Number(x.total)||0}))];
  const paid=dayRows.reduce((sum,x)=>sum+Math.min(x.total,allocated.get(String(x.id))?.alloc||0),0);
  const unpaid=dayRows.reduce((sum,x)=>sum+Math.max(0,x.total-(allocated.get(String(x.id))?.alloc||0)-(allocated.get(String(x.id))?.potongan||0)),0);
  setSummary({trx:dayRows.length,total:dayRows.reduce((sum,x)=>sum+x.total,0),unpaid,paid});
  const rows=db.getAllSync<{tanggal:string}>(`SELECT tanggal FROM transaksi UNION SELECT tanggal FROM diluar`);
  setDaysWithData(rows.map(x=>x.tanggal));
 };
 useFocusEffect(useCallback(()=>{load();},[]));
 const calendar=useMemo(()=>{
  const y=month.getFullYear(),m=month.getMonth();
  const first=(new Date(y,m,1).getDay()+6)%7;
  const count=new Date(y,m+1,0).getDate();
  return [...Array(first).fill(null),...Array.from({length:count},(_,i)=>i+1)];
 },[month]);
 const goDate=(date:string)=>{setActiveDay(date);navigation.navigate('Penjualan',{date});};
 return <Page title="Dashboard" subtitle="Ringkasan dan menu utama ATS-TSURAYYA">
  <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{gap:14,paddingBottom:110}}>
   <Text style={{fontFamily:'serif',fontSize:25,textAlign:'center',color:'#111827',marginTop:2}}>بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ</Text>
   <Card style={{padding:18,borderTopWidth:4,borderTopColor:colors.blue}}>
    <View style={{flexDirection:'row',alignItems:'center',gap:13}}>
     <View style={{width:76,height:76,borderRadius:40,borderWidth:2,borderColor:colors.blue,backgroundColor:'rgba(255,255,255,0.68)',alignItems:'center',justifyContent:'center'}}>
      <Text style={{fontSize:23,fontWeight:'900',fontFamily:'serif',color:colors.blue}}>ATS</Text>
     </View>
     <View style={{flex:1}}>
      <Text style={{fontSize:21,fontWeight:'900',fontFamily:'serif',color:colors.blue}}>ATS-TSURAYYA</Text>
      <Text style={{fontSize:10,fontWeight:'800',color:colors.blue}}>Supplier dan Distributor Hasil Bumi</Text>
      <Text style={{fontSize:17,fontWeight:'900',letterSpacing:1,color:colors.blue,marginTop:5}}>BLOK H NO. 54</Text>
      <Text style={{fontSize:10,color:colors.muted}}>Pasar Induk Sayur Mayur Kramat Jati -</Text>
      <Text style={{fontSize:10,color:colors.muted}}>Jakarta Timur - DKI Jakarta</Text>
     </View>
    </View>
   </Card>
   <Card>
    <Text style={{fontSize:15,fontWeight:'900',color:colors.ink}}>Buka catatan</Text>
    <Text style={{fontSize:11,color:colors.muted}}>Pilih tanggal untuk membuka catatan penjualan pada hari itu.</Text>
    <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginTop:5}}>
     <TouchableOpacity onPress={()=>setMonth(d=>new Date(d.getFullYear(),d.getMonth()-1,1))} style={{padding:8}}><Text style={{fontSize:22,color:colors.blue}}>‹</Text></TouchableOpacity>
     <Text style={{fontSize:14,fontWeight:'900',color:colors.ink}}>{monthTitle(month)}</Text>
     <TouchableOpacity onPress={()=>setMonth(d=>new Date(d.getFullYear(),d.getMonth()+1,1))} style={{padding:8}}><Text style={{fontSize:22,color:colors.blue}}>›</Text></TouchableOpacity>
    </View>
    <View style={{flexDirection:'row',justifyContent:'space-around',marginBottom:5}}>
     {['Sen','Sel','Rab','Kam','Jum','Sab','Min'].map(x=><Text key={x} style={{width:'13%',textAlign:'center',fontSize:10,fontWeight:'800',color:colors.muted}}>{x}</Text>)}
    </View>
    <View style={{flexDirection:'row',flexWrap:'wrap',gap:'1%'}}>
     {calendar.map((day,index)=>{
      if(!day)return <View key={'blank'+index} style={{width:'13.28%',aspectRatio:1}}/>;
      const date=iso(month.getFullYear(),month.getMonth(),day),has=daysWithData.includes(date),selected=activeDay===date;
      return <TouchableOpacity key={date} onPress={()=>goDate(date)} style={{width:'13.28%',aspectRatio:1,borderRadius:10,alignItems:'center',justifyContent:'center',backgroundColor:selected?colors.ink:has?'rgba(11,47,91,0.09)':'transparent'}}>
       <Text style={{fontSize:12,fontWeight:selected||has?'900':'600',color:selected?'#FFFFFF':colors.text}}>{day}</Text>
       {has&&!selected&&<View style={{width:4,height:4,borderRadius:3,backgroundColor:colors.green,marginTop:2}}/>}
      </TouchableOpacity>;
     })}
    </View>
    <Text style={{fontSize:10,color:colors.muted}}>Titik hijau menandakan ada transaksi. Pilih tanggal untuk membuka catatan.</Text>
   </Card>
   <View style={{gap:8}}>
    <Text style={{fontSize:15,fontWeight:'900',color:colors.ink}}>Ringkasan hari ini</Text>
    <View style={{flexDirection:'row',gap:9}}><View style={{flex:1}}><Stat label="Transaksi" value={String(summary.trx)}/></View><View style={{flex:1}}><Stat label="Total penjualan" value={money(summary.total)}/></View></View>
    <View style={{flexDirection:'row',gap:9}}><View style={{flex:1}}><Stat label="Sudah dibayar" value={money(summary.paid)} tone="green"/></View><View style={{flex:1}}><Stat label="Belum dibayar" value={money(summary.unpaid)} tone="orange"/></View></View>
    <Text style={{fontSize:10,color:colors.muted}}>Tanggal {new Date().toLocaleDateString('id-ID',{day:'2-digit',month:'long',year:'numeric'})}</Text>
   </View>
   <Card>
    <Text style={{fontSize:16,fontWeight:'900',color:colors.ink}}>Menu</Text>
    <View style={{flexDirection:'row',flexWrap:'wrap',gap:9,marginTop:3}}>
     {shortcuts.map(item=><TouchableOpacity key={item.name} activeOpacity={0.82} onPress={()=>navigation.navigate(item.name)} style={{width:'48%',minHeight:105,padding:12,borderRadius:17,borderWidth:1,borderColor:'rgba(255,255,255,0.92)',backgroundColor:'rgba(255,255,255,0.48)',gap:5}}>
      <Text style={{fontSize:23}}>{item.icon}</Text><Text style={{fontSize:12,fontWeight:'900',color:colors.ink}}>{item.name}</Text><Text style={{fontSize:10,color:colors.muted,lineHeight:14}}>{item.desc}</Text>
     </TouchableOpacity>)}
    </View>
   </Card>
   <Text style={{fontSize:10,color:colors.muted,textAlign:'center'}}>Data tersimpan di perangkat menggunakan SQLite dan dapat digunakan secara offline.</Text>
  </ScrollView>
 </Page>;
}
