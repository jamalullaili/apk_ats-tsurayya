import React,{useCallback,useState} from 'react';
import {ScrollView,Text,TouchableOpacity,View} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import {money} from '../db/database';
import {getProfitReport,type ProfitDay} from '../domain/profitRepository';
import {Page,Card} from '../components/UI';
import {colors} from '../theme';

const monthName=(v:string)=>{const [y,m]=v.split('-').map(Number);return new Date(y,m-1,1).toLocaleDateString('id-ID',{month:'long',year:'numeric'});};
const dateName=(v:string)=>{const [y,m,d]=v.split('-');return d+'/'+m+'/'+y;};
const sum=(rows:ProfitDay[],key:keyof ProfitDay)=>rows.reduce((s,r)=>s+(typeof r[key]==='number'?r[key] as number:0),0);
const widths=[82,112,105,90,112,112,112];

export function LabaScreen(){
 const [report,setReport]=useState<{rows:ProfitDay[];months:{month:string;days:number;profit:number}[]}>({rows:[],months:[]});
 const [selected,setSelected]=useState('');
 const load=()=>{const next=getProfitReport();setReport(next);setSelected(old=>next.months.some(x=>x.month===old)?old:(next.months[next.months.length-1]?.month||''));};
 useFocusEffect(useCallback(()=>{load();},[]));
 const rows=report.rows.filter(r=>r.date.startsWith(selected));
 const totals={sales:sum(rows,'sales'),modal:sum(rows,'modal'),cost:sum(rows,'cost'),paid:sum(rows,'paid'),unpaid:sum(rows,'unpaid'),profit:sum(rows,'profit')};
 const headers=['Tanggal','Hasil penjualan','Modal','Ongkos','Sudah dibayar','Belum dibayar','Laba'];
 const values=(r:ProfitDay)=>[dateName(r.date),money(r.sales),money(r.modal),money(r.cost),money(r.paid),money(r.unpaid),money(r.profit)];
 const totalValues=['TOTAL',money(totals.sales),money(totals.modal),money(totals.cost),money(totals.paid),money(totals.unpaid),money(totals.profit)];
 return <Page title="Laba" subtitle="Rekap laba bulanan dan rincian per hari">
  <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{gap:12,paddingBottom:110}}>
   <Card>
    <Text style={{fontSize:15,fontWeight:'900',color:colors.ink}}>Laba per bulan</Text>
    {report.months.length===0?<Text style={{fontSize:12,color:colors.muted}}>Belum ada data di bulan ini.</Text>:report.months.slice().reverse().map(m=><TouchableOpacity key={m.month} onPress={()=>setSelected(m.month)} style={{paddingVertical:11,paddingHorizontal:10,borderRadius:11,backgroundColor:selected===m.month?'rgba(220,252,231,0.8)':'rgba(255,255,255,0.48)',borderWidth:1,borderColor:selected===m.month?'#86EFAC':colors.line,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8}}>
     <View style={{flex:1}}><Text style={{fontWeight:'900',color:colors.ink}}>{monthName(m.month)}</Text><Text style={{fontSize:10,color:colors.muted}}>{m.days} hari tercatat</Text></View><Text style={{fontSize:15,fontWeight:'900',color:m.profit>=0?colors.green:colors.red}}>{money(m.profit)}</Text>
    </TouchableOpacity>)}
   </Card>
   {selected&&<Card style={{padding:0,overflow:'hidden',gap:0}}>
    <View style={{padding:14,borderBottomWidth:1,borderColor:colors.line,gap:3}}><Text style={{fontSize:15,fontWeight:'900',color:colors.ink}}>Rincian per hari</Text><Text style={{fontSize:11,color:colors.muted}}>{monthName(selected)}</Text></View>
    {rows.length===0?<Text style={{padding:18,fontSize:12,color:colors.muted}}>Belum ada data di bulan ini.</Text>:<ScrollView horizontal showsHorizontalScrollIndicator>
     <View>
      <View style={{flexDirection:'row',backgroundColor:'#E8EEF7'}}>{headers.map((h,i)=><View key={h} style={{width:widths[i],paddingVertical:10,paddingHorizontal:7,borderRightWidth:1,borderColor:'#CBD5E1',justifyContent:'center'}}><Text style={{fontSize:10,fontWeight:'900',color:colors.ink,textAlign:i===0?'left':'right'}}>{h}</Text></View>)}</View>
      {rows.map(r=><View key={r.date} style={{flexDirection:'row',borderBottomWidth:1,borderColor:colors.line,backgroundColor:'rgba(255,255,255,0.45)'}}>{values(r).map((v,i)=><View key={i} style={{width:widths[i],paddingVertical:10,paddingHorizontal:7,borderRightWidth:1,borderColor:colors.line,justifyContent:'center'}}><Text numberOfLines={1} style={{fontSize:10,fontWeight:i===0||i===6?'800':'500',color:i===4?colors.green:i===5?colors.red:i===6?(r.profit>=0?colors.green:colors.red):colors.text,textAlign:i===0?'left':'right'}}>{v}</Text></View>)}</View>)}
      <View style={{flexDirection:'row',backgroundColor:'#F1F5F9'}}>{totalValues.map((v,i)=><View key={i} style={{width:widths[i],paddingVertical:11,paddingHorizontal:7,borderRightWidth:1,borderColor:colors.line,justifyContent:'center'}}><Text numberOfLines={1} style={{fontSize:10,fontWeight:'900',color:i===6?(totals.profit>=0?colors.green:colors.red):colors.ink,textAlign:i===0?'left':'right'}}>{v}</Text></View>)}</View>
     </View>
    </ScrollView>}
   </Card>}
   <Text style={{fontSize:10,color:colors.muted,lineHeight:15}}>Jika seluruh transaksi pengecer pada tanggal tersebut lunas, laba menggunakan jumlah yang sudah dibayar. Jika belum lunas, laba menggunakan hasil penjualan. Modal barang, ongkos pengirim selain Centengan, dan uang makan berdasarkan kehadiran dikurangkan.</Text>
  </ScrollView>
 </Page>;
}
