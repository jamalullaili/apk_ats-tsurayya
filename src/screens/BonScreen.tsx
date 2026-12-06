import React,{useCallback,useState} from 'react';
import {Alert,ScrollView,Text,TouchableOpacity,View} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import {db,money,todayISO} from '../db/database';
import {deletePersonPayment,getOpenBillsForPerson,getPersonPaymentHistory,savePersonPayment,type PersonPaymentHistoryItem} from '../domain/paymentRepository';
import {Page,Card,Field,Action} from '../components/UI';
import {colors} from '../theme';

type Bill = ReturnType<typeof getOpenBillsForPerson>[number];
type PersonSummary = {name:string;bills:Bill[];total:number;history:PersonPaymentHistoryItem[]};

export function BonScreen(){
  const [people,setPeople]=useState<PersonSummary[]>([]);
  const [selectedPerson,setSelectedPerson]=useState('');
  const [date,setDate]=useState(todayISO());
  const [amount,setAmount]=useState('');
  const [method,setMethod]=useState<'Cash'|'Tf'>('Cash');
  const [intent,setIntent]=useState<'TU'|'Lunas'>('TU');
  const [discount,setDiscount]=useState(false);
  const [selectedIds,setSelectedIds]=useState<string[]>([]);
  const [editingGroupId,setEditingGroupId]=useState<string|null>(null);
  const [refresh,setRefresh]=useState(0);

  const load=()=>{
    const rows=db.getAllSync<{nama:string}>(`
      SELECT DISTINCT nama FROM (
        SELECT TRIM(pengecer) nama FROM transaksi
          WHERE pengecer IS NOT NULL AND TRIM(pengecer)<>''
            AND COALESCE(jenis,'') NOT LIKE 'Lapak%'
        UNION
        SELECT TRIM(nama) nama FROM diluar
          WHERE nama IS NOT NULL AND TRIM(nama)<>''
      ) ORDER BY nama COLLATE NOCASE
    `);
    const result=rows.map((row)=>{
      const bills=getOpenBillsForPerson(row.nama);
      return {name:row.nama,bills,total:bills.reduce((sum,bill)=>sum+bill.remaining,0),history:getPersonPaymentHistory(row.nama)};
    }).filter((person)=>person.bills.length>0||person.history.length>0);
    setPeople(result);
    if(selectedPerson && !result.some((person)=>person.name.toLowerCase()===selectedPerson.toLowerCase())){
      setSelectedPerson('');
      setSelectedIds([]);
    }
  };

  useFocusEffect(useCallback(()=>{load();},[refresh]));

  const toggleBill=(id:string)=>{
    setSelectedIds((old)=>old.includes(id)?old.filter((value)=>value!==id):[...old,id]);
  };
  const openPayment=(person:PersonSummary)=>{
    setSelectedPerson(person.name);
    setDate(todayISO());
    setAmount('');
    setIntent('TU');
    setMethod('Cash');
    setDiscount(false);
    setSelectedIds([]);
    setEditingGroupId(null);
  };
  const editHistory=(person:PersonSummary,history:PersonPaymentHistoryItem)=>{
    const bills=getOpenBillsForPerson(person.name,history.groupId);
    setPeople((old)=>old.map((item)=>item.name.toLowerCase()===person.name.toLowerCase()?{...item,bills,total:bills.reduce((sum,bill)=>sum+bill.remaining,0)}:item));
    setSelectedPerson(person.name);
    setEditingGroupId(history.groupId);
    setDate(history.date);
    setAmount(String(history.amount));
    setMethod(history.method);
    setIntent(history.intent);
    setDiscount(history.discount);
    setSelectedIds(history.targetIds.length?history.targetIds:(history.intent==='Lunas'?bills.map((bill)=>bill.id):[]));
  };
  const removeHistory=(person:PersonSummary,history:PersonPaymentHistoryItem)=>{
    Alert.alert('Hapus pembayaran?',\`Riwayat pembayaran \${money(history.amount)} akan dihapus dan alokasi dihitung ulang.\`,[
      {text:'Batal',style:'cancel'},
      {text:'Hapus',style:'destructive',onPress:()=>{deletePersonPayment(person.name,history.groupId);setSelectedPerson('');setEditingGroupId(null);setRefresh((value)=>value+1);}},
    ]);
  };
  const submit=()=>{
    const person=people.find((item)=>item.name.toLowerCase()===selectedPerson.toLowerCase());
    if(!person)return;
    if(intent==='Lunas' && selectedIds.length===0){
      Alert.alert('Pilih tagihan','Centang transaksi yang ingin dilunasi terlebih dahulu.');
      return;
    }
    try{
      const result=savePersonPayment({
        name:selectedPerson,date,amount:Number(amount.replace(/[^0-9]/g,'')),
        method,intent,targetIds:intent==='Lunas'?selectedIds:[],discount,editGroupId:editingGroupId||undefined,
      });
      const stillOpen=result.transactions.filter((transaction)=>!transaction.lunas);
      const openAmount=stillOpen.reduce((sum,transaction)=>sum+Math.max(0,transaction.total-Number(transaction.bayar||0)-transaction.potongan),0);
      Alert.alert('Pembayaran tersimpan',`Status pembayaran berhasil dihitung ulang. Sisa tagihan orang ini: ${money(openAmount)}.`);
      setSelectedPerson('');
      setSelectedIds([]);
      setEditingGroupId(null);
      setAmount('');
      setRefresh((value)=>value+1);
    }catch(error){
      Alert.alert('Gagal menyimpan',error instanceof Error?error.message:'Terjadi kesalahan saat menyimpan pembayaran.');
    }
  };

  const current=people.find((person)=>person.name.toLowerCase()===selectedPerson.toLowerCase());

  return <Page title="Bon" subtitle="Tagihan Pengecer dan Diluar dalam satu siklus pembayaran">
    <ScrollView contentContainerStyle={{gap:12,paddingBottom:28}}>
      {people.length===0?<Card><Text style={{color:colors.green,fontWeight:'700'}}>Semua transaksi sudah lunas.</Text></Card>:people.map((person)=>(
        <Card key={person.name}>
          <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:10}}>
            <View style={{flex:1,gap:4}}>
              <Text style={{fontWeight:'800',fontSize:16,color:colors.text}}>{person.name}</Text>
              <Text style={{fontSize:12,color:colors.muted}}>{person.bills.length>0?person.bills.length+' tagihan terbuka · Pengecer dan Diluar digabung':'Semua transaksi sudah lunas'}</Text>
            </View>
            <Text style={{fontWeight:'800',color:colors.orange}}>{money(person.total)}</Text>
          </View>
          {person.bills.length===0&&<Text style={{fontSize:12,color:colors.green,fontWeight:'700',marginTop:10}}>Semua transaksi sudah lunas.</Text>}
          {person.bills.map((bill)=>(
            <View key={bill.id} style={{paddingTop:10,marginTop:8,borderTopWidth:1,borderTopColor:colors.line,gap:4}}>
              <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center'}}>
                <Text style={{fontSize:11,fontWeight:'800',color:bill.side==='P'?colors.blue:colors.orange}}>{bill.side==='P'?'PENGECER':'DILUAR'} · {bill.date}</Text>
                <Text style={{fontSize:11,fontWeight:'800',color:bill.status==='TU'?colors.orange:colors.red}}>{bill.status}</Text>
              </View>
              <Text style={{fontSize:13,color:colors.text}}>{bill.description}</Text>
              <View style={{flexDirection:'row',justifyContent:'space-between'}}>
                <Text style={{fontSize:12,color:colors.muted}}>Tagihan {money(bill.total)}</Text>
                <Text style={{fontSize:12,fontWeight:'700',color:colors.text}}>Sisa {money(bill.remaining)}</Text>
              </View>
            </View>
          ))}
          {person.history.length>0&&<View style={{marginTop:12,paddingTop:10,borderTopWidth:1,borderTopColor:colors.line,gap:8}}>
            <Text style={{fontSize:12,fontWeight:'800',color:colors.text}}>Riwayat pembayaran</Text>
            {person.history.map((history)=><View key={history.groupId} style={{flexDirection:'row',alignItems:'center',gap:8}}>
              <View style={{flex:1,gap:2}}>
                <Text style={{fontSize:12,fontWeight:'800',color:colors.text}}>{money(history.amount)} · {history.intent}{history.discount?' (Potongan)':''}</Text>
                <Text style={{fontSize:11,color:colors.muted}}>{history.date} · {history.method==='Tf'?'Transfer':'Cash'}</Text>
              </View>
              <TouchableOpacity onPress={()=>editHistory(person,history)}><Text style={{fontSize:11,fontWeight:'800',color:colors.blue}}>Edit</Text></TouchableOpacity>
              <TouchableOpacity onPress={()=>removeHistory(person,history)}><Text style={{fontSize:11,fontWeight:'800',color:colors.red}}>Hapus</Text></TouchableOpacity>
            </View>)}
          </View>}
          <Action title={selectedPerson.toLowerCase()===person.name.toLowerCase()?'Tutup pembayaran':' + Bayar'} onPress={()=>{if(selectedPerson.toLowerCase()===person.name.toLowerCase()){setSelectedPerson('');setEditingGroupId(null);}else openPayment(person);}} secondary/>
          {selectedPerson.toLowerCase()===person.name.toLowerCase()&&(
            <View style={{gap:10,marginTop:8}}>
              <Text style={{fontSize:14,fontWeight:'800',color:colors.text}}>{editingGroupId?'Edit pembayaran':'Pembayaran'} · {person.name}</Text>
              <Field label="Tanggal pembayaran" value={date} onChangeText={setDate} placeholder="YYYY-MM-DD"/>
              <Field label="Jumlah pembayaran (Rp)" value={amount} onChangeText={setAmount} keyboardType="numeric" placeholder="Masukkan nominal"/>
              <Text style={{fontSize:12,fontWeight:'700',color:colors.muted}}>Metode pembayaran</Text>
              <View style={{flexDirection:'row',gap:8}}>
                {(['Cash','Tf'] as const).map((value)=><TouchableOpacity key={value} onPress={()=>setMethod(value)} style={{flex:1,padding:11,borderRadius:9,alignItems:'center',backgroundColor:method===value?colors.ink:'#F5F5F4',borderWidth:1,borderColor:method===value?colors.ink:colors.line}}><Text style={{fontWeight:'700',color:method===value?'#FFFFFF':colors.text}}>{value==='Tf'?'Transfer':'Cash'}</Text></TouchableOpacity>)}
              </View>
              <Text style={{fontSize:12,fontWeight:'700',color:colors.muted}}>Jenis pembayaran</Text>
              <View style={{flexDirection:'row',gap:8}}>
                {(['TU','Lunas'] as const).map((value)=><TouchableOpacity key={value} onPress={()=>{setIntent(value);setDiscount(false);}} style={{flex:1,padding:11,borderRadius:9,alignItems:'center',backgroundColor:intent===value?(value==='TU'?colors.orange:colors.green):'#F5F5F4',borderWidth:1,borderColor:intent===value?(value==='TU'?colors.orange:colors.green):colors.line}}><Text style={{fontWeight:'700',color:intent===value?'#FFFFFF':colors.text}}>{value}</Text></TouchableOpacity>)}
              </View>
              {intent==='TU'?<Text style={{fontSize:11,color:colors.muted}}>TU masuk ke saldo orang ini dan dialokasikan ke tagihan tertua. Tagihan belum otomatis lunas.</Text>:<>
                <Text style={{fontSize:12,fontWeight:'700',color:colors.text}}>Pilih tagihan yang akan dilunasi</Text>
                {person.bills.map((bill)=>{
                  const checked=selectedIds.includes(bill.id);
                  return <TouchableOpacity key={bill.id} onPress={()=>toggleBill(bill.id)} style={{flexDirection:'row',alignItems:'center',gap:10,padding:10,borderWidth:1,borderColor:checked?colors.green:colors.line,borderRadius:9,backgroundColor:checked?colors.greenBg:'#FFFFFF'}}>
                    <View style={{width:20,height:20,borderRadius:5,borderWidth:1,borderColor:checked?colors.green:'#A8A29E',backgroundColor:checked?colors.green:'white',alignItems:'center',justifyContent:'center'}}><Text style={{color:'#FFFFFF',fontWeight:'900'}}>{checked?'✓':''}</Text></View>
                    <View style={{flex:1,gap:3}}><Text style={{fontSize:12,fontWeight:'700',color:colors.text}}>{bill.date} · {bill.description}</Text><Text style={{fontSize:11,color:colors.muted}}>{bill.side==='P'?'Pengecer':'Diluar'} · Sisa {money(bill.remaining)}</Text></View>
                  </TouchableOpacity>;
                })}
                <TouchableOpacity onPress={()=>setDiscount((value)=>!value)} style={{flexDirection:'row',alignItems:'center',gap:8,paddingVertical:4}}>
                  <View style={{width:18,height:18,borderWidth:1,borderColor:discount?colors.green:'#A8A29E',borderRadius:4,backgroundColor:discount?colors.green:'#FFFFFF',alignItems:'center',justifyContent:'center'}}><Text style={{color:'#FFFFFF',fontSize:12}}>{discount?'✓':''}</Text></View>
                  <Text style={{fontSize:12,color:colors.text}}>Gunakan potongan (selisih harus di bawah Rp50.000)</Text>
                </TouchableOpacity>
              </>}
              <Action title={editingGroupId?'Simpan perubahan':'Simpan pembayaran'} onPress={submit}/>
              {editingGroupId&&<Action title="Batal edit" secondary onPress={()=>{setEditingGroupId(null);setSelectedPerson('');setSelectedIds([]);setRefresh((value)=>value+1);}}/>}
            </View>
          )}
        </Card>
      ))}
      <Text style={{fontSize:11,color:colors.muted}}>Status dan sisa dihitung ulang dari seluruh riwayat pembayaran Pengecer + Diluar, bukan dijumlahkan secara terpisah.</Text>
    </ScrollView>
  </Page>;
}
