import React,{useCallback,useMemo,useState} from 'react';
import {Alert,ScrollView,Text,TouchableOpacity,View} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import {db,todayISO,money} from '../db/database';
import {Page,Card,Field,Action} from '../components/UI';
import {colors} from '../theme';

type Worker={id:string;nama:string};
type MealDay={tanggal:string};
type Attendance={id:string;hari:string;anak_id:string};
type Payment={id:string;anak_id:string;tanggal:string;jumlah:number};
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const isoDate=(d:Date)=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const dayLabel=(v:string)=>{const [y,m,d]=v.split('-');return d+'/'+m+'/'+y;};
const cutoff=()=>{const n=new Date();if(n.getHours()>=12)return todayISO();n.setDate(n.getDate()-1);return isoDate(n);};

export function UangMakanScreen(){
 const [workers,setWorkers]=useState<Worker[]>([]);
 const [days,setDays]=useState<string[]>([]);
 const [attendance,setAttendance]=useState<Attendance[]>([]);
 const [payments,setPayments]=useState<Payment[]>([]);
 const [start,setStart]=useState('');
 const [selectedWorker,setSelectedWorker]=useState('');
 const [formDate,setFormDate]=useState(todayISO());
 const [formAmount,setFormAmount]=useState('');
 const [editId,setEditId]=useState<string|null>(null);
 const [expanded,setExpanded]=useState<string[]>([]);
 const [showAdd,setShowAdd]=useState(false);
 const [newName,setNewName]=useState('');
 const [refresh,setRefresh]=useState(0);
 const limit=cutoff();
 const load=()=>{
  let people=db.getAllSync<Worker>('SELECT * FROM anak_buah ORDER BY rowid');
  if(!people.length){
   const defaults=[{id:'ab1',nama:'Rosi'},{id:'ab2',nama:'Muhlis'},{id:'ab3',nama:'Alul'}];
   defaults.forEach(x=>db.runSync('INSERT OR IGNORE INTO anak_buah(id,nama) VALUES(?,?)',[x.id,x.nama]));
   people=defaults;
  }
  let daysNow=db.getAllSync<MealDay>('SELECT tanggal FROM makan_days ORDER BY tanggal').map(x=>x.tanggal);
  let startNow=db.getFirstSync<{value:string}>("SELECT value FROM app_meta WHERE key='makanMulai'");
  if(!startNow?.value){
   const first=daysNow[0]||limit;
   db.runSync("INSERT OR REPLACE INTO app_meta(key,value) VALUES('makanMulai',?)",[first]);
   startNow={value:first};
  }
  if(startNow.value<=limit){
   const [y,m,d]=startNow.value.split('-').map(Number),cur=new Date(y,m-1,d);
   for(let guard=0;guard<5000;guard++){
    const date=isoDate(cur);if(date>limit)break;
    if(!daysNow.includes(date)){db.runSync('INSERT OR IGNORE INTO makan_days(tanggal) VALUES(?)',[date]);daysNow.push(date);}
    cur.setDate(cur.getDate()+1);
   }
  }
  setWorkers(people);setDays(daysNow.filter(d=>d<=limit));
  setAttendance(db.getAllSync<Attendance>('SELECT * FROM absen_makan'));
  setPayments(db.getAllSync<Payment>('SELECT * FROM bayar_makan ORDER BY tanggal,id'));
  setStart(startNow.value);
 };
 useFocusEffect(useCallback(()=>{load();},[refresh]));
 const attendanceSet=useMemo(()=>new Set(attendance.map(a=>a.hari+'|'+a.anak_id)),[attendance]);
 const paymentFor=(id:string)=>payments.filter(p=>p.anak_id===id).sort((a,b)=>a.tanggal.localeCompare(b.tanggal));
 const lastPayment=(id:string)=>paymentFor(id).slice(-1)[0]?.tanggal||'';
 const period=(id:string)=>days.filter(d=>d>lastPayment(id)&&d<=limit).sort();
 const absent=(day:string,id:string)=>attendanceSet.has(day+'|'+id);
 const countPresent=(id:string)=>period(id).filter(d=>!absent(d,id)).length;
 const countAbsent=(id:string)=>period(id).filter(d=>absent(d,id)).length;
 const periodForPayment=(p:Payment)=>{
  const prev=paymentFor(p.anak_id).filter(x=>x.id!==p.id&&x.tanggal<p.tanggal).slice(-1)[0];
  const from=prev?.tanggal||'';
  return days.filter(d=>d>from&&d<=p.tanggal&&d<=limit).sort();
 };
 const preview=()=>{
  if(!selectedWorker||!formDate)return {days:0,perDay:0};
  const prev=paymentFor(selectedWorker).filter(x=>x.id!==editId&&x.tanggal<formDate).slice(-1)[0];
  const from=prev?.tanggal||'';
  const count=days.filter(d=>d>from&&d<=formDate&&d<=limit&&!absent(d,selectedWorker)).length;
  const amount=Number(formAmount.replace(/[^0-9]/g,''))||0;
  return {days:count,perDay:count&&amount?Math.round(amount/count):0};
 };
 const toggleAbsent=(day:string,id:string)=>{
  if(day>limit)return;
  const found=attendance.find(a=>a.hari===day&&a.anak_id===id);
  if(found)db.runSync('DELETE FROM absen_makan WHERE id=?',[found.id]);
  else db.runSync('INSERT INTO absen_makan(id,hari,anak_id) VALUES(?,?,?)',[uid(),day,id]);
  load();
 };
 const openPay=(id:string)=>{setSelectedWorker(id);setFormDate(todayISO());setFormAmount('');setEditId(null);};
 const editPay=(p:Payment)=>{setSelectedWorker(p.anak_id);setFormDate(p.tanggal);setFormAmount(String(p.jumlah));setEditId(p.id);};
 const resetForm=()=>{setSelectedWorker('');setFormAmount('');setFormDate(todayISO());setEditId(null);};
 const savePay=()=>{
  const amount=Number(formAmount.replace(/[^0-9]/g,''))||0;
  if(!selectedWorker||!formDate||!amount){Alert.alert('Periksa data','Tanggal dan jumlah uang makan wajib diisi.');return;}
  if(editId)db.runSync('UPDATE bayar_makan SET anak_id=?,tanggal=?,jumlah=? WHERE id=?',[selectedWorker,formDate,amount,editId]);
  else db.runSync('INSERT INTO bayar_makan(id,anak_id,tanggal,jumlah) VALUES(?,?,?,?)',[uid(),selectedWorker,formDate,amount]);
  resetForm();load();
 };
 const deleteWorker=(w:Worker)=>Alert.alert('Hapus anak buah?', 'Data kehadiran dan seluruh riwayat pemberian '+w.nama+' juga akan dihapus.',[{text:'Batal',style:'cancel'},{text:'Hapus',style:'destructive',onPress:()=>{db.withTransactionSync(()=>{db.runSync('DELETE FROM anak_buah WHERE id=?',[w.id]);db.runSync('DELETE FROM absen_makan WHERE anak_id=?',[w.id]);db.runSync('DELETE FROM bayar_makan WHERE anak_id=?',[w.id]);});if(selectedWorker===w.id)resetForm();load();}}]);
 const addWorker=()=>{if(!newName.trim()){Alert.alert('Nama belum diisi','Masukkan nama anak buah.');return;}db.runSync('INSERT INTO anak_buah(id,nama) VALUES(?,?)',[uid(),newName.trim()]);setNewName('');setShowAdd(false);load();};
 const toggleHistory=(id:string)=>setExpanded(old=>old.includes(id)?old.filter(x=>x!==id):[...old,id]);
 return <Page title="Uang Makan" subtitle="Rekap kehadiran anak buah dan pemberian uang makan">
  <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{gap:13,paddingBottom:110}}>
   <Card>
    <Text style={{fontSize:15,fontWeight:'900',color:colors.ink}}>Rekap Kehadiran</Text>
    <Text style={{fontSize:11,color:colors.muted,lineHeight:16}}>Perhitungan hari dimulai setiap pukul 12.00 siang, bukan saat pergantian tanggal. Hari yang sudah dibayar tidak dihitung lagi.</Text>
    <View style={{flexDirection:'row',gap:8}}>
     {workers.map(w=><View key={w.id} style={{flex:1,minWidth:0,padding:8,borderRadius:12,borderWidth:1,borderColor:colors.line,backgroundColor:'rgba(255,255,255,0.55)',alignItems:'center',gap:6}}>
      <Text numberOfLines={1} style={{fontSize:11,fontWeight:'900',color:colors.ink}}>{w.nama}</Text>
      <View style={{flexDirection:'row',gap:5}}><View style={{flex:1,backgroundColor:'#DCFCE7',padding:7,borderRadius:8,alignItems:'center'}}><Text style={{fontWeight:'900',color:'#166534'}}>{countPresent(w.id)}</Text></View><View style={{flex:1,backgroundColor:'#FFE4E6',padding:7,borderRadius:8,alignItems:'center'}}><Text style={{fontWeight:'900',color:'#BE123C'}}>{countAbsent(w.id)}</Text></View></View>
      <Text style={{fontSize:8,color:colors.muted}}>Hadir / Tidak</Text>
     </View>)}
    </View>
    <Text style={{fontSize:10,color:colors.muted}}>Batas pencatatan saat ini: {dayLabel(limit)}</Text>
   </Card>
   <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center'}}><Text style={{fontSize:15,fontWeight:'900',color:colors.ink}}>Anak buah</Text><TouchableOpacity onPress={()=>setShowAdd(v=>!v)}><Text style={{fontSize:12,fontWeight:'900',color:colors.blue}}>{showAdd?'Tutup':'＋ Tambah anak buah'}</Text></TouchableOpacity></View>
   {showAdd&&<Card><Field label="Nama anak buah" value={newName} onChangeText={setNewName} placeholder="Nama"/><Action title="Simpan nama" onPress={addWorker}/></Card>}
   {workers.map(w=>{
    const history=paymentFor(w.id).slice().reverse(),p=period(w.id),isOpen=expanded.includes(w.id),previewData=selectedWorker===w.id?preview():null;
    return <Card key={w.id}>
     <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'flex-start',gap:8}}>
      <View style={{flex:1,gap:3}}><Text style={{fontSize:18,fontWeight:'900',color:colors.ink}}>{w.nama}</Text><Text style={{fontSize:10,color:colors.muted}}>Sejak {lastPayment(w.id)?'pemberian '+dayLabel(lastPayment(w.id)):'awal pencatatan'}: hadir {countPresent(w.id)} hari · tidak hadir {countAbsent(w.id)} hari</Text></View>
      <View style={{alignItems:'flex-end',gap:9}}><TouchableOpacity onPress={()=>openPay(w.id)} style={{backgroundColor:colors.ink,paddingHorizontal:10,paddingVertical:9,borderRadius:10}}><Text style={{fontSize:11,fontWeight:'900',color:'#FFFFFF'}}>＋ Beri uang makan</Text></TouchableOpacity><TouchableOpacity onPress={()=>deleteWorker(w)}><Text style={{fontSize:10,fontWeight:'800',color:colors.red}}>Hapus</Text></TouchableOpacity></View>
     </View>
     {selectedWorker===w.id&&<View style={{padding:11,borderRadius:13,backgroundColor:'rgba(241,245,249,0.82)',gap:9}}>
      <Text style={{fontSize:12,fontWeight:'900',color:colors.ink}}>{editId?'Ubah pemberian':'Pemberian baru'}</Text>
      <View style={{flexDirection:'row',gap:8}}><View style={{flex:1}}><Field label="Tanggal" value={formDate} onChangeText={setFormDate}/></View><View style={{flex:1}}><Field label="Jumlah (Rp)" value={formAmount} onChangeText={setFormAmount} keyboardType="numeric" placeholder="Rp 0"/></View></View>
      {!!previewData&&previewData.days>0&&<Text style={{fontSize:11,color:colors.muted}}>Dihitung {previewData.days} hari hadir{formAmount?' → '+money(previewData.perDay)+' per hari':''}</Text>}
      <View style={{flexDirection:'row',gap:8}}><View style={{flex:1}}><Action title="Batal" secondary onPress={resetForm}/></View><View style={{flex:1}}><Action title={editId?'Simpan perubahan':'Simpan'} onPress={savePay}/></View></View>
     </View>}
     <View style={{gap:7}}>
      <Text style={{fontSize:11,fontWeight:'900',color:colors.muted}}>HARI SEJAK PEMBERIAN TERAKHIR · HIJAU HADIR, MERAH TIDAK</Text>
      <View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>
       {p.map(d=><TouchableOpacity key={d} onPress={()=>toggleAbsent(d,w.id)} style={{width:'18.5%',paddingVertical:7,borderRadius:9,alignItems:'center',borderWidth:1,backgroundColor:absent(d,w.id)?'#FFE4E6':'#DCFCE7',borderColor:absent(d,w.id)?'#FDA4AF':'#86EFAC'}}>
        <Text style={{fontSize:10,fontWeight:'900',color:absent(d,w.id)?'#9F1239':'#166534'}}>{dayLabel(d).slice(0,5)}</Text><Text style={{fontSize:9,fontWeight:'800',color:absent(d,w.id)?'#9F1239':'#166534'}}>{absent(d,w.id)?'Tidak':'Hadir'}</Text>
       </TouchableOpacity>)}
      </View>
      {p.length===0&&<Text style={{fontSize:11,color:colors.muted,fontStyle:'italic'}}>Belum ada hari baru sejak pemberian terakhir.</Text>}
     </View>
     {history.length>0&&<View style={{borderWidth:1,borderColor:colors.line,borderRadius:12,overflow:'hidden'}}>
      <TouchableOpacity onPress={()=>toggleHistory(w.id)} style={{padding:11,flexDirection:'row',justifyContent:'space-between',backgroundColor:'rgba(255,255,255,0.5)'}}><Text style={{fontSize:11,fontWeight:'900',color:colors.ink}}>Riwayat pemberian ({history.length})</Text><Text style={{color:colors.muted}}>{isOpen?'▲':'▼'}</Text></TouchableOpacity>
      {isOpen&&<View style={{padding:10,gap:9}}>
       {history.map((b,i)=>{
        const daysPaid=periodForPayment(b),previous=paymentFor(w.id).filter(x=>x.id!==b.id&&x.tanggal<b.tanggal).slice(-1)[0],from=previous?.tanggal||'';
        const attended=daysPaid.filter(d=>!absent(d,w.id)).length,perDay=attended?Math.round(b.jumlah/attended):0;
        return <View key={b.id} style={{paddingVertical:8,borderTopWidth:i?1:0,borderColor:colors.line,gap:5}}>
         <View style={{flexDirection:'row',alignItems:'center',gap:8}}><View style={{flex:1}}><Text style={{fontSize:13,fontWeight:'900',color:colors.ink}}>{money(b.jumlah)}</Text><Text style={{fontSize:10,color:colors.muted}}>{dayLabel(b.tanggal)} · {attended} hari · {money(perDay)}/hari</Text></View><TouchableOpacity onPress={()=>editPay(b)}><Text style={{fontSize:11,fontWeight:'900',color:colors.blue}}>Edit</Text></TouchableOpacity><TouchableOpacity onPress={()=>Alert.alert('Hapus pemberian?',money(b.jumlah),[{text:'Batal',style:'cancel'},{text:'Hapus',style:'destructive',onPress:()=>{db.runSync('DELETE FROM bayar_makan WHERE id=?',[b.id]);if(editId===b.id)resetForm();load();}}])}><Text style={{fontSize:11,fontWeight:'900',color:colors.red}}>Hapus</Text></TouchableOpacity></View>
         {editId===b.id&&<View style={{flexDirection:'row',flexWrap:'wrap',gap:5}}>{days.filter(d=>d>from&&d<=b.tanggal&&d<=limit).map(d=><TouchableOpacity key={d} onPress={()=>toggleAbsent(d,w.id)} style={{padding:7,borderRadius:8,backgroundColor:absent(d,w.id)?'#FFE4E6':'#DCFCE7'}}><Text style={{fontSize:9,fontWeight:'800',color:absent(d,w.id)?'#9F1239':'#166534'}}>{dayLabel(d).slice(0,5)}</Text></TouchableOpacity>)}</View>}
        </View>;
       })}
      </View>}
     </View>}
    </Card>;
   })}
   {workers.length===0&&<Text style={{fontSize:12,color:colors.muted,fontStyle:'italic'}}>Belum ada anak buah.</Text>}
  </ScrollView>
 </Page>;
}
