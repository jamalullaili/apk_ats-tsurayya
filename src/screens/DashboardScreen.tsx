import React,{useCallback,useState} from 'react';
import {ScrollView,Text,View,TouchableOpacity} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import {db,todayISO,money} from '../db/database';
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

export function DashboardScreen({navigation}:any){
 const [summary,setSummary]=useState({trx:0,total:0,unpaid:0,paid:0});
 const load=()=>{
  const d=todayISO();
  const p=db.getFirstSync<any>(`SELECT COUNT(*) n,COALESCE(SUM(total),0) total,COALESCE(SUM(CASE WHEN total>bayar THEN total-bayar ELSE 0 END),0) unpaid,COALESCE(SUM(bayar),0) paid FROM transaksi WHERE tanggal=? AND COALESCE(jenis,'') NOT LIKE 'Lapak%'`,[d]);
  const outside=db.getFirstSync<any>(`SELECT COUNT(*) n,COALESCE(SUM(total),0) total FROM diluar WHERE tanggal=?`,[d]);
  setSummary({trx:Number(p?.n||0)+Number(outside?.n||0),total:Number(p?.total||0)+Number(outside?.total||0),unpaid:Number(p?.unpaid||0),paid:Number(p?.paid||0)});
 };
 useFocusEffect(useCallback(()=>{load();},[]));
 return <Page title="Dashboard" subtitle="Ringkasan dan menu utama ATS-TSURAYYA">
  <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{gap:14,paddingBottom:105}}>
   <Text style={{fontFamily:'serif',fontSize:25,textAlign:'center',color:'#111827',marginTop:2}}>بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ</Text>
   <Card style={{padding:18,borderTopWidth:4,borderTopColor:colors.blue}}>
    <View style={{flexDirection:'row',alignItems:'center',gap:13}}>
     <View style={{width:72,height:72,borderRadius:40,borderWidth:2,borderColor:colors.blue,backgroundColor:'rgba(255,255,255,0.68)',alignItems:'center',justifyContent:'center'}}>
      <Text style={{fontSize:22,fontWeight:'900',fontFamily:'serif',color:colors.blue}}>ATS</Text>
     </View>
     <View style={{flex:1}}>
      <Text style={{fontSize:22,fontWeight:'900',fontFamily:'serif',color:colors.blue}}>ATS-TSURAYYA</Text>
      <Text style={{fontSize:10,fontWeight:'800',color:colors.blue}}>Supplier dan Distributor Hasil Bumi</Text>
      <Text style={{fontSize:17,fontWeight:'900',letterSpacing:1,color:colors.blue,marginTop:5}}>BLOK H NO. 54</Text>
      <Text style={{fontSize:10,color:colors.muted}}>Pasar Induk Sayur Mayur Kramat Jati</Text>
      <Text style={{fontSize:10,color:colors.muted}}>Jakarta Timur - DKI Jakarta</Text>
     </View>
    </View>
   </Card>
   <View style={{gap:8}}>
    <Text style={{fontSize:15,fontWeight:'900',color:colors.ink}}>Ringkasan hari ini</Text>
    <View style={{flexDirection:'row',gap:9}}>
     <View style={{flex:1}}><Stat label="Transaksi" value={String(summary.trx)}/></View>
     <View style={{flex:1}}><Stat label="Total penjualan" value={money(summary.total)}/></View>
    </View>
    <View style={{flexDirection:'row',gap:9}}>
     <View style={{flex:1}}><Stat label="Sudah dibayar" value={money(summary.paid)} tone="green"/></View>
     <View style={{flex:1}}><Stat label="Belum dibayar" value={money(summary.unpaid)} tone="orange"/></View>
    </View>
    <Text style={{fontSize:10,color:colors.muted}}>Tanggal {new Date().toLocaleDateString('id-ID',{day:'2-digit',month:'long',year:'numeric'})}</Text>
   </View>
   <Card>
    <Text style={{fontSize:16,fontWeight:'900',color:colors.ink}}>Menu</Text>
    <View style={{flexDirection:'row',flexWrap:'wrap',gap:9,marginTop:3}}>
     {shortcuts.map(item=><TouchableOpacity key={item.name} activeOpacity={0.82} onPress={()=>navigation.navigate(item.name)} style={{width:'48%',minHeight:105,padding:12,borderRadius:17,borderWidth:1,borderColor:'rgba(255,255,255,0.92)',backgroundColor:'rgba(255,255,255,0.48)',gap:5}}>
      <Text style={{fontSize:23}}>{item.icon}</Text>
      <Text style={{fontSize:12,fontWeight:'900',color:colors.ink}}>{item.name}</Text>
      <Text style={{fontSize:10,color:colors.muted,lineHeight:14}}>{item.desc}</Text>
     </TouchableOpacity>)}
    </View>
   </Card>
   <Text style={{fontSize:10,color:colors.muted,textAlign:'center'}}>Data tersimpan di perangkat menggunakan SQLite dan dapat digunakan secara offline.</Text>
  </ScrollView>
 </Page>;
}
