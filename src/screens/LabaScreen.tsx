import React,{useCallback,useState} from 'react';
import {ScrollView,Text,TouchableOpacity,View} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import {money} from '../db/database';
import {getProfitReport, type ProfitDay} from '../domain/profitRepository';
import {Page,Card} from '../components/UI';
import {colors} from '../theme';

const monthName=(value:string)=>{const [y,m]=value.split('-').map(Number);return new Date(y,m-1,1).toLocaleDateString('id-ID',{month:'long',year:'numeric'});};
const dateName=(value:string)=>{const [y,m,d]=value.split('-');return d+'/'+m+'/'+y;};
const total=(rows:ProfitDay[],key:keyof ProfitDay)=>rows.reduce((s,r)=>s+(typeof r[key]==='number'?r[key] as number:0),0);

export function LabaScreen(){
 const [report,setReport]=useState<{rows:ProfitDay[];months:{month:string;days:number;profit:number}[]}>({rows:[],months:[]});
 const [selected,setSelected]=useState('');
 const load=()=>{const next=getProfitReport();setReport(next);setSelected(old=>next.months.some(x=>x.month===old)?old:(next.months[next.months.length-1]?.month||''));};
 useFocusEffect(useCallback(()=>{load();},[]));
 const monthRows=report.rows.filter(r=>r.date.startsWith(selected));
 const summary={sales:total(monthRows,'sales'),modal:total(monthRows,'modal'),cost:total(monthRows,'cost'),paid:total(monthRows,'paid'),unpaid:total(monthRows,'unpaid'),profit:total(monthRows,'profit')};
 return <Page title="Laba" subtitle="Rekap laba per bulan dan rincian per hari">
 <ScrollView contentContainerStyle={{gap:12,paddingBottom:32}}>
  <Card><Text style={{fontSize:16,fontWeight:'800',color:colors.text}}>Laba per bulan</Text>
   {report.months.length===0?<Text style={{color:colors.muted}}>Belum ada data untuk dihitung.</Text>:report.months.slice().reverse().map(m=><TouchableOpacity key={m.month} onPress={()=>setSelected(m.month)} style={{paddingVertical:11,paddingHorizontal:10,borderRadius:10,backgroundColor:selected===m.month?'#F0FDF4':'#F5F5F4',flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8}}>
    <View style={{flex:1}}><Text style={{fontWeight:'800',color:colors.text}}>{monthName(m.month)}</Text><Text style={{fontSize:11,color:colors.muted}}>{m.days} hari tercatat</Text></View>
    <Text style={{fontSize:15,fontWeight:'800',color:m.profit>=0?colors.green:colors.red}}>{money(m.profit)}</Text>
   </TouchableOpacity>)}
  </Card>
  {selected?<>
   <Card><Text style={{fontSize:16,fontWeight:'800',color:colors.text}}>Ringkasan · {monthName(selected)}</Text>
    <View style={{flexDirection:'row',gap:8}}><View style={{flex:1}}><Text style={{fontSize:11,color:colors.muted}}>Penjualan</Text><Text style={{fontWeight:'800',color:colors.text}}>{money(summary.sales)}</Text></View><View style={{flex:1}}><Text style={{fontSize:11,color:colors.muted}}>Modal</Text><Text style={{fontWeight:'800',color:colors.text}}>{money(summary.modal)}</Text></View></View>
    <View style={{flexDirection:'row',gap:8}}><View style={{flex:1}}><Text style={{fontSize:11,color:colors.muted}}>Ongkos</Text><Text style={{fontWeight:'800',color:colors.text}}>{money(summary.cost)}</Text></View><View style={{flex:1}}><Text style={{fontSize:11,color:colors.muted}}>Sudah dibayar</Text><Text style={{fontWeight:'800',color:colors.green}}>{money(summary.paid)}</Text></View></View>
    <View style={{flexDirection:'row',gap:8}}><View style={{flex:1}}><Text style={{fontSize:11,color:colors.muted}}>Belum dibayar</Text><Text style={{fontWeight:'800',color:colors.red}}>{money(summary.unpaid)}</Text></View><View style={{flex:1}}><Text style={{fontSize:11,color:colors.muted}}>Laba</Text><Text style={{fontSize:18,fontWeight:'900',color:summary.profit>=0?colors.green:colors.red}}>{money(summary.profit)}</Text></View></View>
   </Card>
   <Card><Text style={{fontSize:16,fontWeight:'800',color:colors.text}}>Rincian per hari</Text>
    {monthRows.slice().reverse().map(r=><View key={r.date} style={{paddingVertical:10,borderBottomWidth:1,borderColor:colors.line,gap:5}}>
     <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center'}}><Text style={{fontWeight:'800',color:colors.text}}>{dateName(r.date)}</Text><Text style={{fontWeight:'900',color:r.profit>=0?colors.green:colors.red}}>{money(r.profit)}</Text></View>
     <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}><Text style={{fontSize:11,color:colors.muted}}>Jual {money(r.sales)}</Text><Text style={{fontSize:11,color:colors.muted}}>Modal {money(r.modal)}</Text><Text style={{fontSize:11,color:colors.muted}}>Ongkos {money(r.cost)}</Text></View>
     <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}><Text style={{fontSize:11,color:colors.green}}>Bayar {money(r.paid)}</Text><Text style={{fontSize:11,color:colors.red}}>Kurang {money(r.unpaid)}</Text></View>
    </View>)}
    <View style={{paddingTop:10,flexDirection:'row',justifyContent:'space-between'}}><Text style={{fontWeight:'800',color:colors.text}}>Total laba bulan ini</Text><Text style={{fontWeight:'900',color:summary.profit>=0?colors.green:colors.red}}>{money(summary.profit)}</Text></View>
   </Card>
  </>:null}
  <Text style={{fontSize:11,color:colors.muted}}>Perhitungan mengikuti aturan sumber: jika seluruh transaksi pengecer pada tanggal tersebut lunas, laba memakai jumlah yang sudah dibayar; jika belum, laba memakai nilai penjualan. Modal barang, ongkos pengirim selain centengan, dan uang makan dikurangkan.</Text>
 </ScrollView></Page>;
}
